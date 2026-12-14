import type { JobQueue } from "@/application/interfaces/job-queue.js";
import type { JobRepository } from "@/application/interfaces/job-repository.js";

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

export class JobWorker {
  private stopped = false;
  private lastPurgeAt = 0;
  constructor(
    private readonly jobs: JobRepository,
    private readonly queue: JobQueue,
    private readonly handlers: Readonly<Record<string, JobHandler>>,
    private readonly pollIntervalMs: number,
    private readonly onError?: (error: unknown, jobType?: string) => void,
  ) {}

  async processNext(): Promise<boolean> {
    const job = await this.jobs.claimNext(new Date());
    if (!job) return false;
    const handler = this.handlers[job.type];
    try {
      if (!handler) throw new Error(`No handler registered for job type ${job.type}`);
      await handler(job.payload);
      await this.jobs.complete(job.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.onError?.(error, job.type);
      if (job.attempts >= job.maxAttempts) await this.jobs.markDead(job.id, message);
      else {
        const backoffSeconds = Math.min(2 ** job.attempts * 5, 300);
        await this.jobs.reschedule(job.id, new Date(Date.now() + backoffSeconds * 1000), message);
      }
    }
    return true;
  }

  async runOnce(): Promise<number> {
    let processed = 0;
    while (await this.processNext()) {
      processed += 1;
      if (processed >= 100) break;
    }
    return processed;
  }

  async run(): Promise<void> {
    this.stopped = false;
    while (!this.stopped) {
      try {
        const now = Date.now();
        if (now - this.lastPurgeAt > 3600000) {
          this.lastPurgeAt = now;
          await this.queue.enqueue("auth.purge_expired", {});
        }
        const processed = await this.runOnce();
        if (!processed) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
      } catch (error) {
        this.onError?.(error);
        await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
      }
    }
  }

  stop(): void {
    this.stopped = true;
  }
}
