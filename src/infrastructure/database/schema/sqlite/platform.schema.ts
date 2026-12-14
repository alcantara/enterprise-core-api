import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { organizations } from "@/infrastructure/database/schema/sqlite/organizations.schema.js";
import { users } from "@/infrastructure/database/schema/sqlite/users.schema.js";

export const API_KEY_STATUSES = ["ACTIVE", "REVOKED"] as const;
export const DELIVERY_STATUSES = ["PENDING", "SENT", "FAILED"] as const;
export const JOB_STATUSES = ["PENDING", "PROCESSING", "COMPLETED", "FAILED", "DEAD"] as const;
export const SETTING_SCOPES = ["SYSTEM", "ORGANIZATION"] as const;

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const ts = (n: string) => integer(n, { mode: "timestamp_ms" });
const createdAt = () =>
  ts("created_at")
    .notNull()
    .$defaultFn(() => new Date());
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date());

export const apiKeys = sqliteTable(
  "api_keys",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    scopes: text("scopes", { mode: "json" }).$type<string[]>().notNull().default([]),
    status: text("status", { enum: API_KEY_STATUSES }).notNull().default("ACTIVE"),
    expiresAt: ts("expires_at"),
    revokedAt: ts("revoked_at"),
    lastUsedAt: ts("last_used_at"),
    createdById: text("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_api_keys_org").on(t.organizationId), index("idx_api_keys_hash").on(t.keyHash)],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: id(),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    correlationId: text("correlation_id"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("idx_audit_created").on(t.createdAt),
    index("idx_audit_org_created").on(t.organizationId, t.createdAt),
    index("idx_audit_actor").on(t.actorId),
  ],
);

export const systemSettings = sqliteTable(
  "system_settings",
  {
    id: id(),
    scope: text("scope", { enum: SETTING_SCOPES }).notNull().default("SYSTEM"),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    value: text("value", { mode: "json" }).$type<unknown>().notNull(),
    version: integer("version").notNull().default(1),
    updatedById: text("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("uq_settings_scope_org_key").on(t.scope, t.organizationId, t.key),
    index("idx_settings_org").on(t.organizationId),
  ],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    recipientEmail: text("recipient_email").notNull(),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>(),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("idx_notifications_user").on(t.userId),
    index("idx_notifications_created").on(t.createdAt),
  ],
);

export const notificationDeliveries = sqliteTable(
  "notification_deliveries",
  {
    id: id(),
    notificationId: text("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: ["EMAIL"] })
      .notNull()
      .default("EMAIL"),
    status: text("status", { enum: DELIVERY_STATUSES }).notNull().default("PENDING"),
    providerRef: text("provider_ref"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    sentAt: ts("sent_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("idx_deliveries_notification").on(t.notificationId),
    index("idx_deliveries_status").on(t.status),
  ],
);

export const backgroundJobs = sqliteTable(
  "background_jobs",
  {
    id: id(),
    type: text("type").notNull(),
    payload: text("payload", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    status: text("status", { enum: JOB_STATUSES }).notNull().default("PENDING"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    scheduledAt: ts("scheduled_at")
      .notNull()
      .$defaultFn(() => new Date()),
    lockedAt: ts("locked_at"),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("idx_jobs_status_scheduled").on(t.status, t.scheduledAt)],
);

export type ApiKeyRow = typeof apiKeys.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
export type SystemSettingRow = typeof systemSettings.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type NotificationDeliveryRow = typeof notificationDeliveries.$inferSelect;
export type BackgroundJobRow = typeof backgroundJobs.$inferSelect;
