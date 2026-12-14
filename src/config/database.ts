import type { AppConfig, DatabaseKind } from "@/config/env.js";
import {
  createPostgresDatabase,
  type PostgresDatabase,
  type PostgresDatabaseHandle,
} from "@/infrastructure/database/drivers/postgres.js";
import {
  createSqliteDatabase,
  type SqliteDatabase,
  type SqliteDatabaseHandle,
} from "@/infrastructure/database/drivers/sqlite.js";

export type { DatabaseKind, PostgresDatabase, SqliteDatabase };
export type DatabaseHandle = PostgresDatabaseHandle | SqliteDatabaseHandle;
export type Database = PostgresDatabase | SqliteDatabase;

export function createDatabase(config: AppConfig): DatabaseHandle {
  return config.databaseKind === "sqlite"
    ? createSqliteDatabase(config)
    : createPostgresDatabase(config);
}
