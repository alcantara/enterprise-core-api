import type { RequestMeta } from "@/application/dto/dtos.js";
import type { ApiKeyRepository } from "@/application/interfaces/api-key-repository.js";
import type { OrganizationRepository } from "@/application/interfaces/organization-repository.js";
import { PERMISSIONS } from "@/application/policies/permission-catalog.js";
import type { AuditService } from "@/application/services/audit.service.js";
import type { AuthorizationService } from "@/application/services/authorization.service.js";
import type { ApiKeyRecord } from "@/domain/entities/records.js";
import { generateApiKey } from "@/infrastructure/cryptography/api-key.js";
import {
  AuthorizationException,
  ConflictException,
  ResourceNotFoundException,
  ValidationException,
} from "@/shared/errors/app-error.js";

export function apiKeySummary(key: ApiKeyRecord) {
  return {
    id: key.id,
    organizationId: key.organizationId,
    name: key.name,
    keyPrefix: key.keyPrefix,
    scopes: key.scopes,
    status: key.status,
    expiresAt: key.expiresAt,
    revokedAt: key.revokedAt,
    lastUsedAt: key.lastUsedAt,
    createdById: key.createdById,
    createdAt: key.createdAt,
  };
}
function keyNotFound(): ResourceNotFoundException {
  return new ResourceNotFoundException("API_KEY_NOT_FOUND", "API key not found");
}

export interface ApiKeyDeps {
  readonly apiKeys: ApiKeyRepository;
  readonly organizations: OrganizationRepository;
  readonly authorization: AuthorizationService;
  readonly audit: AuditService;
}

async function assertTenantAccess(
  deps: ApiKeyDeps,
  userId: string,
  organizationId: string | null,
): Promise<void> {
  if (!organizationId) return;
  const member = await deps.organizations.findMember(organizationId, userId);
  if (!member || member.removedAt) throw keyNotFound();
}

async function assertScopesGranted(
  deps: ApiKeyDeps,
  userId: string,
  organizationId: string | null,
  scopes: string[],
): Promise<void> {
  const granted = await deps.authorization.resolvePermissions(userId, organizationId);
  const missing = scopes.filter((s) => !granted.includes(s));
  if (missing.length)
    throw new AuthorizationException(`Cannot grant scopes you do not hold: ${missing.join(", ")}`);
}

export class CreateApiKeyUseCase {
  constructor(private readonly deps: ApiKeyDeps) {}
  async execute(input: {
    name: string;
    scopes: string[];
    organizationId: string | null;
    expiresAt?: string | null;
    creatorId: string;
    creatorIsApiKey: boolean;
    meta: RequestMeta;
  }) {
    if (input.creatorIsApiKey) throw new AuthorizationException("API keys cannot create API keys");
    const unknown = input.scopes.filter((s) => !(PERMISSIONS as readonly string[]).includes(s));
    if (unknown.length)
      throw new ValidationException("Request validation failed", [
        { field: "scopes", message: `Unknown scopes: ${unknown.join(", ")}` },
      ]);
    await assertTenantAccess(this.deps, input.creatorId, input.organizationId);
    if (input.organizationId) {
      const org = await this.deps.organizations.findById(input.organizationId);
      if (!org) throw keyNotFound();
    }
    await assertScopesGranted(this.deps, input.creatorId, input.organizationId, input.scopes);
    const generated = generateApiKey();
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    const record = await this.deps.apiKeys.insert({
      organizationId: input.organizationId,
      name: input.name,
      keyPrefix: generated.prefix,
      keyHash: generated.hash,
      scopes: input.scopes,
      expiresAt,
      createdById: input.creatorId,
    });
    await this.deps.audit.record({
      actorId: input.creatorId,
      organizationId: input.organizationId,
      action: "api_keys.created",
      resourceType: "api_key",
      resourceId: record.id,
      meta: input.meta,
      metadata: { scopes: input.scopes },
    });
    return { ...apiKeySummary(record), secret: generated.secret };
  }
}

export class ListApiKeysUseCase {
  constructor(private readonly deps: ApiKeyDeps) {}
  async execute(input: {
    userId: string | null;
    apiKeyOrganizationId?: string | null | undefined;
    organizationId?: string | null | undefined;
  }) {
    const all = await this.deps.apiKeys.list(undefined);
    if (input.organizationId !== undefined) {
      if (input.userId) await assertTenantAccess(this.deps, input.userId, input.organizationId);
      return all.filter((k) => k.organizationId === input.organizationId).map(apiKeySummary);
    }
    if (input.userId) {
      const orgs = await this.deps.organizations.listForUser(input.userId);
      const orgIds = new Set(orgs.map((o) => o.id));
      return all
        .filter((k) => k.organizationId === null || orgIds.has(k.organizationId))
        .map(apiKeySummary);
    }
    return all
      .filter((k) => k.organizationId === (input.apiKeyOrganizationId ?? null))
      .map(apiKeySummary);
  }
}

export class GetApiKeyUseCase {
  constructor(private readonly deps: ApiKeyDeps) {}
  async execute(id: string, userId: string | null) {
    const key = await this.deps.apiKeys.findById(id);
    if (!key) throw keyNotFound();
    if (userId) await assertTenantAccess(this.deps, userId, key.organizationId);
    return apiKeySummary(key);
  }
}

export class RevokeApiKeyUseCase {
  constructor(private readonly deps: ApiKeyDeps) {}
  async execute(
    id: string,
    actorId: string,
    actorIsApiKey: boolean,
    meta: RequestMeta,
  ): Promise<void> {
    const key = await this.deps.apiKeys.findById(id);
    if (!key) throw keyNotFound();
    if (!actorIsApiKey) await assertTenantAccess(this.deps, actorId, key.organizationId);
    await this.deps.apiKeys.revoke(id, new Date());
    await this.deps.audit.record({
      actorId: actorIsApiKey ? null : actorId,
      organizationId: key.organizationId,
      action: "api_keys.revoked",
      resourceType: "api_key",
      resourceId: id,
      meta,
    });
  }
}

export class RotateApiKeyUseCase {
  constructor(private readonly deps: ApiKeyDeps) {}
  async execute(input: {
    id: string;
    actorId: string;
    actorIsApiKey: boolean;
    expiresAt?: string | null | undefined;
    meta: RequestMeta;
  }) {
    if (input.actorIsApiKey) throw new AuthorizationException("API keys cannot rotate API keys");
    const key = await this.deps.apiKeys.findById(input.id);
    if (!key) throw keyNotFound();
    await assertTenantAccess(this.deps, input.actorId, key.organizationId);
    if (key.status === "REVOKED")
      throw new ConflictException("API_KEY_REVOKED", "Revoked API keys cannot be rotated");
    const generated = generateApiKey();
    const expiresAt =
      input.expiresAt !== undefined
        ? input.expiresAt
          ? new Date(input.expiresAt)
          : null
        : key.expiresAt;
    await this.deps.apiKeys.rotate(key.id, generated.prefix, generated.hash, expiresAt);
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: key.organizationId,
      action: "api_keys.rotated",
      resourceType: "api_key",
      resourceId: key.id,
      meta: input.meta,
    });
    const updated = await this.deps.apiKeys.findById(key.id);
    return { ...(updated ? apiKeySummary(updated) : apiKeySummary(key)), secret: generated.secret };
  }
}
