import type { Job } from "bullmq";
import { CAPTURE_JOB_NAMES, type CaptureJobData } from "@ytproject/shared";
import { startCapture, stopCapture } from "./captureManager.js";
import { runRecoveryPass } from "./recoveryScheduler.js";
import { captureLog } from "../lib/captureLog.js";
import { logger } from "../logger.js";

export async function processCaptureJob(job: Job<CaptureJobData>) {
  const { streamId, reason } = job.data;

  switch (job.name) {
    case CAPTURE_JOB_NAMES.start:
    case CAPTURE_JOB_NAMES.resume:
    case CAPTURE_JOB_NAMES.retry:
      await startCapture(streamId, reason);
      return;

    case CAPTURE_JOB_NAMES.pause:
      await stopCapture(streamId, "paused");
      return;

    case CAPTURE_JOB_NAMES.stop:
      await stopCapture(streamId, "stopped");
      return;

    case CAPTURE_JOB_NAMES.recoverStale:
      await runRecoveryPass();
      return;

    default:
      logger.warn({ name: job.name }, "Unknown capture job");
      await captureLog("warn", "capture.unknown_job", `Unknown capture job ${job.name}`, {
        streamId
      });
  }
}
