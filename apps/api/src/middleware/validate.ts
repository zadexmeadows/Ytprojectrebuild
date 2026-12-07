import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { badRequest } from "../lib/errors.js";

type Source = "body" | "query" | "params";

export function validate<T>(schema: ZodSchema<T>, source: Source = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(
        badRequest("Request validation failed", result.error.flatten())
      );
    }

    if (source === "query") {
      (req as any).validatedQuery = result.data;
    } else {
      req[source] = result.data as any;
    }

    next();
  };
}

export function validated<T>(req: Request): T {
  return ((req as any).validatedQuery ?? req.body) as T;
}
