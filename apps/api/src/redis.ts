import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

function createClient(label: string, options: Record<string, unknown> = {}) {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    ...options
  });

  client.on("error", (error) => {
    logger.error({ err: error, label }, "Redis connection error");
  });

  return client;
}

export const redis = createClient("primary");
export const redisSubscriber = createClient("subscriber");
export const redisPublisher = createClient("publisher");

export async function checkRedisConnection(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    await redis.ping();
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "Unknown Redis error"
    };
  }
}
