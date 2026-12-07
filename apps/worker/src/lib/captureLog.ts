import { prisma, type CaptureLogLevel } from "@ytproject/db";
import { publishRealtimeEvent } from "../realtime/publish.js";
import { workerId } from "../heartbeat.js";
import { logger } from "../logger.js";

export async function captureLog(
  level: CaptureLogLevel,
  code: string,
  message: string,
  context: {
    streamId?: string | null;
    captureSessionId?: string | null;
    details?: Record<string, unknown>;
  } = {}
) {
  logger[level === "warn" ? "warn" : level === "error" ? "error" : "info"](
    { code, streamId: context.streamId, ...context.details },
    message
  );

  try {
    const row = await prisma.captureLog.create({
      data: {
        streamId: context.streamId ?? null,
        captureSessionId: context.captureSessionId ?? null,
        workerId,
        level,
        code,
        message,
        details: (context.details ?? {}) as never
      }
    });

    if (context.streamId && level !== "debug") {
      await publishRealtimeEvent("stream.log", {
        streamId: context.streamId,
        level,
        code,
        message,
        createdAt: row.createdAt.toISOString()
      });
    }
  } catch (error) {
    logger.warn({ err: error, code }, "Failed to persist capture log");
  }
}
