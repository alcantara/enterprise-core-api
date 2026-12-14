import { buildApp } from "@/app.js";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";
import { createRedis } from "@/config/redis.js";
import {
  databaseHealthChecker,
  redisHealthChecker,
} from "@/infrastructure/database/health-checkers.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const database = createDatabase(config);
  const redis = createRedis(config);

  const app = await buildApp({
    config,
    healthCheckers: [databaseHealthChecker(database), redisHealthChecker(redis)],
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "shutting down");
    try {
      await app.close();
    } finally {
      await redis.close();
      await database.close();
    }
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await app.listen({ port: config.port, host: config.host });
  } catch (error) {
    app.log.error(error);
    await redis.close().catch(() => undefined);
    await database.close().catch(() => undefined);
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Fatal startup error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
