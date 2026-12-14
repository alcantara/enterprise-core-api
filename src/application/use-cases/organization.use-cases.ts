import type { RequestMeta } from "@/application/dto/dtos.js";
import { toUserSummary } from "@/application/dto/dtos.js";
import type { OrganizationRepository } from "@/application/interfaces/organization-repository.js";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import { ORG_ROLES } from "@/application/policies/permission-catalog.js";
import type { AuditService } from "@/application/services/audit.service.js";
import type { NotificationService } from "@/application/services/notification.service.js";
import { Organization } from "@/domain/entities/organization.js";
import { InvalidTokenException } from "@/domain/exceptions/auth.exceptions.js";
import { Email } from "@/domain/value-objects/email.js";
import { ConflictException, ResourceNotFoundException } from "@/shared/errors/app-error.js";
import { generateOpaqueToken, hashOpaqueToken, newId } from "@/shared/utils/crypto-token.js";

export function orgSummary(org: Organization) {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    status: org.status,
    createdById: org.createdById,
    createdAt: org.createdAt,
    updatedAt: org.updatedAt,
  };
}
export function orgNotFound(): ResourceNotFoundException {
  return new ResourceNotFoundException("ORGANIZATION_NOT_FOUND", "Organization not found");
}

export interface OrganizationDeps {
  readonly organizations: OrganizationRepository;
  readonly users: UserRepository;
  readonly roles: RoleRepository;
  readonly notifications: NotificationService;
  readonly audit: AuditService;
}

async function requireMembership(deps: OrganizationDeps, orgId: string, userId: string) {
  const member = await deps.organizations.findMember(orgId, userId);
  if (!member || member.removedAt) throw orgNotFound();
  return member;
}

export class CreateOrganizationUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(input: { name: string; creatorId: string; meta: RequestMeta }) {
    const org = Organization.create({
      id: newId(),
      name: input.name,
      createdById: input.creatorId,
    });
    if (await this.deps.organizations.findBySlug(org.slug))
      throw new ConflictException("SLUG_TAKEN", "Organization slug already exists");
    await this.deps.organizations.insert(org);
    await this.deps.organizations.addMember(org.id, input.creatorId);
    for (const [roleName, permissionNames] of Object.entries(ORG_ROLES)) {
      const role = await this.deps.roles.createRole({
        organizationId: org.id,
        name: roleName,
        description: null,
      });
      const ids: string[] = [];
      for (const name of permissionNames) {
        const permission = await this.deps.roles.findPermissionByName(name);
        if (permission) ids.push(permission.id);
      }
      if (ids.length) await this.deps.roles.setRolePermissions(role.id, ids);
      if (roleName === "Organization Admin")
        await this.deps.roles.assignUserRole(input.creatorId, role.id, org.id);
    }
    await this.deps.audit.record({
      actorId: input.creatorId,
      organizationId: org.id,
      action: "organizations.created",
      resourceType: "organization",
      resourceId: org.id,
      meta: input.meta,
    });
    return orgSummary(org);
  }
}

export class ListOrganizationsUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(userId: string) {
    return (await this.deps.organizations.listForUser(userId)).map(orgSummary);
  }
}

export class GetOrganizationUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(orgId: string, userId: string | null) {
    if (userId) await requireMembership(this.deps, orgId, userId);
    const org = await this.deps.organizations.findById(orgId);
    if (!org) throw orgNotFound();
    return orgSummary(org);
  }
}

export class UpdateOrganizationUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(input: {
    orgId: string;
    userId: string;
    name?: string | undefined;
    status?: "ACTIVE" | "SUSPENDED" | "DEACTIVATED" | undefined;
    meta: RequestMeta;
  }) {
    await requireMembership(this.deps, input.orgId, input.userId);
    const org = await this.deps.organizations.findById(input.orgId);
    if (!org) throw orgNotFound();
    if (input.name !== undefined) org.rename(input.name);
    if (input.status === "SUSPENDED") org.suspend();
    else if (input.status === "ACTIVE") org.activate();
    else if (input.status === "DEACTIVATED") org.deactivate();
    await this.deps.organizations.update(org);
    await this.deps.audit.record({
      actorId: input.userId,
      organizationId: org.id,
      action: "organizations.updated",
      resourceType: "organization",
      resourceId: org.id,
      meta: input.meta,
    });
    return orgSummary(org);
  }
}

