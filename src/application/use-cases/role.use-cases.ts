import type { RequestMeta } from "@/application/dto/dtos.js";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import type { AuditService } from "@/application/services/audit.service.js";
import { userNotFound } from "@/application/use-cases/user.use-cases.js";
import {
  ConflictException,
  ResourceNotFoundException,
  ValidationException,
} from "@/shared/errors/app-error.js";

export function roleSummary(role: {
  id: string;
  organizationId: string | null;
  name: string;
  description: string | null;
}) {
  return {
    id: role.id,
    organizationId: role.organizationId,
    name: role.name,
    description: role.description,
  };
}
export function permissionSummary(p: { id: string; name: string; description: string | null }) {
  return { id: p.id, name: p.name, description: p.description };
}

export interface RoleDeps {
  readonly roles: RoleRepository;
  readonly users: UserRepository;
  readonly audit: AuditService;
}

async function permissionIdsForNames(
  roles: RoleRepository,
  names: readonly string[],
): Promise<string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const permission = await roles.findPermissionByName(name);
    if (!permission)
      throw new ValidationException("Request validation failed", [
        { field: "permissions", message: `Unknown permission: ${name}` },
      ]);
    ids.push(permission.id);
  }
  return ids;
}

export class CreateRoleUseCase {
  constructor(private readonly deps: RoleDeps) {}
  async execute(input: {
    organizationId: string | null;
    name: string;
    description: string | null;
    permissions?: string[] | undefined;
    actorId: string;
    meta: RequestMeta;
  }) {
    const existing = await this.deps.roles.findRoleByName(input.name, input.organizationId);
    if (existing)
      throw new ConflictException("ROLE_NAME_TAKEN", "Role name already exists in this scope");
    const role = await this.deps.roles.createRole({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
    });
    if (input.permissions?.length)
      await this.deps.roles.setRolePermissions(
        role.id,
        await permissionIdsForNames(this.deps.roles, input.permissions),
      );
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: input.organizationId,
      action: "roles.created",
      resourceType: "role",
      resourceId: role.id,
      meta: input.meta,
    });
    return {
      ...roleSummary(role),
      permissions: await this.deps.roles.getRolePermissionNames(role.id),
    };
  }
}

export class UpdateRoleUseCase {
  constructor(private readonly deps: RoleDeps) {}
  async execute(input: {
    id: string;
    name?: string | undefined;
    description?: string | null | undefined;
    permissions?: string[] | undefined;
    actorId: string;
    meta: RequestMeta;
  }) {
    const role = await this.deps.roles.findRoleById(input.id);
    if (!role) throw new ResourceNotFoundException("ROLE_NOT_FOUND", "Role not found");
    if (input.name !== undefined && input.name !== role.name) {
      const existing = await this.deps.roles.findRoleByName(input.name, role.organizationId);
      if (existing && existing.id !== role.id)
        throw new ConflictException("ROLE_NAME_TAKEN", "Role name already exists in this scope");
    }
    await this.deps.roles.updateRole(role.id, {
      name: input.name ?? role.name,
      description: input.description !== undefined ? input.description : role.description,
    });
    if (input.permissions !== undefined)
      await this.deps.roles.setRolePermissions(
        role.id,
        await permissionIdsForNames(this.deps.roles, input.permissions),
      );
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: role.organizationId,
      action: "roles.updated",
      resourceType: "role",
      resourceId: role.id,
      meta: input.meta,
    });
    const updated = await this.deps.roles.findRoleById(role.id);
    return {
      ...roleSummary(updated ?? role),
      permissions: await this.deps.roles.getRolePermissionNames(role.id),
    };
  }
}

export class DeleteRoleUseCase {
  constructor(private readonly deps: RoleDeps) {}
  async execute(id: string, actorId: string, meta: RequestMeta): Promise<void> {
    const role = await this.deps.roles.findRoleById(id);
    if (!role) throw new ResourceNotFoundException("ROLE_NOT_FOUND", "Role not found");
    await this.deps.roles.deleteRole(id);
    await this.deps.audit.record({
      actorId,
      organizationId: role.organizationId,
      action: "roles.deleted",
      resourceType: "role",
      resourceId: id,
      meta,
    });
  }
}

export class ListRolesUseCase {
  constructor(private readonly deps: Pick<RoleDeps, "roles">) {}
  async execute(organizationId?: string | null) {
    const roles = await this.deps.roles.listRoles(organizationId);
    const out = [];
    for (const role of roles)
      out.push({
        ...roleSummary(role),
        permissions: await this.deps.roles.getRolePermissionNames(role.id),
      });
    return out;
  }
}

export class ListPermissionsUseCase {
  constructor(private readonly deps: Pick<RoleDeps, "roles">) {}
  async execute() {
    return (await this.deps.roles.listPermissions()).map(permissionSummary);
  }
}

export class SetRolePermissionsUseCase {
  constructor(private readonly deps: RoleDeps) {}
  async execute(roleId: string, permissionNames: string[], actorId: string, meta: RequestMeta) {
    const role = await this.deps.roles.findRoleById(roleId);
    if (!role) throw new ResourceNotFoundException("ROLE_NOT_FOUND", "Role not found");
    await this.deps.roles.setRolePermissions(
      roleId,
      await permissionIdsForNames(this.deps.roles, permissionNames),
    );
    await this.deps.audit.record({
      actorId,
      organizationId: role.organizationId,
      action: "roles.permissions_updated",
      resourceType: "role",
      resourceId: roleId,
      meta,
      metadata: { permissions: permissionNames },
    });
    return { roleId, permissions: permissionNames };
  }
}

export class AssignUserRolesUseCase {
  constructor(private readonly deps: RoleDeps) {}
  async execute(input: {
    userId: string;
    roleIds: string[];
    organizationId: string | null;
    actorId: string;
    meta: RequestMeta;
  }) {
    const user = await this.deps.users.findById(input.userId);
    if (!user) throw userNotFound(input.userId);
    for (const roleId of input.roleIds) {
      const role = await this.deps.roles.findRoleById(roleId);
      if (!role) throw new ResourceNotFoundException("ROLE_NOT_FOUND", `Role ${roleId} not found`);
      if (
        input.organizationId
          ? role.organizationId !== input.organizationId
          : role.organizationId !== null
      ) {
        throw new ValidationException("Request validation failed", [
          { field: "roleIds", message: "Role does not belong to the target scope" },
        ]);
      }
    }
    const current = await this.deps.roles.listRoleIdsForUser(input.userId, input.organizationId);
    for (const roleId of current)
      if (!input.roleIds.includes(roleId))
        await this.deps.roles.removeUserRole(input.userId, roleId, input.organizationId);
    for (const roleId of input.roleIds)
      await this.deps.roles.assignUserRole(input.userId, roleId, input.organizationId);
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: input.organizationId,
      action: "users.roles_assigned",
      resourceType: "user",
      resourceId: input.userId,
      meta: input.meta,
      metadata: { roleIds: input.roleIds },
    });
    return { userId: input.userId, organizationId: input.organizationId, roleIds: input.roleIds };
  }
}
