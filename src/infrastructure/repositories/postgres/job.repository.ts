import { and, asc, eq, lte } from "drizzle-orm";
import type { JobRepository } from "@/application/interfaces/job-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type BackgroundJobRow,
  backgroundJobs,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: BackgroundJobRow) {
  return {
    id: row.id,
    type: row.type,
    payload: row.payload ?? {},
    status: row.status,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    scheduledAt: row.scheduledAt,
    lockedAt: row.lockedAt,
    lastError: row.lastError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleJobRepository implements JobRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async enqueue(type: string, payload: Record<string, unknown>, scheduledAt?: Date) {
    const now = new Date();
    const rows = await this.db
      .insert(backgroundJobs)
      .values({
        id: newId(),
        type,
        payload,
        scheduledAt: scheduledAt ?? now,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toRecord(rows[0] as BackgroundJobRow);
  }
  async claimNext(now: Date) {
    const candidates = await this.db
      .select()
      .from(backgroundJobs)
      .where(and(eq(backgroundJobs.status, "PENDING"), lte(backgroundJobs.scheduledAt, now)))
      .orderBy(asc(backgroundJobs.createdAt))
      .limit(1);
    const candidate = candidates[0];
    if (!candidate) return null;
    const claimed = await this.db
      .update(backgroundJobs)
      .set({
        status: "PROCESSING",
        lockedAt: now,
        attempts: candidate.attempts + 1,
        updatedAt: now,
      })
      .where(and(eq(backgroundJobs.id, candidate.id), eq(backgroundJobs.status, "PENDING")))
      .returning();
    return claimed[0] ? toRecord(claimed[0]) : null;
  }
  async complete(id: string): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({ status: "COMPLETED", lockedAt: null, updatedAt: new Date() })
      .where(eq(backgroundJobs.id, id));
  }
  async reschedule(id: string, at: Date, error: string): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({
        status: "PENDING",
        scheduledAt: at,
        lockedAt: null,
        lastError: error.slice(0, 1000),
        updatedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, id));
  }
  async markDead(id: string, error: string): Promise<void> {
    await this.db
      .update(backgroundJobs)
      .set({
        status: "DEAD",
        lockedAt: null,
        lastError: error.slice(0, 1000),
        updatedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, id));
  }
  async findById(id: string) {
    const rows = await this.db
      .select()
      .from(backgroundJobs)
      .where(eq(backgroundJobs.id, id))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
}
