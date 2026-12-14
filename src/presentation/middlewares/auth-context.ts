import type { FastifyRequest } from "fastify";

export interface AuthPrincipal {
  actorType: "user" | "apiKey";
  userId: string | null;
  apiKeyId: string | null;
  sessionId: string | null;
  organizationId: string | null;
  permissions: string[];
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthPrincipal;
  }
}

export function organizationIdFromRequest(request: FastifyRequest): string | null {
  const template = request.routeOptions?.url ?? "";
  if (!template.includes("/organizations/") && !template.includes("/api-keys")) return null;
  const params = (request.params ?? {}) as Record<string, unknown>;
  if (template.includes("/organizations/")) {
    const fromParams = params["organizationId"] ?? params["id"];
    if (typeof fromParams === "string" && fromParams.length) return fromParams;
  }
  const header = request.headers["x-organization-id"];
  const headerValue = Array.isArray(header) ? header[0] : header;
  return headerValue && headerValue.length ? headerValue : null;
}
