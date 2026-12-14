import type { FastifyReply, FastifyRequest } from "fastify";
import type { HealthService } from "@/application/services/health.service.js";

export class HealthController {
  constructor(private readonly health: HealthService) {}

  live = (_request: FastifyRequest, reply: FastifyReply): FastifyReply => {
    return reply.status(200).send({ status: "ok" });
  };

  ready = async (request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const report = await this.health.readiness();
    if (!report.ready) {
      request.log.error({ checks: report.checks }, "readiness check failed");
    }
    return reply.status(report.ready ? 200 : 503).send({
      status: report.ready ? "ok" : "unavailable",
      checks: report.checks.map((check) => ({ name: check.name, status: check.status })),
    });
  };
}
