import { and, count, desc, eq } from "drizzle-orm";
import type {
  AuditListQuery,
  AuditRepository,
  NewAuditLog,
} from "@/application/interfaces/audit-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type AuditLogRow,
  auditLogs,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: AuditLogRow) {
  return {
    id: row.id,
    actorId: row.actorId,
    organizationId: row.organizationId,
    action: row.action,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    correlationId: row.correlationId,
    metadata: row.metadata,
    createdAt: row.createdAt,
  };
}

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async insert(input: NewAuditLog): Promise<void> {
    await this.db.insert(auditLogs).values({
      id: newId(),
      actorId: input.actorId,
      organizationId: input.organizationId,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      correlationId: input.correlationId ?? null,
      metadata: input.metadata ?? null,
    });
  }
  async findById(id: string) {
    const rows = await this.db.select().from(auditLogs).where(eq(auditLogs.id, id)).limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async list(query: AuditListQuery) {
    const conds = [];
    if (query.organizationId) conds.push(eq(auditLogs.organizationId, query.organizationId));
    if (query.actorId) conds.push(eq(auditLogs.actorId, query.actorId));
    if (query.action) conds.push(eq(auditLogs.action, query.action));
    const where = conds.length ? and(...conds) : undefined;
    const rows = where
      ? await this.db
          .select()
          .from(auditLogs)
          .where(where)
          .orderBy(desc(auditLogs.createdAt))
          .limit(query.limit)
          .offset((query.page - 1) * query.limit)
      : await this.db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.createdAt))
          .limit(query.limit)
          .offset((query.page - 1) * query.limit);
    const countRows = where
      ? await this.db.select({ value: count() }).from(auditLogs).where(where)
      : await this.db.select({ value: count() }).from(auditLogs);
    return { items: rows.map(toRecord), total: Number(countRows[0]?.value ?? 0) };
  }
}
