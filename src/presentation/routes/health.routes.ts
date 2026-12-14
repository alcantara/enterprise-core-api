import type { FastifyInstance } from "fastify";
import type { HealthController } from "@/presentation/controllers/health.controller.js";

export async function registerHealthRoutes(
  app: FastifyInstance,
  controller: HealthController,
): Promise<void> {
  const schema = {
    tags: ["operations"],
    response: {
      200: {
        type: "object",
        required: ["status"],
        properties: {
          status: { type: "string" },
          checks: {
            type: "array",
            items: {
              type: "object",
              required: ["name", "status"],
              properties: {
                name: { type: "string" },
                status: { type: "string", enum: ["up", "down"] },
              },
            },
          },
        },
      },
      503: {
        type: "object",
        required: ["status", "checks"],
        properties: {
          status: { type: "string" },
          checks: {
            type: "array",
            items: {
              type: "object",
              required: ["name", "status"],
              properties: {
                name: { type: "string" },
                status: { type: "string", enum: ["up", "down"] },
              },
            },
          },
        },
      },
    },
  } as const;

  app.get("/health/live", { schema, config: { rateLimit: false } }, controller.live);
  app.get("/health/ready", { schema, config: { rateLimit: false } }, controller.ready);
}
