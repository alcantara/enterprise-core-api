import { describe, expect, it } from "vitest";
import { parseEnv } from "@/config/env.js";

const base = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/enterprise_core",
  JWT_SECRET: "a".repeat(48),
};

describe("parseEnv", () => {
  it("applies defaults and derives CORS origins", () => {
    const config = parseEnv({ ...base, CORS_ORIGINS: "https://a.example, https://b.example" });
    expect(config.port).toBe(3000);
    expect(config.nodeEnv).toBe("development");
    expect(config.corsOrigins).toEqual(["https://a.example", "https://b.example"]);
    expect(config.enableSwagger).toBe(true);
  });

  it("fails fast when JWT_SECRET is too short or absent", () => {
    expect(() => parseEnv({ ...base, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
    expect(() => parseEnv({ DATABASE_URL: base.DATABASE_URL })).toThrow(/JWT_SECRET/);
  });

  it("fails fast on a non-PostgreSQL DATABASE_URL and non-Redis REDIS_URL", () => {
    expect(() => parseEnv({ ...base, DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /DATABASE_URL/,
    );
    expect(() => parseEnv({ ...base, REDIS_URL: "http://localhost" })).toThrow(/REDIS_URL/);
  });

  it("parses ENABLE_SWAGGER=false", () => {
    expect(parseEnv({ ...base, ENABLE_SWAGGER: "false" }).enableSwagger).toBe(false);
  });
});
