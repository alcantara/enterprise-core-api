import type { AuditLogRecord } from "@/domain/entities/records.js";

export interface NewAuditLog {
  readonly actorId: string | null;
  readonly organizationId: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId?: string | null;
  readonly ipAddress?: string | null;
  readonly userAgent?: string | null;
  readonly correlationId?: string | null;
  readonly metadata?: Record<string, unknown> | null;
}

export interface AuditListQuery {
  readonly organizationId?: string | undefined;
  readonly actorId?: string | undefined;
  readonly action?: string | undefined;
  readonly page: number;
  readonly limit: number;
}

export interface AuditRepository {
  insert(input: NewAuditLog): Promise<void>;
  findById(id: string): Promise<AuditLogRecord | null>;
  list(query: AuditListQuery): Promise<{ items: AuditLogRecord[]; total: number }>;
}
