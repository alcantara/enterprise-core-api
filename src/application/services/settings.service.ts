import type { CacheProvider } from "@/application/interfaces/cache-provider.js";
import type { SettingsRepository } from "@/application/interfaces/settings-repository.js";
import type { SystemSettingRecord } from "@/domain/entities/records.js";

export const DEFAULT_FEATURE_FLAGS: Readonly<Record<string, boolean>> = {};

export class SettingsService {
  private readonly cache: CacheProvider | undefined;

  constructor(
    private readonly settings: SettingsRepository,
    cache?: CacheProvider,
  ) {
    this.cache = cache;
  }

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
    const cacheKey = `feature:${organizationId ?? "system"}:${flagKey}`;

    if (this.cache) {
      const cached = await this.cache.get<boolean>(cacheKey);
      if (cached !== null) return cached;
    }

    let enabled: boolean;
    if (organizationId) {
      const org = await this.settings.find("ORGANIZATION", organizationId, flagKey);
      if (org) enabled = org.value === true;
      else enabled = await this.resolveSystemFlag(flagKey);
    } else {
      enabled = await this.resolveSystemFlag(flagKey);
    }

    if (this.cache) {
      await this.cache.set(cacheKey, enabled, 60).catch(() => {});
    }
    return enabled;
  }

  private async resolveSystemFlag(flagKey: string): Promise<boolean> {
    const sys = await this.settings.find("SYSTEM", null, flagKey);
    if (sys) return sys.value === true;
    return DEFAULT_FEATURE_FLAGS[flagKey] ?? false;
  }
}
