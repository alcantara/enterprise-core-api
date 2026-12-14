import { DomainException } from "@/shared/errors/app-error.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  readonly value: string;
  private constructor(value: string) {
    this.value = value;
  }
  static create(raw: string): Email {
    const normalized = raw.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized) || normalized.length > 254) {
      throw new DomainException("INVALID_EMAIL", "Invalid email address");
    }
    return new Email(normalized);
  }
  equals(other: Email): boolean {
    return this.value === other.value;
  }
  toString(): string {
    return this.value;
  }
}
