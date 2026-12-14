import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { requestMeta, requireUserId } from "@/presentation/middlewares/request-meta.js";
import { createApiKeySchema, rotateApiKeySchema } from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

function param(request: FastifyRequest, key: string): string {
  return ((request.params ?? {}) as Record<string, string>)[key] ?? "";
}

export class ApiKeysController {
  constructor(private readonly services: ApplicationServices) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(createApiKeySchema, request.body);
    const routeOrgId = param(request, "organizationId");
    const result = await this.services.createApiKey.execute({
      name: input.name,
      scopes: input.scopes,
      organizationId: routeOrgId || input.organizationId || null,
      expiresAt: input.expiresAt ?? null,
      creatorId: requireUserId(request),
      creatorIsApiKey: false,
      meta: requestMeta(request),
    });
    return reply.status(201).send(result);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = request.auth;
    const routeOrgId = param(request, "organizationId");
    const query = (request.query ?? {}) as Record<string, unknown>;
    const queryOrgId =
      typeof query["organizationId"] === "string" ? query["organizationId"] : undefined;
    const organizationId = routeOrgId || queryOrgId;
    const items =
      auth?.actorType === "apiKey"
        ? await this.services.listApiKeys.execute({
            userId: null,
            apiKeyOrganizationId: auth.organizationId,
            organizationId,
          })
        : await this.services.listApiKeys.execute({
            userId: requireUserId(request),
            organizationId,
          });
    return reply.status(200).send({ items });
  };

  get = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = request.auth;
    const key = await this.services.getApiKey.execute(param(request, "id"), auth?.userId ?? null);
    return reply.status(200).send(key);
  };

  revoke = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = request.auth;
    await this.services.revokeApiKey.execute(
      param(request, "id"),
      auth?.userId ?? "",
      auth?.actorType === "apiKey",
      requestMeta(request),
    );
    return reply.status(204).send();
  };

  rotate = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(rotateApiKeySchema, request.body ?? {});
    const auth = request.auth;
    const result = await this.services.rotateApiKey.execute({
      id: param(request, "id"),
      actorId: auth?.userId ?? "",
      actorIsApiKey: auth?.actorType === "apiKey",
      expiresAt: input.expiresAt,
      meta: requestMeta(request),
    });
    return reply.status(200).send(result);
  };
}
