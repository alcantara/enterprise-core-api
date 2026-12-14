import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { settingSummary } from "@/application/use-cases/admin.use-cases.js";
import { requestMeta, requireUserId } from "@/presentation/middlewares/request-meta.js";
import { paginationQuerySchema, upsertSettingSchema } from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

function param(request: FastifyRequest, key: string): string {
  return ((request.params ?? {}) as Record<string, string>)[key] ?? "";
}
function orgIdOf(request: FastifyRequest): string | null {
  return param(request, "organizationId") || null;
}

export class AdminController {
  constructor(private readonly services: ApplicationServices) {}

  listAuditLogs = async (request: FastifyRequest, reply: FastifyReply) => {
    const q = parseWith(paginationQuerySchema, request.query ?? {});
    const result = await this.services.listAuditLogs.execute({
      organizationId: q.organizationId,
      actorId: q.actorId,
      action: q.action,
      page: q.page ?? 1,
      limit: q.limit ?? 20,
    });
    return reply.status(200).send(result);
  };

  getAuditLog = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send(await this.services.getAuditLog.execute(param(request, "id")));
  };

  listSettings = async (request: FastifyRequest, reply: FastifyReply) => {
    const orgId = orgIdOf(request);
    const rows = await this.services.settings.list(orgId ? "ORGANIZATION" : "SYSTEM", orgId);
    return reply.status(200).send({ items: rows.map(settingSummary) });
  };

  getSetting = async (request: FastifyRequest, reply: FastifyReply) => {
    const orgId = orgIdOf(request);
    const row = await this.services.settings.get(
      orgId ? "ORGANIZATION" : "SYSTEM",
      orgId,
      param(request, "key"),
    );
    return reply
      .status(200)
      .send(row ? settingSummary(row) : { key: param(request, "key"), value: null });
  };

  upsertSetting = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(upsertSettingSchema, request.body);
    const orgId = orgIdOf(request);
    const result = await this.services.upsertSetting.execute({
      scope: orgId ? "ORGANIZATION" : "SYSTEM",
      organizationId: orgId,
      key: param(request, "key"),
      value: input.value,
      actorId: requireUserId(request),
      meta: requestMeta(request),
    });
    return reply.status(200).send(result);
  };

  evaluateFeatureFlag = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query ?? {}) as Record<string, unknown>;
    const orgId = typeof query["organizationId"] === "string" ? query["organizationId"] : null;
    const result = await this.services.evaluateFeatureFlag.execute(
      param(request, "key"),
      orgId,
      request.auth?.userId ?? null,
    );
    return reply.status(200).send(result);
  };

  listNotifications = async (request: FastifyRequest, reply: FastifyReply) => {
    const q = parseWith(paginationQuerySchema, request.query ?? {});
    const result = await this.services.listNotifications.execute(
      requireUserId(request),
      q.page ?? 1,
      q.limit ?? 20,
    );
    return reply.status(200).send(result);
  };

  markNotificationRead = async (request: FastifyRequest, reply: FastifyReply) => {
    await this.services.markNotificationRead.execute(param(request, "id"), requireUserId(request));
    return reply.status(204).send();
  };
}
