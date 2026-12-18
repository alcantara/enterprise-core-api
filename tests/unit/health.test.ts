import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "@/app.js";
import type { HealthChecker } from "@/application/interfaces/health-checker.js";
import type { AppConfig } from "@/config/env.js";

const config: AppConfig = Object.freeze({
  nodeEnv: "test",
  port: 0,
  host: "127.0.0.1",
  serviceName: "enterprise-core-api",
  logLevel: "info",
  corsOrigins: [],
  databaseUrl: "postgresql://user:pass@localhost:5432/enterprise_core",
  databaseKind: "postgres",
  databasePoolMax: 5,
  redisUrl: "redis://localhost:6379",
  rabbitmqUrl: "amqp://localhost:5672",
  jwtSecret: "a".repeat(48),
  jwtAccessExpiresIn: "15m",
  refreshTokenExpiresInDays: 7,
  loginMaxFailedAttempts: 5,
  loginLockoutMinutes: 15,
  workerPollIntervalMs: 2000,
  mailFrom: "no-reply@enterprise-core.local",
  rateLimitMax: 1000,
  rateLimitWindowMs: 60_000,
  bodyLimitBytes: 1_048_576,
  enableSwagger: false,
});

const up: HealthChecker = { name: "database", check: async () => undefined };
const down: HealthChecker = {
  name: "redis",
  check: async () => {
    throw new Error("ECONNREFUSED 127.0.0.1:6379 password=hunter2");
  },
};

describe("health endpoints", () => {
  let readyApp: FastifyInstance;
  let unreadyApp: FastifyInstance;

  beforeAll(async () => {
    readyApp = await buildApp({ config, logger: false, healthCheckers: [up] });
    unreadyApp = await buildApp({ config, logger: false, healthCheckers: [up, down] });
  });

  afterAll(async () => {
    await readyApp.close();
    await unreadyApp.close();
  });

  it("GET /health/live is 200 even when a dependency is down", async () => {
    const res = await unreadyApp.inject({ method: "GET", url: "/health/live" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("GET /health/ready is 200 with up checks when all dependencies pass", async () => {
    const res = await readyApp.inject({ method: "GET", url: "/health/ready" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      status: "ok",
      checks: [{ name: "database", status: "up" }],
    });
  });

  it("GET /health/ready is 503, marks the check down, and never leaks infra detail", async () => {
    const res = await unreadyApp.inject({ method: "GET", url: "/health/ready" });
    expect(res.statusCode).toBe(503);
    const body = res.body;
    expect(body).not.toContain("hunter2");
    expect(body).not.toContain("ECONNREFUSED");
    expect(res.json()).toEqual({
      status: "unavailable",
      checks: [
        { name: "database", status: "up" },
        { name: "redis", status: "down" },
      ],
    });
  });

  it("unknown routes return the stable error envelope with requestId", async () => {
    const res = await readyApp.inject({ method: "GET", url: "/api/v1/nope" });
    expect(res.statusCode).toBe(404);
    const parsed = res.json() as { error: { code: string; requestId: string } };
    expect(parsed.error.code).toBe("ROUTE_NOT_FOUND");
    expect(typeof parsed.error.requestId).toBe("string");
    expect(parsed.error.requestId.length).toBeGreaterThan(0);
  });

  it("security headers are present (helmet)", async () => {
    const res = await readyApp.inject({ method: "GET", url: "/health/live" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});
