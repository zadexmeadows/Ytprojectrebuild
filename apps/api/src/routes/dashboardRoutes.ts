import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { dashboardService } from "../services/dashboardService.js";

export const dashboardRoutes = Router();

const summarySchema = z.object({
  refresh: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
});

const rateSchema = z.object({
  minutes: z.coerce.number().int().min(5).max(1440).default(60)
});

const topAuthorsSchema = z.object({
  hours: z.coerce.number().int().min(1).max(8760).default(24),
  take: z.coerce.number().int().min(1).max(100).default(10)
});

dashboardRoutes.get(
  "/summary",
  validate(summarySchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof summarySchema>>(req);
    const summary = await dashboardService.summary({
      refresh: query.refresh
    });

    res.json(summary);
  })
);

dashboardRoutes.get(
  "/message-rate",
  validate(rateSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof rateSchema>>(req);
    const points = await dashboardService.messageRate(query.minutes);
    res.json({ points });
  })
);

dashboardRoutes.get(
  "/top-authors",
  validate(topAuthorsSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof topAuthorsSchema>>(req);

    const authors = await dashboardService.topAuthors(
      query.hours,
      query.take
    );

    res.json({ authors });
  })
);

dashboardRoutes.get(
  "/alerts",
  asyncHandler(async (_req, res) => {
    const alerts = await dashboardService.alerts();
    res.json({ alerts });
  })
);
