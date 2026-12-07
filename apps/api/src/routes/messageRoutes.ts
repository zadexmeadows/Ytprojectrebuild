import { Router } from "express";
import {
  messageSearchSchema,
  parseDateOrNull
} from "@ytproject/shared";
import type { MessageType } from "@ytproject/db";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { messageService } from "../services/messageService.js";

export const messageRoutes = Router();

messageRoutes.get(
  "/",
  validate(messageSearchSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<any>(req);

    const result = await messageService.search(
      {
        streamId: query.streamId,
        videoId: query.videoId,
        authorQuery: query.authorQuery,
        query: query.query,
        messageType: query.messageType as MessageType | undefined,
        from: parseDateOrNull(query.from) ?? undefined,
        to: parseDateOrNull(query.to) ?? undefined
      },
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);

messageRoutes.get(
  "/notable",
  asyncHandler(async (_req, res) => {
    const items = await messageService.recentNotable();
    res.json({ items });
  })
);

messageRoutes.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const message = await messageService.get(req.params.id);
    res.json({ message });
  })
);
