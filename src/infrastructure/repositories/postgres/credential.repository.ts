import { eq } from "drizzle-orm";
import type {
  CredentialRepository,
  NewCredential,
} from "@/application/interfaces/credential-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type CredentialRow,
  credentials,
} from "@/infrastructure/database/schema/postgres/identity.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: CredentialRow) {
  return {
    id: row.id,
    userId: row.userId,
    passwordHash: row.passwordHash,
    failedLoginCount: row.failedLoginCount,
    lockedUntil: row.lockedUntil,
    passwordChangedAt: row.passwordChangedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleCredentialRepository implements CredentialRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async findByUserId(userId: string) {
    const rows = await this.db
      .select()
      .from(credentials)
      .where(eq(credentials.userId, userId))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async insert(input: NewCredential) {
    const now = new Date();
    const rows = await this.db
      .insert(credentials)
      .values({
        id: newId(),
        userId: input.userId,
        passwordHash: input.passwordHash,
        passwordChangedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toRecord(rows[0] as CredentialRow);
  }
  async updatePassword(userId: string, passwordHash: string, changedAt: Date): Promise<void> {
    await this.db
      .update(credentials)
      .set({
        passwordHash,
        passwordChangedAt: changedAt,
        failedLoginCount: 0,
        lockedUntil: null,
        updatedAt: changedAt,
      })
      .where(eq(credentials.userId, userId));
  }
  async updateLockState(
    userId: string,
    failedLoginCount: number,
    lockedUntil: Date | null,
  ): Promise<void> {
    await this.db
      .update(credentials)
      .set({ failedLoginCount, lockedUntil, updatedAt: new Date() })
      .where(eq(credentials.userId, userId));
  }
}
