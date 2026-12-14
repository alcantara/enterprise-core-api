import type { RequestMeta } from "@/application/dto/dtos.js";
import type { AuditRepository } from "@/application/interfaces/audit-repository.js";

export interface AuditEvent {
  readonly actorId: string | null;
  readonly organizationId?: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId?: string | null;
  readonly metadata?: Record<string, unknown> | null;
  readonly meta?: RequestMeta;
}

export class AuditService {
  constructor(
    private readonly audit: AuditRepository,
    private readonly onError?: (error: unknown) => void,
  ) {}
  async record(event: AuditEvent): Promise<void> {
    try {
      await this.audit.insert({
        actorId: event.actorId,
        organizationId: event.organizationId ?? null,
        action: event.action,
        resourceType: event.resourceType,
        resourceId: event.resourceId ?? null,
        ipAddress: event.meta?.ipAddress ?? null,
        userAgent: event.meta?.userAgent ?? null,
        correlationId: event.meta?.correlationId ?? null,
        metadata: event.metadata ?? null,
      });
    } catch (error) {
      this.onError?.(error);
    }
  }
}
