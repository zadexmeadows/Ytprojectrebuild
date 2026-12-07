import { prisma } from "@ytproject/db";
import { env } from "../env.js";

export type CaptureSettings = {
  capturePollIntervalMs: number;
  captureIdleTimeoutMs: number;
  maxConcurrentStreams: number;
  defaultTimezone: string;
};

export type RetentionSettings = {
  enabled: boolean;
  retainMessagesDays: number;
  retainExportsDays: number;
};

const CAPTURE_FALLBACK: CaptureSettings = {
  capturePollIntervalMs: env.CAPTURE_POLL_INTERVAL_MS,
  captureIdleTimeoutMs: env.CAPTURE_IDLE_TIMEOUT_MS,
  maxConcurrentStreams: env.MAX_CONCURRENT_STREAMS,
  defaultTimezone: env.DEFAULT_TIMEZONE
};

const RETENTION_FALLBACK: RetentionSettings = {
  enabled: false,
  retainMessagesDays: 365,
  retainExportsDays: 90
};

async function readSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key } });
    if (!row || typeof row.value !== "object" || row.value === null) return fallback;
    return { ...fallback, ...(row.value as Partial<T>) };
  } catch {
    return fallback;
  }
}

export const getCaptureSettings = () =>
  readSetting<CaptureSettings>("capture", CAPTURE_FALLBACK);

export const getRetentionSettings = () =>
  readSetting<RetentionSettings>("retention", RETENTION_FALLBACK);
