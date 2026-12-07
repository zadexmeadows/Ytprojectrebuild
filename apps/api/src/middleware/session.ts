import session from "express-session";
import { RedisStore } from "connect-redis";
import { env, isProduction } from "../env.js";
import { redis } from "../redis.js";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    csrfSecret?: string;
  }
}

export const sessionMiddleware = session({
  name: env.COOKIE_NAME,
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  store: new RedisStore({ client: redis, prefix: "sess:" }),
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    maxAge: 1000 * 60 * 60 * 12
  }
});
