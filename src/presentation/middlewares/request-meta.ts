import type { FastifyRequest } from "fastify";
import type { RequestMeta } from "@/application/dto/dtos.js";

export function requestMeta(request: FastifyRequest): RequestMeta {
  const ua = request.headers["user-agent"];
  return {
    ipAddress: request.ip,
    ...(typeof ua === "string" ? { userAgent: ua } : {}),
    correlationId: request.id,
  };
}
export function requireAuth(request: FastifyRequest) {
  const auth = request.auth;
  if (!auth) throw new Error("Authentication required");
  return auth;
}

import { AuthorizationException } from "@/shared/errors/app-error.js";
export function requireUserId(request: FastifyRequest): string {
  const auth = request.auth;
  if (!auth || auth.actorType !== "user" || !auth.userId) {
    throw new AuthorizationException("User authentication required");
  }
  return auth.userId;
}
export function authMetaUserId(request: FastifyRequest): string | null {
  return request.auth?.userId ?? null;
}
