import { asc, eq, isNull } from "drizzle-orm";
import type { ApiKeyRepository } from "@/application/interfaces/api-key-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type ApiKeyRow,
  apiKeys,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: ApiKeyRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    name: row.name,
    keyPrefix: row.keyPrefix,
    keyHash: row.keyHash,
    scopes: row.scopes ?? [],
    status: row.status,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    lastUsedAt: row.lastUsedAt,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleApiKeyRepository implements ApiKeyRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async insert(input: {
    organizationId: string | null;
    name: string;
    keyPrefix: string;
    keyHash: string;
    scopes: string[];
    expiresAt: Date | null;
    createdById: string | null;
  }) {
    const now = new Date();
    const rows = await this.db
      .insert(apiKeys)
      .values({
        id: newId(),
        organizationId: input.organizationId,
        name: input.name,
        keyPrefix: input.keyPrefix,
        keyHash: input.keyHash,
        scopes: input.scopes,
        expiresAt: input.expiresAt,
        createdById: input.createdById,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toRecord(rows[0] as ApiKeyRow);
  }
  async findById(id: string) {
    const rows = await this.db.select().from(apiKeys).where(eq(apiKeys.id, id)).limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async findByHash(hash: string) {
    const rows = await this.db.select().from(apiKeys).where(eq(apiKeys.keyHash, hash)).limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async list(organizationId?: string | null) {
    const rows =
      organizationId === undefined
        ? await this.db.select().from(apiKeys).orderBy(asc(apiKeys.createdAt))
        : organizationId === null
          ? await this.db
              .select()
              .from(apiKeys)
              .where(isNull(apiKeys.organizationId))
              .orderBy(asc(apiKeys.createdAt))
          : await this.db
              .select()
              .from(apiKeys)
              .where(eq(apiKeys.organizationId, organizationId))
              .orderBy(asc(apiKeys.createdAt));
    return rows.map(toRecord);
  }
  async revoke(id: string, at: Date): Promise<void> {
    await this.db
      .update(apiKeys)
      .set({ status: "REVOKED", revokedAt: at, updatedAt: at })
      .where(eq(apiKeys.id, id));
  }
  async rotate(
    id: string,
    keyPrefix: string,
    keyHash: string,
    expiresAt: Date | null,
  ): Promise<void> {
    await this.db
      .update(apiKeys)
      .set({
        keyPrefix,
        keyHash,
        expiresAt,
        status: "ACTIVE",
        revokedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(apiKeys.id, id));
  }
  async touchLastUsed(id: string, at: Date): Promise<void> {
    await this.db.update(apiKeys).set({ lastUsedAt: at }).where(eq(apiKeys.id, id));
  }
}
