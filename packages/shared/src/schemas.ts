import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "./constants.js";

export const idSchema = z.string().min(1);

export const youtubeVideoIdSchema = z
  .string()
  .trim()
  .min(6)
  .max(32)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid YouTube video ID");

export const youtubeUrlOrVideoIdSchema = z
  .string()
  .trim()
  .min(6)
  .max(300);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE)
});

export const cursorPaginationSchema = z.object({
  cursor: z.string().nullish(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE)
});

export const dateRangeSchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
});

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(200)
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().email().max(255)
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(200),
  newPassword: z.string().min(12).max(200)
});

export const createStreamSchema = z.object({
  input: youtubeUrlOrVideoIdSchema,
  title: z.string().trim().max(200).optional(),
  startImmediately: z.boolean().default(false)
});

export const createStreamsBulkSchema = z.object({
  inputs: z.array(youtubeUrlOrVideoIdSchema).min(1).max(50),
  startImmediately: z.boolean().default(false)
});

export const streamControlSchema = z.object({
  action: z.enum(["start", "pause", "resume", "stop", "retry"]),
  reason: z.string().trim().max(300).optional()
});

export const messageSearchSchema = paginationSchema.extend({
  streamId: z.string().optional(),
  videoId: z.string().optional(),
  authorQuery: z.string().trim().max(200).optional(),
  query: z.string().trim().max(500).optional(),
  messageType: z
    .enum(["text", "paid", "membership", "milestone", "moderation", "system", "unknown"])
    .optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
});

export const userSearchSchema = paginationSchema.extend({
  query: z.string().trim().min(1).max(200),
  streamId: z.string().optional()
});

export const createExportSchema = z.object({
  type: z.enum([
    "full_stream",
    "filtered_chat",
    "user_chat",
    "date_range",
    "conversation_session"
  ]),
  format: z.enum(["pdf", "csv", "xlsx", "json"]),
  filters: z.record(z.unknown()).default({})
});

export const exportPreviewSchema = z.object({
  type: z.enum([
    "full_stream",
    "filtered_chat",
    "user_chat",
    "date_range",
    "conversation_session"
  ]),
  filters: z.record(z.unknown()).default({})
});

export const captureSettingsSchema = z.object({
  capturePollIntervalMs: z.number().int().min(500).max(10_000),
  captureIdleTimeoutMs: z.number().int().min(30_000).max(900_000),
  maxConcurrentStreams: z.number().int().min(1).max(20),
  defaultTimezone: z.string().min(3).max(80)
});

export const retentionCleanupSchema = z.object({
  olderThanDays: z.number().int().min(1).max(3650),
  dryRun: z.boolean().default(true)
});

export const excludedUserSchema = z.object({
  channelId: z.string().trim().min(1).max(200),
  displayName: z.string().trim().max(200).optional(),
  reason: z.string().trim().max(500).optional()
});
