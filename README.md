# Enterprise Core API

Production-oriented backend foundation: identity, RBAC, organizations
(multi-tenant), API keys, audit logging, runtime configuration, notifications
and background jobs — as a **layered modular monolith** (single deployable +
worker process, not microservices). See `CLAUDE.md` for the binding
architecture/coding rules.

**Stack:** Node.js 24 · TypeScript (strict) · Fastify 5 · PostgreSQL/SQLite + Drizzle ·
Redis · Zod · Pino · Vitest · Biome · pnpm · Docker

## Quick start

```bash
cp .env.example .env          # then set a real JWT_SECRET (min 32 chars)
pnpm install
docker compose up -d postgres redis
pnpm db:migrate
pnpm db:seed                  # permissions + system roles (+ optional admin via SEED_ADMIN_*)
pnpm dev                      # http://localhost:3000
pnpm worker                   # background jobs (emails, purges) — separate terminal
```

No Docker handy? SQLite works with the same binary — set
`DATABASE_URL=file:./dev.db` in `.env` (driver switches by URL scheme) and
skip Postgres/Redis (readiness will report Redis down; everything else runs).

## Endpoints

Operational (unversioned):

| Method | Path              | Purpose                                        |
| ------ | ----------------- | ---------------------------------------------- |
| GET    | `/health/live`    | Liveness (process only, never downstream)      |
| GET    | `/health/ready`   | Readiness (DB + Redis probes)                  |
| GET    | `/metrics`        | Prometheus counters/histogram sums             |
| GET    | `/documentation`  | OpenAPI / Swagger UI (`ENABLE_SWAGGER=true`)   |

API (`/api/v1`, JWT `Authorization: Bearer …` or `x-api-key: eca_…`):

| Area | Endpoints |
| ---- | --------- |
| Auth | `POST /auth/register|verify-email|login|refresh|logout|logout-all|forgot-password|reset-password|change-password`, `GET/PATCH /auth/me` |
| Users | `POST/GET /users`, `GET/PATCH/DELETE /users/:id`, `POST /users/:id/reactivate` |
| RBAC | `GET/POST /roles`, `PATCH/DELETE /roles/:id`, `GET /permissions`, `PUT /roles/:id/permissions`, `PUT /users/:id/roles` |
| Organizations | `POST/GET /organizations`, `GET/PATCH /organizations/:organizationId`, `…/members`, `…/invitations`, `POST /organizations/invitations/accept` |
| API keys | `POST/GET /api-keys`, `GET/DELETE /api-keys/:id`, `POST /api-keys/:id/rotate` (+ nested org routes) |
| Audit | `GET /audit-logs`, `GET /audit-logs/:id` |
| Settings | `GET/PUT /settings`, `GET/PUT /settings/:key`, `GET /feature-flags/:key` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` |

Errors always use the stable envelope:

```json
{ "error": { "code": "USER_NOT_FOUND", "message": "User not found", "requestId": "…" } }
```

## Scripts

| Command                    | Purpose                              |
| -------------------------- | ------------------------------------ |
| `pnpm dev` / `pnpm worker` | API / background worker (tsx watch)  |
| `pnpm build` / `pnpm start` / `pnpm start:worker` | Production build / run |
| `pnpm typecheck`           | `tsc --noEmit` (strict)              |
| `pnpm lint` / `pnpm format` | Biome check / format                |
| `pnpm test`                | Unit tests                           |
| `pnpm test:integration`    | Repository integration tests (SQLite) |
| `pnpm test:e2e`            | End-to-end critical workflow + security tests |
| `pnpm db:generate`         | Generate a Drizzle migration (dialect follows `DATABASE_URL`) |
| `pnpm db:migrate`          | Apply migrations                     |
| `pnpm db:seed`             | Seed permissions, system roles, optional admin |

## Architecture

```
Presentation ──▶ Application ──▶ Domain        (domain imports nothing external)
Infrastructure ──▶ implements Application/Domain contracts
src/main.ts / src/worker.ts ── composition roots (only places concretes are wired)
```

Controllers stay thin; use-cases orchestrate; the domain protects invariants;
repositories are interfaces in inner layers, Drizzle implementations per
dialect in `infrastructure/repositories/{postgres,sqlite}/`. No barrel
files — imports always name the concrete file, via the `@/` alias to `src/`.

- 📐 [Architecture](docs/architecture.md) — layers, dependency rule, request
  lifecycle, errors, health, tenancy, worker/outbox, roadmap.
- 🛠 [Operations & Development Guide](docs/operations.md) — setup, every
  environment variable, commands, Docker, worker, seeding, troubleshooting.
- 🚀 [Deployment](docs/deployment.md) — one-click Render Blueprint
  (`render.yml`: web + worker + Postgres + Redis) and self-hosted Docker.
- 📋 [CLAUDE.md](CLAUDE.md) — binding engineering rules for contributors/agents.

## Roadmap

- [x] **Phase 1 — Foundation:** tooling, env validation, DI composition root,
      centralized errors, structured logging, health endpoints, Docker.
- [x] **Phase 2 — Identity:** users, Argon2id credentials, JWT + rotating
      refresh tokens with reuse detection, sessions, lockout, password reset,
      email verification.
- [x] **Phase 3 — Authorization:** RBAC roles/permissions, policies, route guards.
- [x] **Phase 4 — Organizations:** multi-tenancy, membership, invitations, isolation tests.
- [x] **Phase 5 — Platform services:** API keys, audit log, settings/feature flags,
      notifications + DB-outbox worker with retries/dead-letter.
- [x] **Phase 6 — Production readiness:** OpenAPI security schemes, Prometheus
      metrics, CI (GitHub Actions), security/E2E suites, seeding.
