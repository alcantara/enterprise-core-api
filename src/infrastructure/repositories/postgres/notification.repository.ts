import { count, desc, eq } from "drizzle-orm";
import type { NotificationRepository } from "@/application/interfaces/notification-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type NotificationDeliveryRow,
  type NotificationRow,
  notificationDeliveries,
  notifications,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toNotification(row: NotificationRow) {
  return {
    id: row.id,
    userId: row.userId,
    organizationId: row.organizationId,
    recipientEmail: row.recipientEmail,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: row.metadata,
    readAt: row.readAt,
    createdAt: row.createdAt,
  };
}
function toDelivery(row: NotificationDeliveryRow) {
  return {
    id: row.id,
    notificationId: row.notificationId,
    channel: row.channel,
    status: row.status,
    providerRef: row.providerRef,
    error: row.error,
    attempts: row.attempts,
    sentAt: row.sentAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleNotificationRepository implements NotificationRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async insertNotification(input: {
    id: string;
    userId: string | null;
    organizationId: string | null;
    recipientEmail: string;
    type: string;
    title: string;
    body: string;
    metadata: Record<string, unknown> | null;
  }) {
    const rows = await this.db.insert(notifications).values(input).returning();
    return toNotification(rows[0] as NotificationRow);
  }
  async insertDelivery(notificationId: string) {
    const now = new Date();
    const rows = await this.db
      .insert(notificationDeliveries)
      .values({ id: newId(), notificationId, createdAt: now, updatedAt: now })
      .returning();
    return toDelivery(rows[0] as NotificationDeliveryRow);
  }
  async findNotificationById(id: string) {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    return rows[0] ? toNotification(rows[0]) : null;
  }
  async findDeliveryByNotificationId(notificationId: string) {
    const rows = await this.db
      .select()
      .from(notificationDeliveries)
      .where(eq(notificationDeliveries.notificationId, notificationId))
      .limit(1);
    return rows[0] ? toDelivery(rows[0]) : null;
  }
  async updateDelivery(
    id: string,
    patch: {
      status?: string;
      providerRef?: string | null;
      error?: string | null;
      attempts?: number;
      sentAt?: Date | null;
    },
  ): Promise<void> {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.status !== undefined) set["status"] = patch.status;
    if (patch.providerRef !== undefined) set["providerRef"] = patch.providerRef;
    if (patch.error !== undefined) set["error"] = patch.error;
    if (patch.attempts !== undefined) set["attempts"] = patch.attempts;
    if (patch.sentAt !== undefined) set["sentAt"] = patch.sentAt;
    await this.db.update(notificationDeliveries).set(set).where(eq(notificationDeliveries.id, id));
  }
  async listForUser(userId: string, page: number, limit: number) {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    const countRows = await this.db
      .select({ value: count() })
      .from(notifications)
      .where(eq(notifications.userId, userId));
    return { items: rows.map(toNotification), total: Number(countRows[0]?.value ?? 0) };
  }
  async markRead(id: string, at: Date): Promise<void> {
    await this.db.update(notifications).set({ readAt: at }).where(eq(notifications.id, id));
  }
}
