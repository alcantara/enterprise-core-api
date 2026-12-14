import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestApp, type TestApp } from "@/tests/fixtures/build-test-app.js";

describe("openapi document", () => {
  let ctx: TestApp;
  beforeAll(async () => {
    ctx = await buildTestApp({ enableSwagger: true });
  });
  afterAll(async () => {
    await ctx.close();
  });

  it("serves a 3.x spec with all api paths and security schemes", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/documentation/json" });
    expect(res.statusCode).toBe(200);
    const spec = res.json() as {
      openapi: string;
      security?: Array<Record<string, string[]>>;
      paths: Record<string, Record<string, { security?: unknown[]; requestBody?: unknown }>>;
      components: { securitySchemes: Record<string, unknown> };
    };
    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(40);
    expect(spec.components.securitySchemes).toHaveProperty("bearerAuth");
    expect(spec.components.securitySchemes).toHaveProperty("apiKeyAuth");
    expect(spec.security?.length).toBeGreaterThan(0);
  });

  it("documents request bodies and public vs protected operations", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/documentation/json" });
    const spec = res.json() as {
      paths: Record<string, Record<string, { security?: unknown[]; requestBody?: unknown }>>;
    };
    const login = spec.paths["/auth/login"]?.["post"];
    expect(login?.requestBody).toBeDefined();
    expect(login?.security).toEqual([]);
    const register = spec.paths["/auth/register"]?.["post"];
    expect(register?.requestBody).toBeDefined();
    expect(register?.security).toEqual([]);
    const createOrg = spec.paths["/organizations"]?.["post"];
    expect(createOrg?.requestBody).toBeDefined();
    expect(createOrg?.security).toBeUndefined();
  });

  it("swagger ui is served", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/documentation" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("swagger");
  });
});
