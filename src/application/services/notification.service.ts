import type { JobQueue } from "@/application/interfaces/job-queue.js";
import type { NotificationRepository } from "@/application/interfaces/notification-repository.js";
import { newId } from "@/shared/utils/crypto-token.js";

export interface NotifyInput {
  readonly userId: string | null;
  readonly organizationId?: string | null;
  readonly recipientEmail: string;
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly metadata?: Record<string, unknown> | null;
}

export class NotificationService {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly queue: JobQueue,
  ) {}
  async notify(input: NotifyInput): Promise<string> {
    const notification = await this.notifications.insertNotification({
      id: newId(),
      userId: input.userId,
      organizationId: input.organizationId ?? null,
      recipientEmail: input.recipientEmail,
      type: input.type,
      title: input.title,
      body: input.body,
      metadata: input.metadata ?? null,
    });
    await this.notifications.insertDelivery(notification.id);
    await this.queue.enqueue("notification.email", { notificationId: notification.id });
    return notification.id;
  }
}
