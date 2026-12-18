import pino from "pino";
import { createJobHandlers } from "@/application/services/job-handlers.js";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";
import { ConsoleEmailProvider } from "@/infrastructure/email/console-email.provider.js";
import { RabbitMqJobQueue } from "@/infrastructure/queue/rabbit-mq-job-queue.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = pino({ level: config.logLevel, name: `${config.serviceName}-worker` });
  const database = createDatabase(config);
  const repositories = createRepositories(database);
  const email = new ConsoleEmailProvider(logger, config.mailFrom);
  const handlers = createJobHandlers({ repositories, email });

  const queue = new RabbitMqJobQueue(config.rabbitmqUrl, repositories.jobs, logger);

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "worker shutting down");
    await queue.close();
    await database.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  logger.info("worker started");
  await queue.startConsuming(async (type, payload) => {
    const handler = handlers[type];
    if (!handler) {
      logger.warn({ type }, "No handler registered, skipping");
      return;
    }
    try {
      await handler(payload);
      logger.debug({ type }, "Job processed");
    } catch (error) {
      logger.error({ err: error, type }, "Job failed");
      throw error;
    }
  });
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Fatal worker error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
