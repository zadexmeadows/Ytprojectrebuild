import { Queue } from "bullmq";
import { QUEUES } from "@ytproject/shared";
import { redis } from "./redis.js";

const connection = redis;

export const captureQueue = new Queue(QUEUES.capture, { connection });
export const exportQueue = new Queue(QUEUES.export, { connection });
export const notificationQueue = new Queue(QUEUES.notifications, { connection });

export const allQueues = [captureQueue, exportQueue, notificationQueue];

export async function getQueueDepths() {
  const [capture, exports, notifications] = await Promise.all([
    captureQueue.getJobCounts("waiting", "active", "delayed", "failed"),
    exportQueue.getJobCounts("waiting", "active", "delayed", "failed"),
    notificationQueue.getJobCounts("waiting", "active", "delayed", "failed")
  ]);

  return { capture, export: exports, notifications };
}

export async function closeQueues() {
  await Promise.all(allQueues.map((queue) => queue.close()));
}
