import type { FastifyError, FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { type AppError, isAppError, ValidationException } from "@/shared/errors/app-error.js";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: readonly { field: string; message: string }[];
  };
};

function body(requestId: string, error: AppError): ErrorBody {
  return {
    error: {
      code: error.code,
      message: error.message,
      requestId,
      ...(error.details !== undefined ? { details: error.details } : {}),
    },
  };
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | AppError | ZodError | Error, request, reply) => {
    const requestId = request.id;

    if (error instanceof ZodError) {
      const validation = ValidationException.fromZod(error);
      return reply.status(validation.statusCode).send(body(requestId, validation));
    }

    if (isAppError(error)) {
      if (error.statusCode >= 500) {
        request.log.error({ err: error, code: error.code }, "application error");
      }
      return reply.status(error.statusCode).send(body(requestId, error));
    }

    // Fastify framework errors (400 body-parse, 413 payload-too-large, 429
    // rate-limit, 404-no-route handled below) carry a safe status/message.
    const fastifyError = error as FastifyError;
    if (typeof fastifyError.statusCode === "number" && fastifyError.statusCode < 500) {
      const code =
        fastifyError.statusCode === 429
          ? "RATE_LIMITED"
          : fastifyError.statusCode === 413
            ? "PAYLOAD_TOO_LARGE"
            : "BAD_REQUEST";
      request.log.warn({ err: error, statusCode: fastifyError.statusCode }, "request rejected");
      return reply.status(fastifyError.statusCode).send({
        error: { code, message: fastifyError.message, requestId },
      });
    }

    request.log.error({ err: error }, "unhandled error");
    return reply.status(500).send({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
        requestId,
      },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({
      error: {
        code: "ROUTE_NOT_FOUND",
        message: `Route ${request.method} ${request.url} not found`,
        requestId: request.id,
      },
    });
  });
}
