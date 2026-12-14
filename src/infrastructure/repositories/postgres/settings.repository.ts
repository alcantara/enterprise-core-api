import { and, asc, eq, isNull } from "drizzle-orm";
import type { SettingsRepository } from "@/application/interfaces/settings-repository.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import {
  type SystemSettingRow,
  systemSettings,
} from "@/infrastructure/database/schema/postgres/platform.schema.js";
import { newId } from "@/shared/utils/crypto-token.js";

function toRecord(row: SystemSettingRow) {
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
function orgCond(organizationId: string | null) {
  return organizationId
    ? eq(systemSettings.organizationId, organizationId)
    : isNull(systemSettings.organizationId);
}

export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(private readonly db: PostgresDatabase) {}
  async find(scope: string, organizationId: string | null, key: string) {
    const rows = await this.db
      .select()
      .from(systemSettings)
      .where(
        and(
          eq(systemSettings.scope, scope as never),
          orgCond(organizationId),
          eq(systemSettings.key, key),
        ),
      )
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : null;
  }
  async insert(input: {
    scope: string;
    organizationId: string | null;
    key: string;
    value: unknown;
    updatedById: string | null;
  }) {
    const now = new Date();
    const rows = await this.db
      .insert(systemSettings)
      .values({
        id: newId(),
        scope: input.scope as never,
        organizationId: input.organizationId,
        key: input.key,
        value: input.value,
        version: 1,
        updatedById: input.updatedById,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    return toRecord(rows[0] as SystemSettingRow);
  }
  async update(
    id: string,
    value: unknown,
    version: number,
    updatedById: string | null,
  ): Promise<void> {
    await this.db
      .update(systemSettings)
      .set({ value, version, updatedById, updatedAt: new Date() })
      .where(eq(systemSettings.id, id));
  }
  async list(scope: string, organizationId: string | null) {
    const rows = await this.db
      .select()
      .from(systemSettings)
      .where(and(eq(systemSettings.scope, scope as never), orgCond(organizationId)))
      .orderBy(asc(systemSettings.key));
    return rows.map(toRecord);
  }
}
