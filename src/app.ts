import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify, { type FastifyInstance } from "fastify";
import type { AccessTokenService } from "@/application/interfaces/access-token-service.js";
import type { HealthChecker } from "@/application/interfaces/health-checker.js";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { HealthService } from "@/application/services/health.service.js";
import { MetricsService } from "@/application/services/metrics.service.js";
import type { AppConfig } from "@/config/env.js";
import { HealthController } from "@/presentation/controllers/health.controller.js";
import { registerErrorHandler } from "@/presentation/middlewares/error-handler.js";
import { registerApiRoutes } from "@/presentation/routes/api.routes.js";
import { registerHealthRoutes } from "@/presentation/routes/health.routes.js";

export interface BuildAppOptions {
  readonly config: AppConfig;
  readonly healthCheckers?: readonly HealthChecker[];
  readonly logger?: false | { level: string };
  readonly services?: ApplicationServices;
  readonly accessTokens?: AccessTokenService;
  readonly metrics?: MetricsService;
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { config } = options;
  const metrics = options.metrics ?? new MetricsService();
  const app = Fastify({
    logger:
      options.logger !== undefined
        ? options.logger
        : config.nodeEnv === "development"
          ? { level: config.logLevel, transport: { target: "pino-pretty" } }
          : { level: config.logLevel },
    bodyLimit: config.bodyLimitBytes,
    requestTimeout: 30_000,
    connectionTimeout: 10_000,
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      const value = Array.isArray(incoming) ? incoming[0] : incoming;
      return value !== undefined && value.length > 0 ? value : crypto.randomUUID();
    },
  });

  app.addHook("onResponse", (request, reply, done) => {
    const route = request.routeOptions?.url ?? request.url;
    metrics.record({
      method: request.method,
      route,
      status: reply.statusCode,
      durationMs: reply.elapsedTime,
    });
    done();
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  if (config.corsOrigins.length > 0) {
    await app.register(cors, { origin: [...config.corsOrigins], credentials: true });
  }
  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindowMs,
  });

  if (config.enableSwagger) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: "Enterprise Core API",
          description:
            "Production-oriented backend foundation: identity, RBAC, organizations, multi-tenancy, API keys, audit logging, settings, feature flags, notifications, and background jobs (email delivery, token purges) via RabbitMQ.",
          version: "1.0.0",
          contact: {
            name: "Enterprise Core API",
            url: "https://example.com",
            email: "ops@enterprise-core.local",
          },
          license: { name: "Proprietary", url: "https://example.com/license" },
        },
        servers: [{ url: "/api/v1" }],
        security: [{ bearerAuth: [] }, { apiKeyAuth: [] }],
        components: {
          securitySchemes: {
            bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
            apiKeyAuth: { type: "apiKey", in: "header", name: "x-api-key" },
          },
        },
      },
    });
    await app.register(swaggerUi, { routePrefix: "/documentation" });
  }

  registerErrorHandler(app);

  const health = new HealthService(options.healthCheckers ?? []);
  const healthController = new HealthController(health);
  await registerHealthRoutes(app, healthController);

  app.get("/metrics", { config: { rateLimit: false } }, async (_request, reply) => {
    return reply.type("text/plain; version=0.0.4").send(metrics.renderPrometheus());
  });

  if (options.services && options.accessTokens) {
    const services = options.services;
    const accessTokens = options.accessTokens;
    await app.register(
      async (api) => {
        await registerApiRoutes(api, { services, accessTokens });
      },
      { prefix: "/api/v1" },
    );
  }

  await app.ready();
  return app;
}
