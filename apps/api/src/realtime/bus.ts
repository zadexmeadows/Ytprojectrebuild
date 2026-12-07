import { randomUUID } from "node:crypto";
import type {
  RealtimeEnvelope,
  RealtimeEventName,
  RealtimeEventPayloadMap
} from "@ytproject/shared";
import { redisPublisher, redisSubscriber } from "../redis.js";
import { logger } from "../logger.js";

export const REALTIME_CHANNEL = "realtime:events";

type Listener = (envelope: RealtimeEnvelope) => void;

const listeners = new Set<Listener>();
let subscribed = false;

export async function startRealtimeBus() {
  if (subscribed) return;
  subscribed = true;

  await redisSubscriber.subscribe(REALTIME_CHANNEL);

  redisSubscriber.on("message", (channel, raw) => {
    if (channel !== REALTIME_CHANNEL) return;

    try {
      const envelope = JSON.parse(raw) as RealtimeEnvelope;
      for (const listener of listeners) listener(envelope);
    } catch (error) {
      logger.warn({ err: error }, "Failed to parse realtime event");
    }
  });

  logger.info("Realtime bus subscribed");
}

export function onRealtimeEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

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

  await redisPublisher.publish(REALTIME_CHANNEL, JSON.stringify(envelope));
}

export function realtimeListenerCount() {
  return listeners.size;
}
