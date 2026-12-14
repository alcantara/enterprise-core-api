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
  const tags = (name: string) => ({ schema: { tags: [name] } });

  app.post("/auth/register", { ...tags("auth"), ...authRateLimit }, authController.register);
  app.post("/auth/verify-email", { ...tags("auth"), ...authRateLimit }, authController.verifyEmail);
  app.post("/auth/login", { ...tags("auth"), ...authRateLimit }, authController.login);
  app.post("/auth/refresh", { ...tags("auth") }, authController.refresh);
  app.post("/auth/logout", { ...tags("auth"), preHandler: [auth] }, authController.logout);
  app.post("/auth/logout-all", { ...tags("auth"), preHandler: [auth] }, authController.logoutAll);
  app.post(
    "/auth/forgot-password",
    { ...tags("auth"), ...authRateLimit },
    authController.forgotPassword,
  );
  app.post(
    "/auth/reset-password",
    { ...tags("auth"), ...authRateLimit },
    authController.resetPassword,
  );
  app.post(
    "/auth/change-password",
    { ...tags("auth"), preHandler: [auth] },
    authController.changePassword,
  );
  app.get("/auth/me", { ...tags("users"), preHandler: [auth] }, usersController.me);
  app.patch("/auth/me", { ...tags("users"), preHandler: [auth] }, usersController.updateMe);

  app.post(
    "/users",
    { ...tags("users"), preHandler: [auth, guard("users:create")] },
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
    { ...tags("users"), preHandler: [auth, guard("users:update")] },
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
    { ...tags("roles"), preHandler: [auth, guard("roles:manage")] },
    rolesController.createRole,
  );
  app.patch(
    "/roles/:id",
    { ...tags("roles"), preHandler: [auth, guard("roles:manage")] },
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
    { ...tags("roles"), preHandler: [auth, guard("roles:manage")] },
    rolesController.setPermissions,
  );
  app.put(
    "/users/:id/roles",
    { ...tags("roles"), preHandler: [auth, guard("roles:manage")] },
    rolesController.assignUserRoles,
  );

  app.post(
    "/organizations",
    { ...tags("organizations"), preHandler: [auth] },
    organizationsController.create,
  );
  app.get(
    "/organizations",
    { ...tags("organizations"), preHandler: [auth] },
    organizationsController.listMine,
  );
  app.post(
    "/organizations/invitations/accept",
    { ...tags("organizations"), preHandler: [auth] },
    organizationsController.acceptInvitation,
  );
  app.get(
    "/organizations/:organizationId",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:read")] },
    organizationsController.get,
  );
  app.patch(
    "/organizations/:organizationId",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:update")] },
    organizationsController.update,
  );
  app.get(
    "/organizations/:organizationId/members",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:read")] },
    organizationsController.listMembers,
  );
  app.post(
    "/organizations/:organizationId/invitations",
    { ...tags("organizations"), preHandler: [auth, guard("organizations:invite")] },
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
    { ...tags("settings"), preHandler: [auth, guard("settings:update")] },
    adminController.upsertSetting,
  );
  app.post(
    "/organizations/:organizationId/api-keys",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:create")] },
    apiKeysController.create,
  );
  app.get(
    "/organizations/:organizationId/api-keys",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:read")] },
    apiKeysController.list,
  );

  app.post(
    "/api-keys",
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:create")] },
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
    { ...tags("api-keys"), preHandler: [auth, guard("api-keys:create")] },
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
    { ...tags("settings"), preHandler: [auth, guard("settings:update")] },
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
