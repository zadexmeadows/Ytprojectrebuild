import type { Request } from "express";
import { auditRepository, type AuditFilters } from "../repositories/auditRepository.js";
import { getClientIp, getClientUserAgent } from "../middleware/requestContext.js";
import { toSkipTake, toOffsetPage } from "../lib/pagination.js";
import { logger } from "../logger.js";

export const auditService = {
  record: async (
    req: Request,
    action: string,
    entity?: { type?: string; id?: string },
    metadata?: Record<string, unknown>
  ) => {
    try {
      await auditRepository.create({
        actorUserId: req.currentUser?.id ?? null,
        action,
        entityType: entity?.type ?? null,
        entityId: entity?.id ?? null,
        ipAddress: getClientIp(req),
        userAgent: getClientUserAgent(req),
        metadata: (metadata ?? {}) as never
      });
    } catch (error) {
      logger.warn({ err: error, action }, "Failed to write audit log");
    }
  },

  list: async (filters: AuditFilters, page: number, pageSize: number) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await auditRepository.list(filters, skip, take);
    return toOffsetPage(items, total, page, pageSize);
  }
};
