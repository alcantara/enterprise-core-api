import { migrate as migrateSqlite } from "drizzle-orm/libsql/migrator";
import { migrate as migratePostgres } from "drizzle-orm/node-postgres/migrator";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const database = createDatabase(config);
  try {
    if (database.kind === "sqlite") {
      await migrateSqlite(database.db, {
        migrationsFolder: "./src/infrastructure/database/migrations/sqlite",
      });
    } else {
      await migratePostgres(database.db, {
        migrationsFolder: "./src/infrastructure/database/migrations/postgres",
      });
    }
    process.stdout.write(`Migrations applied (${database.kind}).\n`);
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Migration failed: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
