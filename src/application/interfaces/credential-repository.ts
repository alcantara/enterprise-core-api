import type { CredentialRecord } from "@/domain/entities/records.js";

export interface NewCredential {
  readonly userId: string;
  readonly passwordHash: string;
}

export interface CredentialRepository {
  findByUserId(userId: string): Promise<CredentialRecord | null>;
  insert(input: NewCredential): Promise<CredentialRecord>;
  updatePassword(userId: string, passwordHash: string, changedAt: Date): Promise<void>;
  updateLockState(
    userId: string,
    failedLoginCount: number,
    lockedUntil: Date | null,
  ): Promise<void>;
}