export class InviteMemberUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(input: {
    orgId: string;
    email: string;
    roleId?: string | null;
    inviterId: string;
    meta: RequestMeta;
  }) {
    await requireMembership(this.deps, input.orgId, input.inviterId);
    const email = Email.create(input.email).value;
    const org = await this.deps.organizations.findById(input.orgId);
    if (!org) throw orgNotFound();
    const existingUser = await this.deps.users.findByEmail(email);
    if (existingUser) {
      const member = await this.deps.organizations.findMember(org.id, existingUser.id);
      if (member && !member.removedAt)
        throw new ConflictException(
          "ALREADY_MEMBER",
          "User is already a member of this organization",
        );
    }
    const pending = await this.deps.organizations.findPendingInvitation(org.id, email);
    if (pending)
      throw new ConflictException(
        "INVITATION_PENDING",
        "An invitation is already pending for this email",
      );
    if (input.roleId) {
      const role = await this.deps.roles.findRoleById(input.roleId);
      if (!role || role.organizationId !== org.id)
        throw new ResourceNotFoundException("ROLE_NOT_FOUND", "Organization role not found");
    }
    const raw = generateOpaqueToken(32);
    const invitation = await this.deps.organizations.createInvitation({
      organizationId: org.id,
      email,
      roleId: input.roleId ?? null,
      tokenHash: hashOpaqueToken(raw),
      expiresAt: new Date(Date.now() + 7 * 86400000),
      invitedById: input.inviterId,
    });
    await this.deps.notifications.notify({
      userId: existingUser?.id ?? null,
      organizationId: org.id,
      recipientEmail: email,
      type: "ORGANIZATION_INVITATION",
      title: `Invitation to join ${org.name}`,
      body: `You were invited to join ${org.name}. Accept by submitting this token: ${raw} (POST /api/v1/organizations/invitations/accept)`,
      metadata: { token: raw, invitationId: invitation.id },
    });
    await this.deps.audit.record({
      actorId: input.inviterId,
      organizationId: org.id,
      action: "organizations.invitation_created",
      resourceType: "organization_invitation",
      resourceId: invitation.id,
      meta: input.meta,
      metadata: { email },
    });
    return {
      id: invitation.id,
      organizationId: org.id,
      email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
    };
  }
}

export class AcceptInvitationUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(token: string, userId: string, meta: RequestMeta) {
    const invitation = await this.deps.organizations.findInvitationByTokenHash(
      hashOpaqueToken(token),
    );
    if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
      throw new InvalidTokenException("INVITATION_INVALID", "Invitation is invalid or expired");
    }
    const user = await this.deps.users.findById(userId);
    if (!user)
      throw new InvalidTokenException("INVITATION_INVALID", "Invitation is invalid or expired");
    if (!user.email.equals(Email.create(invitation.email))) {
      throw new ConflictException(
        "INVITATION_EMAIL_MISMATCH",
        "Invitation was issued for a different email address",
      );
    }
    await this.deps.organizations.addMember(invitation.organizationId, userId);
    let roleId = invitation.roleId;
    if (!roleId) {
      const memberRole = await this.deps.roles.findRoleByName(
        "Organization Member",
        invitation.organizationId,
      );
      roleId = memberRole?.id ?? null;
    }
    if (roleId) await this.deps.roles.assignUserRole(userId, roleId, invitation.organizationId);
    await this.deps.organizations.updateInvitation(invitation.id, {
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });
    await this.deps.audit.record({
      actorId: userId,
      organizationId: invitation.organizationId,
      action: "organizations.invitation_accepted",
      resourceType: "organization",
      resourceId: invitation.organizationId,
      meta,
    });
    const org = await this.deps.organizations.findById(invitation.organizationId);
    return org ? orgSummary(org) : { id: invitation.organizationId };
  }
}

export class RemoveMemberUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(input: {
    orgId: string;
    targetUserId: string;
    actorId: string;
    meta: RequestMeta;
  }): Promise<void> {
    await requireMembership(this.deps, input.orgId, input.actorId);
    if (input.targetUserId === input.actorId)
      throw new ConflictException(
        "CANNOT_REMOVE_SELF",
        "You cannot remove yourself via this endpoint",
      );
    const target = await this.deps.organizations.findMember(input.orgId, input.targetUserId);
    if (!target || target.removedAt)
      throw new ResourceNotFoundException("MEMBER_NOT_FOUND", "Member not found");
    await this.deps.organizations.removeMember(input.orgId, input.targetUserId, new Date());
    const roleIds = await this.deps.roles.listRoleIdsForUser(input.targetUserId, input.orgId);
    for (const roleId of roleIds)
      await this.deps.roles.removeUserRole(input.targetUserId, roleId, input.orgId);
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: input.orgId,
      action: "organizations.member_removed",
      resourceType: "user",
      resourceId: input.targetUserId,
      meta: input.meta,
    });
  }
}

export class ListMembersUseCase {
  constructor(private readonly deps: OrganizationDeps) {}
  async execute(orgId: string, userId: string | null) {
    if (userId) await requireMembership(this.deps, orgId, userId);
    const members = await this.deps.organizations.listMembers(orgId);
    const out = [];
    for (const member of members) {
      const user = await this.deps.users.findById(member.userId);
      out.push({
        memberId: member.id,
        user: user ? toUserSummary(user) : { id: member.userId },
        roleIds: await this.deps.roles.listRoleIdsForUser(member.userId, orgId),
        joinedAt: member.createdAt,
      });
    }
    return out;
  }
}
