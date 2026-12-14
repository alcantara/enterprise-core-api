import type { SettingsRepository } from "@/application/interfaces/settings-repository.js";
import type { SystemSettingRecord } from "@/domain/entities/records.js";

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<string, boolean>> = {};

export class SettingsService {
  constructor(private readonly settings: SettingsRepository) {}

  async get(
    scope: string,
    organizationId: string | null,
    key: string,
  ): Promise<SystemSettingRecord | null> {
    return this.settings.find(scope, organizationId, key);
  }
  async getValue(
    scope: string,
    organizationId: string | null,
    key: string,
    fallback: unknown = null,
  ): Promise<unknown> {
    const row = await this.settings.find(scope, organizationId, key);
    return row ? row.value : fallback;
  }
  async set(
    scope: string,
    organizationId: string | null,
    key: string,
    value: unknown,
    updatedById: string | null,
  ): Promise<SystemSettingRecord> {
    const existing = await this.settings.find(scope, organizationId, key);
    if (existing) {
      await this.settings.update(existing.id, value, existing.version + 1, updatedById);
      const updated = await this.settings.find(scope, organizationId, key);
      return updated ?? existing;
    }
    return this.settings.insert({ scope, organizationId, key, value, updatedById });
  }
  async list(scope: string, organizationId: string | null): Promise<SystemSettingRecord[]> {
    return this.settings.list(scope, organizationId);
  }
  async isFeatureEnabled(key: string, organizationId: string | null = null): Promise<boolean> {
    const flagKey = key.startsWith("feature:") ? key : `feature:${key}`;
    if (organizationId) {
      const org = await this.settings.find("ORGANIZATION", organizationId, flagKey);
      if (org) return org.value === true;
    }
    const sys = await this.settings.find("SYSTEM", null, flagKey);
    if (sys) return sys.value === true;
    return DEFAULT_FEATURE_FLAGS[flagKey] ?? false;
  }
}
