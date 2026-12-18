import type { AccessTokenService } from "@/application/interfaces/access-token-service.js";
import type { CacheProvider } from "@/application/interfaces/cache-provider.js";
import type { JobQueue } from "@/application/interfaces/job-queue.js";
import type { PasswordHasher } from "@/application/interfaces/password-hasher.js";
import type { Repositories } from "@/application/interfaces/repositories.js";
import { AuditService } from "@/application/services/audit.service.js";
import { AuthorizationService } from "@/application/services/authorization.service.js";
import { NotificationService } from "@/application/services/notification.service.js";
import { SettingsService } from "@/application/services/settings.service.js";
import {
  EvaluateFeatureFlagUseCase,
  GetAuditLogUseCase,
  ListAuditLogsUseCase,
  ListNotificationsUseCase,
  MarkNotificationReadUseCase,
  UpsertSettingUseCase,
} from "@/application/use-cases/admin.use-cases.js";
import {
  CreateApiKeyUseCase,
  GetApiKeyUseCase,
  ListApiKeysUseCase,
  RevokeApiKeyUseCase,
  RotateApiKeyUseCase,
} from "@/application/use-cases/api-key.use-cases.js";
import {
  ChangePasswordUseCase,
  ForgotPasswordUseCase,
  LoginUseCase,
  LogoutAllUseCase,
  LogoutUseCase,
  RefreshSessionUseCase,
  RegisterUserUseCase,
  ResetPasswordUseCase,
  VerifyEmailUseCase,
} from "@/application/use-cases/auth.use-cases.js";
import {
  AcceptInvitationUseCase,
  CreateOrganizationUseCase,
  GetOrganizationUseCase,
  InviteMemberUseCase,
  ListMembersUseCase,
  ListOrganizationsUseCase,
  RemoveMemberUseCase,
  UpdateOrganizationUseCase,
} from "@/application/use-cases/organization.use-cases.js";
import {
  AssignUserRolesUseCase,
  CreateRoleUseCase,
  DeleteRoleUseCase,
  ListPermissionsUseCase,
  ListRolesUseCase,
  SetRolePermissionsUseCase,
  UpdateRoleUseCase,
} from "@/application/use-cases/role.use-cases.js";
import {
  CreateUserUseCase,
  DeactivateUserUseCase,
  GetUserUseCase,
  ListUsersUseCase,
  ReactivateUserUseCase,
  UpdateProfileUseCase,
  UpdateUserUseCase,
} from "@/application/use-cases/user.use-cases.js";

export interface ServiceConfig {
  readonly refreshTokenExpiresInDays: number;
  readonly accessExpiresIn: string;
  readonly loginMaxFailedAttempts: number;
  readonly loginLockoutMinutes: number;
}

export interface ApplicationServices {
  readonly repositories: Repositories;
  readonly audit: AuditService;
  readonly authorization: AuthorizationService;
  readonly settings: SettingsService;
  readonly notifications: NotificationService;
  readonly registerUser: RegisterUserUseCase;
  readonly verifyEmail: VerifyEmailUseCase;
  readonly login: LoginUseCase;
  readonly refreshSession: RefreshSessionUseCase;
  readonly logout: LogoutUseCase;
  readonly logoutAll: LogoutAllUseCase;
  readonly forgotPassword: ForgotPasswordUseCase;
  readonly resetPassword: ResetPasswordUseCase;
  readonly changePassword: ChangePasswordUseCase;
  readonly createUser: CreateUserUseCase;
  readonly listUsers: ListUsersUseCase;
  readonly getUser: GetUserUseCase;
  readonly updateUser: UpdateUserUseCase;
  readonly deactivateUser: DeactivateUserUseCase;
  readonly reactivateUser: ReactivateUserUseCase;
  readonly updateProfile: UpdateProfileUseCase;
  readonly createRole: CreateRoleUseCase;
  readonly updateRole: UpdateRoleUseCase;
  readonly deleteRole: DeleteRoleUseCase;
  readonly listRoles: ListRolesUseCase;
  readonly listPermissions: ListPermissionsUseCase;
  readonly setRolePermissions: SetRolePermissionsUseCase;
  readonly assignUserRoles: AssignUserRolesUseCase;
  readonly createOrganization: CreateOrganizationUseCase;
  readonly listOrganizations: ListOrganizationsUseCase;
  readonly getOrganization: GetOrganizationUseCase;
  readonly updateOrganization: UpdateOrganizationUseCase;
  readonly inviteMember: InviteMemberUseCase;
  readonly acceptInvitation: AcceptInvitationUseCase;
  readonly removeMember: RemoveMemberUseCase;
  readonly listMembers: ListMembersUseCase;
  readonly createApiKey: CreateApiKeyUseCase;
  readonly listApiKeys: ListApiKeysUseCase;
  readonly getApiKey: GetApiKeyUseCase;
  readonly revokeApiKey: RevokeApiKeyUseCase;
  readonly rotateApiKey: RotateApiKeyUseCase;
  readonly listAuditLogs: ListAuditLogsUseCase;
  readonly getAuditLog: GetAuditLogUseCase;
  readonly upsertSetting: UpsertSettingUseCase;
  readonly listNotifications: ListNotificationsUseCase;
  readonly markNotificationRead: MarkNotificationReadUseCase;
  readonly evaluateFeatureFlag: EvaluateFeatureFlagUseCase;
}

