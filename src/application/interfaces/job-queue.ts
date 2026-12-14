export interface JobQueue {
  enqueue(type: string, payload: Record<string, unknown>): Promise<void>;
}
