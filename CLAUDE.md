# Enterprise Core API

## 1. Project Overview

Enterprise Core API is a production-oriented backend foundation designed to provide essential enterprise capabilities through a secure, maintainable, and well-structured REST API.

The system provides:

- Authentication and identity management.
- User management.
- Role-Based Access Control (RBAC).
- Organization management.
- Multi-tenant data isolation.
- API key management.
- Audit logging.
- System configuration.
- Notifications.
- Background job processing.
- Health checks and observability.

### Main Objective

Build a strong enterprise backend with:

- Clear architectural boundaries.
- Object-oriented programming.
- Strict TypeScript.
- Explicit business rules.
- Secure-by-default behavior.
- Testable application logic.
- Minimal unnecessary abstractions.
- Code Quality
- Engineering Quality

The priority is engineering quality, not architectural complexity.

---

## 2. Technology Stack

Use the following technologies:

| Technology  | Responsibility                 |
| ----------- | ------------------------------ |
| Node.js     | Runtime                        |
| TypeScript  | Programming language           |
| pnpm        | Package manager                |
| Fastify     | HTTP framework                 |
| PostgreSQL  | Primary database               |
| Drizzle ORM | Database access                |
| Redis       | Cache and queue infrastructure |
| Zod         | Runtime validation             |
| Pino        | Structured logging             |
| Vitest      | Testing                        |
| Biome       | Formatting and linting         |
| Docker      | Containerization               |
| OpenAPI     | API documentation              |

Additional libraries:

- Argon2 for password hashing.
- jose for JWT handling.
- @fastify/helmet for HTTP security.
- @fastify/rate-limit for rate limiting.
- @fastify/swagger for OpenAPI.
- @fastify/swagger-ui for documentation.
- Testcontainers for infrastructure integration tests.

Do not introduce additional dependencies without a concrete technical reason.

---

## 3. Architecture

### Architectural Style

Use Layered Architecture with Object-Oriented Design and Dependency Inversion.

The application is a single deployable backend with a separate background worker process when required.

Do not implement microservices.

Do not introduce an unnecessarily complex modular architecture.

### Main Layers

#### Presentation Layer

Responsible for HTTP communication.

Contains:

- Controllers.
- Routes.
- Middlewares.
- Request schemas.
- Response serializers.
- HTTP-specific error mapping.

Rules:

- Controllers must remain thin.
- Never implement business rules in controllers.
- Never access the database directly.
- Validate incoming requests.
- Delegate operations to application use cases.

#### Application Layer

Responsible for application orchestration.

Contains:

- Use cases.
- Application services.
- DTOs.
- Repository contracts.
- Application interfaces.
- Authorization policies.

Rules:

- Coordinate domain objects and infrastructure contracts.
- Define transaction boundaries.
- Keep application workflows explicit.
- Avoid framework-specific dependencies where possible.

#### Domain Layer

Responsible for business rules and invariants.

Contains:

- Entities.
- Value Objects.
- Domain Services.
- Domain Events.
- Domain Exceptions.
- Enumerations.

Rules:

- Domain logic must not depend on Fastify.
- Domain logic must not depend on Drizzle.
- Domain logic must not depend on Redis.
- Protect business invariants.
- Prefer encapsulation.
- Avoid anemic domain models when behavior belongs in the domain.

#### Infrastructure Layer

Responsible for technical implementations.

Contains:

- Database connections.
- Repository implementations.
- Drizzle schemas.
- Database migrations.
- Redis adapters.
- Cryptographic implementations.
- Email providers.
- Queue infrastructure.
- Logging implementations.

Rules:

- Implement interfaces defined by inner layers.
- Keep infrastructure details isolated.
- Never leak ORM-specific types into domain entities.

### Dependency Direction

Presentation -> Application -> Domain

Infrastructure -> Application Contracts / Domain Contracts

The Domain Layer must remain independent of external infrastructure.

---

## 4. Object-Oriented Programming Standards

Use OOP consistently.

Prioritize:

- Encapsulation.
- Abstraction.
- Polymorphism.
- Composition.
- Dependency Inversion.
- Single Responsibility.
- Interface Segregation.

### Class Design

Classes should have one clear responsibility.

Prefer constructor injection.

Prefer composition over inheritance.

Use inheritance only when a meaningful subtype relationship exists.

