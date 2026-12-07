import {
  DEFAULT_CAPTURE_IDLE_TIMEOUT_MS,
  DEFAULT_CAPTURE_POLL_INTERVAL_MS,
  DEFAULT_MAX_CONCURRENT_STREAMS,
  DEFAULT_TIMEZONE
} from "@ytproject/shared";
import { settingsRepository } from "../repositories/settingsRepository.js";
import { authorRepository } from "../repositories/authorRepository.js";
import { messageRepository } from "../repositories/messageRepository.js";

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

const CAPTURE_DEFAULTS: CaptureSettings = {
  capturePollIntervalMs: DEFAULT_CAPTURE_POLL_INTERVAL_MS,
  captureIdleTimeoutMs: DEFAULT_CAPTURE_IDLE_TIMEOUT_MS,
  maxConcurrentStreams: DEFAULT_MAX_CONCURRENT_STREAMS,
  defaultTimezone: DEFAULT_TIMEZONE
};

const RETENTION_DEFAULTS: RetentionSettings = {
  enabled: false,
  retainMessagesDays: 365,
  retainExportsDays: 90
};

export const settingsService = {
  getCapture: () => settingsRepository.get<CaptureSettings>("capture", CAPTURE_DEFAULTS),

  updateCapture: (value: CaptureSettings) =>
    settingsRepository.set("capture", value),

  getRetention: () =>
    settingsRepository.get<RetentionSettings>("retention", RETENTION_DEFAULTS),

  updateRetention: (value: RetentionSettings) =>
    settingsRepository.set("retention", value),

  getCompliance: () =>
    settingsRepository.get("compliance", {
      publicDataOnly: true,
      bypassRestrictions: false,
      note: "Capture public YouTube live chat only."
    }),

  listExcluded: () => authorRepository.listExcluded(),

  exclude: (channelId: string, reason?: string) =>
    authorRepository.setExcluded(channelId, true, reason),

  include: (channelId: string) => authorRepository.setExcluded(channelId, false),

  cleanupPreview: async (olderThanDays: number) => {
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60_000);
    const messages = await messageRepository.countOlderThan(cutoff);
    return { cutoff: cutoff.toISOString(), messages };
  },

  cleanupExecute: async (olderThanDays: number) => {
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60_000);
    const result = await messageRepository.deleteOlderThan(cutoff);
    return { cutoff: cutoff.toISOString(), deleted: result.count };
  },

  deleteExcludedMessages: async () => {
    const excluded = await authorRepository.listExcluded();
    if (excluded.length === 0) return { deleted: 0 };

    const result = await messageRepository.deleteByAuthorChannelIds(
      excluded.map((author) => author.channelId)
    );
    return { deleted: result.count };
  }
};
