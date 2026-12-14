import type { BackgroundJobRecord } from "@/domain/entities/records.js";

export interface JobRepository {
  enqueue(
    type: string,
    payload: Record<string, unknown>,
    scheduledAt?: Date,
  ): Promise<BackgroundJobRecord>;
  claimNext(now: Date): Promise<BackgroundJobRecord | null>;
  complete(id: string): Promise<void>;
  reschedule(id: string, at: Date, error: string): Promise<void>;
  markDead(id: string, error: string): Promise<void>;
  findById(id: string): Promise<BackgroundJobRecord | null>;
}
