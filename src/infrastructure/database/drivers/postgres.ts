import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { AppConfig } from "@/config/env.js";
import {
  credentials,
  emailVerificationTokens,
  passwordResetTokens,
  sessions,
} from "@/infrastructure/database/schema/postgres/identity.schema.js";
import {
  organizationInvitations,
  organizationMembers,
  organizations,
} from "@/infrastructure/database/schema/postgres/organizations.schema.js";
import {
  apiKeys,
  auditLogs,
  backgroundJobs,
  notificationDeliveries,
  notifications,
  systemSettings,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import {
  permissions,
  rolePermissions,
  roles,
  userRoles,
} from "@/infrastructure/database/schema/postgres/rbac.schema.js";
import { users } from "@/infrastructure/database/schema/postgres/users.schema.js";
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

export type PostgresDatabase = ReturnType<typeof drizzle<typeof schema>>;

export interface PostgresDatabaseHandle {
  readonly kind: "postgres";
  readonly db: PostgresDatabase;
  readonly pool: Pool;
  ping(): Promise<void>;
  close(): Promise<void>;
}

export function createPostgresDatabase(config: AppConfig): PostgresDatabaseHandle {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.databasePoolMax,
    application_name: config.serviceName,
  });
  pool.on("error", () => {});
  const db = drizzle(pool, { schema });
  return {
    kind: "postgres",
    db,
    pool,
    async ping(): Promise<void> {
      try {
        await pool.query("SELECT 1");
      } catch (cause) {
        throw new InfrastructureException("Database is unreachable", { cause });
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}
