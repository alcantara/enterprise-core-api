import type { UserStatus } from "@/domain/enums/status.js";
import type { Email } from "@/domain/value-objects/email.js";
import { DomainException } from "@/shared/errors/app-error.js";

export interface UserProps {
  readonly id: string;
  readonly email: Email;
  readonly displayName: string;
  readonly status: UserStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class User {
  private _email: Email;
  private _displayName: string;
  private _status: UserStatus;
  private _updatedAt: Date;

  private constructor(private readonly props: UserProps) {
    this._email = props.email;
    this._displayName = props.displayName;
    this._status = props.status;
    this._updatedAt = props.updatedAt;
  }

  static create(input: { id: string; email: Email; displayName: string }): User {
    const name = input.displayName.trim();
    if (name.length < 1 || name.length > 120) {
      throw new DomainException("INVALID_DISPLAY_NAME", "Display name must be 1-120 characters");
    }
    const now = new Date();
    return new User({
      id: input.id,
      email: input.email,
      displayName: name,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: UserProps): User {
    return new User(props);
  }

  get id(): string {
    return this.props.id;
  }
  get email(): Email {
    return this._email;
  }
  get displayName(): string {
    return this._displayName;
  }
  get status(): UserStatus {
    return this._status;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }
  get isActive(): boolean {
    return this._status === "ACTIVE";
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  rename(displayName: string): void {
    const name = displayName.trim();
    if (name.length < 1 || name.length > 120)
      throw new DomainException("INVALID_DISPLAY_NAME", "Display name must be 1-120 characters");
    this._displayName = name;
    this.touch();
  }

  activate(): void {
    this._status = "ACTIVE";
    this.touch();
  }
  suspend(): void {
    this._status = "SUSPENDED";
    this.touch();
  }
  deactivate(): void {
    this._status = "DEACTIVATED";
    this.touch();
  }
  reactivate(): void {
    if (this._status !== "SUSPENDED" && this._status !== "DEACTIVATED") {
      throw new DomainException(
        "INVALID_USER_STATE",
        `Cannot reactivate user in status ${this._status}`,
      );
    }
    this._status = "ACTIVE";
    this.touch();
  }
  changeEmail(email: Email): void {
    this._email = email;
    this.touch();
  }
  markUpdated(at: Date): void {
    this._updatedAt = at;
  }
}
