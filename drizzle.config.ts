import { defineConfig } from "drizzle-kit";

// Dialect is selected by DATABASE_URL scheme (parity with databaseKindForUrl
// in src/config/env.ts; duplicated here because drizzle-kit loads this file
// standalone). postgres:// → postgresql, file:/libsql:/https:/:memory: → sqlite.
const url = process.env["DATABASE_URL"] ?? "postgresql://localhost:5432/enterprise_core";
const isSqlite =
  url.startsWith("file:") ||
  url.startsWith("libsql://") ||
  url.startsWith("https://") ||
  url.startsWith("sqlite:") ||
  url === ":memory:";

export default defineConfig({
  dialect: isSqlite ? "sqlite" : "postgresql",
  schema: isSqlite
    ? [
        "./src/infrastructure/database/schema/sqlite/users.schema.ts",
        "./src/infrastructure/database/schema/sqlite/identity.schema.ts",
        "./src/infrastructure/database/schema/sqlite/rbac.schema.ts",
        "./src/infrastructure/database/schema/sqlite/organizations.schema.ts",
        "./src/infrastructure/database/schema/sqlite/platform.schema.ts",
      ]
    : [
        "./src/infrastructure/database/schema/postgres/users.schema.ts",
        "./src/infrastructure/database/schema/postgres/identity.schema.ts",
        "./src/infrastructure/database/schema/postgres/rbac.schema.ts",
        "./src/infrastructure/database/schema/postgres/organizations.schema.ts",
        "./src/infrastructure/database/schema/postgres/platform.schema.ts",
      ],
  out: isSqlite
    ? "./src/infrastructure/database/migrations/sqlite"
    : "./src/infrastructure/database/migrations/postgres",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
