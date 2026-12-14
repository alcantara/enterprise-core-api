import type { ListQuery, RequestMeta, UserSummary } from "@/application/dto/dtos.js";
import { toUserSummary } from "@/application/dto/dtos.js";
import type { CredentialRepository } from "@/application/interfaces/credential-repository.js";
import type { PasswordHasher } from "@/application/interfaces/password-hasher.js";
import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import type { SessionRepository } from "@/application/interfaces/session-repository.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import type { AuditService } from "@/application/services/audit.service.js";
import { User } from "@/domain/entities/user.js";
import type { UserStatus } from "@/domain/enums/status.js";
import { Email } from "@/domain/value-objects/email.js";
import { ConflictException, ResourceNotFoundException } from "@/shared/errors/app-error.js";
import { newId } from "@/shared/utils/crypto-token.js";

export function userNotFound(id: string): ResourceNotFoundException {
  return new ResourceNotFoundException("USER_NOT_FOUND", `User ${id} not found`);
}

export interface UserAdminDeps {
  readonly users: UserRepository;
  readonly credentials: CredentialRepository;
  readonly sessions: SessionRepository;
  readonly roles: RoleRepository;
  readonly passwordHasher: PasswordHasher;
  readonly audit: AuditService;
}

export class CreateUserUseCase {
  constructor(private readonly deps: UserAdminDeps) {}
  async execute(input: {
    email: string;
    password: string;
    displayName: string;
    actorId: string;
    meta: RequestMeta;
  }): Promise<UserSummary> {
    const email = Email.create(input.email);
    if (await this.deps.users.findByEmail(email.value))
      throw new ConflictException("EMAIL_TAKEN", "Email is already registered");
    const user = User.create({ id: newId(), email, displayName: input.displayName });
    user.activate();
    await this.deps.users.insert(user);
    await this.deps.credentials.insert({
      userId: user.id,
      passwordHash: await this.deps.passwordHasher.hash(input.password),
    });
    const defaultRole = await this.deps.roles.findRoleByName("USER", null);
    if (defaultRole) await this.deps.roles.assignUserRole(user.id, defaultRole.id, null);
    await this.deps.audit.record({
      actorId: input.actorId,
      action: "users.created",
      resourceType: "user",
      resourceId: user.id,
      meta: input.meta,
    });
    return toUserSummary(user);
  }
}

export class ListUsersUseCase {
  constructor(private readonly deps: Pick<UserAdminDeps, "users">) {}
  async execute(query: ListQuery) {
    const result = await this.deps.users.list(query);
    return {
      items: result.items.map(toUserSummary),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }
}

export class GetUserUseCase {
  constructor(private readonly deps: Pick<UserAdminDeps, "users">) {}
  async execute(id: string): Promise<UserSummary> {
    const user = await this.deps.users.findById(id);
    if (!user) throw userNotFound(id);
    return toUserSummary(user);
  }
}

export class UpdateUserUseCase {
  constructor(private readonly deps: UserAdminDeps) {}
  async execute(input: {
    id: string;
    displayName?: string | undefined;
    email?: string | undefined;
    status?: UserStatus | undefined;
    actorId: string;
    meta: RequestMeta;
  }): Promise<UserSummary> {
    const user = await this.deps.users.findById(input.id);
    if (!user) throw userNotFound(input.id);
    if (input.displayName !== undefined) user.rename(input.displayName);
    if (input.email !== undefined) {
      const email = Email.create(input.email);
      if (!email.equals(user.email)) {
        const existing = await this.deps.users.findByEmail(email.value);
        if (existing && existing.id !== user.id)
          throw new ConflictException("EMAIL_TAKEN", "Email is already registered");
        user.changeEmail(email);
      }
    }
    if (input.status !== undefined && input.status !== user.status) {
      if (input.status === "ACTIVE") user.reactivate();
      else if (input.status === "SUSPENDED") user.suspend();
      else if (input.status === "DEACTIVATED") user.deactivate();
      else if (input.status === "PENDING")
        throw new ConflictException("INVALID_USER_STATE", "Cannot set status to PENDING");
    }
    try {
      await this.deps.users.update(user);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw error;
    }
    if (input.status === "DEACTIVATED" || input.status === "SUSPENDED") {
      await this.deps.sessions.revokeAllForUser(user.id, new Date());
    }
    await this.deps.audit.record({
      actorId: input.actorId,
      action: "users.updated",
      resourceType: "user",
      resourceId: user.id,
      meta: input.meta,
    });
    return toUserSummary(user);
  }
}

export class DeactivateUserUseCase {
  constructor(private readonly deps: UserAdminDeps) {}
  async execute(id: string, actorId: string, meta: RequestMeta): Promise<UserSummary> {
    const user = await this.deps.users.findById(id);
    if (!user) throw userNotFound(id);
    user.deactivate();
    await this.deps.users.update(user);
    await this.deps.sessions.revokeAllForUser(id, new Date());
    await this.deps.audit.record({
      actorId,
      action: "users.deactivated",
      resourceType: "user",
      resourceId: id,
      meta,
    });
    return toUserSummary(user);
  }
}

export class ReactivateUserUseCase {
  constructor(private readonly deps: UserAdminDeps) {}
  async execute(id: string, actorId: string, meta: RequestMeta): Promise<UserSummary> {
    const user = await this.deps.users.findById(id);
    if (!user) throw userNotFound(id);
    user.reactivate();
    await this.deps.users.update(user);
    await this.deps.audit.record({
      actorId,
      action: "users.reactivated",
      resourceType: "user",
      resourceId: id,
      meta,
    });
    return toUserSummary(user);
  }
}

export class UpdateProfileUseCase {
  constructor(private readonly deps: Pick<UserAdminDeps, "users" | "audit">) {}
  async execute(input: {
    userId: string;
    displayName?: string | undefined;
    meta: RequestMeta;
  }): Promise<UserSummary> {
    const user = await this.deps.users.findById(input.userId);
    if (!user) throw userNotFound(input.userId);
    if (input.displayName !== undefined) user.rename(input.displayName);
    await this.deps.users.update(user);
    await this.deps.audit.record({
      actorId: input.userId,
      action: "users.profile_updated",
      resourceType: "user",
      resourceId: user.id,
      meta: input.meta,
    });
    return toUserSummary(user);
  }
}
