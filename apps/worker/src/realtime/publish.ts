import { randomUUID } from "node:crypto";
import type {
  RealtimeEnvelope,
  RealtimeEventName,
  RealtimeEventPayloadMap
} from "@ytproject/shared";
import { redisPublisher } from "../redis.js";
import { logger } from "../logger.js";

export const REALTIME_CHANNEL = "realtime:events";

export async function publishRealtimeEvent<TName extends RealtimeEventName>(
  name: TName,
  payload: RealtimeEventPayloadMap[TName]
) {
  const envelope: RealtimeEnvelope<TName> = {
    id: randomUUID(),
    name,
    payload,
    createdAt: new Date().toISOString()
  };

  try {
    await redisPublisher.publish(REALTIME_CHANNEL, JSON.stringify(envelope));
  } catch (error) {
    logger.warn({ err: error, name }, "Failed to publish realtime event");
  }
}
