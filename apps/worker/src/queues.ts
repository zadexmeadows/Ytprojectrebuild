import { Queue } from "bullmq";
import { QUEUES } from "@ytproject/shared";
import { redis } from "./redis.js";

export const captureQueue = new Queue(QUEUES.capture, { connection: redis });
export const exportQueue = new Queue(QUEUES.export, { connection: redis });
export const notificationQueue = new Queue(QUEUES.notifications, {
  connection: redis
});

export async function closeQueues() {
  await Promise.all([
    captureQueue.close(),
    exportQueue.close(),
    notificationQueue.close()
  ]);
}
