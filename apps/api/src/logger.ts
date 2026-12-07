import pino from "pino";
import { env, isProduction } from "./env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:HH:MM:ss" }
      },
  redact: {
    paths: ["req.headers.cookie", "req.headers.authorization", "password", "*.password"],
    remove: true
  }
});
