import { createClient, type Client as LibsqlClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import type { AppConfig } from "@/config/env.js";
import {
  credentials,
  emailVerificationTokens,
  passwordResetTokens,
  sessions,
} from "@/infrastructure/database/schema/sqlite/identity.schema.js";
import {
  organizationInvitations,
  organizationMembers,
  organizations,
} from "@/infrastructure/database/schema/sqlite/organizations.schema.js";
import {
  apiKeys,
  auditLogs,
  backgroundJobs,
  notificationDeliveries,
  notifications,
  systemSettings,
} from "@/infrastructure/database/schema/sqlite/platform.schema.js";
import {
  permissions,
  rolePermissions,
  roles,
  userRoles,
} from "@/infrastructure/database/schema/sqlite/rbac.schema.js";
import { users } from "@/infrastructure/database/schema/sqlite/users.schema.js";
import { InfrastructureException } from "@/shared/errors/app-error.js";

const schema = {
  users,
  credentials,
  sessions,
  passwordResetTokens,
  emailVerificationTokens,
  roles,
  permissions,
  rolePermissions,
  userRoles,
  organizations,
  organizationMembers,
  organizationInvitations,
  apiKeys,
  auditLogs,
  systemSettings,
  notifications,
  notificationDeliveries,
  backgroundJobs,
};

export type SqliteDatabase = ReturnType<typeof drizzle<typeof schema>>;

export interface SqliteDatabaseHandle {
  readonly kind: "sqlite";
  readonly db: SqliteDatabase;
  readonly client: LibsqlClient;
  ping(): Promise<void>;
  close(): Promise<void>;
}

export function createSqliteDatabase(config: AppConfig): SqliteDatabaseHandle {
  const client =
    config.databaseAuthToken !== undefined
      ? createClient({ url: config.databaseUrl, authToken: config.databaseAuthToken })
      : createClient({ url: config.databaseUrl });
  const db = drizzle(client, { schema });
  return {
    kind: "sqlite",
    db,
    client,
    async ping(): Promise<void> {
      try {
        await client.execute("SELECT 1");
      } catch (cause) {
        throw new InfrastructureException("Database is unreachable", { cause });
      }
    },
    async close(): Promise<void> {
      client.close();
    },
  };
}
