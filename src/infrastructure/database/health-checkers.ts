import type { HealthChecker } from "@/application/interfaces/health-checker.js";
import type { DatabaseHandle } from "@/config/database.js";
import type { RedisHandle } from "@/config/redis.js";

export function databaseHealthChecker(database: DatabaseHandle): HealthChecker {
  return {
    name: "database",
    check: () => database.ping(),
  };
}

export function redisHealthChecker(redis: RedisHandle): HealthChecker {
  return {
    name: "redis",
    check: () => redis.ping(),
  };
}
