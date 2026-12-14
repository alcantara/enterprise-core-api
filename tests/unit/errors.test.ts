import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  AuthenticationException,
  AuthorizationException,
  ConflictException,
  parseWith,
  ResourceNotFoundException,
  ValidationException,
} from "@/shared/errors/app-error.js";

describe("typed errors", () => {
  it("maps categories to stable codes and HTTP statuses", () => {
    expect(new ValidationException()).toMatchObject({ code: "VALIDATION_ERROR", statusCode: 400 });
    expect(new AuthenticationException()).toMatchObject({
      code: "UNAUTHENTICATED",
      statusCode: 401,
    });
    expect(new AuthorizationException()).toMatchObject({ code: "FORBIDDEN", statusCode: 403 });
    expect(new ResourceNotFoundException("USER_NOT_FOUND", "User not found")).toMatchObject({
      code: "USER_NOT_FOUND",
      statusCode: 404,
    });
    expect(new ConflictException("EMAIL_TAKEN", "Email taken")).toMatchObject({
      code: "EMAIL_TAKEN",
      statusCode: 409,
    });
  });

  it("parseWith converts Zod failures into field-level ValidationException details", () => {
    const schema = z.object({ email: z.string().email() });
    try {
      parseWith(schema, { email: "not-an-email" });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationException);
      const details = (error as ValidationException).details;
      expect(details?.[0]?.field).toBe("email");
    }
  });
});