Avoid:

- God Objects.
- Deep inheritance hierarchies.
- Global mutable state.
- Static service containers.
- Unnecessary singleton patterns.
- Anemic models where domain behavior belongs.
- Excessive interfaces.
- Unnecessary factories.
- Generic abstractions without real use cases.

### Interfaces

Create interfaces at architectural boundaries.

Examples:

- UserRepository.
- OrganizationRepository.
- PasswordHasher.
- TokenService.
- EmailProvider.
- CacheProvider.
- UnitOfWork.

Do not create interfaces for every class automatically.

### Use Cases

Application operations should be explicit.

Examples:

- RegisterUserUseCase.
- AuthenticateUserUseCase.
- RefreshSessionUseCase.
- CreateOrganizationUseCase.
- AssignRoleUseCase.
- GenerateApiKeyUseCase.
- RevokeApiKeyUseCase.

Each use case should have a clear input, output, and responsibility.

---

## 5. Project Structure

Follow this structure:

```text
src/
├── main.ts
├── app.ts
│
├── presentation/
│   ├── controllers/
│   ├── routes/
│   ├── middlewares/
│   ├── schemas/
│   └── serializers/
│
├── application/
│   ├── use-cases/
│   ├── services/
│   ├── dto/
│   ├── interfaces/
│   └── policies/
│
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── services/
│   ├── events/
│   ├── exceptions/
│   └── enums/
│
├── infrastructure/
│   ├── database/
│   │   ├── schema/
│   │   ├── migrations/
│   │   └── seeders/
│   ├── repositories/
│   ├── cache/
│   ├── cryptography/
│   ├── queue/
│   ├── email/
│   └── logging/
│
├── shared/
│   ├── errors/
│   ├── types/
│   ├── constants/
│   └── utils/
│
└── config/
    ├── env.ts
    ├── database.ts
    ├── redis.ts
    └── server.ts

tests/
├── unit/
├── integration/
├── e2e/
└── fixtures/

scripts/
docs/
docker/
```

Do not create directories without a concrete need.

Preserve architectural consistency when expanding the codebase.

---

## 6. Coding Standards

### TypeScript

Use strict TypeScript.

Required compiler options:

- strict.
- noImplicitAny.
- strictNullChecks.
- noUncheckedIndexedAccess.
- exactOptionalPropertyTypes.
- noImplicitOverride.
- useUnknownInCatchVariables.

Rules:

- Never use `any` unless strictly justified.
- Prefer `unknown` for untrusted data.
- Avoid unsafe type assertions.
- Explicitly type public contracts.
- Avoid duplicated type definitions.
- Keep domain types independent of database types.
- Use readonly where immutability is appropriate.
- Use enums or literal unions consistently.

### Naming Conventions

- Classes: PascalCase.
- Interfaces: PascalCase.
- Methods: camelCase.
- Variables: camelCase.
- Constants: UPPER_SNAKE_CASE where appropriate.
- Files: kebab-case.
- Use cases: verb-noun-use-case.
- Exceptions: descriptive names ending in Exception.

Examples:

- UserRepository.
- CreateUserUseCase.
- PasswordHasher.
- UserNotFoundException.
- organization.repository.ts.
- create-user.use-case.ts.

### Code Quality

- Keep methods focused.
- Avoid duplicated logic.
- Avoid deeply nested conditionals.
- Use early returns where appropriate.
- Prefer explicit behavior over clever abstractions.
- Do not suppress TypeScript errors without justification.
- Do not leave TODO comments for unfinished required functionality.

---

## 7. Database Standards

Use PostgreSQL with Drizzle ORM.

### Requirements

- UUID primary keys.
- Foreign key constraints.
- Unique constraints.
- Appropriate indexes.
- Explicit database migrations.
- Transactions for multi-step operations.
- UTC timestamps.
- Connection pooling.
- Parameterized queries.
- Referential integrity.

### Database Rules

- Never access Drizzle directly from controllers.
- Never expose ORM models as API response contracts.
- Keep database schemas in infrastructure.
- Map persistence records to domain objects.
- Define repository interfaces in inner layers.
- Handle database errors explicitly.
- Never rely exclusively on application validation for data integrity.

### Multi-Tenancy

Organization-scoped operations must validate tenant context.

