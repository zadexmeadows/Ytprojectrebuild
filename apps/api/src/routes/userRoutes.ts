import { Router } from "express";
import { z } from "zod";
import {
  paginationSchema,
  userSearchSchema
} from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { userIntelligenceService } from "../services/userIntelligenceService.js";

export const userRoutes = Router();

const activitySchema = z.object({
  days: z.coerce.number().int().min(1).max(3650).default(30)
});

userRoutes.get(
  "/",
  validate(userSearchSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof userSearchSchema>>(req);

    const result = await userIntelligenceService.search(
      query.query,
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);

userRoutes.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const profile = await userIntelligenceService.profile(req.params.id);
    res.json(profile);
  })
);

userRoutes.get(
  "/:id/activity",
  validate(activitySchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof activitySchema>>(req);
    const activity = await userIntelligenceService.activity(
      req.params.id,
      query.days
    );

    res.json({ activity });
  })
);
