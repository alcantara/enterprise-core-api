import type { Repositories } from "@/application/interfaces/repositories.js";
import type { DatabaseHandle } from "@/config/database.js";
import { DrizzleApiKeyRepository as PgApiKeyRepository } from "@/infrastructure/repositories/postgres/api-key.repository.js";
import { DrizzleAuditRepository as PgAuditRepository } from "@/infrastructure/repositories/postgres/audit.repository.js";
import { DrizzleAuthTokenRepository as PgAuthTokenRepository } from "@/infrastructure/repositories/postgres/auth-token.repository.js";
import { DrizzleCredentialRepository as PgCredentialRepository } from "@/infrastructure/repositories/postgres/credential.repository.js";
import { DrizzleJobRepository as PgJobRepository } from "@/infrastructure/repositories/postgres/job.repository.js";
import { DrizzleNotificationRepository as PgNotificationRepository } from "@/infrastructure/repositories/postgres/notification.repository.js";
import { DrizzleOrganizationRepository as PgOrganizationRepository } from "@/infrastructure/repositories/postgres/organization.repository.js";
import { DrizzleRoleRepository as PgRoleRepository } from "@/infrastructure/repositories/postgres/role.repository.js";
import { DrizzleSessionRepository as PgSessionRepository } from "@/infrastructure/repositories/postgres/session.repository.js";
import { DrizzleSettingsRepository as PgSettingsRepository } from "@/infrastructure/repositories/postgres/settings.repository.js";
import { DrizzleUserRepository as PgUserRepository } from "@/infrastructure/repositories/postgres/user.repository.js";
import { DrizzleApiKeyRepository as LiteApiKeyRepository } from "@/infrastructure/repositories/sqlite/api-key.repository.js";
import { DrizzleAuditRepository as LiteAuditRepository } from "@/infrastructure/repositories/sqlite/audit.repository.js";
import { DrizzleAuthTokenRepository as LiteAuthTokenRepository } from "@/infrastructure/repositories/sqlite/auth-token.repository.js";
import { DrizzleCredentialRepository as LiteCredentialRepository } from "@/infrastructure/repositories/sqlite/credential.repository.js";
import { DrizzleJobRepository as LiteJobRepository } from "@/infrastructure/repositories/sqlite/job.repository.js";
import { DrizzleNotificationRepository as LiteNotificationRepository } from "@/infrastructure/repositories/sqlite/notification.repository.js";
import { DrizzleOrganizationRepository as LiteOrganizationRepository } from "@/infrastructure/repositories/sqlite/organization.repository.js";
import { DrizzleRoleRepository as LiteRoleRepository } from "@/infrastructure/repositories/sqlite/role.repository.js";
import { DrizzleSessionRepository as LiteSessionRepository } from "@/infrastructure/repositories/sqlite/session.repository.js";
import { DrizzleSettingsRepository as LiteSettingsRepository } from "@/infrastructure/repositories/sqlite/settings.repository.js";
import { DrizzleUserRepository as LiteUserRepository } from "@/infrastructure/repositories/sqlite/user.repository.js";

export function createRepositories(database: DatabaseHandle): Repositories {
  if (database.kind === "postgres") {
    const db = database.db;
    return {
      users: new PgUserRepository(db),
      credentials: new PgCredentialRepository(db),
      sessions: new PgSessionRepository(db),
      authTokens: new PgAuthTokenRepository(db),
      roles: new PgRoleRepository(db),
      organizations: new PgOrganizationRepository(db),
      apiKeys: new PgApiKeyRepository(db),
      audit: new PgAuditRepository(db),
      settings: new PgSettingsRepository(db),
      notifications: new PgNotificationRepository(db),
      jobs: new PgJobRepository(db),
    };
  }
  const db = database.db;
  return {
    users: new LiteUserRepository(db),
    credentials: new LiteCredentialRepository(db),
    sessions: new LiteSessionRepository(db),
    authTokens: new LiteAuthTokenRepository(db),
    roles: new LiteRoleRepository(db),
    organizations: new LiteOrganizationRepository(db),
    apiKeys: new LiteApiKeyRepository(db),
    audit: new LiteAuditRepository(db),
    settings: new LiteSettingsRepository(db),
    notifications: new LiteNotificationRepository(db),
    jobs: new LiteJobRepository(db),
  };
}
