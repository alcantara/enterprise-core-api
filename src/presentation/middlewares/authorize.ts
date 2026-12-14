import type { FastifyRequest } from "fastify";
import type { OrganizationRepository } from "@/application/interfaces/organization-repository.js";
import type { AuthorizationService } from "@/application/services/authorization.service.js";
import { organizationIdFromRequest } from "@/presentation/middlewares/auth-context.js";
import {
  AuthenticationException,
  AuthorizationException,
  ResourceNotFoundException,
} from "@/shared/errors/app-error.js";

export interface AuthorizeDeps {
  readonly authorization: AuthorizationService;
  readonly organizations?: OrganizationRepository;
}

export function requirePermission(permission: string, deps: AuthorizeDeps) {
  return async function authorize(request: FastifyRequest): Promise<void> {
    const auth = request.auth;
    if (!auth) throw new AuthenticationException("Authentication required");
    const orgId = organizationIdFromRequest(request);
    if (auth.actorType === "apiKey") {
      if (orgId && auth.organizationId && auth.organizationId !== orgId) {
        throw new ResourceNotFoundException("ORGANIZATION_NOT_FOUND", "Organization not found");
      }
      if (!auth.permissions.includes(permission))
        throw new AuthorizationException(`Missing permission: ${permission}`);
      if (orgId) auth.organizationId = orgId;
      return;
    }
    if (!auth.userId) throw new AuthenticationException("Authentication required");
    if (orgId && deps.organizations) {
      const member = await deps.organizations.findMember(orgId, auth.userId);
      if (!member || member.removedAt)
        throw new ResourceNotFoundException("ORGANIZATION_NOT_FOUND", "Organization not found");
    }
    const granted = await deps.authorization.requirePermissions(auth.userId, orgId, [permission]);
    auth.permissions = granted;
    auth.organizationId = orgId;
  };
}

export function requireAuthenticated(request: FastifyRequest): void {
  if (!request.auth) throw new AuthenticationException("Authentication required");
}
