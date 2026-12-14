import pino from "pino";
import { buildApp } from "@/app.js";
import { createServices } from "@/application/services/create-services.js";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";
import { createRedis } from "@/config/redis.js";
import { Argon2PasswordHasher } from "@/infrastructure/cryptography/argon2-password-hasher.js";
import { JoseAccessTokenService } from "@/infrastructure/cryptography/jose-access-token.service.js";
import {
  databaseHealthChecker,
  redisHealthChecker,
} from "@/infrastructure/database/health-checkers.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = pino({ level: config.logLevel, name: config.serviceName });
  const database = createDatabase(config);
  const redis = createRedis(config, logger);
  const repositories = createRepositories(database);
  const passwordHasher = new Argon2PasswordHasher();
  const accessTokens = new JoseAccessTokenService(config.jwtSecret, {
    issuer: "enterprise-core-api",
    audience: "enterprise-core-api",
    expiresIn: config.jwtAccessExpiresIn,
  });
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
    onAuditError: (error) => logger.error({ err: error }, "audit write failed"),
  });

  const app = await buildApp({
    config,
    healthCheckers: [databaseHealthChecker(database), redisHealthChecker(redis)],
    services,
    accessTokens,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "shutting down");
    try {
      await app.close();
    } finally {
      await redis.close();
      await database.close();
    }
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await app.listen({ port: config.port, host: config.host });
  } catch (error) {
    app.log.error(error);
    await redis.close().catch(() => undefined);
    await database.close().catch(() => undefined);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Fatal startup error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
