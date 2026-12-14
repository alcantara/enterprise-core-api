import { and, eq, isNull, lt } from "drizzle-orm";
import type { AuthTokenRepository } from "@/application/interfaces/auth-token-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type EmailVerificationTokenRow,
  emailVerificationTokens,
  type PasswordResetTokenRow,
  passwordResetTokens,
} from "@/infrastructure/database/schema/postgres/identity.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: PasswordResetTokenRow | EmailVerificationTokenRow) {
  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    consumedAt: row.consumedAt,
    createdAt: row.createdAt,
  };
}

export class DrizzleAuthTokenRepository implements AuthTokenRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async createResetToken(userId: string, tokenHash: string, expiresAt: Date) {
    const rows = await this.db
      .insert(passwordResetTokens)
      .values({ id: newId(), userId, tokenHash, expiresAt })
      .returning();
    return toRecord(rows[0] as PasswordResetTokenRow);
  }
  async findResetByHash(hash: string) {
    const rows = await this.db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, hash))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async consumeResetToken(id: string, at: Date): Promise<void> {
    await this.db
      .update(passwordResetTokens)
      .set({ consumedAt: at })
      .where(eq(passwordResetTokens.id, id));
  }
  async invalidateResetTokens(userId: string, at: Date): Promise<void> {
    await this.db
      .update(passwordResetTokens)
      .set({ consumedAt: at })
      .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.consumedAt)));
  }
  async createVerificationToken(userId: string, tokenHash: string, expiresAt: Date) {
    const rows = await this.db
      .insert(emailVerificationTokens)
      .values({ id: newId(), userId, tokenHash, expiresAt })
      .returning();
    return toRecord(rows[0] as EmailVerificationTokenRow);
  }
  async findVerificationByHash(hash: string) {
    const rows = await this.db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, hash))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async consumeVerificationToken(id: string, at: Date): Promise<void> {
    await this.db
      .update(emailVerificationTokens)
      .set({ consumedAt: at })
      .where(eq(emailVerificationTokens.id, id));
  }
  async invalidateVerificationTokens(userId: string, at: Date): Promise<void> {
    await this.db
      .update(emailVerificationTokens)
      .set({ consumedAt: at })
      .where(
        and(eq(emailVerificationTokens.userId, userId), isNull(emailVerificationTokens.consumedAt)),
      );
  }
  async purgeExpired(before: Date): Promise<number> {
    const a = await this.db
      .delete(passwordResetTokens)
      .where(lt(passwordResetTokens.expiresAt, before))
      .returning({ id: passwordResetTokens.id });
    const b = await this.db
      .delete(emailVerificationTokens)
      .where(lt(emailVerificationTokens.expiresAt, before))
      .returning({ id: emailVerificationTokens.id });
    return a.length + b.length;
  }
}
