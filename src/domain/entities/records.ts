export interface CredentialRecord {
  readonly id: string;
  readonly userId: string;
  readonly passwordHash: string;
  readonly failedLoginCount: number;
  readonly lockedUntil: Date | null;
  readonly passwordChangedAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface SessionRecord {
  readonly id: string;
  readonly userId: string;
  readonly refreshTokenHash: string;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly replacedById: string | null;
  readonly lastUsedAt: Date | null;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
  readonly createdAt: Date;
}
export interface OneTimeTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly createdAt: Date;
}
export interface RoleRecord {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface PermissionRecord {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
}
export interface OrganizationMemberRecord {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly removedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface OrganizationInvitationRecord {
  readonly id: string;
  readonly organizationId: string;
  readonly email: string;
  readonly roleId: string | null;
  readonly tokenHash: string;
  readonly status: string;
  readonly expiresAt: Date;
  readonly invitedById: string | null;
  readonly acceptedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface ApiKeyRecord {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly keyPrefix: string;
  readonly keyHash: string;
  readonly scopes: string[];
  readonly status: string;
  readonly expiresAt: Date | null;
  readonly revokedAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly createdById: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface AuditLogRecord {
  readonly id: string;
  readonly actorId: string | null;
  readonly organizationId: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string | null;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly correlationId: string | null;
  readonly metadata: Record<string, unknown> | null;
  readonly createdAt: Date;
}
export interface SystemSettingRecord {
  readonly id: string;
  readonly scope: string;
  readonly organizationId: string | null;
  readonly key: string;
  readonly value: unknown;
  readonly version: number;
  readonly updatedById: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface NotificationRecord {
  readonly id: string;
  readonly userId: string | null;
  readonly organizationId: string | null;
  readonly recipientEmail: string;
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly metadata: Record<string, unknown> | null;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}
export interface NotificationDeliveryRecord {
  readonly id: string;
  readonly notificationId: string;
  readonly channel: string;
  readonly status: string;
  readonly providerRef: string | null;
  readonly error: string | null;
  readonly attempts: number;
  readonly sentAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
export interface BackgroundJobRecord {
  readonly id: string;
  readonly type: string;
  readonly payload: Record<string, unknown>;
  readonly status: string;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly scheduledAt: Date;
  readonly lockedAt: Date | null;
  readonly lastError: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