export async function createServices(input: {
  repositories: Repositories;
  passwordHasher: PasswordHasher;
  accessTokens: AccessTokenService;
  config: ServiceConfig;
  jobQueue: JobQueue;
  cache?: CacheProvider;
  onAuditError?: (error: unknown) => void;
}): Promise<ApplicationServices> {
  const repos = input.repositories;
  const audit = new AuditService(repos.audit, input.onAuditError);
  const authorization = new AuthorizationService(repos.roles);
  const settings = new SettingsService(repos.settings, input.cache);
  const notifications = new NotificationService(repos.notifications, input.jobQueue);
  const dummyHash = await input.passwordHasher.hash(crypto.randomUUID());
  const sessionDeps = {
    sessions: repos.sessions,
    accessTokens: input.accessTokens,
    refreshTokenExpiresInDays: input.config.refreshTokenExpiresInDays,
    accessExpiresIn: input.config.accessExpiresIn,
  };
  const passwordResetDeps = {
    users: repos.users,
    credentials: repos.credentials,
    sessions: repos.sessions,
    authTokens: repos.authTokens,
    passwordHasher: input.passwordHasher,
    notifications,
    audit,
  };
  const userAdminDeps = {
    users: repos.users,
    credentials: repos.credentials,
    sessions: repos.sessions,
    roles: repos.roles,
    passwordHasher: input.passwordHasher,
    audit,
  };
  const roleDeps = { roles: repos.roles, users: repos.users, audit };
  const orgDeps = {
    organizations: repos.organizations,
    users: repos.users,
    roles: repos.roles,
    notifications,
    audit,
  };
  const apiKeyDeps = {
    apiKeys: repos.apiKeys,
    organizations: repos.organizations,
    authorization,
    audit,
  };
  return {
    repositories: repos,
    audit,
    authorization,
    settings,
    notifications,
    registerUser: new RegisterUserUseCase({
      users: repos.users,
      credentials: repos.credentials,
      authTokens: repos.authTokens,
      roles: repos.roles,
      passwordHasher: input.passwordHasher,
      notifications,
      audit,
    }),
    verifyEmail: new VerifyEmailUseCase({
      users: repos.users,
      authTokens: repos.authTokens,
      audit,
    }),
    login: new LoginUseCase({
      users: repos.users,
      credentials: repos.credentials,
      sessions: repos.sessions,
      passwordHasher: input.passwordHasher,
      accessTokens: input.accessTokens,
      audit,
      dummyHash,
      maxFailedAttempts: input.config.loginMaxFailedAttempts,
      lockoutMinutes: input.config.loginLockoutMinutes,
      refreshTokenExpiresInDays: input.config.refreshTokenExpiresInDays,
      accessExpiresIn: input.config.accessExpiresIn,
    }),
    refreshSession: new RefreshSessionUseCase({ users: repos.users, ...sessionDeps, audit }),
    logout: new LogoutUseCase({ sessions: repos.sessions, audit }),
    logoutAll: new LogoutAllUseCase({ sessions: repos.sessions, audit }),
    forgotPassword: new ForgotPasswordUseCase(passwordResetDeps),
    resetPassword: new ResetPasswordUseCase(passwordResetDeps),
    changePassword: new ChangePasswordUseCase(passwordResetDeps),
    createUser: new CreateUserUseCase(userAdminDeps),
    listUsers: new ListUsersUseCase(userAdminDeps),
    getUser: new GetUserUseCase(userAdminDeps),
    updateUser: new UpdateUserUseCase(userAdminDeps),
    deactivateUser: new DeactivateUserUseCase(userAdminDeps),
    reactivateUser: new ReactivateUserUseCase(userAdminDeps),
    updateProfile: new UpdateProfileUseCase(userAdminDeps),
    createRole: new CreateRoleUseCase(roleDeps),
    updateRole: new UpdateRoleUseCase(roleDeps),
    deleteRole: new DeleteRoleUseCase(roleDeps),
    listRoles: new ListRolesUseCase(roleDeps),
    listPermissions: new ListPermissionsUseCase(roleDeps),
    setRolePermissions: new SetRolePermissionsUseCase(roleDeps),
    assignUserRoles: new AssignUserRolesUseCase(roleDeps),
    createOrganization: new CreateOrganizationUseCase(orgDeps),
    listOrganizations: new ListOrganizationsUseCase(orgDeps),
    getOrganization: new GetOrganizationUseCase(orgDeps),
    updateOrganization: new UpdateOrganizationUseCase(orgDeps),
    inviteMember: new InviteMemberUseCase(orgDeps),
    acceptInvitation: new AcceptInvitationUseCase(orgDeps),
    removeMember: new RemoveMemberUseCase(orgDeps),
    listMembers: new ListMembersUseCase(orgDeps),
    createApiKey: new CreateApiKeyUseCase(apiKeyDeps),
    listApiKeys: new ListApiKeysUseCase(apiKeyDeps),
    getApiKey: new GetApiKeyUseCase(apiKeyDeps),
    revokeApiKey: new RevokeApiKeyUseCase(apiKeyDeps),
    rotateApiKey: new RotateApiKeyUseCase(apiKeyDeps),
    listAuditLogs: new ListAuditLogsUseCase({ audit: repos.audit }),
    getAuditLog: new GetAuditLogUseCase({ audit: repos.audit }),
    upsertSetting: new UpsertSettingUseCase({ settings, audit }),
    listNotifications: new ListNotificationsUseCase({ notifications: repos.notifications }),
    markNotificationRead: new MarkNotificationReadUseCase({ notifications: repos.notifications }),
    evaluateFeatureFlag: new EvaluateFeatureFlagUseCase({
      settings,
      organizations: repos.organizations,
    }),
  };
}
