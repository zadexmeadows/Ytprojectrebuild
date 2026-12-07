import { Router } from "express";
import { z } from "zod";
import {
  captureSettingsSchema,
  excludedUserSchema,
  retentionCleanupSchema
} from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate } from "../middleware/validate.js";
import { settingsService } from "../services/settingsService.js";
import { auditService } from "../services/auditService.js";

export const settingsRoutes = Router();

const retentionSettingsSchema = z.object({
  enabled: z.boolean(),
  retainMessagesDays: z.number().int().min(1).max(3650),
  retainExportsDays: z.number().int().min(1).max(3650)
});

settingsRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [capture, retention, compliance, excludedUsers] =
      await Promise.all([
        settingsService.getCapture(),
        settingsService.getRetention(),
        settingsService.getCompliance(),
        settingsService.listExcluded()
      ]);

    res.json({
      capture,
      retention,
      compliance,
      excludedUsers
    });
  })
);

settingsRoutes.put(
  "/capture",
  validate(captureSettingsSchema),
  asyncHandler(async (req, res) => {
    const capture = await settingsService.updateCapture(req.body);

    await auditService.record(req, "settings.capture.update", {
      type: "SystemSetting",
      id: "capture"
    });

    res.json({ capture });
  })
);

settingsRoutes.put(
  "/retention",
  validate(retentionSettingsSchema),
  asyncHandler(async (req, res) => {
    const retention = await settingsService.updateRetention(req.body);

    await auditService.record(req, "settings.retention.update", {
      type: "SystemSetting",
      id: "retention"
    });

    res.json({ retention });
  })
);

settingsRoutes.post(
  "/retention/cleanup",
  validate(retentionCleanupSchema),
  asyncHandler(async (req, res) => {
    const result = req.body.dryRun
      ? await settingsService.cleanupPreview(req.body.olderThanDays)
      : await settingsService.cleanupExecute(req.body.olderThanDays);

    await auditService.record(
      req,
      req.body.dryRun
        ? "retention.cleanup.preview"
        : "retention.cleanup.execute",
      {
        type: "SystemSetting",
        id: "retention"
      },
      result
    );

    res.json(result);
  })
);

settingsRoutes.post(
  "/excluded-users",
  validate(excludedUserSchema),
  asyncHandler(async (req, res) => {
    const author = await settingsService.exclude(
      req.body.channelId,
      req.body.reason
    );

    await auditService.record(
      req,
      "excluded-user.add",
      {
        type: "ChatAuthor",
        id: author.id
      },
      {
        channelId: author.channelId
      }
    );

    res.status(201).json({ author });
  })
);

settingsRoutes.delete(
  "/excluded-users/:channelId",
  asyncHandler(async (req, res) => {
    const author = await settingsService.include(req.params.channelId);

    await auditService.record(req, "excluded-user.remove", {
      type: "ChatAuthor",
      id: author.id
    });

    res.json({ author });
  })
);

settingsRoutes.post(
  "/excluded-users/delete-messages",
  asyncHandler(async (req, res) => {
    const result = await settingsService.deleteExcludedMessages();

    await auditService.record(
      req,
      "excluded-user.messages.delete",
      {
        type: "ChatMessage"
      },
      result
    );

    res.json(result);
  })
);
