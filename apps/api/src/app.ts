import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { apiRoutes } from "./routes/index.js";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { sessionMiddleware } from "./middleware/session.js";
import { requestContext } from "./middleware/requestContext.js";
import {
  errorHandler,
  notFoundHandler
} from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === "/api/health"
      }
    })
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: {
        policy: "cross-origin"
      },
      contentSecurityPolicy: false
    })
  );

  app.use(
    cors({
      origin: env.APP_ORIGIN,
      credentials: true,
      methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
      ],
      allowedHeaders: [
        "Content-Type",
        "X-CSRF-Token",
        "Last-Event-ID"
      ]
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false, limit: "2mb" }));
  app.use(cookieParser());
  app.use(requestContext);
  app.use(sessionMiddleware);

  app.get("/", (_req, res) => {
    res.json({
      name: "YouTube Live Chat Intelligence API",
      status: "running",
      health: "/api/health"
    });
  });

  app.use("/api", apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
