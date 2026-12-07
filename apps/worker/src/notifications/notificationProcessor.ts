import type { Job } from "bullmq";
import { prisma } from "@ytproject/db";
import type { NotificationJobData } from "@ytproject/shared";
import { publishRealtimeEvent } from "../realtime/publish.js";
import { getMessaging } from "./firebase.js";
import { logger } from "../logger.js";

export async function processNotificationJob(job: Job<NotificationJobData>) {
  const event = await prisma.notificationEvent.findUnique({
    where: { id: job.data.notificationEventId },
    include: { device: true }
  });

  if (!event) {
    logger.warn({ id: job.data.notificationEventId }, "Notification event missing");
    return;
  }

  const finish = async (status: "sent" | "failed" | "skipped", errorMessage?: string) => {
    const updated = await prisma.notificationEvent.update({
      where: { id: event.id },
      data: {
        status,
        errorMessage: errorMessage ?? null,
        sentAt: status === "sent" ? new Date() : null
      }
    });

    await publishRealtimeEvent("notification.event", {
      id: updated.id,
      status,
      title: updated.title,
      createdAt: updated.createdAt.toISOString()
    });
  };

  const messaging = await getMessaging();
  if (!messaging) {
    await finish("skipped", "Firebase push is not configured");
    return;
  }

  const devices = event.device
    ? [event.device]
    : await prisma.pushDevice.findMany({ where: { isActive: true } });

  const targets = devices.filter((device) => device.token);
  if (targets.length === 0) {
    await finish("skipped", "No active devices with a push token");
    return;
  }

  const data: Record<string, string> = {};
  if (event.data && typeof event.data === "object") {
    for (const [key, value] of Object.entries(event.data as Record<string, unknown>)) {
      data[key] = typeof value === "string" ? value : JSON.stringify(value);
    }
  }

  const failures: string[] = [];

  for (const device of targets) {
    try {
      await messaging.send({
        token: device.token!,
        notification: { title: event.title, body: event.body },
        data
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "send failed";
      failures.push(`${device.label ?? device.id}: ${message}`);

      if (/not-registered|invalid-registration|invalid-argument/i.test(message)) {
        await prisma.pushDevice.update({ where: { id: device.id }, data: { isActive: false } });
      }
    }
  }

  if (failures.length === targets.length) {
    await finish("failed", failures.join("; "));
    throw new Error(failures.join("; "));
  }

  await finish("sent", failures.length > 0 ? `Partial: ${failures.join("; ")}` : undefined);
}
