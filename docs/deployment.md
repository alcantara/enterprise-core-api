# Deployment

## Render (Blueprint)

The repo ships [`render.yml`](../render.yml) — a Render Blueprint that
provisions everything with one click:

| Resource | Type | Notes |
| -------- | ---- | ----- |
| `enterprise-core-api` | Web service (Docker) | API; health check on `/health/live`; `preDeployCommand` runs migrations |
| `enterprise-core-worker` | Worker (Docker) | `node dist/worker.js` — notification emails + expired-token purges |
| `enterprise-core-db` | PostgreSQL 16 | `DATABASE_URL` wired via `fromDatabase` |
| `enterprise-redis` | Key Value (Redis) | `REDIS_URL` wired via `fromService` |

Steps: Render Dashboard → **New → Blueprint** → select this repository →
apply. `JWT_SECRET` is generated (`generateValue: true`); Swagger UI is
disabled in production (`ENABLE_SWAGGER=false`) — flip it to `true` if you
want `/documentation` public.

Notes:

- The web service binds to `$PORT` automatically (Render injects it; the app
  reads `PORT` from the environment).
- Migrations run on every deploy via `preDeployCommand`
  (`node dist/infrastructure/database/migrate.js`), before the new version
  receives traffic. Applied migrations are never edited — generate a new
  one for schema changes (`pnpm db:generate`).
- The worker does not issue tokens, but config validation requires
  `JWT_SECRET` everywhere; set the worker's value to the web service's for
  operational consistency.
- Free-tier web services spin down when idle (cold starts); the worker and
  databases have their own plan minimums — adjust `plan:` in `render.yml`
  to your needs.

## Docker Compose (self-hosted)

```bash
cp .env.example .env        # set a real JWT_SECRET
docker compose up -d --build
docker compose exec api node dist/infrastructure/database/migrate.js
docker compose exec api node dist/infrastructure/database/seeders/seed.js
docker compose logs -f api worker
```

Services: `api` (:3000), `worker` (same image, worker entrypoint),
`postgres`, `redis` (with healthchecks; `api`/`worker` wait for Postgres).

## Environment variables in production

See the full table in [operations.md](operations.md#environment-variables).
Production essentials:

- `NODE_ENV=production`, `LOG_LEVEL=info`
- `DATABASE_URL` → managed PostgreSQL (`postgresql://…`)
- `JWT_SECRET` → long random secret, unique per environment
- `CORS_ORIGINS` → explicit app origins only
- `ENABLE_SWAGGER=false` unless `/documentation` is network-protected

## Rollback

Redeploy the previous image/commit from your platform dashboard. Database
rollbacks require a new corrective migration — never edit an applied one.
