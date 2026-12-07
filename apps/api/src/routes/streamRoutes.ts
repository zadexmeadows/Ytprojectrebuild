import { Router } from "express";
import { z } from "zod";
import {
  createStreamSchema,
  createStreamsBulkSchema,
  paginationSchema,
  streamControlSchema
} from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { streamService } from "../services/streamService.js";

export const streamRoutes = Router();

const listSchema = paginationSchema.extend({
  status: z
    .enum([
      "pending",
      "capturing",
      "paused",
      "retrying",
      "ended",
      "stopped",
      "failed"
    ])
    .optional(),
  query: z.string().trim().max(200).optional()
});

const logQuerySchema = z.object({
  take: z.coerce.number().int().min(1).max(500).default(100)
});

streamRoutes.get(
  "/",
  validate(listSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof listSchema>>(req);

    const result = await streamService.list(
      {
        status: query.status,
        query: query.query
      },
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);

streamRoutes.post(
  "/",
  validate(createStreamSchema),
  asyncHandler(async (req, res) => {
    const stream = await streamService.create(req, req.body.input, {
      title: req.body.title,
      startImmediately: req.body.startImmediately
    });

    res.status(201).json({ stream });
  })
);

streamRoutes.post(
  "/bulk",
  validate(createStreamsBulkSchema),
  asyncHandler(async (req, res) => {
    const result = await streamService.createBulk(
      req,
      req.body.inputs,
      req.body.startImmediately
    );

    res.status(201).json(result);
  })
);

streamRoutes.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const stream = await streamService.get(req.params.id);
    res.json({ stream });
  })
);

streamRoutes.get(
  "/:id/logs",
  validate(logQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof logQuerySchema>>(req);
    const logs = await streamService.logs(req.params.id, query.take);
    res.json({ logs });
  })
);

streamRoutes.post(
  "/:id/control",
  validate(streamControlSchema),
  asyncHandler(async (req, res) => {
    const stream = await streamService.control(
      req,
      req.params.id,
      req.body.action,
      req.body.reason
    );

    res.json({ stream });
  })
);

streamRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await streamService.remove(req, req.params.id);
    res.json(result);
  })
);