Requirements:

- Explicit organization ownership.
- Tenant-aware repository queries.
- Membership validation.
- Permission validation.
- Cross-tenant access prevention.
- Security tests for tenant isolation.

Consider PostgreSQL Row-Level Security as defense in depth.

---

## 8. Authentication and Security

Security is a fundamental application requirement.

### Authentication

Implement:

- User registration.
- Login.
- Access tokens.
- Refresh tokens.
- Refresh token rotation.
- Session management.
- Logout.
- Password reset.
- Email verification.
- Account status validation.

### Password Security

Use Argon2id.

Never:

- Store plaintext passwords.
- Log credentials.
- Return password hashes.
- Expose authentication secrets.

### Token Security

- Use short-lived access tokens.
- Store refresh tokens as hashes.
- Rotate refresh tokens.
- Detect refresh-token reuse.
- Support token revocation.
- Validate token expiration.
- Validate issuer and audience where applicable.

### Authorization

Implement RBAC.

Permissions must be checked server-side.

Never trust permissions, organization IDs, or user IDs supplied by clients without validation.

### API Security

Implement:

- Rate limiting.
- CORS restrictions.
- Security headers.
- Input validation.
- Request size limits.
- Safe error responses.
- Secure secret management.
- Brute-force protection.
- Protection against mass assignment.
- Protection against insecure direct object references.

Follow relevant OWASP API Security guidance.

---

## 9. API Design

Use REST.

Base path:

`/api/v1`

Requirements:

- Consistent resource naming.
- Correct HTTP methods.
- Correct HTTP status codes.
- Consistent response structures.
- Request validation.
- Response serialization.
- Pagination.
- Filtering.
- Sorting.
- Stable error codes.
- OpenAPI documentation.

### Error Response

Use a consistent format:

```json
{
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "User not found",
    "requestId": "request-id"
  }
}
```

Never expose internal stack traces or infrastructure details.

### Versioning

Use explicit API versions.

Do not introduce breaking API changes without an intentional versioning strategy.

---

## 10. Error Handling

Implement centralized error handling.

Use typed application and domain exceptions.

Expected categories:

- DomainException.
- ValidationException.
- AuthenticationException.
- AuthorizationException.
- ResourceNotFoundException.
- InfrastructureException.

Rules:

- Separate business errors from technical failures.
- Map exceptions to HTTP responses centrally.
- Preserve useful error context internally.
- Log unexpected failures.
- Avoid exposing sensitive details.
- Do not silently swallow errors.

---

## 11. Background Processing

Use Redis-backed queues when asynchronous execution is required.

Responsibilities:

- Email delivery.
- Expired session cleanup.
- Invitation expiration.
- Notification processing.
- Audit exports.

Requirements:

- Retry policies.
- Idempotent jobs.
- Failure tracking.
- Dead-letter handling.
- Graceful worker shutdown.

Consider the transactional outbox pattern when database changes and event publication must remain consistent.

The worker may share the application's domain and infrastructure code. Do not create a separate microservice architecture.

---

## 12. Observability

Use Pino for structured logging.

Include relevant metadata:

- timestamp.
- level.
- requestId.
- correlationId.
- userId when available.
- organizationId when available.
- method.
- path.
- statusCode.
- duration.

Never log passwords, tokens, secrets, or sensitive request payloads.

Implement:

- Liveness endpoint.
- Readiness endpoint.
- Database health checks.
- Redis health checks.
- Request correlation.
- Error monitoring.

Consider OpenTelemetry and Prometheus when appropriate.

Endpoints:

- GET /health/live
- GET /health/ready
- GET /metrics

---

## 13. Testing Standards

Use Vitest.

### Unit Tests

Test:

- Domain entities.
- Value Objects.
- Business invariants.
- Use cases.
- Application services.
- Authorization policies.

### Integration Tests

Test:

- PostgreSQL repositories.
- Transactions.
- Database constraints.
- Redis integrations.
- Cryptographic implementations.
- Queue processing.

### E2E Tests

Test complete workflows:

- Registration.
- Authentication.
- Session refresh.
- User management.
- Organization creation.
- Member invitations.
- Role assignment.
- Permission verification.
- API key generation.
- API key revocation.
- Audit history.
- Logout.

### Security Tests

Explicitly verify:

