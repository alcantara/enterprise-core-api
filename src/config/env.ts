import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().min(1).default("0.0.0.0"),
  SERVICE_NAME: z.string().min(1).default("enterprise-core-api"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  CORS_ORIGINS: z.string().default(""),

  DATABASE_URL: z.string().refine((value) => databaseKindForUrl(value) !== null, {
    message:
      "DATABASE_URL must be postgresql://…, postgres://…, file:…, libsql://…, https://… or :memory:",
  }),
  DATABASE_AUTH_TOKEN: z.string().min(1).optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),

  REDIS_URL: z
    .string()
    .refine((value) => value.startsWith("redis://") || value.startsWith("rediss://"), {
      message: "REDIS_URL must be a redis:// URL",
    })
    .default("redis://localhost:6379"),

  RABBITMQ_URL: z
    .string()
    .refine((value) => value.startsWith("amqp://") || value.startsWith("amqps://"), {
      message: "RABBITMQ_URL must be an amqp:// or amqps:// URL",
    })
    .default("amqp://localhost:5672"),

  // Phase-2 auth settings: accepted now so misconfiguration fails at boot,
  // not at first login. Required (min length) in every environment.
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().min(1).default("15m"),
  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce.number().int().min(1).max(365).default(7),
  LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  WORKER_POLL_INTERVAL_MS: z.coerce.number().int().min(50).max(60000).default(2000),
  MAIL_FROM: z.string().min(3).default("no-reply@enterprise-core.local"),

  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  BODY_LIMIT_BYTES: z.coerce.number().int().min(1024).default(1_048_576),
  ENABLE_SWAGGER: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
});

export type DatabaseKind = "postgres" | "sqlite";

export function databaseKindForUrl(url: string): DatabaseKind | null {
  if (url.startsWith("postgresql://") || url.startsWith("postgres://")) {
    return "postgres";
  }
  if (
    url.startsWith("file:") ||
    url.startsWith("libsql://") ||
    url.startsWith("https://") ||
    url.startsWith("sqlite:") ||
    url === ":memory:"
  ) {
    return "sqlite";
  }
  return null;
}

export type AppConfig = Readonly<{
  nodeEnv: "development" | "test" | "staging" | "production";
  port: number;
  host: string;
  serviceName: string;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace";
  corsOrigins: readonly string[];
  databaseUrl: string;
  databaseKind: DatabaseKind;
  databaseAuthToken?: string;
  databasePoolMax: number;
  redisUrl: string;
  rabbitmqUrl: string;
  jwtSecret: string;
  jwtAccessExpiresIn: string;
  refreshTokenExpiresInDays: number;
  loginMaxFailedAttempts: number;
  loginLockoutMinutes: number;
  workerPollIntervalMs: number;
  mailFrom: string;
  rateLimitMax: number;
  rateLimitWindowMs: number;
  bodyLimitBytes: number;
  enableSwagger: boolean;
}>;

function splitList(value: string): readonly string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function parseEnv(source: Readonly<Record<string, string | undefined>>): AppConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const env = parsed.data;
  return Object.freeze({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    host: env.HOST,
    serviceName: env.SERVICE_NAME,
    logLevel: env.LOG_LEVEL,
    corsOrigins: splitList(env.CORS_ORIGINS),
    databaseUrl: env.DATABASE_URL,
    databaseKind: databaseKindForUrl(env.DATABASE_URL) ?? "postgres",
    ...(env.DATABASE_AUTH_TOKEN !== undefined
      ? { databaseAuthToken: env.DATABASE_AUTH_TOKEN }
      : {}),
    databasePoolMax: env.DATABASE_POOL_MAX,
    redisUrl: env.REDIS_URL,
    rabbitmqUrl: env.RABBITMQ_URL,
    jwtSecret: env.JWT_SECRET,
    jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    refreshTokenExpiresInDays: env.REFRESH_TOKEN_EXPIRES_IN_DAYS,
    loginMaxFailedAttempts: env.LOGIN_MAX_FAILED_ATTEMPTS,
    loginLockoutMinutes: env.LOGIN_LOCKOUT_MINUTES,
    workerPollIntervalMs: env.WORKER_POLL_INTERVAL_MS,
    mailFrom: env.MAIL_FROM,
    rateLimitMax: env.RATE_LIMIT_MAX,
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS,
    bodyLimitBytes: env.BODY_LIMIT_BYTES,
    enableSwagger: env.ENABLE_SWAGGER,
  });
}

export function loadConfig(): AppConfig {
  return parseEnv(process.env);
}
