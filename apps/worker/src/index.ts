import { Worker, type Job } from "bullmq";
import { QUEUES } from "@ytproject/shared";
import { prisma } from "@ytproject/db";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { redis, redisPublisher } from "./redis.js";
import { closeQueues } from "./queues.js";
import { startHeartbeat, stopHeartbeat, workerId } from "./heartbeat.js";
import { processCaptureJob } from "./capture/captureProcessor.js";
import { scheduleRecoveryTicks } from "./capture/recoveryScheduler.js";
import { activeCaptureCount, stopAllCaptures } from "./capture/captureManager.js";
import { closeBrowser } from "./capture/youtubeAdapter.js";
import { processExportJob, cleanupExpiredExports } from "./exports/exportProcessor.js";
import { processNotificationJob } from "./notifications/notificationProcessor.js";
import { getCaptureSettings, getRetentionSettings } from "./lib/settings.js";
import { raiseSystemEvent } from "./lib/systemEvent.js";

const RETENTION_SWEEP_MS = 6 * 60 * 60_000;

function attachLogging(worker: Worker, label: string) {
  worker.on("completed", (job: Job) => {
    logger.debug({ queue: label, job: job.name, id: job.id }, "Job completed");
  });

  worker.on("failed", (job: Job | undefined, error: Error) => {
    logger.error({ queue: label, job: job?.name, id: job?.id, err: error }, "Job failed");
  });

  worker.on("error", (error: Error) => {
    logger.error({ queue: label, err: error }, "Worker error");
  });
}

async function retentionSweep() {
  const retention = await getRetentionSettings();
  if (!retention.enabled) return;

  try {
    const cutoff = new Date(Date.now() - retention.retainMessagesDays * 24 * 60 * 60_000);
    const deleted = await prisma.chatMessage.deleteMany({ where: { capturedAt: { lt: cutoff } } });
    const exportsRemoved = await cleanupExpiredExports(retention.retainExportsDays);

    if (deleted.count > 0 || exportsRemoved > 0) {
      logger.info({ messages: deleted.count, exports: exportsRemoved }, "Retention sweep done");
      await raiseSystemEvent(
        "info",
        "retention",
        "Retention sweep completed",
        `Removed ${deleted.count} messages and ${exportsRemoved} exports older than the configured retention.`
      );
    }
  } catch (error) {
    logger.error({ err: error }, "Retention sweep failed");
  }
}

async function main() {
  logger.info({ workerId, headless: env.CAPTURE_HEADLESS }, "Worker starting");

  const captureWorker = new Worker(QUEUES.capture, processCaptureJob, {
    connection: redis,
    concurrency: 8,
    lockDuration: 60_000
  });

  const exportWorker = new Worker(QUEUES.export, processExportJob, {
    connection: redis,
    concurrency: 2,
    lockDuration: 10 * 60_000
  });

  const notificationWorker = new Worker(QUEUES.notifications, processNotificationJob, {
    connection: redis,
    concurrency: 4
  });

  attachLogging(captureWorker, "capture");
  attachLogging(exportWorker, "export");
  attachLogging(notificationWorker, "notifications");

  startHeartbeat(() => ({
    activeCaptures: activeCaptureCount(),
    maxCaptures: env.MAX_CONCURRENT_STREAMS
  }));

  getCaptureSettings()
    .then((settings) => {
      startHeartbeat(() => ({
        activeCaptures: activeCaptureCount(),
        maxCaptures: settings.maxConcurrentStreams
      }));
    })
    .catch(() => undefined);

  await scheduleRecoveryTicks();

  const retentionTimer = setInterval(() => void retentionSweep(), RETENTION_SWEEP_MS);
  retentionTimer.unref();
  setTimeout(() => void retentionSweep(), 60_000).unref();

  await raiseSystemEvent("info", "worker", "Worker online", `Worker ${workerId} started.`);

  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info({ signal }, "Worker shutting down");

    const forceExit = setTimeout(() => {
      logger.error("Forced worker shutdown after timeout");
      process.exit(1);
    }, 30_000);
    forceExit.unref();

    clearInterval(retentionTimer);

    await Promise.allSettled([
      captureWorker.close(),
      exportWorker.close(),
      notificationWorker.close()
    ]);

    await stopAllCaptures();
    await closeBrowser();
    await stopHeartbeat();
    await closeQueues();
    await prisma.$disconnect().catch(() => undefined);
    await Promise.allSettled([redis.quit(), redisPublisher.quit()]);

    clearTimeout(forceExit);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("uncaughtException", (error) => {
    logger.fatal({ err: error }, "Uncaught exception");
    void shutdown("uncaughtException");
  });
  process.on("unhandledRejection", (error) => {
    logger.fatal({ err: error }, "Unhandled rejection");
    void shutdown("unhandledRejection");
  });

  logger.info("Worker ready");
}

main().catch((error) => {
  logger.fatal({ err: error }, "Worker failed to start");
  process.exit(1);
});
