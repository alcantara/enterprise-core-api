import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { requestMeta, requireUserId } from "@/presentation/middlewares/request-meta.js";
import {
  acceptInvitationSchema,
  createOrganizationSchema,
  inviteSchema,
  updateOrganizationSchema,
} from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

function param(request: FastifyRequest, key: string): string {
  return ((request.params ?? {}) as Record<string, string>)[key] ?? "";
}

export class OrganizationsController {
  constructor(private readonly services: ApplicationServices) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(createOrganizationSchema, request.body);
    const org = await this.services.createOrganization.execute({
      name: input.name,
      creatorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(201).send(org);
  };

  listMine = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply
      .status(200)
      .send({ items: await this.services.listOrganizations.execute(requireUserId(request)) });
  };

  get = async (request: FastifyRequest, reply: FastifyReply) => {
    const orgId = param(request, "organizationId") || param(request, "id");
    const userId = request.auth?.actorType === "user" ? (request.auth.userId ?? null) : null;
    return reply.status(200).send(await this.services.getOrganization.execute(orgId, userId));
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(updateOrganizationSchema, request.body);
    const orgId = param(request, "organizationId") || param(request, "id");
    const org = await this.services.updateOrganization.execute({
      orgId,
      userId: requireUserId(request),
      name: input.name,
      status: input.status,
      meta: requestMeta(request),
    });
    return reply.status(200).send(org);
  };

  listMembers = async (request: FastifyRequest, reply: FastifyReply) => {
    const orgId = param(request, "organizationId") || param(request, "id");
    return reply
      .status(200)
      .send({ items: await this.services.listMembers.execute(orgId, requireUserId(request)) });
  };

  invite = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(inviteSchema, request.body);
    const orgId = param(request, "organizationId") || param(request, "id");
    const invitation = await this.services.inviteMember.execute({
      orgId,
      email: input.email,
      roleId: input.roleId ?? null,
      inviterId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(201).send(invitation);
  };

  acceptInvitation = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(acceptInvitationSchema, request.body);
    const org = await this.services.acceptInvitation.execute(
      input.token,
      requireUserId(request),
      requestMeta(request),
    );
    return reply.status(200).send(org);
  };

  removeMember = async (request: FastifyRequest, reply: FastifyReply) => {
    const orgId = param(request, "organizationId") || param(request, "id");
    await this.services.removeMember.execute({
      orgId,
      targetUserId: param(request, "userId"),
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(204).send();
  };
}
