import type { PermissionRecord, RoleRecord } from "@/domain/entities/records.js";

export interface RoleRepository {
  findRoleById(id: string): Promise<RoleRecord | null>;
  findRoleByName(name: string, organizationId: string | null): Promise<RoleRecord | null>;
  createRole(input: {
    organizationId: string | null;
    name: string;
    description: string | null;
  }): Promise<RoleRecord>;
  updateRole(id: string, input: { name: string; description: string | null }): Promise<void>;
  deleteRole(id: string): Promise<void>;
  listRoles(organizationId?: string | null): Promise<RoleRecord[]>;
  listPermissions(): Promise<PermissionRecord[]>;
  findPermissionByName(name: string): Promise<PermissionRecord | null>;
  findPermissionById(id: string): Promise<PermissionRecord | null>;
  createPermission(name: string, description: string | null): Promise<PermissionRecord>;
  setRolePermissions(roleId: string, permissionIds: readonly string[]): Promise<void>;
  getRolePermissionNames(roleId: string): Promise<string[]>;
  assignUserRole(userId: string, roleId: string, organizationId: string | null): Promise<void>;
  removeUserRole(userId: string, roleId: string, organizationId: string | null): Promise<void>;
  listRoleIdsForUser(userId: string, organizationId: string | null): Promise<string[]>;
  resolvePermissionNames(userId: string, organizationId: string | null): Promise<string[]>;
}
