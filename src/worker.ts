import pino from "pino";
import { createJobHandlers } from "@/application/services/job-handlers.js";
import { JobWorker } from "@/application/services/job-worker.service.js";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";
import { ConsoleEmailProvider } from "@/infrastructure/email/console-email.provider.js";
import { DbJobQueue } from "@/infrastructure/queue/db-job-queue.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = pino({ level: config.logLevel, name: `${config.serviceName}-worker` });
  const database = createDatabase(config);
  const repositories = createRepositories(database);
  const email = new ConsoleEmailProvider(logger, config.mailFrom);
  const worker = new JobWorker(
    repositories.jobs,
    new DbJobQueue(repositories.jobs),
    createJobHandlers({ repositories, email }),
    config.workerPollIntervalMs,
    (error, jobType) => {
      logger.error({ err: error, jobType }, "job failed");
    },
  );

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "worker shutting down");
    worker.stop();
    await database.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  logger.info("worker started");
  await worker.run();
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Fatal worker error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
