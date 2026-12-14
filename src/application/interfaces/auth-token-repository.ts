import type { OneTimeTokenRecord } from "@/domain/entities/records.js";

export interface AuthTokenRepository {
  createResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<OneTimeTokenRecord>;
  findResetByHash(hash: string): Promise<OneTimeTokenRecord | null>;
  consumeResetToken(id: string, at: Date): Promise<void>;
  invalidateResetTokens(userId: string, at: Date): Promise<void>;
  createVerificationToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<OneTimeTokenRecord>;
  findVerificationByHash(hash: string): Promise<OneTimeTokenRecord | null>;
  consumeVerificationToken(id: string, at: Date): Promise<void>;
  invalidateVerificationTokens(userId: string, at: Date): Promise<void>;
  purgeExpired(before: Date): Promise<number>;
}
