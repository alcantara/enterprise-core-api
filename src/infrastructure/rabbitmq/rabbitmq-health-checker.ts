import { connect } from "amqplib";
import type { HealthChecker } from "@/application/interfaces/health-checker.js";
import type { AppConfig } from "@/config/env.js";

export function rabbitmqHealthChecker(config: AppConfig): HealthChecker {
  return {
    name: "rabbitmq",
    check: async () => {
      const connection = await connect(config.rabbitmqUrl);
      try {
        const channel = await connection.createChannel();
        await channel.close();
      } finally {
        await connection.close();
      }
    },
  };
}
