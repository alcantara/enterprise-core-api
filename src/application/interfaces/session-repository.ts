import type { SessionRecord } from "@/domain/entities/records.js";

export interface NewSession {
  readonly id: string;
  readonly userId: string;
  readonly refreshTokenHash: string;
  readonly expiresAt: Date;
  readonly userAgent?: string | null;
  readonly ipAddress?: string | null;
}

export interface SessionRepository {
  create(input: NewSession): Promise<SessionRecord>;
  findById(id: string): Promise<SessionRecord | null>;
  findByRefreshTokenHash(hash: string): Promise<SessionRecord | null>;
  revoke(id: string, revokedAt: Date, replacedById?: string | null): Promise<void>;
  revokeAllForUser(userId: string, at: Date, exceptSessionId?: string): Promise<number>;
  touchLastUsed(id: string, at: Date): Promise<void>;
  purgeExpired(before: Date): Promise<number>;
}
