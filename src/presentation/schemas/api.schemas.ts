import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(12).max(128);

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: z.string().trim().min(1).max(120),
  })
  .strict();

export const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1).max(128) })
  .strict();
export const refreshSchema = z.object({ refreshToken: z.string().min(10) }).strict();
export const forgotPasswordSchema = z.object({ email: emailSchema }).strict();
export const resetPasswordSchema = z
  .object({ token: z.string().min(10), password: passwordSchema })
  .strict();
export const verifyEmailSchema = z.object({ token: z.string().min(10) }).strict();
export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema })
  .strict();
export const updateProfileSchema = z
  .object({ displayName: z.string().trim().min(1).max(120) })
  .strict();

export const createUserSchema = registerSchema;
export const updateUserSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    email: emailSchema.optional(),
    status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED", "PENDING"]).optional(),
  })
  .strict();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  search: z.string().optional(),
  organizationId: z.string().optional(),
  actorId: z.string().optional(),
  action: z.string().optional(),
});

export const createRoleSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(500).nullable().optional(),
    permissions: z.array(z.string()).optional(),
    organizationId: z.string().nullable().optional(),
  })
  .strict();
export const updateRoleSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().max(500).nullable().optional(),
    permissions: z.array(z.string()).optional(),
  })
  .strict();
export const setPermissionsSchema = z.object({ permissions: z.array(z.string()) }).strict();
export const assignRolesSchema = z
  .object({
    roleIds: z.array(z.string()),
    organizationId: z.string().nullable().optional(),
  })
  .strict();

export const createOrganizationSchema = z
  .object({ name: z.string().trim().min(1).max(120) })
  .strict();
export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]).optional(),
  })
  .strict();
export const inviteSchema = z
  .object({
    email: emailSchema,
    roleId: z.string().nullable().optional(),
  })
  .strict();
export const acceptInvitationSchema = z.object({ token: z.string().min(10) }).strict();

export const createApiKeySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    scopes: z.array(z.string()).min(1),
    organizationId: z.string().nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();
export const rotateApiKeySchema = z
  .object({ expiresAt: z.string().datetime().nullable().optional() })
  .strict();

export const upsertSettingSchema = z.object({ value: z.unknown() }).strict();
