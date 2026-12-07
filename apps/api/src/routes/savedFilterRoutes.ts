import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { validate, validated } from "../middleware/validate.js";
import { savedFilterRepository } from "../repositories/systemRepository.js";
import { auditService } from "../services/auditService.js";

export const savedFilterRoutes = Router();

const listSchema = z.object({
  area: z.string().trim().min(1).max(100).optional()
});

const saveSchema = z.object({
  area: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  filters: z.record(z.unknown())
});

savedFilterRoutes.get(
  "/",
  validate(listSchema, "query"),
  asyncHandler(async (req, res) => {
    const query = validated<z.infer<typeof listSchema>>(req);
    const items = await savedFilterRepository.list(query.area);
    res.json({ items });
  })
);

savedFilterRoutes.post(
  "/",
  validate(saveSchema),
  asyncHandler(async (req, res) => {
    const filter = await savedFilterRepository.upsert(
      req.body.area,
      req.body.name,
      req.body.filters
    );

    await auditService.record(req, "saved-filter.save", {
      type: "SavedFilter",
      id: filter.id
    });

    res.status(201).json({ filter });
  })
);

savedFilterRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await savedFilterRepository.remove(req.params.id);

    await auditService.record(req, "saved-filter.delete", {
      type: "SavedFilter",
      id: req.params.id
    });

    res.json({ id: req.params.id });
  })
);
