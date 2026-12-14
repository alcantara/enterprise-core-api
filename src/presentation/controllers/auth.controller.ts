import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApplicationServices } from "@/application/services/create-services.js";
import { requestMeta, requireAuth } from "@/presentation/middlewares/request-meta.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@/presentation/schemas/api.schemas.js";
import { parseWith } from "@/shared/errors/app-error.js";

export class AuthController {
  constructor(private readonly services: ApplicationServices) {}

  register = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(registerSchema, request.body);
    const user = await this.services.registerUser.execute({ ...input, meta: requestMeta(request) });
    return reply.status(201).send(user);
  };

  verifyEmail = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(verifyEmailSchema, request.body);
    await this.services.verifyEmail.execute(input.token, requestMeta(request));
    return reply.status(204).send();
  };

  login = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(loginSchema, request.body);
    const result = await this.services.login.execute({ ...input, meta: requestMeta(request) });
    return reply.status(200).send(result);
  };

  refresh = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(refreshSchema, request.body);
    const result = await this.services.refreshSession.execute({
      ...input,
      meta: requestMeta(request),
    });
    return reply.status(200).send(result);
  };

  logout = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = requireAuth(request);
    if (auth.sessionId && auth.userId)
      await this.services.logout.execute(auth.sessionId, auth.userId, requestMeta(request));
    return reply.status(204).send();
  };

  logoutAll = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = requireAuth(request);
    if (auth.userId) await this.services.logoutAll.execute(auth.userId, requestMeta(request));
    return reply.status(204).send();
  };

  forgotPassword = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(forgotPasswordSchema, request.body);
    await this.services.forgotPassword.execute(input.email, requestMeta(request));
    return reply.status(202).send({
      message: "If an account exists for this email, a password reset link has been sent",
    });
  };

  resetPassword = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = parseWith(resetPasswordSchema, request.body);
    await this.services.resetPassword.execute(input.token, input.password, requestMeta(request));
    return reply.status(204).send();
  };

  changePassword = async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = requireAuth(request);
    const input = parseWith(changePasswordSchema, request.body);
    await this.services.changePassword.execute({
      userId: auth.userId ?? "",
      sessionId: auth.sessionId ?? "",
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
      meta: requestMeta(request),
    });
    return reply.status(204).send();
  };
}
