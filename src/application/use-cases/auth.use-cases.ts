import type {
  AuthResult,
  LoginInput,
  RefreshInput,
  RegisterUserInput,
  RequestMeta,
} from "@/application/dto/dtos.js";
import { toUserSummary } from "@/application/dto/dtos.js";
import type { AccessTokenService } from "@/application/interfaces/access-token-service.js";
import type { AuthTokenRepository } from "@/application/interfaces/auth-token-repository.js";
import type { CredentialRepository } from "@/application/interfaces/credential-repository.js";
import type { EmailProvider } from "@/application/interfaces/email-provider.js";
import type { PasswordHasher } from "@/application/interfaces/password-hasher.js";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { SessionRepository } from "@/application/interfaces/session-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import type { AuditService } from "@/application/services/audit.service.js";
import type { NotificationService } from "@/application/services/notification.service.js";
import { User } from "@/domain/entities/user.js";
import {
  AccountDisabledException,
  AccountLockedException,
  EmailNotVerifiedException,
  InvalidCredentialsException,
  InvalidTokenException,
  RefreshTokenReuseException,
} from "@/domain/exceptions/auth.exceptions.js";
import { Email } from "@/domain/value-objects/email.js";
import { ConflictException } from "@/shared/errors/app-error.js";
import { generateOpaqueToken, hashOpaqueToken, newId } from "@/shared/utils/crypto-token.js";

