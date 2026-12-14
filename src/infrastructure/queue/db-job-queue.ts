import type { JobQueue } from "@/application/interfaces/job-queue.js";
import type { JobRepository } from "@/application/interfaces/job-repository.js";

export class DbJobQueue implements JobQueue {
  constructor(private readonly jobs: JobRepository) {}
  async enqueue(type: string, payload: Record<string, unknown>): Promise<void> {
    await this.jobs.enqueue(type, payload);
  }
}
