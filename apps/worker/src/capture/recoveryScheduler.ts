import { prisma } from "@ytproject/db";
import { CAPTURE_JOB_NAMES } from "@ytproject/shared";
import { captureQueue } from "../queues.js";
import { captureLog } from "../lib/captureLog.js";
import { raiseSystemEvent } from "../lib/systemEvent.js";
import { getCaptureSettings } from "../lib/settings.js";
import { isCapturing, activeCaptureCount, startCapture } from "./captureManager.js";
import { workerId } from "../heartbeat.js";
import { logger } from "../logger.js";

const RECOVERY_JOB_ID = "capture-recovery-tick";
const RECOVERY_EVERY_MS = 30_000;
const MAX_RECOVERY_ATTEMPTS = 8;
const STALE_SESSION_MS = 3 * 60_000;

export async function scheduleRecoveryTicks() {
  await captureQueue.add(
    CAPTURE_JOB_NAMES.recoverStale,
    { streamId: "__recovery__" },
    {
      jobId: RECOVERY_JOB_ID,
      repeat: { every: RECOVERY_EVERY_MS },
      removeOnComplete: true,
      removeOnFail: true
    }
  );
}

export async function runRecoveryPass() {
  const settings = await getCaptureSettings();
  const now = new Date();

  const staleSessions = await prisma.captureSession.findMany({
    where: {
      status: { in: ["starting", "active"] },
      workerId: { not: workerId },
      OR: [
        { lastHeartbeatAt: { lt: new Date(now.getTime() - STALE_SESSION_MS) } },
        { lastHeartbeatAt: null, startedAt: { lt: new Date(now.getTime() - STALE_SESSION_MS) } }
      ]
    },
    select: { id: true, streamId: true, workerId: true }
  });

  for (const session of staleSessions) {
    await prisma.captureSession.update({
      where: { id: session.id },
      data: {
        status: "failed",
        endedAt: now,
        errorCode: "orphaned",
        errorMessage: `Worker ${session.workerId} stopped reporting`
      }
    });
    await captureLog("warn", "capture.orphaned", "Marked orphaned capture session", {
      streamId: session.streamId,
      captureSessionId: session.id
    });
  }

  const candidates = await prisma.stream.findMany({
    where: {
      OR: [
        { status: "retrying", nextRetryAt: { lte: now } },
        { status: "capturing" },
        { status: "pending", lastCaptureStartedAt: { not: null } }
      ]
    },
    orderBy: { lastMessageAt: "desc" }
  });

  for (const stream of candidates) {
    if (isCapturing(stream.id)) continue;

    if (activeCaptureCount() >= settings.maxConcurrentStreams) {
      logger.info({ streamId: stream.id }, "Recovery deferred: concurrency limit reached");
      break;
    }

    if (stream.recoveryAttempts >= MAX_RECOVERY_ATTEMPTS) {
      await prisma.stream.update({
        where: { id: stream.id },
        data: {
          status: "failed",
          nextRetryAt: null,
          lastError: `Gave up after ${stream.recoveryAttempts} recovery attempts`
        }
      });

      await raiseSystemEvent(
        "error",
        "capture",
        `Capture gave up on ${stream.videoId}`,
        `Recovery failed ${stream.recoveryAttempts} times. Use Retry on the stream page after checking the capture logs.`,
        { streamId: stream.id, videoId: stream.videoId }
      );
      continue;
    }

    await captureLog("info", "capture.recover", `Recovering capture (attempt ${stream.recoveryAttempts + 1})`, {
      streamId: stream.id
    });

    try {
      await startCapture(stream.id, "recovery");
    } catch (error) {
      logger.warn({ err: error, streamId: stream.id }, "Recovery start failed");
    }
  }
}