export function parseDurationSeconds(value: string): number {
  const m = /^(\d+)([smhd])$/.exec(value.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  const unit = m[2] ?? "s";
  return n * (unit === "s" ? 1 : unit === "m" ? 60 : unit === "h" ? 3600 : 86400);
}

interface SessionIssuerDeps {
  readonly sessions: SessionRepository;
  readonly accessTokens: AccessTokenService;
  readonly refreshTokenExpiresInDays: number;
  readonly accessExpiresIn: string;
}

async function issueSession(
  deps: SessionIssuerDeps,
  user: User,
  meta: RequestMeta,
): Promise<AuthResult> {
  const rawRefresh = generateOpaqueToken(48);
  const sessionId = newId();
  const now = new Date();
  await deps.sessions.create({
    id: sessionId,
    userId: user.id,
    refreshTokenHash: hashOpaqueToken(rawRefresh),
    expiresAt: new Date(now.getTime() + deps.refreshTokenExpiresInDays * 86400000),
    userAgent: meta.userAgent ?? null,
    ipAddress: meta.ipAddress ?? null,
  });
  const accessToken = await deps.accessTokens.sign({ userId: user.id, sessionId });
  return {
    accessToken,
    refreshToken: rawRefresh,
    tokenType: "Bearer",
    expiresIn: parseDurationSeconds(deps.accessExpiresIn),
    sessionId,
    user: toUserSummary(user),
  };
}

export interface RegisterDeps {
  readonly users: UserRepository;
  readonly credentials: CredentialRepository;
  readonly authTokens: AuthTokenRepository;
  readonly roles: RoleRepository;
  readonly passwordHasher: PasswordHasher;
  readonly notifications: NotificationService;
  readonly audit: AuditService;
}

export class RegisterUserUseCase {
  constructor(private readonly deps: RegisterDeps) {}
  async execute(input: RegisterUserInput) {
    const email = Email.create(input.email);
    const existing = await this.deps.users.findByEmail(email.value);
    if (existing) throw new ConflictException("EMAIL_TAKEN", "Email is already registered");
    const passwordHash = await this.deps.passwordHasher.hash(input.password);
    const user = User.create({ id: newId(), email, displayName: input.displayName });
    await this.deps.users.insert(user);
    await this.deps.credentials.insert({ userId: user.id, passwordHash });
    const rawToken = generateOpaqueToken(32);
    await this.deps.authTokens.createVerificationToken(
      user.id,
      hashOpaqueToken(rawToken),
      new Date(Date.now() + 86400000),
    );
    await this.deps.notifications.notify({
      userId: user.id,
      recipientEmail: email.value,
      type: "EMAIL_VERIFICATION",
      title: "Verify your email",
      body: `Verify your email address by submitting this token: ${rawToken} (POST /api/v1/auth/verify-email)`,
      metadata: { token: rawToken },
    });
    const defaultRole = await this.deps.roles.findRoleByName("USER", null);
    if (defaultRole) await this.deps.roles.assignUserRole(user.id, defaultRole.id, null);
    await this.deps.audit.record({
      actorId: user.id,
      action: "auth.registered",
      resourceType: "user",
      resourceId: user.id,
      meta: input.meta,
    });
    return toUserSummary(user);
  }
}

export class VerifyEmailUseCase {
  constructor(private readonly deps: Pick<RegisterDeps, "users" | "authTokens" | "audit">) {}
  async execute(token: string, meta: RequestMeta): Promise<void> {
    const record = await this.deps.authTokens.findVerificationByHash(hashOpaqueToken(token));
    if (!record || record.consumedAt || record.expiresAt <= new Date())
      throw new InvalidTokenException("EMAIL_VERIFICATION_TOKEN_INVALID");
    await this.deps.authTokens.consumeVerificationToken(record.id, new Date());
    const user = await this.deps.users.findById(record.userId);
    if (!user) throw new InvalidTokenException("EMAIL_VERIFICATION_TOKEN_INVALID");
    user.activate();
    await this.deps.users.update(user);
    await this.deps.audit.record({
      actorId: user.id,
      action: "auth.email_verified",
      resourceType: "user",
      resourceId: user.id,
      meta,
    });
  }
}

export interface LoginDeps {
  readonly users: UserRepository;
  readonly credentials: CredentialRepository;
  readonly sessions: SessionRepository;
  readonly passwordHasher: PasswordHasher;
  readonly accessTokens: AccessTokenService;
  readonly audit: AuditService;
  readonly dummyHash: string;
  readonly maxFailedAttempts: number;
  readonly lockoutMinutes: number;
  readonly refreshTokenExpiresInDays: number;
  readonly accessExpiresIn: string;
}

export class LoginUseCase {
  constructor(private readonly deps: LoginDeps) {}
  async execute(input: LoginInput): Promise<AuthResult> {
    const email = Email.create(input.email).value;
    const user = await this.deps.users.findByEmail(email);
    const credential = user ? await this.deps.credentials.findByUserId(user.id) : null;
    if (!user || !credential) {
      await this.deps.passwordHasher.verify(input.password, this.deps.dummyHash);
      throw new InvalidCredentialsException();
    }
    const now = new Date();
    if (credential.lockedUntil && credential.lockedUntil > now)
      throw new AccountLockedException(credential.lockedUntil);
    const ok = await this.deps.passwordHasher.verify(input.password, credential.passwordHash);
    if (!ok) {
      const count = credential.failedLoginCount + 1;
      const lockedUntil =
        count >= this.deps.maxFailedAttempts
          ? new Date(now.getTime() + this.deps.lockoutMinutes * 60000)
          : null;
      await this.deps.credentials.updateLockState(user.id, count, lockedUntil);
      await this.deps.audit.record({
        actorId: user.id,
        action: "auth.login_failed",
        resourceType: "user",
        resourceId: user.id,
        meta: input.meta,
        metadata: { failedLoginCount: count },
      });
      if (lockedUntil) throw new AccountLockedException(lockedUntil);
      throw new InvalidCredentialsException();
    }
    if (user.status === "PENDING") throw new EmailNotVerifiedException();
    if (user.status !== "ACTIVE") throw new AccountDisabledException();
    if (credential.failedLoginCount !== 0 || credential.lockedUntil)
      await this.deps.credentials.updateLockState(user.id, 0, null);
    const result = await issueSession(this.deps, user, input.meta);
    await this.deps.audit.record({
      actorId: user.id,
      action: "auth.login_success",
      resourceType: "session",
      resourceId: result.sessionId,
      meta: input.meta,
    });
    return result;
  }
}

export interface RefreshDeps {
  readonly users: UserRepository;
  readonly sessions: SessionRepository;
  readonly accessTokens: AccessTokenService;
  readonly audit: AuditService;
  readonly refreshTokenExpiresInDays: number;
  readonly accessExpiresIn: string;
}

export class RefreshSessionUseCase {
  constructor(private readonly deps: RefreshDeps) {}
  async execute(input: RefreshInput): Promise<AuthResult> {
    const now = new Date();
    const session = await this.deps.sessions.findByRefreshTokenHash(
      hashOpaqueToken(input.refreshToken),
    );
    if (!session) throw new InvalidTokenException("REFRESH_TOKEN_INVALID");
    if (session.revokedAt) {
      if (session.replacedById) {
        await this.deps.sessions.revokeAllForUser(session.userId, now);
        await this.deps.audit.record({
          actorId: session.userId,
          action: "auth.refresh_token_reuse_detected",
          resourceType: "session",
          resourceId: session.id,
          meta: input.meta,
        });
        throw new RefreshTokenReuseException();
      }
      throw new InvalidTokenException("REFRESH_TOKEN_INVALID", "Session has been revoked");
    }
    if (session.expiresAt <= now) {
      await this.deps.sessions.revoke(session.id, now);
      throw new InvalidTokenException("REFRESH_TOKEN_INVALID", "Refresh token expired");
    }
    const user = await this.deps.users.findById(session.userId);
    if (!user || user.status !== "ACTIVE") throw new InvalidTokenException("REFRESH_TOKEN_INVALID");
    const result = await issueSession(this.deps, user, input.meta);
    await this.deps.sessions.revoke(session.id, now, result.sessionId);
    await this.deps.sessions.touchLastUsed(result.sessionId, now);
    await this.deps.audit.record({
      actorId: user.id,
      action: "auth.token_refreshed",
      resourceType: "session",
      resourceId: result.sessionId,
      meta: input.meta,
    });
    return result;
  }
}

export class LogoutUseCase {
  constructor(private readonly deps: Pick<RefreshDeps, "sessions" | "audit">) {}
  async execute(sessionId: string, userId: string, meta: RequestMeta): Promise<void> {
    await this.deps.sessions.revoke(sessionId, new Date());
    await this.deps.audit.record({
      actorId: userId,
      action: "auth.logout",
      resourceType: "session",
      resourceId: sessionId,
      meta,
    });
  }
}

export class LogoutAllUseCase {
  constructor(private readonly deps: Pick<RefreshDeps, "sessions" | "audit">) {}
  async execute(userId: string, meta: RequestMeta): Promise<void> {
    const count = await this.deps.sessions.revokeAllForUser(userId, new Date());
    await this.deps.audit.record({
      actorId: userId,
      action: "auth.logout_all",
      resourceType: "user",
      resourceId: userId,
      meta,
      metadata: { revokedSessions: count },
    });
  }
}

export interface PasswordResetDeps {
  readonly users: UserRepository;
  readonly credentials: CredentialRepository;
  readonly sessions: SessionRepository;
  readonly authTokens: AuthTokenRepository;
  readonly passwordHasher: PasswordHasher;
  readonly notifications: NotificationService;
  readonly audit: AuditService;
}

export class ForgotPasswordUseCase {
  constructor(private readonly deps: PasswordResetDeps) {}
  async execute(emailRaw: string, meta: RequestMeta): Promise<void> {
    let email: string;
    try {
      email = Email.create(emailRaw).value;
    } catch {
      return;
    }
    const user = await this.deps.users.findByEmail(email);
    if (!user) return;
    await this.deps.authTokens.invalidateResetTokens(user.id, new Date());
    const raw = generateOpaqueToken(32);
    await this.deps.authTokens.createResetToken(
      user.id,
      hashOpaqueToken(raw),
      new Date(Date.now() + 3600000),
    );
    await this.deps.notifications.notify({
      userId: user.id,
      recipientEmail: email,
      type: "PASSWORD_RESET",
      title: "Password reset",
      body: `Reset your password by submitting this token: ${raw} (POST /api/v1/auth/reset-password)`,
      metadata: { token: raw },
    });
    await this.deps.audit.record({
      actorId: user.id,
      action: "auth.password_reset_requested",
      resourceType: "user",
      resourceId: user.id,
      meta,
    });
  }
}

export class ResetPasswordUseCase {
  constructor(private readonly deps: PasswordResetDeps) {}
  async execute(token: string, newPassword: string, meta: RequestMeta): Promise<void> {
    const record = await this.deps.authTokens.findResetByHash(hashOpaqueToken(token));
    if (!record || record.consumedAt || record.expiresAt <= new Date())
      throw new InvalidTokenException("PASSWORD_RESET_TOKEN_INVALID");
    const hash = await this.deps.passwordHasher.hash(newPassword);
    await this.deps.authTokens.consumeResetToken(record.id, new Date());
    await this.deps.credentials.updatePassword(record.userId, hash, new Date());
    await this.deps.sessions.revokeAllForUser(record.userId, new Date());
    await this.deps.audit.record({
      actorId: record.userId,
      action: "auth.password_reset_completed",
      resourceType: "user",
      resourceId: record.userId,
      meta,
    });
  }
}

export class ChangePasswordUseCase {
  constructor(private readonly deps: PasswordResetDeps) {}
  async execute(input: {
    userId: string;
    sessionId: string;
    currentPassword: string;
    newPassword: string;
    meta: RequestMeta;
  }): Promise<void> {
    const credential = await this.deps.credentials.findByUserId(input.userId);
    if (!credential) throw new InvalidCredentialsException();
    const ok = await this.deps.passwordHasher.verify(
      input.currentPassword,
      credential.passwordHash,
    );
    if (!ok) throw new InvalidCredentialsException();
    const hash = await this.deps.passwordHasher.hash(input.newPassword);
    await this.deps.credentials.updatePassword(input.userId, hash, new Date());
    await this.deps.sessions.revokeAllForUser(input.userId, new Date(), input.sessionId);
    await this.deps.audit.record({
      actorId: input.userId,
      action: "auth.password_changed",
      resourceType: "user",
      resourceId: input.userId,
      meta: input.meta,
    });
  }
}

export type { EmailProvider };
