export const USER_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
export const ORGANIZATION_STATUSES = ["ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];
export const INVITATION_STATUSES = ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];
