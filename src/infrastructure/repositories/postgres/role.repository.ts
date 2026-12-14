import { and, eq, isNull, or } from "drizzle-orm";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type PermissionRow,
  permissions,
  type RoleRow,
  rolePermissions,
  roles,
  userRoles,
} from "@/infrastructure/database/schema/postgres/rbac.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRole(row: RoleRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
function toPermission(row: PermissionRow) {
  return { id: row.id, name: row.name, description: row.description };
}

export class DrizzleRoleRepository implements RoleRepository {
  constructor(private readonly db: PostgresDatabase) {}

  async findRoleById(id: string) {
    const rows = await this.db.select().from(roles).where(eq(roles.id, id)).limit(1);
    return rows[0] ? toRole(rows[0]) : null;
  }
  async findRoleByName(name: string, organizationId: string | null) {
    const cond = organizationId
      ? and(eq(roles.name, name), eq(roles.organizationId, organizationId))
      : and(eq(roles.name, name), isNull(roles.organizationId));
    const rows = await this.db.select().from(roles).where(cond).limit(1);
    return rows[0] ? toRole(rows[0]) : null;
  }
  async createRole(input: {
    organizationId: string | null;
    name: string;
    description: string | null;
  }) {
    const now = new Date();
    const rows = await this.db
      .insert(roles)
      .values({
        id: newId(),
        organizationId: input.organizationId,
        name: input.name,
        description: input.description,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toRole(rows[0] as RoleRow);
  }
  async updateRole(id: string, input: { name: string; description: string | null }): Promise<void> {
    await this.db
      .update(roles)
      .set({ name: input.name, description: input.description, updatedAt: new Date() })
      .where(eq(roles.id, id));
  }
  async deleteRole(id: string): Promise<void> {
    await this.db.delete(roles).where(eq(roles.id, id));
  }
  async listRoles(organizationId?: string | null) {
    const rows =
      organizationId === undefined
        ? await this.db.select().from(roles).orderBy(roles.name)
        : organizationId === null
          ? await this.db
              .select()
              .from(roles)
              .where(isNull(roles.organizationId))
              .orderBy(roles.name)
          : await this.db
              .select()
              .from(roles)
              .where(eq(roles.organizationId, organizationId))
              .orderBy(roles.name);
    return rows.map(toRole);
  }
  async listPermissions() {
    const rows = await this.db.select().from(permissions).orderBy(permissions.name);
    return rows.map(toPermission);
  }
  async findPermissionByName(name: string) {
    const rows = await this.db
      .select()
      .from(permissions)
      .where(eq(permissions.name, name))
      .limit(1);
    return rows[0] ? toPermission(rows[0]) : null;
  }
  async findPermissionById(id: string) {
    const rows = await this.db.select().from(permissions).where(eq(permissions.id, id)).limit(1);
    return rows[0] ? toPermission(rows[0]) : null;
  }
  async createPermission(name: string, description: string | null) {
    const rows = await this.db
      .insert(permissions)
      .values({ id: newId(), name, description })
      .returning();
    return toPermission(rows[0] as PermissionRow);
  }
  async setRolePermissions(roleId: string, permissionIds: readonly string[]): Promise<void> {
    await this.db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    const unique = [...new Set(permissionIds)];
    if (unique.length) {
      await this.db
        .insert(rolePermissions)
        .values(unique.map((permissionId) => ({ id: newId(), roleId, permissionId })));
    }
  }
  async getRolePermissionNames(roleId: string): Promise<string[]> {
    const rows = await this.db
      .select({ name: permissions.name })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, roleId));
    return rows.map((r) => r.name);
  }
  async assignUserRole(
    userId: string,
    roleId: string,
    organizationId: string | null,
  ): Promise<void> {
    const existing = await this.listRoleIdsForUser(userId, organizationId);
    if (existing.includes(roleId)) return;
    await this.db.insert(userRoles).values({ id: newId(), userId, roleId, organizationId });
  }
  async removeUserRole(
    userId: string,
    roleId: string,
    organizationId: string | null,
  ): Promise<void> {
    const cond = organizationId
      ? and(
          eq(userRoles.userId, userId),
          eq(userRoles.roleId, roleId),
          eq(userRoles.organizationId, organizationId),
        )
      : and(
          eq(userRoles.userId, userId),
          eq(userRoles.roleId, roleId),
          isNull(userRoles.organizationId),
        );
    await this.db.delete(userRoles).where(cond);
  }
  async listRoleIdsForUser(userId: string, organizationId: string | null): Promise<string[]> {
    const cond = organizationId
      ? and(eq(userRoles.userId, userId), eq(userRoles.organizationId, organizationId))
      : and(eq(userRoles.userId, userId), isNull(userRoles.organizationId));
    const rows = await this.db.select({ roleId: userRoles.roleId }).from(userRoles).where(cond);
    return rows.map((r) => r.roleId);
  }
  async resolvePermissionNames(userId: string, organizationId: string | null): Promise<string[]> {
    const scopeCond = organizationId
      ? or(eq(userRoles.organizationId, organizationId), isNull(userRoles.organizationId))
      : isNull(userRoles.organizationId);
    const rows = await this.db
      .select({ name: permissions.name })
      .from(userRoles)
      .innerJoin(rolePermissions, eq(userRoles.roleId, rolePermissions.roleId))
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(and(eq(userRoles.userId, userId), scopeCond));
    return [...new Set(rows.map((r) => r.name))];
  }
}
