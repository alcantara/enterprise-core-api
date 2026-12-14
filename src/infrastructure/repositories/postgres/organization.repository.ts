import { and, asc, eq, isNull } from "drizzle-orm";
import type { OrganizationRepository } from "@/application/interfaces/organization-repository.js";
import { Organization } from "@/domain/entities/organization.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type OrganizationInvitationRow,
  type OrganizationMemberRow,
  type OrganizationRow,
  organizationInvitations,
  organizationMembers,
  organizations,
} from "@/infrastructure/database/schema/postgres/organizations.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toOrg(row: OrganizationRow): Organization {
  return Organization.reconstitute({
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
function toMember(row: OrganizationMemberRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    userId: row.userId,
    removedAt: row.removedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
function toInvitation(row: OrganizationInvitationRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    email: row.email,
    roleId: row.roleId,
    tokenHash: row.tokenHash,
    status: row.status,
    expiresAt: row.expiresAt,
    invitedById: row.invitedById,
    acceptedAt: row.acceptedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async insert(org: Organization): Promise<void> {
    await this.db.insert(organizations).values({
      id: org.id,
      name: org.name,
      slug: org.slug,
      status: org.status,
      createdById: org.createdById,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    });
  }
  async findById(id: string) {
    const rows = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);
    return rows[0] ? toOrg(rows[0]) : null;
  }
  async findBySlug(slug: string) {
    const rows = await this.db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug))
      .limit(1);
    return rows[0] ? toOrg(rows[0]) : null;
  }
  async update(org: Organization): Promise<void> {
    await this.db
      .update(organizations)
      .set({ name: org.name, status: org.status, updatedAt: new Date() })
      .where(eq(organizations.id, org.id));
  }
  async listForUser(userId: string) {
    const rows = await this.db
      .select({ org: organizations })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
      .where(and(eq(organizationMembers.userId, userId), isNull(organizationMembers.removedAt)))
      .orderBy(asc(organizations.createdAt));
    return rows.map((r) => toOrg(r.org));
  }
  async addMember(organizationId: string, userId: string) {
    const existing = await this.findMember(organizationId, userId);
    if (existing) {
      await this.db
        .update(organizationMembers)
        .set({ removedAt: null, updatedAt: new Date() })
        .where(eq(organizationMembers.id, existing.id));
      return { ...existing, removedAt: null };
    }
    const now = new Date();
    const rows = await this.db
      .insert(organizationMembers)
      .values({ id: newId(), organizationId, userId, createdAt: now, updatedAt: now })
      .returning();
    return toMember(rows[0] as OrganizationMemberRow);
  }
  async findMember(organizationId: string, userId: string) {
    const rows = await this.db
      .select()
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, userId),
        ),
      )
      .limit(1);
    return rows[0] ? toMember(rows[0]) : null;
  }
  async listMembers(organizationId: string) {
    const rows = await this.db
      .select()
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          isNull(organizationMembers.removedAt),
        ),
      )
      .orderBy(asc(organizationMembers.createdAt));
    return rows.map(toMember);
  }
  async removeMember(organizationId: string, userId: string, at: Date): Promise<void> {
    await this.db
      .update(organizationMembers)
      .set({ removedAt: at, updatedAt: at })
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, userId),
        ),
      );
  }
  async createInvitation(input: {
    organizationId: string;
    email: string;
    roleId: string | null;
    tokenHash: string;
    expiresAt: Date;
    invitedById: string | null;
  }) {
    const rows = await this.db
      .insert(organizationInvitations)
      .values({
        id: newId(),
        organizationId: input.organizationId,
        email: input.email,
        roleId: input.roleId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        invitedById: input.invitedById,
      })
      .returning();
    return toInvitation(rows[0] as OrganizationInvitationRow);
  }
  async findInvitationByTokenHash(hash: string) {
    const rows = await this.db
      .select()
      .from(organizationInvitations)
      .where(eq(organizationInvitations.tokenHash, hash))
      .limit(1);
    return rows[0] ? toInvitation(rows[0]) : null;
  }
  async findInvitationById(id: string) {
    const rows = await this.db
      .select()
      .from(organizationInvitations)
      .where(eq(organizationInvitations.id, id))
      .limit(1);
    return rows[0] ? toInvitation(rows[0]) : null;
  }
  async findPendingInvitation(organizationId: string, email: string) {
    const rows = await this.db
      .select()
      .from(organizationInvitations)
      .where(
        and(
          eq(organizationInvitations.organizationId, organizationId),
          eq(organizationInvitations.email, email),
          eq(organizationInvitations.status, "PENDING"),
        ),
      )
      .limit(1);
    return rows[0] ? toInvitation(rows[0]) : null;
  }
  async updateInvitation(
    id: string,
    patch: { status?: string; acceptedAt?: Date | null },
  ): Promise<void> {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.status !== undefined) set["status"] = patch.status;
    if (patch.acceptedAt !== undefined) set["acceptedAt"] = patch.acceptedAt;
    await this.db
      .update(organizationInvitations)
      .set(set)
      .where(eq(organizationInvitations.id, id));
  }
}
