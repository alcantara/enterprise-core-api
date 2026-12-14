import type { User } from "@/domain/entities/user.js";
import type { UserStatus } from "@/domain/enums/status.js";

export interface RequestMeta {
  readonly ipAddress?: string;
  readonly userAgent?: string;
  readonly correlationId?: string;
}

export interface UserSummary {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly status: UserStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function toUserSummary(user: User): UserSummary {
  return {
    id: user.id,
    email: user.email.value,
    displayName: user.displayName,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export interface Paginated<T> {
  readonly items: T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}

export interface ListQuery {
  readonly page: number;
  readonly limit: number;
  readonly status?: string | undefined;
  readonly search?: string | undefined;
}

export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly meta: RequestMeta;
}
export interface LoginInput {
  readonly email: string;
  readonly password: string;
  readonly meta: RequestMeta;
}
export interface RefreshInput {
  readonly refreshToken: string;
  readonly meta: RequestMeta;
}
export interface AuthResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: "Bearer";
  readonly expiresIn: number;
  readonly sessionId: string;
  readonly user: UserSummary;
}
export interface CreateUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly meta: RequestMeta;
  readonly actorId: string | null;
}
