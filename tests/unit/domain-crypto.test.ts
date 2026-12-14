import { describe, expect, it } from "vitest";
import { MetricsService } from "@/application/services/metrics.service.js";
import { Organization, slugify } from "@/domain/entities/organization.js";
import { User } from "@/domain/entities/user.js";
import { Email } from "@/domain/value-objects/email.js";
import {
  generateApiKey,
  hashApiKey,
  isApiKeyFormat,
} from "@/infrastructure/cryptography/api-key.js";
import { Argon2PasswordHasher } from "@/infrastructure/cryptography/argon2-password-hasher.js";
import { JoseAccessTokenService } from "@/infrastructure/cryptography/jose-access-token.service.js";
import { DomainException } from "@/shared/errors/app-error.js";

describe("Email value object", () => {
  it("normalizes case and whitespace", () => {
    expect(Email.create("  Alice@Example.COM ").value).toBe("alice@example.com");
  });
  it("rejects invalid addresses", () => {
    expect(() => Email.create("not-an-email")).toThrow(DomainException);
  });
});

describe("User entity", () => {
  it("starts PENDING and activates", () => {
    const user = User.create({ id: "1", email: Email.create("a@b.co"), displayName: "A" });
    expect(user.status).toBe("PENDING");
    user.activate();
    expect(user.status).toBe("ACTIVE");
    expect(user.isActive).toBe(true);
  });
  it("reactivate only from SUSPENDED/DEACTIVATED", () => {
    const user = User.create({ id: "1", email: Email.create("a@b.co"), displayName: "A" });
    expect(() => user.reactivate()).toThrow(DomainException);
    user.activate();
    user.suspend();
    user.reactivate();
    expect(user.status).toBe("ACTIVE");
  });
});

describe("Organization slug", () => {
  it("slugifies names", () => {
    expect(slugify("Acme Inc.")).toBe("acme-inc");
    const org = Organization.create({ id: "1", name: "Acme Inc", createdById: "u1" });
    expect(org.slug).toBe("acme-inc");
  });
});

describe("Argon2PasswordHasher (low cost test params)", () => {
  const hasher = new Argon2PasswordHasher({ memoryCost: 4096, timeCost: 1, parallelism: 1 });
  it("hashes with argon2id and verifies", async () => {
    const hash = await hasher.hash("correct horse battery staple");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await hasher.verify("correct horse battery staple", hash)).toBe(true);
    expect(await hasher.verify("wrong", hash)).toBe(false);
  });
});

describe("JoseAccessTokenService", () => {
  const tokens = new JoseAccessTokenService("a".repeat(48), {
    issuer: "enterprise-core-api",
    audience: "enterprise-core-api",
    expiresIn: "15m",
  });
  it("signs and verifies claims", async () => {
    const token = await tokens.sign({ userId: "u1", sessionId: "s1" });
    const claims = await tokens.verify(token);
    expect(claims.userId).toBe("u1");
    expect(claims.sessionId).toBe("s1");
    expect(claims.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
  it("rejects tampered tokens", async () => {
    const token = await tokens.sign({ userId: "u1", sessionId: "s1" });
    await expect(tokens.verify(`${token}x`)).rejects.toThrow();
  });
});

describe("api key generation", () => {
  it("generates formatted secrets with stable hash", () => {
    const key = generateApiKey();
    expect(isApiKeyFormat(key.secret)).toBe(true);
    expect(key.secret.startsWith(key.prefix)).toBe(true);
    expect(hashApiKey(key.secret)).toBe(key.hash);
    expect(hashApiKey(`${key.secret}x`)).not.toBe(key.hash);
  });
});

describe("MetricsService", () => {
  it("renders prometheus counters", () => {
    const metrics = new MetricsService();
    metrics.record({ method: "GET", route: "/health/live", status: 200, durationMs: 12 });
    metrics.record({ method: "GET", route: "/health/live", status: 200, durationMs: 8 });
    const out = metrics.renderPrometheus();
    expect(out).toContain('http_requests_total{method="GET",route="/health/live",status="200"} 2');
    expect(out).toContain("http_request_duration_seconds_count");
  });
});
