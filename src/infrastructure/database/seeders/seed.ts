import { pathToFileURL } from "node:url";
import { createDatabase } from "@/config/database.js";
import { loadConfig } from "@/config/env.js";
import { Argon2PasswordHasher } from "@/infrastructure/cryptography/argon2-password-hasher.js";
import { seedAdminUser, seedCatalog } from "@/infrastructure/database/seeders/seed-data.js";
import { createRepositories } from "@/infrastructure/repositories/create-repositories.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const database = createDatabase(config);
  const repositories = createRepositories(database);
  try {
    await seedCatalog(repositories);
    const adminEmail = process.env["SEED_ADMIN_EMAIL"];
    const adminPassword = process.env["SEED_ADMIN_PASSWORD"];
    if (adminEmail && adminPassword) {
      const hasher = new Argon2PasswordHasher();
      await seedAdminUser(repositories, {
        email: adminEmail,
        passwordHash: await hasher.hash(adminPassword),
        displayName: process.env["SEED_ADMIN_NAME"] ?? "Administrator",
      });
      process.stdout.write(`Seeded admin user ${adminEmail}\n`);
    }
    process.stdout.write("Seed complete: permissions and system roles.\n");
  } finally {
    await database.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    process.stderr.write(
      `Seed failed: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
}
