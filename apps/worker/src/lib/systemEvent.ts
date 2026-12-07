import { prisma, type SystemEventSeverity } from "@ytproject/db";
import { publishRealtimeEvent } from "../realtime/publish.js";
import { logger } from "../logger.js";

export async function raiseSystemEvent(
  severity: SystemEventSeverity,
  source: string,
  title: string,
  message: string,
  details?: Record<string, unknown>
) {
  try {
    const event = await prisma.systemEvent.create({
      data: {
        severity,
        source,
        title,
        message,
        details: (details ?? {}) as never
      }
    });

    await publishRealtimeEvent("system.alert", {
      id: event.id,
      severity,
      title,
      message,
      createdAt: event.createdAt.toISOString()
    });

    return event;
  } catch (error) {
    logger.warn({ err: error, title }, "Failed to raise system event");
    return null;
  }
}
