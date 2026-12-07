import { Router } from "express";
import { z } from "zod";
import type { CaptureLogLevel } from "@ytproject/db";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { healthService } from "../services/healthService.js";
import {
  captureLogRepository,
  systemEventRepository
} from "../repositories/systemRepository.js";
import { getQueueDepths } from "../queues.js";
import { auditService } from "../services/auditService.js";

export const publicHealthRoutes = Router();
export const systemRoutes = Router();

const logSchema = z.object({
  level: z.enum(["debug", "info", "warn", "error"]).optional(),
  take: z.coerce.number().int().min(1).max(500).default(100)
});

publicHealthRoutes.get(
  "/health",
  asyncHandler(async (_req, res) => {
    const health = await healthService.full();
    const statusCode = health.status === "unhealthy" ? 503 : 200;
    res.status(statusCode).json(health);
  })
);

systemRoutes.get(
  "/health",
  asyncHandler(async (_req, res) => {
    const health = await healthService.full();
    res.json(health);
  })
);

systemRoutes.get(
  "/worker",
  asyncHandler(async (_req, res) => {
    const worker = await healthService.workerStatus();
    res.json({ worker });
  })
);

systemRoutes.get(
  "/queues",
  asyncHandler(async (_req, res) => {
    const queues = await getQueueDepths();
    res.json({ queues });
  })
);

systemRoutes.get(
  "/capture-logs",
  validate(logSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof logSchema>>(req);

    const logs = await captureLogRepository.recent(
      query.level as CaptureLogLevel | undefined,
      query.take
    );

    res.json({ logs });
  })
);

systemRoutes.get(
  "/events",
  asyncHandler(async (_req, res) => {
    const events = await systemEventRepository.unresolved(100);
    res.json({ events });
  })
);

systemRoutes.post(
  "/events/:id/resolve",
  asyncHandler(async (req, res) => {
    const event = await systemEventRepository.resolve(req.params.id);

    await auditService.record(req, "system-event.resolve", {
      type: "SystemEvent",
      id: event.id
    });

    res.json({ event });
  })
);
