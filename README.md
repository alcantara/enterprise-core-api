# Enterprise Core API

Production-oriented backend foundation: identity, RBAC, organizations
(multi-tenant), API keys, audit logging, runtime configuration, notifications
and background jobs — as a **layered modular monolith** (single deployable +
worker process, not microservices). See `CLAUDE.md` for the binding
architecture/coding rules.

**Stack:** Node.js 24 · TypeScript (strict) · Fastify 5 · PostgreSQL + Drizzle ·
Redis · Zod · Pino · Vitest · Biome · pnpm · Docker

## Quick start

```bash
cp .env.example .env          # then set a real JWT_SECRET (min 32 chars)
pnpm install
docker compose up -d postgres redis
pnpm db:generate              # first time: create the initial migration
pnpm db:migrate
pnpm dev                      # http://localhost:3000
```

Without Docker for Postgres/Redis, point `DATABASE_URL` / `REDIS_URL` in
`.env` at your own instances. The API still boots if they are briefly
unavailable — `GET /health/ready` reports 503 until both respond.

## Endpoints (Phase 1)

| Method | Path              | Purpose                                        |
| ------ | ----------------- | ---------------------------------------------- |
| GET    | `/health/live`    | Liveness (process only, never downstream)      |
| GET    | `/health/ready`   | Readiness (Postgres + Redis probes)            |
| GET    | `/documentation`  | OpenAPI / Swagger UI (`ENABLE_SWAGGER=true`)   |
| —      | `/api/v1/*`       | Versioned API surface (Phase 2+: auth, users…) |

Errors always use the stable envelope:

```json
{ "error": { "code": "USER_NOT_FOUND", "message": "User not found", "requestId": "…" } }
```

## Scripts

| Command                    | Purpose                              |
| -------------------------- | ------------------------------------ |
| `pnpm dev`                 | Dev server (tsx watch)               |
| `pnpm build` / `pnpm start` | Production build / run              |
| `pnpm typecheck`           | `tsc --noEmit` (strict)              |
| `pnpm lint` / `pnpm format` | Biome check / format                |
| `pnpm test`                | Unit tests                           |
| `pnpm test:integration`    | Integration tests (Testcontainers)   |
| `pnpm test:e2e`            | End-to-end tests                     |
| `pnpm db:generate`         | Generate a Drizzle migration         |
| `pnpm db:migrate`          | Apply migrations                     |
| `pnpm db:seed`             | Seed development data                |

## Architecture

```
Presentation ──▶ Application ──▶ Domain        (domain imports nothing external)
Infrastructure ──▶ implements Application/Domain contracts
src/main.ts    ── composition root (only place concretes are wired)
```

Controllers stay thin; use-cases orchestrate; the domain protects invariants;
repositories are interfaces in inner layers, Drizzle implementations in
`infrastructure/`. No barrel files — imports always name the concrete file.

- 📐 [Architecture](docs/architecture.md) — layers, dependency rule, request
  lifecycle, errors, health semantics, roadmap.
- 🛠 [Operations & Development Guide](docs/operations.md) — setup, every
  environment variable, commands, Docker, tests, troubleshooting.
- 📋 [CLAUDE.md](CLAUDE.md) — binding engineering rules for contributors/agents.

## Roadmap

- [x] **Phase 1 — Foundation:** tooling, env validation, DI composition root,
      centralized errors, structured logging, health endpoints, Docker.
- [ ] **Phase 2 — Identity:** users, Argon2id credentials, JWT + rotating
      refresh tokens, sessions, password reset, email verification.
- [ ] **Phase 3 — Authorization:** RBAC roles/permissions, policies, route guards.
- [ ] **Phase 4 — Organizations:** multi-tenancy, membership, invitations, isolation tests.
- [ ] **Phase 5 — Platform services:** API keys, audit log, settings/feature flags,
      notifications + Redis worker/outbox.
- [ ] **Phase 6 — Production readiness:** OpenAPI completion, security/E2E tests,
      CI/CD (GitHub Actions), metrics/tracing.
