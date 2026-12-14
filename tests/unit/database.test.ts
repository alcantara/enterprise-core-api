import { migrate } from "drizzle-orm/libsql/migrator";
import { describe, expect, it } from "vitest";
import { createDatabase } from "@/config/database.js";
import { databaseKindForUrl, parseEnv } from "@/config/env.js";
import { users } from "@/infrastructure/database/schema/sqlite/users.schema.js";

const base = { JWT_SECRET: "a".repeat(48) };

describe("databaseKindForUrl", () => {
  it("selects postgres for postgres URLs", () => {
    expect(databaseKindForUrl("postgresql://u:p@localhost:5432/db")).toBe("postgres");
    expect(databaseKindForUrl("postgres://u:p@localhost:5432/db")).toBe("postgres");
  });

  it("selects sqlite for file, libsql, https and memory URLs", () => {
    expect(databaseKindForUrl("file:./dev.db")).toBe("sqlite");
    expect(databaseKindForUrl("file::memory:")).toBe("sqlite");
    expect(databaseKindForUrl(":memory:")).toBe("sqlite");
    expect(databaseKindForUrl("libsql://db-org.turso.io")).toBe("sqlite");
    expect(databaseKindForUrl("https://db-org.turso.io")).toBe("sqlite");
  });

  it("rejects unknown schemes at env validation", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("parseEnv derives databaseKind from DATABASE_URL", () => {
    expect(parseEnv({ ...base, DATABASE_URL: "file:./dev.db" }).databaseKind).toBe("sqlite");
    expect(parseEnv({ ...base, DATABASE_URL: "postgresql://u:p@localhost/db" }).databaseKind).toBe(
      "postgres",
    );
  });
});

describe("sqlite database switch", () => {
  it("creates an in-memory sqlite handle, migrates and round-trips a user", async () => {
    const config = parseEnv({ ...base, DATABASE_URL: "file::memory:" });
    const database = createDatabase(config);
    try {
      expect(database.kind).toBe("sqlite");
      await database.ping();
      if (database.kind !== "sqlite") throw new Error("expected sqlite handle");
      await migrate(database.db, {
        migrationsFolder: "./src/infrastructure/database/migrations/sqlite",
      });
      await database.db.insert(users).values({ email: "a@example.com", displayName: "A" });
      const rows = await database.db.select().from(users);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ email: "a@example.com", status: "PENDING" });
      expect(rows[0]?.id).toBeTypeOf("string");
    } finally {
      await database.close();
    }
  });
});
