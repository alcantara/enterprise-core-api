import type { Organization } from "@/domain/entities/organization.js";
import type {
  OrganizationInvitationRecord,
  OrganizationMemberRecord,
} from "@/domain/entities/records.js";

export interface OrganizationRepository {
  insert(org: Organization): Promise<void>;
  findById(id: string): Promise<Organization | null>;
  findBySlug(slug: string): Promise<Organization | null>;
  update(org: Organization): Promise<void>;
  listForUser(userId: string): Promise<Organization[]>;
  addMember(organizationId: string, userId: string): Promise<OrganizationMemberRecord>;
  findMember(organizationId: string, userId: string): Promise<OrganizationMemberRecord | null>;
  listMembers(organizationId: string): Promise<OrganizationMemberRecord[]>;
  removeMember(organizationId: string, userId: string, at: Date): Promise<void>;
  createInvitation(input: {
    organizationId: string;
    email: string;
    roleId: string | null;
    tokenHash: string;
    expiresAt: Date;
    invitedById: string | null;
  }): Promise<OrganizationInvitationRecord>;
  findInvitationByTokenHash(hash: string): Promise<OrganizationInvitationRecord | null>;
  findInvitationById(id: string): Promise<OrganizationInvitationRecord | null>;
  findPendingInvitation(
    organizationId: string,
    email: string,
  ): Promise<OrganizationInvitationRecord | null>;
  updateInvitation(id: string, patch: { status?: string; acceptedAt?: Date | null }): Promise<void>;
}
