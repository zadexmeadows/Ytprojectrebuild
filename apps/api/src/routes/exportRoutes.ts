import { Router } from "express";
import { z } from "zod";
import {
  createExportSchema,
  exportPreviewSchema,
  paginationSchema
} from "@ytproject/shared";
import type {
  ExportFormat,
  ExportStatus,
  ExportType
} from "@ytproject/db";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { exportService } from "../services/exportService.js";

export const exportRoutes = Router();

const exportListSchema = paginationSchema.extend({
  status: z
    .enum(["queued", "processing", "completed", "failed", "deleted"])
    .optional()
});

exportRoutes.get(
  "/",
  validate(exportListSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof exportListSchema>>(req);

    const result = await exportService.list(
      query.status as ExportStatus | undefined,
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);

exportRoutes.post(
  "/preview",
  validate(exportPreviewSchema),
  asyncHandler(async (req, res) => {
    const preview = await exportService.preview(
      req.body.type as ExportType,
      req.body.filters
    );

    res.json(preview);
  })
);

exportRoutes.post(
  "/",
  validate(createExportSchema),
  asyncHandler(async (req, res) => {
    const job = await exportService.create(
      req,
      req.body.type as ExportType,
      req.body.format as ExportFormat,
      req.body.filters
    );

    res.status(202).json({ job });
  })
);

exportRoutes.post(
  "/:id/retry",
  asyncHandler(async (req, res) => {
    const job = await exportService.retry(req, req.params.id);
    res.status(202).json({ job });
  })
);

exportRoutes.get(
  "/:id/download",
  asyncHandler(async (req, res) => {
    await exportService.download(req, res, req.params.id);
  })
);

exportRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await exportService.remove(req, req.params.id);
    res.json(result);
  })
);
