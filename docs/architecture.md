# Architecture

Enterprise Core API is a **layered modular monolith**: one deployable
HTTP API (plus a worker process in Phase 5), organized by technical layer —
not microservices, and not barrel-file module containers.

## Layers and dependency rule

```
Presentation ──▶ Application ──▶ Domain
Infrastructure ──▶ implements Application/Domain contracts
```

| Layer          | Path               | May depend on              | Must never do                                  |
| -------------- | ------------------ | -------------------------- | ---------------------------------------------- |
| Presentation   | `src/presentation` | Application                | Business rules; touching Drizzle/Redis directly |
| Application    | `src/application`  | Domain, own interfaces     | Import Fastify, Drizzle, or concrete infra     |
| Domain         | `src/domain`       | Nothing external           | Import any framework/infrastructure            |
| Infrastructure | `src/infrastructure` | Application/Domain contracts | Leak ORM types into domain/API contracts     |
| Shared         | `src/shared`       | Nothing (leaf)             | Depend on any layer above                      |
| Config         | `src/config`       | Shared, infrastructure types | Hide secrets/defaults for production           |

**No barrel files.** There are intentionally no `index.ts` re-export modules:
every import names the concrete file that owns the symbol. This keeps
dependency direction auditable with a plain text search and avoids cycles
through barrels.

**Path alias `@/`** maps to `src/` everywhere (never `../../` relative
climbs): `@/config/env.js`, `@/domain/...`, `@/infrastructure/...`.
Configured in `tsconfig.json` (`paths`), `vitest.config.ts` (resolver), and
rewritten to relative paths in `dist/` by `tsc-alias` during `pnpm build`,
so production Node never sees the alias. `tsx` (dev/migrate/seed) resolves
it from `tsconfig.json` natively.

## Request lifecycle

1. Fastify receives the request; `genReqId` honours an inbound
   `x-request-id` or generates a UUID — used in every log line and error body.
2. Helmet sets security headers; CORS applies only to explicitly configured
   origins; the rate limiter applies globally (`100 req/min` by default,
   health endpoints exempt).
3. The route delegates to a thin controller, which validates input with Zod
   (`parseWith`) and calls exactly one application use-case.
4. Use-cases orchestrate domain objects and repository *interfaces*
   (defined in `src/application/interfaces`), in explicit transactions.
5. Results are serialized by presentation serializers — ORM rows and domain
   entities are never returned verbatim.
6. Any thrown `AppError` is mapped centrally by
   `registerErrorHandler` (see Errors). Anything else is logged with full
   context and answered as a generic `500 INTERNAL_ERROR`.

## Composition root

`src/main.ts` is the only place concrete infrastructure is instantiated
(PostgreSQL pool, Redis client, health checkers) and injected into
`buildApp()` (`src/app.ts`) via constructor contracts. There is no global
service locator and no singleton container. Tests call `buildApp()` with fake
`HealthChecker`s and `logger: false`, then use `app.inject()` — no ports,
no real database needed.

```ts
const app = await buildApp({
  config,
  healthCheckers: [databaseHealthChecker(database), redisHealthChecker(redis)],
});
```

## Errors

Hierarchy (`src/shared/errors/app-error.ts`): `DomainException` (422),
`ValidationException` (400, with per-field `details`), `AuthenticationException`
(401), `AuthorizationException` (403), `ResourceNotFoundException` (404),
`ConflictException` (409), `InfrastructureException` (503).

Stable wire format — codes are part of the API contract, messages are safe
to display, internals/stack traces never leave the server:

```json
{ "error": { "code": "USER_NOT_FOUND", "message": "User not found", "requestId": "…" } }
```

## Health semantics

- `GET /health/live` — 200 while the process runs. Deliberately ignores
  downstream dependencies so orchestrators don't kill a healthy process
  during a database outage.
