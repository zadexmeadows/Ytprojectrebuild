import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { redis } from "./redis.js";
import { captureQueue, exportQueue } from "./queues.js";
import { publishRealtimeEvent } from "./realtime/publish.js";
import { logger } from "./logger.js";

export const WORKER_HEARTBEAT_KEY = "worker:heartbeat";
const HEARTBEAT_INTERVAL_MS = 15_000;
const HEARTBEAT_TTL_SECONDS = 60;

export const workerId = `${hostname()}-${randomUUID().slice(0, 8)}`;

type CountProvider = () => { activeCaptures: number; maxCaptures: number };

let timer: NodeJS.Timeout | null = null;

export async function sendHeartbeat(counts: CountProvider) {
  const { activeCaptures, maxCaptures } = counts();

  const [captureCounts, exportCounts] = await Promise.all([
    captureQueue.getJobCounts("waiting", "active", "delayed"),
    exportQueue.getJobCounts("waiting", "active", "delayed")
  ]);

  const captureQueueDepth =
    (captureCounts.waiting ?? 0) + (captureCounts.active ?? 0) + (captureCounts.delayed ?? 0);
  const exportQueueDepth =
    (exportCounts.waiting ?? 0) + (exportCounts.active ?? 0) + (exportCounts.delayed ?? 0);

  const payload = {
    workerId,
    activeCaptures,
    maxCaptures,
    captureQueueDepth,
    exportQueueDepth,
    createdAt: new Date().toISOString()
  };

  await redis.setex(WORKER_HEARTBEAT_KEY, HEARTBEAT_TTL_SECONDS, JSON.stringify(payload));
  await publishRealtimeEvent("worker.heartbeat", payload);
}

export function startHeartbeat(counts: CountProvider) {
  if (timer) return;

  const tick = () => {
    sendHeartbeat(counts).catch((error) => {
      logger.warn({ err: error }, "Heartbeat failed");
    });
  };

  tick();
  timer = setInterval(tick, HEARTBEAT_INTERVAL_MS);
  timer.unref();
}

export async function stopHeartbeat() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  try {
    await redis.del(WORKER_HEARTBEAT_KEY);
  } catch {
    // Redis may already be closed during shutdown
  }
}
