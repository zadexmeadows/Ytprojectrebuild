import { Router } from "express";
import { z } from "zod";
import { USER_SESSION_GAP_MINUTES } from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { conversationService } from "../services/conversationService.js";

export const conversationRoutes = Router();

const sessionListSchema = z.object({
  gapMinutes: z.coerce
    .number()
    .int()
    .min(1)
    .max(360)
    .default(USER_SESSION_GAP_MINUTES)
});

const sessionMessagesSchema = z.object({
  authorId: z.string().min(1),
  streamId: z.string().min(1),
  from: z.string().datetime(),
  to: z.string().datetime()
});

conversationRoutes.get(
  "/authors/:authorId/sessions",
  validate(sessionListSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof sessionListSchema>>(req);

    const result = await conversationService.forAuthor(
      req.params.authorId,
      query.gapMinutes
    );

    res.json(result);
  })
);

conversationRoutes.get(
  "/session",
  validate(sessionMessagesSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof sessionMessagesSchema>>(req);

    const result = await conversationService.sessionMessages(
      query.authorId,
      query.streamId,
      new Date(query.from),
      new Date(query.to)
    );

    res.json(result);
  })
);