- `GET /health/ready` — 200 only when every checker passes (PostgreSQL
  `SELECT 1`, Redis `PING`); otherwise 503 with `up`/`down` per check.
  Dependency error text goes to server logs only — never to clients.

## Database

PostgreSQL is the production source of truth; Redis is coordination/cache/
queue only. The same binary can also run on **SQLite (via libSQL)** — the
driver is selected purely by the `DATABASE_URL` scheme
(`postgresql://`/`postgres://` → Postgres; `file:`, `libsql://`, `https://`,
`:memory:` → SQLite), resolved once in `src/config/database.ts` over
`src/infrastructure/database/drivers/{postgres,sqlite}.ts`. Each dialect has
its own Drizzle schema files (`schema/postgres/`, `schema/sqlite/` — same
logical model, dialect types) and its own migration folder
(`migrations/postgres/`, `migrations/sqlite/`); `drizzle.config.ts` and
`db:migrate` switch together with the URL. Use SQLite for local dev/tests
and demos; multi-writer enterprise deployments stay on PostgreSQL.

Migrations are generated with `pnpm db:generate`, reviewed, and applied with
`pnpm db:migrate`; applied migrations are never edited. Identity, RBAC,
organization and platform tables each have their own migration — in both
dialects.

## Identity & authorization

- Passwords: Argon2id (`Argon2PasswordHasher`); login is enumeration-safe
  (constant generic `INVALID_CREDENTIALS`, dummy-hash verify, per-account
  lockout after `LOGIN_MAX_FAILED_ATTEMPTS`).
- Access tokens: short-lived HS256 JWTs (`jose`) carrying `sid`; the
  session row is re-checked per request, so logout/revocation is immediate.
- Refresh tokens: opaque, stored as SHA-256 hashes, rotated on every use;
  presenting an already-rotated token revokes the whole session family and
  writes an audit event (`auth.refresh_token_reuse_detected`).
- Authorization: `authenticate` accepts Bearer JWTs or `x-api-key`;
  `requirePermission` resolves fresh DB permissions per request (global +
  organization-scoped roles), checks tenant membership from the route
  (never trusting a client-supplied org id), and hides other tenants' orgs
  behind 404. API keys can never mint/escalate other keys: creation only
  grants scopes the caller already holds.

## Background worker (outbox)

Notifications, deliveries and jobs live in the database (`notifications`,
`notification_deliveries`, `background_jobs`) — the transactional-outbox
shape: the API writes rows synchronously, `src/worker.ts` polls and
processes them with retries (exponential backoff, dead-letter after
`maxAttempts`). Handlers: `notification.email`, `auth.purge_expired`.
Email goes through the `EmailProvider` port (console provider in dev;
swap in SMTP/SES without touching use-cases). This keeps the queue working
identically on Postgres and SQLite; Redis remains cache/coordination.

## Observability

Pino JSON logs with request correlation ids; `GET /metrics` exposes
Prometheus counters (`http_requests_total`, duration sum/count per
method+route-template+status) recorded in an `onResponse` hook.

## Multi-tenancy

Every organization-scoped row carries `organization_id`; repositories are
tenant-aware; tenant context always comes from the validated session/membership,
never from a client-supplied ID alone. Cross-tenant tests are a release gate
(see `CLAUDE.md` §13).

## Roadmap

| Phase | Scope | Status |
| ----- | ----- | ------ |
| 1 | Foundation: tooling, env validation, DI root, errors, logging, health, Docker | ✅ Done |
| 2 | Identity: users, Argon2id, JWT + rotating refresh tokens, sessions | ✅ Done |
| 3 | Authorization: RBAC, policies, route guards | ✅ Done |
| 4 | Organizations: tenancy, membership, invitations | ✅ Done |
| 5 | Platform: API keys, audit, settings/flags, notifications, worker/outbox | ✅ Done |
| 6 | Production: security/E2E tests, CI/CD, metrics | ✅ Done |