- Unauthorized access.
- Privilege escalation.
- Cross-tenant access.
- Expired tokens.
- Revoked sessions.
- Refresh-token reuse.
- Invalid API key scopes.
- Mass assignment.
- Concurrent operations.

Prioritize critical behavior over arbitrary coverage percentages.

---

## 14. Performance

Prioritize correctness before optimization.

Use:

- Database indexes.
- Efficient SQL queries.
- Connection pooling.
- Pagination.
- Redis caching where appropriate.
- Request timeouts.
- Efficient serialization.
- Asynchronous processing.

Avoid:

- N+1 queries.
- Unbounded collection responses.
- Unnecessary database calls.
- Blocking operations in HTTP request handlers.
- Premature caching.

Measure performance before introducing optimization complexity.

---

## 15. Environment Configuration

All environment variables must be validated at startup.

Required configuration categories:

- Application.
- Database.
- Redis.
- Authentication.
- Logging.
- External providers.

Rules:

- Never hardcode secrets.
- Never commit `.env`.
- Maintain `.env.example`.
- Fail fast on invalid configuration.
- Separate development and production settings.
- Use secure production secret management.

---

## 16. Development Commands

Maintain scripts for:

- dev.
- build.
- start.
- typecheck.
- lint.
- format.
- test.
- test:integration.
- test:e2e.
- db:generate.
- db:migrate.
- db:seed.

Use pnpm exclusively for package management.

Do not introduce npm or yarn lockfiles.

---

## 17. Git and Change Management

- Use descriptive commit messages.
- Keep changes focused.
- Avoid unrelated refactoring.
- Never commit secrets.
- Never modify migrations casually after they have been applied in shared environments.
- Review generated code.
- Keep documentation synchronized with implementation.

Do not delete existing functionality without understanding its purpose and dependencies.

---

## 18. Claude Code Working Rules

Before implementing any feature:

1. Inspect the existing project structure.
2. Read relevant source files.
3. Understand existing architectural conventions.
4. Identify affected layers.
5. Identify dependencies and integration points.
6. Define the implementation approach.
7. Implement the smallest complete solution.
8. Add or update tests.
9. Run validation commands.
10. Summarize the changes.

### Existing Codebase

When working with an existing codebase:

- Preserve working functionality.
- Avoid unnecessary rewrites.
- Respect established conventions unless they conflict with these requirements.
- Identify architectural problems before refactoring.
- Do not assume that existing implementations are correct.
- Verify dependencies before removing or replacing them.

### Implementation Discipline

- Do not create unnecessary files.
- Do not create speculative abstractions.
- Do not duplicate existing services.
- Do not bypass repository contracts.
- Do not put business logic in controllers.
- Do not use database models as domain entities.
- Do not introduce circular dependencies.
- Do not leave incomplete implementations.
- Do not claim tests passed without executing them.

### Autonomous Decisions

Make reasonable technical decisions when requirements are clear.

When a decision affects architecture, security, data integrity, or public API compatibility, explain the trade-offs before proceeding if the requirement is ambiguous.

Prefer the simplest implementation that preserves architectural correctness.

---

## 19. Definition of Done

A feature is complete only when:

- Business requirements are implemented.
- Domain invariants are protected.
- Architectural boundaries are respected.
- Input validation is implemented.
- Authorization is enforced where required.
- Errors are handled correctly.
- Tests are implemented.
- TypeScript checks pass.
- Biome checks pass.
- Existing functionality remains intact.
- Documentation is updated when necessary.

Never consider code complete merely because it compiles.

---

## 20 Commits

Make commits each feature

- each feature implemented
- convertional commits

## 21. Final Principles

Follow these principles throughout the project:

1. Simplicity over unnecessary complexity.
2. Explicitness over implicit behavior.
3. Composition over inheritance.
4. Encapsulation over exposed state.
5. Domain independence over framework coupling.
6. Security by default.
7. Correctness over premature optimization.
8. Testability over tightly coupled implementations.
9. Consistency over personal coding preferences.
10. Maintainability over excessive abstraction.

The objective is to build a strong enterprise backend that demonstrates real software engineering practices.

Every architectural decision must have a reason.

Every abstraction must provide value.

Every feature must have a clear responsibility.

**Build a minimal, robust, secure, and maintainable Enterprise Core API.**
