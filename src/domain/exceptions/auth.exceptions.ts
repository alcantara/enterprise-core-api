import { AuthenticationException, DomainException } from "@/shared/errors/app-error.js";

export class InvalidCredentialsException extends AuthenticationException {
  override readonly code = "INVALID_CREDENTIALS";
  constructor() {
    super("Invalid email or password");
  }
}
export class AccountLockedException extends DomainException {
  override readonly statusCode = 423;
  constructor(lockedUntil: Date) {
    super("ACCOUNT_LOCKED", `Account is locked until ${lockedUntil.toISOString()}`);
  }
}
export class EmailNotVerifiedException extends AuthenticationException {
  override readonly code = "EMAIL_NOT_VERIFIED";
  override readonly statusCode = 403;
  constructor() {
    super("Email address is not verified");
  }
}
export class RefreshTokenReuseException extends AuthenticationException {
  override readonly code = "REFRESH_TOKEN_REUSE_DETECTED";
  constructor() {
    super("Refresh token reuse detected");
  }
}
export class InvalidTokenException extends AuthenticationException {
  override readonly code: string;
  constructor(code = "INVALID_TOKEN", message = "Token is invalid or expired") {
    super(message);
    this.code = code;
  }
}
export class AccountDisabledException extends AuthenticationException {
  override readonly code = "ACCOUNT_DISABLED";
  constructor() {
    super("Account is disabled");
  }
}
