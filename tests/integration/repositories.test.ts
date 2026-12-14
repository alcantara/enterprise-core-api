import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Repositories } from "@/application/interfaces/repositories.js";
import { createDatabase, type DatabaseHandle } from "@/config/database.js";
import { parseEnv } from "@/config/env.js";
import { User } from "@/domain/entities/user.js";
import { Email } from "@/domain/value-objects/email.js";
import { seedCatalog } from "@/infrastructure/database/seeders/seed-data.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";
import { newId } from "@/shared/utils/crypto-token.js";

describe("sqlite repositories (integration)", () => {
  let database: DatabaseHandle;
  let repos: Repositories;

  beforeAll(async () => {
    const config = parseEnv({
      NODE_ENV: "test",
      DATABASE_URL: "file::memory:",
      JWT_SECRET: "a".repeat(48),
    });
    database = createDatabase(config);
    if (database.kind !== "sqlite") throw new Error("expected sqlite");
    await migrate(database.db, {
      migrationsFolder: "./src/infrastructure/database/migrations/sqlite",
    });
    repos = createRepositories(database);
    await seedCatalog(repos);
  });

  afterAll(async () => {
    await database.close();
  });

  it("round-trips users with unique email enforcement", async () => {
    const user = User.create({
      id: newId(),
      email: Email.create("repo@example.com"),
      displayName: "Repo",
    });
    await repos.users.insert(user);
    const found = await repos.users.findByEmail("repo@example.com");
    expect(found?.displayName).toBe("Repo");
    const dup = User.create({
      id: newId(),
      email: Email.create("repo@example.com"),
      displayName: "Dup",
    });
    await expect(repos.users.insert(dup)).rejects.toThrow(/already registered/);
  });

  it("resolves permissions through roles", async () => {
    const user = await repos.users.findByEmail("repo@example.com");
    if (!user) throw new Error("missing user");
    const admin = await repos.roles.findRoleByName("ADMIN", null);
    if (!admin) throw new Error("missing ADMIN role");
    await repos.roles.assignUserRole(user.id, admin.id, null);
    const permissions = await repos.roles.resolvePermissionNames(user.id, null);
    expect(permissions).toContain("users:read");
    expect(permissions).not.toContain("nonexistent:permission");
  });

  it("claims jobs atomically-ish and completes them", async () => {
    const job = await repos.jobs.enqueue("test.ping", { hello: "world" });
    const claimed = await repos.jobs.claimNext(new Date());
    expect(claimed?.id).toBe(job.id);
    expect(claimed?.attempts).toBe(1);
    await repos.jobs.complete(job.id);
    const again = await repos.jobs.claimNext(new Date());
    expect(again).toBeNull();
  });

  it("append-only audit round trip", async () => {
    await repos.audit.insert({
      actorId: null,
      organizationId: null,
      action: "test.action",
      resourceType: "thing",
      correlationId: "req-1",
    });
    const result = await repos.audit.list({ action: "test.action", page: 1, limit: 10 });
    expect(result.total).toBe(1);
    expect(result.items[0]?.correlationId).toBe("req-1");
  });
});
