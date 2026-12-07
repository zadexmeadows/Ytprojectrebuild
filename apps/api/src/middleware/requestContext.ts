import type { NextFunction, Request, Response } from "express";

export function requestContext(req: Request, _res: Response, next: NextFunction) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip =
    (typeof forwarded === "string" ? forwarded.split(",")[0]?.trim() : undefined) ??
    req.socket.remoteAddress ??
    null;

  (req as any).clientIp = ip;
  (req as any).clientUserAgent = req.headers["user-agent"] ?? null;
  next();
}

export function getClientIp(req: Request): string | null {
  return (req as any).clientIp ?? null;
}

export function getClientUserAgent(req: Request): string | null {
  return (req as any).clientUserAgent ?? null;
}
