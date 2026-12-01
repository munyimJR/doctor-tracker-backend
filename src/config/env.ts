import { existsSync } from "node:fs";
import { z } from "zod";

// Local development reads .env. Hosting platforms provide real environment variables,
// and existing variables are never overwritten.
if (existsSync(".env")) process.loadEnvFile(".env");

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string({ error: "is required" })
    .regex(/^mongodb(\+srv)?:\/\//, "must be a MongoDB connection string"),
  JWT_SECRET: z
    .string({ error: "is required" })
    .min(32, "must be at least 32 characters"),
  SESSION_HOURS: z.coerce.number().int().min(1).max(168).default(8),
  APP_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim().replace(/\/$/, ""))
        .filter(Boolean),
    ),
  // Builds missing indexes when the API starts. Off in production unless set, so a
  // large live database is not slowed down by surprise.
  AUTO_INDEX: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === "true")),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),
  APP_TIMEZONE: z
    .string()
    .default("Asia/Dhaka")
    .refine(isTimeZone, "must be an IANA time zone such as Asia/Dhaka"),
});

function loadEnv() {
  const result = envSchema.safeParse(process.env);
  if (result.success) return result.data;

  // Fail at startup with the variable names, never their values.
  const problems = result.error.issues
    .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment variables:\n${problems}`);
}

export const env = loadEnv();
export const isProduction = env.NODE_ENV === "production";
