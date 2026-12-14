import { Redis } from "ioredis";
import type { Logger } from "pino";
import type { AppConfig } from "@/config/env.js";
import { InfrastructureException } from "@/shared/errors/app-error.js";

export interface RedisHandle {
  readonly client: Redis;
  ping(): Promise<void>;
  close(): Promise<void>;
}

export function createRedis(
  config: AppConfig,
  logger?: Pick<Logger, "error" | "warn">,
): RedisHandle {
  const client = new Redis(config.redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
  client.on("error", (error: Error) => {
    logger?.error({ err: error }, "redis error");
  });
  return {
    client,
    async ping(): Promise<void> {
      try {
        if (client.status === "wait") {
          await client.connect();
        }
        await client.ping();
      } catch (cause) {
        throw new InfrastructureException("Redis is unreachable", { cause });
      }
    },
    async close(): Promise<void> {
      client.disconnect();
    },
  };
}
