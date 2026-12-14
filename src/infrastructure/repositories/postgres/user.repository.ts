import { count, eq, or, sql } from "drizzle-orm";
import type { ListQuery, Paginated } from "@/application/dto/dtos.js";
import type { UserRepository } from "@/application/interfaces/user-repository.js";
import { User } from "@/domain/entities/user.js";
import { Email } from "@/domain/value-objects/email.js";
import type { PostgresDatabase } from "@/infrastructure/database/drivers/postgres.js";
import { type UserRow, users } from "@/infrastructure/database/schema/postgres/users.schema.js";
import { ConflictException } from "@/shared/errors/app-error.js";

function toUser(row: UserRow): User {
  return User.reconstitute({
    id: row.id,
    email: Email.create(row.email),
    displayName: row.displayName,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function isUniqueViolation(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;
  while (current instanceof Error && !seen.has(current)) {
    seen.add(current);
    const code = (current as { code?: unknown }).code;
    if (code === "23505" || /unique|duplicate|constraint failed/i.test(current.message))
      return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: PostgresDatabase) {}

  async findById(id: string): Promise<User | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async insert(user: User): Promise<void> {
    try {
      await this.db.insert(users).values({
        id: user.id,
        email: user.email.value,
        displayName: user.displayName,
        status: user.status,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ConflictException("EMAIL_TAKEN", "Email is already registered");
      throw error;
    }
  }

  async update(user: User): Promise<void> {
    await this.db
      .update(users)
      .set({
        email: user.email.value,
        displayName: user.displayName,
        status: user.status,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
  }

  async list(query: ListQuery): Promise<Paginated<User>> {
    const conditions = [];
    if (query.status) conditions.push(eq(users.status, query.status as never));
    if (query.search) {
      const pattern = `%${query.search.toLowerCase()}%`;
      conditions.push(
        or(
          sql`lower(${users.email}) like ${pattern}`,
          sql`lower(${users.displayName}) like ${pattern}`,
        ),
      );
    }
    const where = conditions.length ? conditions.reduce((acc, c) => acc, conditions[0]) : undefined;
    const base = where ? this.db.select().from(users).where(where) : this.db.select().from(users);
    const rows = await base
      .orderBy(sql`${users.createdAt} desc`)
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);
    const countRows = where
      ? await this.db.select({ value: count() }).from(users).where(where)
      : await this.db.select({ value: count() }).from(users);
    return {
      items: rows.map(toUser),
      total: Number(countRows[0]?.value ?? 0),
      page: query.page,
      limit: query.limit,
    };
  }
}
