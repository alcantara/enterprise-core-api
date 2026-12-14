# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue for security vulnerabilities.

Report privately to the maintainers (repository owner) with:

- a description of the issue and its impact,
- steps to reproduce (proof of concept welcome),
- affected component (auth, RBAC, tenancy, API keys, …).

You should receive an acknowledgement within 3 business days. We will
coordinate a fix and a disclosure timeline with you; credit is given to
reporters unless anonymity is requested.

## Supported versions

| Version | Supported |
| ------- | --------- |
| `0.x` (main) | ✅ security fixes land on `main` |

## Hardening checklist for deployments

- Set a long, random `JWT_SECRET` per environment (never reuse across environments).
- Set `ENABLE_SWAGGER=false` outside development, or protect `/documentation` and `/metrics` at the network layer.
- Configure explicit `CORS_ORIGINS` (empty disables CORS).
- Serve only over HTTPS; terminate TLS at your platform (Render/docker proxy).
- Use a managed PostgreSQL in production; SQLite is for local dev/tests.
- Rotate API keys and `JWT_SECRET` if compromise is suspected; refresh-token
  reuse automatically revokes the affected session family and is audited.
- Audit logs (`auth.*`, `users.*`, `roles.*`, `organizations.*`, `api_keys.*`,
  `settings.*`) are your forensics trail — ship them off-box.
