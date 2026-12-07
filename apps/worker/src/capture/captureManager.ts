import type { BrowserContext, Page } from "playwright";
import { prisma, type StreamStatus } from "@ytproject/db";
import { captureLog } from "../lib/captureLog.js";
import { getCaptureSettings } from "../lib/settings.js";
import { CaptureError, classifyError } from "../lib/errors.js";
import { publishRealtimeEvent } from "../realtime/publish.js";
import { workerId } from "../heartbeat.js";
import { logger } from "../logger.js";
import { openChatPage, readChatItems, detectBlockingState } from "./youtubeAdapter.js";
import { writeMessages } from "./messageWriter.js";

type RunningCapture = {
  streamId: string;
  videoId: string;
  captureSessionId: string;
  context: BrowserContext;
  page: Page;
  stopping: boolean;
  loop: Promise<void>;
  seen: Set<string>;
  lastNewMessageAt: number;
};

const running = new Map<string, RunningCapture>();

export function activeCaptureCount() {
  return running.size;
}

export function isCapturing(streamId: string) {
  return running.has(streamId);
}

async function setStreamStatus(
  streamId: string,
  status: StreamStatus,
  extra: Record<string, unknown> = {},
  reason: string | null = null
) {
  const stream = await prisma.stream.update({
    where: { id: streamId },
    data: { status, ...extra }
  });

  await publishRealtimeEvent("stream.status", {
    streamId: stream.id,
    videoId: stream.videoId,
    status: stream.status,
    title: stream.title,
    messageCount: stream.messageCount,
    lastMessageAt: stream.lastMessageAt?.toISOString() ?? null,
    reason
  });

  return stream;
}

async function readStreamMetadata(page: Page) {
  const title = await page.title().catch(() => "");
  const cleaned = title.replace(/\s*-\s*YouTube.*$/i, "").trim();
  return cleaned.length > 0 && !/^youtube$/i.test(cleaned) ? cleaned : null;
}

export async function startCapture(streamId: string, reason?: string): Promise<void> {
  if (running.has(streamId)) {
    await captureLog("info", "capture.already_running", "Capture already running", { streamId });
    return;
  }

  const stream = await prisma.stream.findUnique({ where: { id: streamId } });
  if (!stream) throw new Error(`Stream ${streamId} not found`);

  const settings = await getCaptureSettings();
  if (running.size >= settings.maxConcurrentStreams) {
    throw new CaptureError(
      "unknown",
      `Worker concurrency limit reached (${settings.maxConcurrentStreams})`,
      true
    );
  }

  const session = await prisma.captureSession.create({
    data: { streamId, workerId, status: "starting" }
  });

  await captureLog("info", "capture.starting", `Opening live chat for ${stream.videoId}`, {
    streamId,
    captureSessionId: session.id,
    details: { reason: reason ?? null }
  });

  let context: BrowserContext;
  let page: Page;

  try {
    ({ context, page } = await openChatPage(stream.videoId));
  } catch (error) {
    const classified = classifyError(error);
    await prisma.captureSession.update({
      where: { id: session.id },
      data: {
        status: "failed",
        endedAt: new Date(),
        errorCode: classified.code,
        errorMessage: classified.message
      }
    });
    await captureLog("error", `capture.${classified.code}`, classified.message, {
      streamId,
      captureSessionId: session.id
    });
    throw classified;
  }

  const title = await readStreamMetadata(page);

  await prisma.captureSession.update({
    where: { id: session.id },
    data: { status: "active", lastHeartbeatAt: new Date() }
  });

  await setStreamStatus(
    streamId,
    "capturing",
    {
      lastCaptureStartedAt: new Date(),
      lastError: null,
      nextRetryAt: null,
      ...(title && !stream.title ? { title } : {})
    },
    reason ?? null
  );

  const entry: RunningCapture = {
    streamId,
    videoId: stream.videoId,
    captureSessionId: session.id,
    context,
    page,
    stopping: false,
    loop: Promise.resolve(),
    seen: new Set(),
    lastNewMessageAt: Date.now()
  };

  running.set(streamId, entry);
  entry.loop = pollLoop(entry);

  await captureLog("info", "capture.started", "Capture is live", {
    streamId,
    captureSessionId: session.id
  });
}

