import { and, eq, isNull, lt, ne, or } from "drizzle-orm";
import type { NewSession, SessionRepository } from "@/application/interfaces/session-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type SessionRow,
  sessions,
} from "@/infrastructure/database/schema/postgres/identity.schema.js";

function toRecord(row: SessionRow) {
  return {
    id: row.id,
    userId: row.userId,
    refreshTokenHash: row.refreshTokenHash,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    replacedById: row.replacedById,
    lastUsedAt: row.lastUsedAt,
    userAgent: row.userAgent,
    ipAddress: row.ipAddress,
    createdAt: row.createdAt,
  };
}

export class DrizzleSessionRepository implements SessionRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async create(input: NewSession) {
    const rows = await this.db
      .insert(sessions)
      .values({
        id: input.id,
        userId: input.userId,
        refreshTokenHash: input.refreshTokenHash,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent ?? null,
        ipAddress: input.ipAddress ?? null,
      })
      .returning();
    return toRecord(rows[0] as SessionRow);
  }
  async findById(id: string) {
    const rows = await this.db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async findByRefreshTokenHash(hash: string) {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, hash))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async revoke(id: string, revokedAt: Date, replacedById?: string | null): Promise<void> {
    await this.db
      .update(sessions)
      .set({ revokedAt, replacedById: replacedById ?? null })
      .where(eq(sessions.id, id));
  }
  async revokeAllForUser(userId: string, at: Date, exceptSessionId?: string): Promise<number> {
    const cond = exceptSessionId
      ? and(
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
          ne(sessions.id, exceptSessionId),
        )
      : and(eq(sessions.userId, userId), isNull(sessions.revokedAt));
    const rows = await this.db
      .update(sessions)
      .set({ revokedAt: at })
      .where(cond)
      .returning({ id: sessions.id });
    return rows.length;
  }
  async touchLastUsed(id: string, at: Date): Promise<void> {
    await this.db.update(sessions).set({ lastUsedAt: at }).where(eq(sessions.id, id));
  }
  async purgeExpired(before: Date): Promise<number> {
    const rows = await this.db
      .delete(sessions)
      .where(or(lt(sessions.expiresAt, before), and(lt(sessions.revokedAt, before))))
      .returning({ id: sessions.id });
    return rows.length;
  }
}
