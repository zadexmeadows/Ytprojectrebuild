import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@ytproject/db";
import { HttpError } from "../lib/errors.js";
import { logger } from "../logger.js";
import { isProduction } from "../env.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    error: { code: "not_found", message: "Route not found" }
  });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {})
      }
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        error: { code: "conflict", message: "That record already exists" }
      });
    }
    if (error.code === "P2025") {
      return res.status(404).json({
        error: { code: "not_found", message: "Record not found" }
      });
    }
  }

  logger.error({ err: error }, "Unhandled API error");

  res.status(500).json({
    error: {
      code: "server_error",
      message: isProduction
        ? "Unexpected server error"
        : error instanceof Error
          ? error.message
          : "Unexpected server error"
    }
  });
}
