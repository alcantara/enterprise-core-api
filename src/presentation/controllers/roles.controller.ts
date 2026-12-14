import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { requestMeta, requireUserId } from "@/presentation/middlewares/request-meta.js";
import {
  assignRolesSchema,
  createRoleSchema,
  setPermissionsSchema,
  updateRoleSchema,
} from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

function param(request: FastifyRequest, key: string): string {
  return ((request.params ?? {}) as Record<string, string>)[key] ?? "";
}

export class RolesController {
  constructor(private readonly services: ApplicationServices) {}

  listRoles = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query ?? {}) as Record<string, unknown>;
    const orgId = typeof query["organizationId"] === "string" ? query["organizationId"] : undefined;
    const roles =
      orgId === undefined
        ? await this.services.listRoles.execute()
        : await this.services.listRoles.execute(orgId);
    return reply.status(200).send({ items: roles });
  };

  createRole = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(createRoleSchema, request.body);
    const role = await this.services.createRole.execute({
      organizationId: input.organizationId ?? null,
      name: input.name,
      description: input.description ?? null,
      permissions: input.permissions,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(201).send(role);
  };

  updateRole = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(updateRoleSchema, request.body);
    const role = await this.services.updateRole.execute({
      id: param(request, "id"),
      name: input.name,
      description: input.description,
      permissions: input.permissions,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(200).send(role);
  };

  deleteRole = async (request: FastifyRequest, reply: FastifyReply) => {
    await this.services.deleteRole.execute(
      param(request, "id"),
      requireUserId(request),
      requestMeta(request),
    );
    return reply.status(204).send();
  };

  listPermissions = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({ items: await this.services.listPermissions.execute() });
  };

  setPermissions = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(setPermissionsSchema, request.body);
    const result = await this.services.setRolePermissions.execute(
      param(request, "id"),
      input.permissions,
      requireUserId(request),
      requestMeta(request),
    );
    return reply.status(200).send(result);
  };

  assignUserRoles = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(assignRolesSchema, request.body);
    const result = await this.services.assignUserRoles.execute({
      userId: param(request, "id"),
      roleIds: input.roleIds,
      organizationId: input.organizationId ?? null,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(200).send(result);
  };
}
