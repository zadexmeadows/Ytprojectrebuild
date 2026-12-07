import { randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env, isProduction } from "../env.js";
import { forbidden } from "../lib/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function issueCsrfToken(req: Request, res: Response): string {
  const token = randomBytes(32).toString("hex");
  req.session.csrfSecret = token;

  res.cookie(env.CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: isProduction,
    maxAge: 1000 * 60 * 60 * 12
  });

  return token;
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();

  const sessionToken = req.session?.csrfSecret;
  const headerToken =
    (req.headers["x-csrf-token"] as string | undefined) ??
    (req.body && typeof req.body === "object" ? (req.body as any)._csrf : undefined);

  if (!sessionToken || !headerToken || sessionToken !== headerToken) {
    return next(forbidden("Invalid or missing CSRF token"));
  }

  next();
}
