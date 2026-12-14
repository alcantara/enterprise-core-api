# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Render Blueprint (`render.yml`): web + worker + Postgres + Key Value (Redis), with pre-deploy migrations.
- Deployment guide (`docs/deployment.md`) covering Render and Docker.
- `SECURITY.md` reporting policy and hardening checklist.
- OpenAPI verification endpoint coverage in tests (`/documentation/json`).

### Changed
- Dockerfile healthcheck now honours `$PORT` (Render injects it).

## [0.1.0]

### Added
- Phase 1 — Foundation: layered architecture, env validation, DI composition
  roots, centralized errors, structured logging, health endpoints, Docker.
- Phase 2 — Identity: Argon2id credentials, JWT access tokens, rotating
  refresh tokens with reuse detection, sessions, lockout, email
  verification, password reset, user management.
- Phase 3 — Authorization: RBAC (global + organization-scoped roles),
  permission resolution, route guards.
- Phase 4 — Organizations: multi-tenancy, membership, invitations,
  cross-tenant isolation (404).
- Phase 5 — Platform: API keys with scopes, audit logging, system settings
  and feature flags, notifications with DB-outbox worker (retries/dead-letter).
- Phase 6 — Production: OpenAPI/Swagger UI, Prometheus `/metrics`, GitHub
  Actions CI, unit/integration/E2E security suites, seeding.
- Database switch by `DATABASE_URL` scheme: PostgreSQL or SQLite (libSQL).
