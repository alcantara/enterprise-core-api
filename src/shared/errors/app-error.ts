import type { FastifyReply, FastifyRequest } from "fastify";
import type { ZodError, ZodSchema } from "zod";

export type ErrorDetail = Readonly<{
  field: string;
  message: string;
}>;

export abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
  // `message` is inherited from Error: constructors must only pass
  // client-safe text (never secrets/internals) — see error-handler.ts.
  readonly details?: readonly ErrorDetail[];

  constructor(message: string, details?: readonly ErrorDetail[]) {
    super(message);
    this.name = new.target.name;
    if (details !== undefined) {
      this.details = details;
    }
    Error.captureStackTrace?.(this, new.target);
  }
}

export class ValidationException extends AppError {
  readonly code = "VALIDATION_ERROR";
  readonly statusCode = 400;

  constructor(message = "Request validation failed", details?: readonly ErrorDetail[]) {
    super(message, details);
  }

  static fromZod(error: ZodError): ValidationException {
    const details = error.issues.map((issue) => ({
      field: issue.path.join(".") || "(root)",
      message: issue.message,
    }));
    return new ValidationException("Request validation failed", details);
  }
}

export class AuthenticationException extends AppError {
  readonly code: string = "UNAUTHENTICATED";
  readonly statusCode: number = 401;

  constructor(message = "Authentication required") {
    super(message);
  }
}

export class AuthorizationException extends AppError {
  readonly code = "FORBIDDEN";
  readonly statusCode = 403;

  constructor(message = "Insufficient permissions") {
    super(message);
  }
}

export class ResourceNotFoundException extends AppError {
  readonly code: string;
  readonly statusCode = 404;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export class ConflictException extends AppError {
  readonly code: string;
  readonly statusCode = 409;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export class InfrastructureException extends AppError {
  readonly code = "SERVICE_UNAVAILABLE";
  readonly statusCode = 503;

  constructor(message = "A required dependency is unavailable", options?: { cause?: unknown }) {
    super(message);
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

export class DomainException extends AppError {
  readonly code: string;
  readonly statusCode: number = 422;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function parseWith<T>(schema: ZodSchema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw ValidationException.fromZod(result.error);
  }
  return result.data;
}

// Re-export Fastify types consumed by the presentation layer's error handler.
export type { FastifyReply, FastifyRequest };
