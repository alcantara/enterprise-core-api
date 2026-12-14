import type { SystemSettingRecord } from "@/domain/entities/records.js";

export interface SettingsRepository {
  find(
    scope: string,
    organizationId: string | null,
    key: string,
  ): Promise<SystemSettingRecord | null>;
  insert(input: {
    scope: string;
    organizationId: string | null;
    key: string;
    value: unknown;
    updatedById: string | null;
  }): Promise<SystemSettingRecord>;
  update(id: string, value: unknown, version: number, updatedById: string | null): Promise<void>;
  list(scope: string, organizationId: string | null): Promise<SystemSettingRecord[]>;
}
