import type { NotificationDeliveryRecord, NotificationRecord } from "@/domain/entities/records.js";

export interface NotificationRepository {
  insertNotification(input: {
    id: string;
    userId: string | null;
    organizationId: string | null;
    recipientEmail: string;
    type: string;
    title: string;
    body: string;
    metadata: Record<string, unknown> | null;
  }): Promise<NotificationRecord>;
  insertDelivery(notificationId: string): Promise<NotificationDeliveryRecord>;
  findNotificationById(id: string): Promise<NotificationRecord | null>;
  findDeliveryByNotificationId(notificationId: string): Promise<NotificationDeliveryRecord | null>;
  updateDelivery(
    id: string,
    patch: {
      status?: string;
      providerRef?: string | null;
      error?: string | null;
      attempts?: number;
      sentAt?: Date | null;
    },
  ): Promise<void>;
  listForUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ items: NotificationRecord[]; total: number }>;
  markRead(id: string, at: Date): Promise<void>;
}
