import type { OrganizationStatus } from "@/domain/enums/status.js";
import { DomainException } from "@/shared/errors/app-error.js";

export interface OrganizationProps {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly status: OrganizationStatus;
  readonly createdById: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (slug.length === 0)
    throw new DomainException(
      "INVALID_ORGANIZATION_NAME",
      "Organization name must produce a valid slug",
    );
  return slug;
}

export class Organization {
  private _name: string;
  private _status: OrganizationStatus;
  private _updatedAt: Date;
  private constructor(private readonly props: OrganizationProps) {
    this._name = props.name;
    this._status = props.status;
    this._updatedAt = props.updatedAt;
  }
  static create(input: { id: string; name: string; createdById: string | null }): Organization {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 120)
      throw new DomainException(
        "INVALID_ORGANIZATION_NAME",
        "Organization name must be 1-120 characters",
      );
    const now = new Date();
    return new Organization({
      id: input.id,
      name,
      slug: slugify(name),
      status: "ACTIVE",
      createdById: input.createdById,
      createdAt: now,
      updatedAt: now,
    });
  }
  static reconstitute(props: OrganizationProps): Organization {
    return new Organization(props);
  }
  get id(): string {
    return this.props.id;
  }
  get name(): string {
    return this._name;
  }
  get slug(): string {
    return this.props.slug;
  }
  get status(): OrganizationStatus {
    return this._status;
  }
  get createdById(): string | null {
    return this.props.createdById;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }
  rename(name: string): void {
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 120)
      throw new DomainException(
        "INVALID_ORGANIZATION_NAME",
        "Organization name must be 1-120 characters",
      );
    this._name = trimmed;
    this._updatedAt = new Date();
  }
  suspend(): void {
    this._status = "SUSPENDED";
    this._updatedAt = new Date();
  }
  activate(): void {
    this._status = "ACTIVE";
    this._updatedAt = new Date();
  }
  deactivate(): void {
    this._status = "DEACTIVATED";
    this._updatedAt = new Date();
  }
}