async function pollLoop(entry: RunningCapture) {
  let heartbeatCounter = 0;

  while (!entry.stopping) {
    const settings = await getCaptureSettings();

    try {
      const items = await readChatItems(entry.page);

      const fresh = items.filter((item) => {
        const key = item.externalId ?? `${item.authorName}|${item.text}|${item.observedAtText}`;
        if (entry.seen.has(key)) return false;
        entry.seen.add(key);
        return true;
      });

      if (entry.seen.size > 5000) {
        const keep = [...entry.seen].slice(-2500);
        entry.seen = new Set(keep);
      }

      if (fresh.length > 0) {
        const written = await writeMessages(entry.streamId, entry.videoId, fresh);
        if (written.inserted > 0) entry.lastNewMessageAt = Date.now();
      }

      heartbeatCounter += 1;
      if (heartbeatCounter % 10 === 0) {
        await prisma.captureSession.update({
          where: { id: entry.captureSessionId },
          data: {
            lastHeartbeatAt: new Date(),
            messagesCaptured: { increment: fresh.length }
          }
        });
      }

      const idleMs = Date.now() - entry.lastNewMessageAt;
      if (idleMs > settings.captureIdleTimeoutMs) {
        await detectBlockingState(entry.page).catch((error) => {
          throw error;
        });

        await captureLog(
          "warn",
          "capture.idle",
          `No new messages for ${Math.round(idleMs / 1000)}s; checking whether the stream ended`,
          { streamId: entry.streamId, captureSessionId: entry.captureSessionId }
        );

        const bodyText = (await entry.page.locator("body").innerText().catch(() => "")).toLowerCase();
        if (bodyText.includes("chat replay") || bodyText.includes("has ended")) {
          throw new CaptureError("stream_ended", "Live stream ended", false);
        }

        entry.lastNewMessageAt = Date.now();
      }
    } catch (error) {
      if (entry.stopping) break;

      const classified = classifyError(error);
      await finishCapture(entry, classified.code === "stream_ended" ? "ended" : "failed", classified);
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, settings.capturePollIntervalMs));
  }
}

async function finishCapture(
  entry: RunningCapture,
  outcome: "stopped" | "paused" | "ended" | "failed",
  error?: CaptureError
) {
  running.delete(entry.streamId);
  entry.stopping = true;

  await entry.context.close().catch(() => undefined);

  const sessionStatus = {
    stopped: "stopped",
    paused: "paused",
    ended: "ended",
    failed: "failed"
  } as const;

  await prisma.captureSession.update({
    where: { id: entry.captureSessionId },
    data: {
      status: sessionStatus[outcome],
      endedAt: outcome === "paused" ? null : new Date(),
      pausedAt: outcome === "paused" ? new Date() : null,
      errorCode: error?.code ?? null,
      errorMessage: error?.message ?? null
    }
  });

  if (outcome === "failed" && error) {
    const retryable = error.retryable;
    const stream = await prisma.stream.findUnique({ where: { id: entry.streamId } });
    const attempts = (stream?.recoveryAttempts ?? 0) + 1;
    const delayMs = Math.min(5 * 60_000, 15_000 * 2 ** Math.min(attempts, 5));

    await setStreamStatus(
      entry.streamId,
      retryable ? "retrying" : "failed",
      {
        lastError: `${error.code}: ${error.message}`,
        lastCaptureStoppedAt: new Date(),
        recoveryAttempts: attempts,
        nextRetryAt: retryable ? new Date(Date.now() + delayMs) : null
      },
      error.code
    );

    await captureLog("error", `capture.${error.code}`, error.message, {
      streamId: entry.streamId,
      captureSessionId: entry.captureSessionId,
      details: { retryable, attempts, nextRetryInMs: retryable ? delayMs : null }
    });
    return;
  }

  const streamStatus: Record<typeof outcome, StreamStatus> = {
    stopped: "stopped",
    paused: "paused",
    ended: "ended",
    failed: "failed"
  };

  await setStreamStatus(
    entry.streamId,
    streamStatus[outcome],
    {
      lastCaptureStoppedAt: new Date(),
      ...(outcome === "ended" ? { recoveryAttempts: 0, nextRetryAt: null } : {})
    },
    outcome
  );

  await captureLog("info", `capture.${outcome}`, `Capture ${outcome}`, {
    streamId: entry.streamId,
    captureSessionId: entry.captureSessionId
  });
}

export async function stopCapture(streamId: string, outcome: "stopped" | "paused") {
  const entry = running.get(streamId);

  if (!entry) {
    await setStreamStatus(streamId, outcome, { lastCaptureStoppedAt: new Date() }, outcome);
    return;
  }

  entry.stopping = true;
  await finishCapture(entry, outcome);
}

export async function stopAllCaptures() {
  const entries = [...running.values()];
  logger.info({ count: entries.length }, "Stopping all captures");

  await Promise.allSettled(
    entries.map(async (entry) => {
      entry.stopping = true;
      await finishCapture(entry, "paused");
    })
  );
}
