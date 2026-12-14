import type { FastifyInstance } from "fastify";
import type { AccessTokenService } from "@/application/interfaces/access-token-service.js";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { AdminController } from "@/presentation/controllers/admin.controller.js";
import { ApiKeysController } from "@/presentation/controllers/api-keys.controller.js";
import { AuthController } from "@/presentation/controllers/auth.controller.js";
import { OrganizationsController } from "@/presentation/controllers/organizations.controller.js";
import { RolesController } from "@/presentation/controllers/roles.controller.js";
import { UsersController } from "@/presentation/controllers/users.controller.js";
import { createAuthenticateMiddleware } from "@/presentation/middlewares/authenticate.js";
import { requirePermission } from "@/presentation/middlewares/authorize.js";

export interface ApiDeps {
  readonly services: ApplicationServices;
  readonly accessTokens: AccessTokenService;
}

export async function registerApiRoutes(app: FastifyInstance, deps: ApiDeps): Promise<void> {
  const { services } = deps;
  const auth = createAuthenticateMiddleware({
    accessTokens: deps.accessTokens,
    users: services.repositories.users,
    sessions: services.repositories.sessions,
    apiKeys: services.repositories.apiKeys,
  });
  const guard = (permission: string) =>
    requirePermission(permission, {
      authorization: services.authorization,
      organizations: services.repositories.organizations,
    });
  const authController = new AuthController(services);
  const usersController = new UsersController(services);
  const rolesController = new RolesController(services);
  const organizationsController = new OrganizationsController(services);
  const apiKeysController = new ApiKeysController(services);
  const adminController = new AdminController(services);
  const authRateLimit = { config: { rateLimit: { max: 100, timeWindow: 60000 } } };

  const BODY = {
    register: {
      type: "object",
      required: ["email", "password", "displayName"],
      properties: {
        email: { type: "string", format: "email" },
        password: { type: "string", minLength: 12 },
        displayName: { type: "string" },
      },
    },
    login: {
      type: "object",
      required: ["email", "password"],
      properties: { email: { type: "string", format: "email" }, password: { type: "string" } },
    },
    token: { type: "object", required: ["token"], properties: { token: { type: "string" } } },
    refresh: {
      type: "object",
      required: ["refreshToken"],
      properties: { refreshToken: { type: "string" } },
    },
    forgot: {
      type: "object",
      required: ["email"],
      properties: { email: { type: "string", format: "email" } },
    },
    reset: {
      type: "object",
      required: ["token", "password"],
      properties: { token: { type: "string" }, password: { type: "string", minLength: 12 } },
    },
    change: {
      type: "object",
      required: ["currentPassword", "newPassword"],
      properties: {
        currentPassword: { type: "string" },
        newPassword: { type: "string", minLength: 12 },
      },
    },
    updateProfile: { type: "object", properties: { displayName: { type: "string" } } },
    updateUser: {
      type: "object",
      properties: {
        displayName: { type: "string" },
        email: { type: "string", format: "email" },
        status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "DEACTIVATED", "PENDING"] },
      },
    },
    createRole: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string" },
        description: { type: ["string", "null"] },
        permissions: { type: "array", items: { type: "string" } },
        organizationId: { type: ["string", "null"] },
      },
    },
    updateRole: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: ["string", "null"] },
        permissions: { type: "array", items: { type: "string" } },
      },
    },
    setPermissions: {
      type: "object",
      required: ["permissions"],
      properties: { permissions: { type: "array", items: { type: "string" } } },
    },
    assignRoles: {
      type: "object",
      required: ["roleIds"],
      properties: {
        roleIds: { type: "array", items: { type: "string" } },
        organizationId: { type: ["string", "null"] },
      },
    },
    createOrg: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
    updateOrg: {
      type: "object",
      properties: {
        name: { type: "string" },
        status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "DEACTIVATED"] },
      },
    },
    invite: {
      type: "object",
      required: ["email"],
      properties: {
        email: { type: "string", format: "email" },
        roleId: { type: ["string", "null"] },
      },
    },
    createApiKey: {
      type: "object",
      required: ["name", "scopes"],
      properties: {
        name: { type: "string" },
        scopes: { type: "array", minItems: 1, items: { type: "string" } },
        organizationId: { type: ["string", "null"] },
        expiresAt: { type: ["string", "null"], format: "date-time" },
      },
    },
    rotate: {
      type: "object",
      properties: { expiresAt: { type: ["string", "null"], format: "date-time" } },
    },
    setting: { type: "object", required: ["value"], properties: { value: {} } },
  } as const;
  const tags = (name: string, body?: Record<string, unknown>, isPublic = false) => ({
    schema: {
      tags: [name],
      ...(body ? { body } : {}),
      ...(isPublic ? { security: [] as never[] } : {}),
    },
  });

  app.post(
    "/auth/register",
    { ...tags("auth", BODY.register, true), ...authRateLimit },
    authController.register,
  );
  app.post(
    "/auth/verify-email",
    { ...tags("auth", BODY.token, true), ...authRateLimit },
    authController.verifyEmail,
  );
  app.post(
    "/auth/login",
    { ...tags("auth", BODY.login, true), ...authRateLimit },
    authController.login,
  );
  app.post("/auth/refresh", { ...tags("auth", BODY.refresh, true) }, authController.refresh);
  app.post("/auth/logout", { ...tags("auth"), preHandler: [auth] }, authController.logout);
  app.post("/auth/logout-all", { ...tags("auth"), preHandler: [auth] }, authController.logoutAll);
  app.post(
    "/auth/forgot-password",
    { ...tags("auth", BODY.forgot, true), ...authRateLimit },
    authController.forgotPassword,
  );
  app.post(
    "/auth/reset-password",
    { ...tags("auth", BODY.reset, true), ...authRateLimit },
    authController.resetPassword,
  );
  app.post(
    "/auth/change-password",
    { ...tags("auth", BODY.change), preHandler: [auth] },
    authController.changePassword,
  );
  app.get("/auth/me", { ...tags("users"), preHandler: [auth] }, usersController.me);
  app.patch(
    "/auth/me",
    { ...tags("users", BODY.updateProfile), preHandler: [auth] },
    usersController.updateMe,
  );

  app.post(
    "/users",
    { ...tags("users", BODY.register), preHandler: [auth, guard("users:create")] },
    usersController.create,
  );
  app.get(
    "/users",
    { ...tags("users"), preHandler: [auth, guard("users:read")] },
    usersController.list,
  );
  app.get(
    "/users/:id",
    { ...tags("users"), preHandler: [auth, guard("users:read")] },
    usersController.get,
  );
  app.patch(
    "/users/:id",
    { ...tags("users", BODY.updateUser), preHandler: [auth, guard("users:update")] },
    usersController.update,
  );
  app.delete(
    "/users/:id",
    { ...tags("users"), preHandler: [auth, guard("users:delete")] },
    usersController.deactivate,
  );
  app.post(
    "/users/:id/reactivate",
    { ...tags("users"), preHandler: [auth, guard("users:update")] },
    usersController.reactivate,
  );

  app.get("/roles", { ...tags("roles"), preHandler: [auth] }, rolesController.listRoles);
  app.post(
    "/roles",
    { ...tags("roles", BODY.createRole), preHandler: [auth, guard("roles:manage")] },
    rolesController.createRole,
  );
  app.patch(
    "/roles/:id",
    { ...tags("roles", BODY.updateRole), preHandler: [auth, guard("roles:manage")] },
    rolesController.updateRole,
  );
  app.delete(
    "/roles/:id",
    { ...tags("roles"), preHandler: [auth, guard("roles:manage")] },
    rolesController.deleteRole,
  );
  app.get(
    "/permissions",
    { ...tags("roles"), preHandler: [auth] },
    rolesController.listPermissions,
  );
  app.put(
    "/roles/:id/permissions",
    { ...tags("roles", BODY.setPermissions), preHandler: [auth, guard("roles:manage")] },
    rolesController.setPermissions,
  );
  app.put(
    "/users/:id/roles",
    { ...tags("roles", BODY.assignRoles), preHandler: [auth, guard("roles:manage")] },
    rolesController.assignUserRoles,
  );

  app.post(
    "/organizations",
    { ...tags("organizations", BODY.createOrg), preHandler: [auth] },
    organizationsController.create,
  );
  app.get(
    "/organizations",
    { ...tags("organizations"), preHandler: [auth] },
    organizationsController.listMine,
  );
  app.post(
    "/organizations/invitations/accept",
    { ...tags("organizations", BODY.token), preHandler: [auth] },
    organizationsController.acceptInvitation,
  );
  app.get(
    "/organizations/:organizationId",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:read")] },
    organizationsController.get,
  );
  app.patch(
    "/organizations/:organizationId",
    { ...tags("organizations", BODY.updateOrg), preHandler: [auth, guard("organizations:update")] },
    organizationsController.update,
  );
  app.get(
    "/organizations/:organizationId/members",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:read")] },
    organizationsController.listMembers,
  );
  app.post(
    "/organizations/:organizationId/invitations",
    { ...tags("organizations", BODY.invite), preHandler: [auth, guard("organizations:invite")] },
    organizationsController.invite,
  );
  app.delete(
    "/organizations/:organizationId/members/:userId",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:members:manage")] },
    organizationsController.removeMember,
  );
  app.get(
    "/organizations/:organizationId/settings",
    { ...tags("settings"), preHandler: [auth, guard("settings:read")] },
    adminController.listSettings,
  );
  app.get(
    "/organizations/:organizationId/settings/:key",
    { ...tags("settings"), preHandler: [auth, guard("settings:read")] },
    adminController.getSetting,
  );
  app.put(
    "/organizations/:organizationId/settings/:key",
    { ...tags("settings", BODY.setting), preHandler: [auth, guard("settings:update")] },
    adminController.upsertSetting,
  );
  app.post(
    "/organizations/:organizationId/api-keys",
    { ...tags("api-keys", BODY.createApiKey), preHandler: [auth, guard("api-keys:create")] },
    apiKeysController.create,
  );
  app.get(
    "/organizations/:organizationId/api-keys",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:read")] },
    apiKeysController.list,
  );

  app.post(
    "/api-keys",
    { ...tags("api-keys", BODY.createApiKey), preHandler: [auth, guard("api-keys:create")] },
    apiKeysController.create,
  );
  app.get(
    "/api-keys",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:read")] },
    apiKeysController.list,
  );
  app.get(
    "/api-keys/:id",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:read")] },
    apiKeysController.get,
  );
  app.post(
    "/api-keys/:id/rotate",
    { ...tags("api-keys", BODY.rotate), preHandler: [auth, guard("api-keys:create")] },
    apiKeysController.rotate,
  );
  app.delete(
    "/api-keys/:id",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:revoke")] },
    apiKeysController.revoke,
  );

  app.get(
    "/audit-logs",
    { ...tags("audit"), preHandler: [auth, guard("audit:read")] },
    adminController.listAuditLogs,
  );
  app.get(
    "/audit-logs/:id",
    { ...tags("audit"), preHandler: [auth, guard("audit:read")] },
    adminController.getAuditLog,
  );

  app.get(
    "/settings",
    { ...tags("settings"), preHandler: [auth, guard("settings:read")] },
    adminController.listSettings,
  );
  app.get(
    "/settings/:key",
    { ...tags("settings"), preHandler: [auth, guard("settings:read")] },
    adminController.getSetting,
  );
  app.put(
    "/settings/:key",
    { ...tags("settings", BODY.setting), preHandler: [auth, guard("settings:update")] },
    adminController.upsertSetting,
  );
  app.get(
    "/feature-flags/:key",
    { ...tags("settings"), preHandler: [auth] },
    adminController.evaluateFeatureFlag,
  );

  app.get(
    "/notifications",
    { ...tags("notifications"), preHandler: [auth] },
    adminController.listNotifications,
  );
  app.patch(
    "/notifications/:id/read",
    { ...tags("notifications"), preHandler: [auth] },
    adminController.markNotificationRead,
  );
}
