import type { Repositories } from "@/application/interfaces/repositories.js";
import { ORG_ROLES, PERMISSIONS, SYSTEM_ROLES } from "@/application/policies/permission-catalog.js";

export async function seedCatalog(repositories: Repositories): Promise<void> {
  for (const name of PERMISSIONS) {
    const existing = await repositories.roles.findPermissionByName(name);
    if (!existing) await repositories.roles.createPermission(name, null);
  }
  for (const [roleName, permissionNames] of Object.entries(SYSTEM_ROLES)) {
    let role = await repositories.roles.findRoleByName(roleName, null);
    if (!role)
      role = await repositories.roles.createRole({
        organizationId: null,
        name: roleName,
        description: null,
      });
    const ids: string[] = [];
    for (const name of permissionNames) {
      const permission = await repositories.roles.findPermissionByName(name);
      if (permission) ids.push(permission.id);
    }
    await repositories.roles.setRolePermissions(role.id, ids);
  }
  void ORG_ROLES;
}

export async function seedAdminUser(
  repositories: Repositories,
  input: { email: string; passwordHash: string; displayName: string },
): Promise<void> {
  const { User } = await import("@/domain/entities/user.js");
  const { Email } = await import("@/domain/value-objects/email.js");
  const { newId } = await import("@/shared/utils/crypto-token.js");
  const email = Email.create(input.email);
  if (await repositories.users.findByEmail(email.value)) return;
  const user = User.create({ id: newId(), email, displayName: input.displayName });
  user.activate();
  await repositories.users.insert(user);
  await repositories.credentials.insert({ userId: user.id, passwordHash: input.passwordHash });
  const role = await repositories.roles.findRoleByName("SUPER_ADMIN", null);
  if (role) await repositories.roles.assignUserRole(user.id, role.id, null);
}
