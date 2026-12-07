import type { Request } from "express";
import { CAPTURE_JOB_NAMES } from "@ytproject/shared";
import type { StreamStatus } from "@ytproject/db";
import { streamRepository } from "../repositories/streamRepository.js";
import { captureLogRepository } from "../repositories/systemRepository.js";
import { captureQueue } from "../queues.js";
import { parseVideoId, liveChatUrl, watchUrl } from "../lib/youtube.js";
import { badRequest, conflict, notFound } from "../lib/errors.js";
import { toOffsetPage, toSkipTake } from "../lib/pagination.js";
import { publishRealtimeEvent } from "../realtime/bus.js";
import { auditService } from "./auditService.js";
import { settingsService } from "./settingsService.js";

async function enqueueCapture(
  jobName: string,
  streamId: string,
  userId: string,
  reason?: string
) {
  await captureQueue.add(
    jobName,
    { streamId, requestedByUserId: userId, reason },
    {
      removeOnComplete: 200,
      removeOnFail: 500,
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 }
    }
  );
}

export const streamService = {
  list: async (
    filters: { status?: StreamStatus; query?: string },
    page: number,
    pageSize: number
  ) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await streamRepository.list({ ...filters, skip, take });

    return toOffsetPage(
      items.map((stream) => ({
        ...stream,
        watchUrl: watchUrl(stream.videoId),
        liveChatUrl: liveChatUrl(stream.videoId)
      })),
      total,
      page,
      pageSize
    );
  },

  get: async (id: string) => {
    const stream = await streamRepository.findById(id);
    if (!stream) throw notFound("Stream not found");

    return {
      ...stream,
      watchUrl: watchUrl(stream.videoId),
      liveChatUrl: liveChatUrl(stream.videoId)
    };
  },

  create: async (
    req: Request,
    input: string,
    options: { title?: string; startImmediately: boolean }
  ) => {
    const videoId = parseVideoId(input);
    const existing = await streamRepository.findByVideoId(videoId);
    if (existing) throw conflict(`Stream ${videoId} already exists`);

    const stream = await streamRepository.create({
      videoId,
      title: options.title ?? null,
      createdByUserId: req.currentUser!.id
    });

    await auditService.record(req, "stream.create", { type: "Stream", id: stream.id }, {
      videoId
    });

    if (options.startImmediately) {
      await streamService.control(req, stream.id, "start");
    }

    return stream;
  },

  createBulk: async (req: Request, inputs: string[], startImmediately: boolean) => {
    const created: unknown[] = [];
    const skipped: Array<{ input: string; reason: string }> = [];

    for (const input of inputs) {
      try {
        const stream = await streamService.create(req, input, { startImmediately });
        created.push(stream);
      } catch (error) {
        skipped.push({
          input,
          reason: error instanceof Error ? error.message : "Unknown error"
        });
      }
    }

    return { created, skipped };
  },

  control: async (
    req: Request,
    streamId: string,
    action: "start" | "pause" | "resume" | "stop" | "retry",
    reason?: string
  ) => {
    const stream = await streamRepository.findById(streamId);
    if (!stream) throw notFound("Stream not found");

    if (action === "start" || action === "retry") {
      const capture = await settingsService.getCapture();
      const counts = await streamRepository.countByStatus();
      const active = (counts.capturing ?? 0) + (counts.retrying ?? 0);

      if (
        active >= capture.maxConcurrentStreams &&
        stream.status !== "capturing" &&
        stream.status !== "retrying"
      ) {
        throw badRequest(
          `Concurrent capture limit reached (${capture.maxConcurrentStreams}). Stop a stream first or raise the limit in Settings.`
        );
      }
    }

    const nextStatus: Record<typeof action, StreamStatus> = {
      start: "pending",
      resume: "pending",
      retry: "retrying",
      pause: "paused",
      stop: "stopped"
    };

    const jobName = {
      start: CAPTURE_JOB_NAMES.start,
      pause: CAPTURE_JOB_NAMES.pause,
      resume: CAPTURE_JOB_NAMES.resume,
      stop: CAPTURE_JOB_NAMES.stop,
      retry: CAPTURE_JOB_NAMES.retry
    }[action];

    const updated = await streamRepository.updateStatus(streamId, nextStatus[action], {
      lastError: action === "retry" ? null : stream.lastError,
      ...(action === "stop" ? { lastCaptureStoppedAt: new Date() } : {})
    });

    await enqueueCapture(jobName, streamId, req.currentUser!.id, reason);

    await auditService.record(req, `stream.${action}`, {
      type: "Stream",
      id: streamId
    }, { videoId: stream.videoId, reason: reason ?? null });

    await publishRealtimeEvent("stream.status", {
      streamId: updated.id,
      videoId: updated.videoId,
      status: updated.status,
      title: updated.title,
      messageCount: updated.messageCount,
      lastMessageAt: updated.lastMessageAt?.toISOString() ?? null,
      reason: reason ?? null
    });

    return updated;
  },

  remove: async (req: Request, streamId: string) => {
    const stream = await streamRepository.findById(streamId);
    if (!stream) throw notFound("Stream not found");

    if (stream.status === "capturing") {
      throw badRequest("Stop capture before deleting this stream");
    }

    await streamRepository.remove(streamId);
    await auditService.record(req, "stream.delete", { type: "Stream", id: streamId }, {
      videoId: stream.videoId
    });

    return { id: streamId };
  },

  logs: (streamId: string, take: number) =>
    captureLogRepository.listForStream(streamId, take)
};
