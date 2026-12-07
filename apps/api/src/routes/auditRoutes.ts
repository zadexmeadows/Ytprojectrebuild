import { Router } from "express";
import { z } from "zod";
import { paginationSchema, parseDateOrNull } from "@ytproject/shared";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { auditService } from "../services/auditService.js";

export const auditRoutes = Router();

const auditQuerySchema = paginationSchema.extend({
  action: z.string().trim().max(200).optional(),
  entityType: z.string().trim().max(100).optional(),
  entityId: z.string().trim().max(200).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
});

auditRoutes.get(
  "/",
  validate(auditQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof auditQuerySchema>>(req);

    const result = await auditService.list(
      {
        action: query.action,
        entityType: query.entityType,
        entityId: query.entityId,
        from: parseDateOrNull(query.from) ?? undefined,
        to: parseDateOrNull(query.to) ?? undefined
      },
      query.page,
      query.pageSize
    );

    res.json(result);
  })
);
