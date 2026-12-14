export const PERMISSIONS = [
  "users:read",
  "users:create",
  "users:update",
  "users:delete",
  "roles:manage",
  "organizations:read",
  "organizations:create",
  "organizations:update",
  "organizations:invite",
  "organizations:members:manage",
  "api-keys:create",
  "api-keys:read",
  "api-keys:revoke",
  "audit:read",
  "settings:read",
  "settings:update",
] as const;
export type PermissionName = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES: Readonly<Record<string, readonly string[]>> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: [
    "users:read",
    "users:create",
    "users:update",
    "users:delete",
    "roles:manage",
    "organizations:read",
    "organizations:create",
    "organizations:update",
    "organizations:invite",
    "organizations:members:manage",
    "api-keys:create",
    "api-keys:read",
    "api-keys:revoke",
    "audit:read",
    "settings:read",
    "settings:update",
  ],
  USER: [],
};

export const ORG_ROLES: Readonly<Record<string, readonly string[]>> = {
  "Organization Admin": [
    "organizations:read",
    "organizations:update",
    "organizations:invite",
    "organizations:members:manage",
    "api-keys:create",
    "api-keys:read",
    "api-keys:revoke",
    "settings:read",
    "settings:update",
  ],
  "Organization Member": ["organizations:read"],
};
