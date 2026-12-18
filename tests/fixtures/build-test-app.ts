import { migrate } from "drizzle-orm/libsql/migrator";
import type { FastifyInstance } from "fastify";
import { buildApp } from "@/app.js";
import type { EmailProvider, OutgoingEmail } from "@/application/interfaces/email-provider.js";
import type { Repositories } from "@/application/interfaces/repositories.js";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { createServices } from "@/application/services/create-services.js";
import { createJobHandlers } from "@/application/services/job-handlers.js";
import { JobWorker } from "@/application/services/job-worker.service.js";
import { createDatabase, type DatabaseHandle } from "@/config/database.js";
import type { AppConfig } from "@/config/env.js";
import { parseEnv } from "@/config/env.js";
import { Argon2PasswordHasher } from "@/infrastructure/cryptography/argon2-password-hasher.js";
import { JoseAccessTokenService } from "@/infrastructure/cryptography/jose-access-token.service.js";
import { seedCatalog } from "@/infrastructure/database/seeders/seed-data.js";
import { DbJobQueue } from "@/infrastructure/queue/db-job-queue.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";

export class FakeEmailProvider implements EmailProvider {
  readonly emails: OutgoingEmail[] = [];
  async send(email: OutgoingEmail): Promise<{ id: string }> {
    this.emails.push(email);
    return { id: `fake-${this.emails.length}` };
  }
  clear(): void {
    this.emails.length = 0;
  }
  lastToken(): string {
    const email = this.emails[this.emails.length - 1];
    if (!email) throw new Error("no email captured");
    const match = /token: ([A-Za-z0-9_-]+)/.exec(email.text);
    if (!match?.[1]) throw new Error(`no token in email: ${email.text}`);
    return match[1];
  }
}

export interface TestApp {
  readonly app: FastifyInstance;
  readonly config: AppConfig;
  readonly database: DatabaseHandle;
  readonly repositories: Repositories;
  readonly services: ApplicationServices;
  readonly email: FakeEmailProvider;
  runWorker(): Promise<number>;
  close(): Promise<void>;
}

export async function buildTestApp(options: { enableSwagger?: boolean } = {}): Promise<TestApp> {
  const config = parseEnv({
    NODE_ENV: "test",
    DATABASE_URL: "file::memory:",
    JWT_SECRET: "test-secret-at-least-32-characters-long",
    ENABLE_SWAGGER: options.enableSwagger ? "true" : "false",
    RATE_LIMIT_MAX: "10000",
  });
  const database = createDatabase(config);
  if (database.kind !== "sqlite") throw new Error("test app requires sqlite");
  await migrate(database.db, {
    migrationsFolder: "./src/infrastructure/database/migrations/sqlite",
  });
  const repositories = createRepositories(database);
  await seedCatalog(repositories);
  const passwordHasher = new Argon2PasswordHasher({
    memoryCost: 4096,
    timeCost: 1,
    parallelism: 1,
  });
  const accessTokens = new JoseAccessTokenService(config.jwtSecret, {
    issuer: "enterprise-core-api",
    audience: "enterprise-core-api",
    expiresIn: config.jwtAccessExpiresIn,
  });
  const email = new FakeEmailProvider();
  const services = await createServices({
    repositories,
    passwordHasher,
    accessTokens,
    config: {
      refreshTokenExpiresInDays: config.refreshTokenExpiresInDays,
      accessExpiresIn: config.jwtAccessExpiresIn,
      loginMaxFailedAttempts: config.loginMaxFailedAttempts,
      loginLockoutMinutes: config.loginLockoutMinutes,
    },
    jobQueue: new DbJobQueue(repositories.jobs),
  });
  const app = await buildApp({ config, logger: false, services, accessTokens });
  const worker = new JobWorker(
    repositories.jobs,
    new DbJobQueue(repositories.jobs),
    createJobHandlers({ repositories, email }),
    10,
  );
  return {
    app,
    config,
    database,
    repositories,
    services,
    email,
    async runWorker(): Promise<number> {
      return worker.runOnce();
    },
    async close(): Promise<void> {
      await app.close();
      await database.close();
    },
  };
}
