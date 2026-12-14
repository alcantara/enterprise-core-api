# Operations & Development Guide

## Prerequisites

- Node.js ≥ 22 (developed on 24), pnpm ≥ 10 (`corepack enable`)
- Docker (for the bundled PostgreSQL 16 + Redis 7), or your own instances

## First run

```bash
cp .env.example .env                 # set JWT_SECRET to ≥32 random chars
pnpm install
docker compose up -d postgres redis  # or: docker compose up -d (adds the API)
pnpm db:generate                     # only when schema changes
pnpm db:migrate
pnpm dev                             # http://localhost:3000
```

Smoke check:

```bash
curl localhost:3000/health/live      # {"status":"ok"}
curl localhost:3000/health/ready     # {"status":"ok","checks":[{"name":"database","status":"up"},{"name":"redis","status":"up"}]}
open localhost:3000/documentation    # Swagger UI (ENABLE_SWAGGER=true)
```

The API boots even if PostgreSQL/Redis are down (connections are lazy);
`/health/ready` stays 503 until both answer. `pnpm dev` uses
`tsx watch --env-file-if-exists=.env`, pretty logs locally, JSON in production.

## Environment variables

Validated fail-fast at startup (`src/config/env.ts`) — invalid config is a
boot error, never a runtime surprise. Never commit a real `.env`.

| Variable | Required | Default | Notes |
| -------- | -------- | ------- | ----- |
| `NODE_ENV` | no | `development` | `development\|test\|staging\|production` |
| `PORT` / `HOST` | no | `3000` / `0.0.0.0` | Listen address |
| `LOG_LEVEL` | no | `info` | Pino level |
| `CORS_ORIGINS` | no | *(empty = CORS off)* | Comma-separated explicit origins |
| `DATABASE_URL` | **yes** | — | `postgresql://…` (Postgres) or `file:./dev.db` / `libsql://…` / `:memory:` (SQLite) |
| `DATABASE_POOL_MAX` | no | `20` | pg pool size |
| `REDIS_URL` | no | `redis://localhost:6379` | `redis://` or `rediss://` |
| `JWT_SECRET` | **yes** | — | Min 32 chars; real secret per environment |
| `JWT_ACCESS_EXPIRES_IN` | no | `15m` | Access-token lifetime |
| `REFRESH_TOKEN_EXPIRES_IN_DAYS` | no | `7` | Refresh-token lifetime |
| `LOGIN_MAX_FAILED_ATTEMPTS` / `LOGIN_LOCKOUT_MINUTES` | no | `5` / `15` | Brute-force lockout |
| `WORKER_POLL_INTERVAL_MS` | no | `2000` | Worker job poll interval |
| `MAIL_FROM` | no | `no-reply@enterprise-core.local` | From address for queued mail |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | no | `100` / `60000` | Global limiter |
| `BODY_LIMIT_BYTES` | no | `1048576` | Max request body |
| `ENABLE_SWAGGER` | no | `true` | Disable in locked-down deployments |

## Commands

| Command | Purpose |
| ------- | ------- |
| `pnpm dev` | Dev server with watch + `.env` |
| `pnpm build` / `pnpm start` / `pnpm start:worker` | Compile to `dist/` / run API or worker compiled |
| `pnpm typecheck` | Strict TS over `src/` + `tests/` |
| `pnpm lint` / `pnpm lint:fix` / `pnpm format` | Biome |
| `pnpm test` | Unit tests (`tests/unit`) |
| `pnpm test:integration` / `pnpm test:e2e` | Repository integration / critical-workflow E2E (SQLite) |
| `pnpm db:generate` / `db:migrate` / `db:push` / `db:studio` / `db:seed` | Drizzle workflow |

## Docker

`docker compose up` runs Postgres, Redis and the API (multi-stage build in
`docker/Dockerfile`, non-root user, image-level `/health/live` healthcheck).
Migrations are **not** auto-applied at boot — run `pnpm db:migrate` as a
deploy step so rollbacks stay boring.

```bash
docker compose up -d
docker compose logs -f api
docker compose down -v   # also drops local data volumes
```

## Tests

- **Unit** (`tests/unit`): env validation, typed errors, health endpoints via
  `app.inject()` with fake checkers.
- **Integration** (`tests/integration`): real Drizzle repositories against a
  migrated SQLite database (unique constraints, permission resolution, job
  claiming, audit append-only).
- **E2E** (`tests/e2e`): the full critical workflow through HTTP —
  register → verify email → login → organization → invite/accept → scoped
  API key → password reset → refresh-reuse revocation → lockout → audit →
  logout — plus security assertions (mass assignment, privilege escalation,
  cross-tenant 404, revoked sessions/keys). Runs on in-memory SQLite via
  `tests/fixtures/build-test-app.ts`; CI (.github/workflows/ci.yml) runs
  lint → typecheck → all suites → build → migration smoke on every push/PR.

## Worker

Emails and periodic purges are queued in the database outbox
(`background_jobs`) and processed by a separate process sharing the
codebase: `pnpm worker` (dev) or `node dist/worker.js` (prod, also a
`worker` service in docker-compose). In dev the console email provider
logs outgoing mail (including verification/reset tokens) — that is the
local mail catcher; production deployments should swap in a real SMTP/SES
`EmailProvider` implementation.

## Seeding

`pnpm db:seed` idempotently creates the permission catalog and system
roles (SUPER_ADMIN, ADMIN, USER). Set `SEED_ADMIN_EMAIL` +
`SEED_ADMIN_PASSWORD` to also create the first SUPER_ADMIN user.

Quality gates before considering work done: `pnpm typecheck && pnpm lint &&
pnpm test && pnpm build` all green. `CLAUDE.md` §19 is the full definition of done.

## Troubleshooting

| Symptom | Likely cause / fix |
| ------- | ------------------ |
| `Invalid environment configuration` at boot | The error lists each offending variable — fix `.env` (see table above) |
| `/health/ready` 503, `database: down` | PostgreSQL unreachable: check `DATABASE_URL`, `docker compose ps/logs postgres` |
| `/health/ready` 503, `redis: down` | Check `REDIS_URL` / `docker compose logs redis` |
| `pnpm install` warns about ignored build scripts | Native deps (`argon2`, `esbuild`) are allow-listed in `pnpm-workspace.yaml`; run `pnpm rebuild argon2 esbuild` if already installed |
| Port 3000 in use | Set `PORT=` in `.env` or stop the other process |
| Swagger UI 404 | `ENABLE_SWAGGER=false` — set it back to `true` |
