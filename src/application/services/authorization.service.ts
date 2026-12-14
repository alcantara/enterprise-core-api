import type { RoleRepository } from "@/application/interfaces/role-repository.js";
import { AuthorizationException } from "@/shared/errors/app-error.js";

export class AuthorizationService {
  constructor(private readonly roles: RoleRepository) {}
  async resolvePermissions(userId: string, organizationId: string | null): Promise<string[]> {
    return this.roles.resolvePermissionNames(userId, organizationId);
  }
  async requirePermissions(
    userId: string,
    organizationId: string | null,
    required: readonly string[],
  ): Promise<string[]> {
    const granted = await this.resolvePermissions(userId, organizationId);
    const missing = required.filter((p) => !granted.includes(p));
    if (missing.length) throw new AuthorizationException(`Missing permission: ${missing[0]}`);
    return granted;
  }
  async hasPermissions(
    userId: string,
    organizationId: string | null,
    required: readonly string[],
  ): Promise<boolean> {
    const granted = await this.resolvePermissions(userId, organizationId);
    return required.every((p) => granted.includes(p));
  }
}
