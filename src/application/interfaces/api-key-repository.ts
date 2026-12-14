import type { ApiKeyRecord } from "@/domain/entities/records.js";

export interface ApiKeyRepository {
  insert(input: {
    organizationId: string | null;
    name: string;
    keyPrefix: string;
    keyHash: string;
    scopes: string[];
    expiresAt: Date | null;
    createdById: string | null;
  }): Promise<ApiKeyRecord>;
  findById(id: string): Promise<ApiKeyRecord | null>;
  findByHash(hash: string): Promise<ApiKeyRecord | null>;
  list(organizationId?: string | null): Promise<ApiKeyRecord[]>;
  revoke(id: string, at: Date): Promise<void>;
  rotate(id: string, keyPrefix: string, keyHash: string, expiresAt: Date | null): Promise<void>;
  touchLastUsed(id: string, at: Date): Promise<void>;
}
