import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { requestMeta, requireUserId } from "@/presentation/middlewares/request-meta.js";
import {
  createUserSchema,
  paginationQuerySchema,
  updateProfileSchema,
  updateUserSchema,
} from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

function idParam(request: FastifyRequest): string {
  const params = request.params as Record<string, string>;
  return params["id"] ?? "";
}
function pageQuery(request: FastifyRequest) {
  const q = parseWith(paginationQuerySchema, request.query ?? {});
  return { page: q.page ?? 1, limit: q.limit ?? 20, status: q.status, search: q.search };
}

export class UsersController {
  constructor(private readonly services: ApplicationServices) {}

  me = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await this.services.getUser.execute(requireUserId(request));
    return reply.status(200).send(user);
  };

  updateMe = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(updateProfileSchema, request.body);
    const user = await this.services.updateProfile.execute({
      userId: requireUserId(request),
      displayName: input.displayName,
      meta: requestMeta(request),
    });
    return reply.status(200).send(user);
  };

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(createUserSchema, request.body);
    const user = await this.services.createUser.execute({
      ...input,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(201).send(user);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const result = await this.services.listUsers.execute(pageQuery(request));
    return reply.status(200).send(result);
  };

  get = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send(await this.services.getUser.execute(idParam(request)));
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(updateUserSchema, request.body);
    const user = await this.services.updateUser.execute({
      id: idParam(request),
      displayName: input.displayName,
      email: input.email,
      status: input.status,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(200).send(user);
  };

  deactivate = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await this.services.deactivateUser.execute(
      idParam(request),
      requireUserId(request),
      requestMeta(request),
    );
    return reply.status(200).send(user);
  };

  reactivate = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await this.services.reactivateUser.execute(
      idParam(request),
      requireUserId(request),
      requestMeta(request),
    );
    return reply.status(200).send(user);
  };
}
