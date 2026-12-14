import type { RequestMeta } from "@/application/dto/dtos.js";
import type { AuditRepository } from "@/application/interfaces/audit-repository.js";
import type { AuditService } from "@/application/services/audit.service.js";
import type { SettingsService } from "@/application/services/settings.service.js";
import { ResourceNotFoundException } from "@/shared/errors/app-error.js";

export class ListAuditLogsUseCase {
  constructor(private readonly deps: { audit: AuditRepository }) {}
  async execute(query: {
    organizationId?: string | undefined;
    actorId?: string | undefined;
    action?: string | undefined;
    page: number;
    limit: number;
  }) {
    const result = await this.deps.audit.list(query);
    return { items: result.items, total: result.total, page: query.page, limit: query.limit };
  }
}
export class GetAuditLogUseCase {
  constructor(private readonly deps: { audit: AuditRepository }) {}
  async execute(id: string) {
    const record = await this.deps.audit.findById(id);
    if (!record) throw new ResourceNotFoundException("AUDIT_LOG_NOT_FOUND", "Audit log not found");
    return record;
  }
}

export function settingSummary(row: {
  id: string;
  scope: string;
  organizationId: string | null;
  key: string;
  value: unknown;
  version: number;
  updatedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    scope: row.scope,
    organizationId: row.organizationId,
    key: row.key,
    value: row.value,
    version: row.version,
    updatedById: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class UpsertSettingUseCase {
  constructor(private readonly deps: { settings: SettingsService; audit: AuditService }) {}
  async execute(input: {
    scope: string;
    organizationId: string | null;
    key: string;
    value: unknown;
    actorId: string;
    meta: RequestMeta;
  }) {
    const record = await this.deps.settings.set(
      input.scope,
      input.organizationId,
      input.key,
      input.value,
      input.actorId,
    );
    await this.deps.audit.record({
      actorId: input.actorId,
      organizationId: input.organizationId,
      action: "settings.updated",
      resourceType: "system_setting",
      resourceId: record.id,
      meta: input.meta,
      metadata: { key: input.key, scope: input.scope, version: record.version },
    });
    return settingSummary(record);
  }
}

import type { NotificationRepository } from "@/application/interfaces/notification-repository.js";
export class ListNotificationsUseCase {
  constructor(private readonly deps: { notifications: NotificationRepository }) {}
  async execute(userId: string, page: number, limit: number) {
    const result = await this.deps.notifications.listForUser(userId, page, limit);
    return { items: result.items, total: result.total, page, limit };
  }
}
export class MarkNotificationReadUseCase {
  constructor(private readonly deps: { notifications: NotificationRepository }) {}
  async execute(id: string, userId: string): Promise<void> {
    const notification = await this.deps.notifications.findNotificationById(id);
    if (!notification || notification.userId !== userId)
      throw new ResourceNotFoundException("NOTIFICATION_NOT_FOUND", "Notification not found");
    await this.deps.notifications.markRead(id, new Date());
  }
}
export class EvaluateFeatureFlagUseCase {
  constructor(
    private readonly deps: {
      settings: SettingsService;
      organizations?: {
        findMember(orgId: string, userId: string): Promise<{ removedAt: Date | null } | null>;
      };
    },
  ) {}
  async execute(key: string, organizationId: string | null, userId: string | null) {
    let orgId = organizationId;
    if (orgId && userId && this.deps.organizations) {
      const member = await this.deps.organizations.findMember(orgId, userId);
      if (!member || member.removedAt) orgId = null;
    }
    const enabled = await this.deps.settings.isFeatureEnabled(key, orgId);
    return { key: key.startsWith("feature:") ? key : `feature:${key}`, enabled };
  }
}
