import type { FastifyRequest } from "fastify";
import type { AccessTokenService } from "@/application/interfaces/access-token-service.js";
import type { ApiKeyRepository } from "@/application/interfaces/api-key-repository.js";
import type { SessionRepository } from "@/application/interfaces/session-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import {
  AccountDisabledException,
  InvalidTokenException,
} from "@/domain/exceptions/auth.exceptions.js";
import { hashApiKey, isApiKeyFormat } from "@/infrastructure/cryptography/api-key.js";
import { AuthenticationException } from "@/shared/errors/app-error.js";

export interface AuthenticateDeps {
  readonly accessTokens: AccessTokenService;
  readonly users: UserRepository;
  readonly sessions: SessionRepository;
  readonly apiKeys: ApiKeyRepository;
}

function bearerToken(request: FastifyRequest): string {
  const header = request.headers.authorization;
  if (!header || !header.startsWith("Bearer "))
    throw new AuthenticationException("Missing bearer token");
  return header.slice("Bearer ".length).trim();
}

export function createAuthenticateMiddleware(deps: AuthenticateDeps) {
  return async function authenticate(request: FastifyRequest): Promise<void> {
    const apiKeyHeader = request.headers["x-api-key"];
    const apiKeyValue = Array.isArray(apiKeyHeader) ? apiKeyHeader[0] : apiKeyHeader;
    if (apiKeyValue) {
      if (!isApiKeyFormat(apiKeyValue))
        throw new InvalidTokenException("API_KEY_INVALID", "Invalid API key");
      const record = await deps.apiKeys.findByHash(hashApiKey(apiKeyValue));
      if (
        !record ||
        record.status !== "ACTIVE" ||
        (record.expiresAt && record.expiresAt <= new Date())
      ) {
        throw new InvalidTokenException("API_KEY_INVALID", "Invalid API key");
      }
      await deps.apiKeys.touchLastUsed(record.id, new Date());
      request.auth = {
        actorType: "apiKey",
        userId: null,
        apiKeyId: record.id,
        sessionId: null,
        organizationId: record.organizationId,
        permissions: [...record.scopes],
      };
      return;
    }
    const token = bearerToken(request);
    const claims = await deps.accessTokens.verify(token);
    const session = await deps.sessions.findById(claims.sessionId);
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.userId !== claims.userId
    ) {
      throw new InvalidTokenException("SESSION_INVALID", "Session is no longer valid");
    }
    const user = await deps.users.findById(claims.userId);
    if (!user) throw new InvalidTokenException("SESSION_INVALID", "Session is no longer valid");
    if (user.status === "PENDING")
      throw new InvalidTokenException("EMAIL_NOT_VERIFIED", "Email address is not verified");
    if (user.status !== "ACTIVE") throw new AccountDisabledException();
    request.auth = {
      actorType: "user",
      userId: user.id,
      apiKeyId: null,
      sessionId: session.id,
      organizationId: null,
      permissions: [],
    };
  };
}
