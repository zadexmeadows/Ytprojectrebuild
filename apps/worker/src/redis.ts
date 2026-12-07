import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

function createClient(label: string) {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  });

  client.on("error", (error) => {
    logger.error({ err: error, label }, "Redis connection error");
  });

  return client;
}

export const redis = createClient("primary");
export const redisPublisher = createClient("publisher");
