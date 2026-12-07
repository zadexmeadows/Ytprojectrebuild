import { Router } from "express";
import { z } from "zod";
import { paginationSchema } from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { notificationService } from "../services/notificationService.js";

export const notificationRoutes = Router();

const registerDeviceSchema = z.object({
  endpoint: z.string().trim().min(1).max(4000),
  label: z.string().trim().max(100).optional(),
  token: z.string().trim().max(4000).optional()
});

const testSchema = z.object({
  deviceId: z.string().min(1).optional()
});

notificationRoutes.get("/status", (_req, res) => {
  res.json(notificationService.status());
});

notificationRoutes.get(
  "/devices",
  asyncHandler(async (_req, res) => {
    const devices = await notificationService.listDevices();
    res.json({ devices });
  })
);

notificationRoutes.post(
  "/devices",
  validate(registerDeviceSchema),
  asyncHandler(async (req, res) => {
    const device = await notificationService.registerDevice(req, req.body);
    res.status(201).json({ device });
  })
);

notificationRoutes.delete(
  "/devices/:id",
  asyncHandler(async (req, res) => {
    const result = await notificationService.removeDevice(
      req,
      req.params.id
    );
    res.json(result);
  })
);

notificationRoutes.post(
  "/test",
  validate(testSchema),
  asyncHandler(async (req, res) => {
    const event = await notificationService.sendTest(
      req,
      req.body.deviceId
    );
    res.status(202).json({ event });
  })
);

notificationRoutes.get(
  "/events",
  validate(paginationSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof paginationSchema>>(req);

    const result = await notificationService.listEvents(
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);
