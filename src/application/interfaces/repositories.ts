import type { ApiKeyRepository } from "@/application/interfaces/api-key-repository.js";
import type { AuditRepository } from "@/application/interfaces/audit-repository.js";
import type { AuthTokenRepository } from "@/application/interfaces/auth-token-repository.js";
import type { CredentialRepository } from "@/application/interfaces/credential-repository.js";
import type { JobRepository } from "@/application/interfaces/job-repository.js";
import type { NotificationRepository } from "@/application/interfaces/notification-repository.js";
import type { OrganizationRepository } from "@/application/interfaces/organization-repository.js";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { SessionRepository } from "@/application/interfaces/session-repository.js";
import type { SettingsRepository } from "@/application/interfaces/settings-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";

export interface Repositories {
  readonly users: UserRepository;
  readonly credentials: CredentialRepository;
  readonly sessions: SessionRepository;
  readonly authTokens: AuthTokenRepository;
  readonly roles: RoleRepository;
  readonly organizations: OrganizationRepository;
  readonly apiKeys: ApiKeyRepository;
  readonly audit: AuditRepository;
  readonly settings: SettingsRepository;
  readonly notifications: NotificationRepository;
  readonly jobs: JobRepository;
}
