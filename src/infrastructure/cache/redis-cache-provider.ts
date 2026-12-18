import { Redis } from "ioredis";
import type { Logger } from "pino";
import type { CacheProvider } from "@/application/interfaces/cache-provider.js";
import { InfrastructureException } from "@/shared/errors/app-error.js";

export class RedisCacheProvider implements CacheProvider {
  private readonly client: Redis;
  private readonly defaultTtl: number;

  constructor(
    redisUrl: string,
    defaultTtl: number = 3600,
    logger?: Pick<Logger, "error" | "warn">,
  ) {
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
    this.defaultTtl = defaultTtl;

    this.client.on("error", (error: Error) => {
      logger?.error({ err: error }, "Redis cache error");
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (value === null) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      throw new InfrastructureException("Failed to get cache value", { cause: error });
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const ttl = ttlSeconds ?? this.defaultTtl;
      await this.client.set(key, JSON.stringify(value), "EX", ttl);
    } catch (error) {
      throw new InfrastructureException("Failed to set cache value", { cause: error });
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      throw new InfrastructureException("Failed to delete cache value", { cause: error });
    }
  }
}
