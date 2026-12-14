import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildTestApp, type TestApp } from "@/tests/fixtures/build-test-app.js";

interface ApiResponse {
  status: number;
  // biome-ignore lint/suspicious/noExplicitAny: test helper mirrors raw HTTP JSON payloads
  body: any;
}

describe("critical workflow (e2e, sqlite in-memory)", () => {
  let ctx: TestApp;
  let aliceToken = "";
  let aliceRefresh = "";
  let bobToken = "";
  let carolToken = "";
  let orgId = "";
  let apiKeySecret = "";
  let apiKeyId = "";

  const call = async (
    method: string,
    url: string,
    opts: {
      token?: string;
      apiKey?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {},
  ): Promise<ApiResponse> => {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.token) headers["authorization"] = `Bearer ${opts.token}`;
    if (opts.apiKey) headers["x-api-key"] = opts.apiKey;
    const inject = ctx.app.inject as (
      options: Record<string, unknown>,
    ) => Promise<{ statusCode: number; body: string }>;
    const res = await inject({ method, url, headers, payload: opts.body });
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
  };

  const registerVerified = async (
    email: string,
    displayName: string,
    password = "Password123456!",
  ) => {
    const res = await call("POST", "/api/v1/auth/register", {
      body: { email, password, displayName },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.status).toBe("PENDING");
    await ctx.runWorker();
    const token = ctx.email.lastToken();
    const verify = await call("POST", "/api/v1/auth/verify-email", { body: { token } });
    expect(verify.status, JSON.stringify(verify.body)).toBe(204);
    ctx.email.clear();
    return res.body as { id: string; email: string };
  };

  const login = async (email: string, password = "Password123456!") => {
    const res = await call("POST", "/api/v1/auth/login", { body: { email, password } });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as { accessToken: string; refreshToken: string; user: { id: string } };
  };

  beforeAll(async () => {
    ctx = await buildTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("register → verify email → login → me", async () => {
    const alice = await registerVerified("alice@example.com", "Alice");
    expect(alice.email).toBe("alice@example.com");
    const session = await login("alice@example.com");
    aliceToken = session.accessToken;
    aliceRefresh = session.refreshToken;
    const me = await call("GET", "/api/v1/auth/me", { token: aliceToken });
    expect(me.status).toBe(200);
    expect(me.body.email).toBe("alice@example.com");
  });

  it("login before email verification is rejected", async () => {
    const res = await call("POST", "/api/v1/auth/register", {
      body: { email: "pending@example.com", password: "Password123456!", displayName: "Pending" },
    });
    expect(res.status).toBe(201);
    const loginRes = await call("POST", "/api/v1/auth/login", {
      body: { email: "pending@example.com", password: "Password123456!" },
    });
    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("mass assignment is rejected (strict schemas)", async () => {
    const res = await call("POST", "/api/v1/auth/register", {
      body: {
        email: "mallory@example.com",
        password: "Password123456!",
        displayName: "Mallory",
        role: "SUPER_ADMIN",
      },
    });
    expect(res.status).toBe(400);
  });

  it("unauthenticated access is rejected", async () => {
    const res = await call("GET", "/api/v1/auth/me");
    expect(res.status).toBe(401);
    const list = await call("GET", "/api/v1/users");
    expect(list.status).toBe(401);
  });

  it("create organization makes creator an organization admin", async () => {
    const res = await call("POST", "/api/v1/organizations", {
      token: aliceToken,
      body: { name: "Acme Inc" },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    orgId = res.body.id;
    expect(res.body.slug).toBe("acme-inc");
    const got = await call("GET", `/api/v1/organizations/${orgId}`, { token: aliceToken });
    expect(got.status).toBe(200);
  });

  it("invite → accept → member permissions are scoped", async () => {
    const bob = await registerVerified("bob@example.com", "Bob");
    expect(bob.id).toBeTruthy();
    const invite = await call("POST", `/api/v1/organizations/${orgId}/invitations`, {
      token: aliceToken,
      body: { email: "bob@example.com" },
    });
    expect(invite.status, JSON.stringify(invite.body)).toBe(201);
    await ctx.runWorker();
    const token = ctx.email.lastToken();
    ctx.email.clear();
    const bobSession = await login("bob@example.com");
    bobToken = bobSession.accessToken;
    const accept = await call("POST", "/api/v1/organizations/invitations/accept", {
      token: bobToken,
      body: { token },
    });
    expect(accept.status, JSON.stringify(accept.body)).toBe(200);
    const got = await call("GET", `/api/v1/organizations/${orgId}`, { token: bobToken });
    expect(got.status).toBe(200);
    const patch = await call("PATCH", `/api/v1/organizations/${orgId}`, {
      token: bobToken,
      body: { name: "Hacked" },
    });
    expect(patch.status).toBe(403);
  });

  it("cross-tenant access is hidden (404)", async () => {
    await registerVerified("carol@example.com", "Carol");
    carolToken = (await login("carol@example.com")).accessToken;
    const res = await call("GET", `/api/v1/organizations/${orgId}`, { token: carolToken });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("ORGANIZATION_NOT_FOUND");
  });

  it("privilege escalation: plain member cannot assign roles", async () => {
    const roles = await ctx.repositories.roles.listRoles(null);
    const superAdmin = roles.find((r: { name: string }) => r.name === "SUPER_ADMIN");
    const bobId = (await ctx.repositories.users.findByEmail("bob@example.com"))?.id;
    const res = await call("PUT", `/api/v1/users/${bobId}/roles`, {
      token: bobToken,
      body: { roleIds: [superAdmin?.id] },
    });
    expect(res.status).toBe(403);
  });

  it("api key lifecycle: create (scoped) → use → revoke → rejected", async () => {
    const created = await call("POST", `/api/v1/organizations/${orgId}/api-keys`, {
      token: aliceToken,
      body: { name: "ci", scopes: ["organizations:read"] },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    apiKeySecret = created.body.secret;
    apiKeyId = created.body.id;
    expect(apiKeySecret.startsWith("eca_")).toBe(true);
    expect(created.body.keyHash).toBeUndefined();
    const read = await call("GET", `/api/v1/organizations/${orgId}`, { apiKey: apiKeySecret });
    expect(read.status).toBe(200);
    const write = await call("PATCH", `/api/v1/organizations/${orgId}`, {
      apiKey: apiKeySecret,
      body: { name: "Nope" },
    });
    expect(write.status).toBe(403);
    const revoked = await call("DELETE", `/api/v1/api-keys/${apiKeyId}`, {
      token: aliceToken,
      headers: { "x-organization-id": orgId },
    });
    expect(revoked.status, JSON.stringify(revoked.body)).toBe(204);
    const after = await call("GET", `/api/v1/organizations/${orgId}`, { apiKey: apiKeySecret });
    expect(after.status).toBe(401);
  });

  it("password reset flow via queued email", async () => {
    const forgot = await call("POST", "/api/v1/auth/forgot-password", {
      body: { email: "alice@example.com" },
    });
    expect(forgot.status).toBe(202);
    await ctx.runWorker();
    const token = ctx.email.lastToken();
    ctx.email.clear();
    const reset = await call("POST", "/api/v1/auth/reset-password", {
      body: { token, password: "NewPassword123456!" },
    });
    expect(reset.status, JSON.stringify(reset.body)).toBe(204);
    const oldLogin = await call("POST", "/api/v1/auth/login", {
      body: { email: "alice@example.com", password: "Password123456!" },
    });
    expect(oldLogin.status).toBe(401);
    const session = await login("alice@example.com", "NewPassword123456!");
    aliceToken = session.accessToken;
    aliceRefresh = session.refreshToken;
  });

  it("refresh rotation: reuse of old token revokes the session family", async () => {
    const rotated = await call("POST", "/api/v1/auth/refresh", {
      body: { refreshToken: aliceRefresh },
    });
    expect(rotated.status, JSON.stringify(rotated.body)).toBe(200);
    const reuse = await call("POST", "/api/v1/auth/refresh", {
      body: { refreshToken: aliceRefresh },
    });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe("REFRESH_TOKEN_REUSE_DETECTED");
    const chained = await call("POST", "/api/v1/auth/refresh", {
      body: { refreshToken: rotated.body.refreshToken },
    });
    expect(chained.status).toBe(401);
    const session = await login("alice@example.com", "NewPassword123456!");
    aliceToken = session.accessToken;
    aliceRefresh = session.refreshToken;
  });

  it("account lockout after repeated failures", async () => {
    await registerVerified("dave@example.com", "Dave");
    let lastStatus = 0;
    let lastCode = "";
    for (let i = 0; i < 5; i++) {
      const res = await call("POST", "/api/v1/auth/login", {
        body: { email: "dave@example.com", password: "WrongPassword123!" },
      });
      lastStatus = res.status;
      lastCode = res.body?.error?.code ?? "";
    }
    expect(lastStatus).toBe(423);
    expect(lastCode).toBe("ACCOUNT_LOCKED");
    const correct = await call("POST", "/api/v1/auth/login", {
      body: { email: "dave@example.com", password: "Password123456!" },
    });
    expect(correct.status).toBe(423);
  });

  it("audit log records security events (visible to SUPER_ADMIN)", async () => {
    const aliceId = (await ctx.repositories.users.findByEmail("alice@example.com"))?.id ?? "";
    const superAdmin = await ctx.repositories.roles.findRoleByName("SUPER_ADMIN", null);
    if (superAdmin) await ctx.repositories.roles.assignUserRole(aliceId, superAdmin.id, null);
    const res = await call("GET", "/api/v1/audit-logs?limit=100", { token: aliceToken });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const actions = (res.body.items as Array<{ action: string }>).map((i) => i.action);
    expect(actions).toContain("auth.registered");
    expect(actions).toContain("auth.login_success");
    expect(actions).toContain("organizations.created");
    expect(actions).toContain("api_keys.created");
    expect(actions).toContain("auth.refresh_token_reuse_detected");
  });

  it("logout revokes the session immediately", async () => {
    const session = await login("alice@example.com", "NewPassword123456!");
    const out = await call("POST", "/api/v1/auth/logout", { token: session.accessToken });
    expect(out.status).toBe(204);
    const me = await call("GET", "/api/v1/auth/me", { token: session.accessToken });
    expect(me.status).toBe(401);
  });

  it("settings and feature flags endpoints respond", async () => {
    const put = await call("PUT", "/api/v1/settings/feature:beta-ui", {
      token: aliceToken,
      body: { value: true },
    });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    expect(put.body.version).toBeGreaterThanOrEqual(1);
    const flag = await call("GET", "/api/v1/feature-flags/beta-ui", { token: aliceToken });
    expect(flag.status).toBe(200);
    expect(flag.body).toMatchObject({ key: "feature:beta-ui", enabled: true });
  });

  it("metrics endpoint exposes prometheus counters", async () => {
    const res = await ctx.app.inject({ method: "GET", url: "/metrics" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("http_requests_total");
  });
});
