import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  DEFAULT_TIMEZONE: z.string().default("Asia/Karachi"),
  EXPORT_DIR: z.string().default("./storage/exports"),
  CAPTURE_HEADLESS: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  CAPTURE_POLL_INTERVAL_MS: z.coerce.number().int().default(1500),
  CAPTURE_IDLE_TIMEOUT_MS: z.coerce.number().int().default(120_000),
  MAX_CONCURRENT_STREAMS: z.coerce.number().int().default(4),
  LOG_LEVEL: z.string().default("info"),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid worker environment configuration:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
