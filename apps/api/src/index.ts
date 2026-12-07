import "./lib/serialize.js";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import {
  redis,
  redisPublisher,
  redisSubscriber
} from "./redis.js";
import { closeQueues } from "./queues.js";
import { startRealtimeBus } from "./realtime/bus.js";

async function main() {
  await startRealtimeBus();

  const app = createApp();
  const server = createServer(app);

  server.listen(env.API_PORT, () => {
    logger.info(
      {
        port: env.API_PORT,
        origin: env.APP_ORIGIN,
        environment: env.NODE_ENV
      },
      "API listening"
    );
  });

  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info({ signal }, "Shutting down API");

    const forceExit = setTimeout(() => {
      logger.error("Forced API shutdown after timeout");
      process.exit(1);
    }, 15_000);

    forceExit.unref();

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });

    await closeQueues();

    await Promise.allSettled([
      redis.quit(),
      redisPublisher.quit(),
      redisSubscriber.quit()
    ]);

    clearTimeout(forceExit);
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ err: error }, "Uncaught exception");
    void shutdown("uncaughtException");
  });

  process.on("unhandledRejection", (error) => {
    logger.fatal({ err: error }, "Unhandled rejection");
    void shutdown("unhandledRejection");
  });
}

main().catch((error) => {
  logger.fatal({ err: error }, "API failed to start");
  process.exit(1);
});
