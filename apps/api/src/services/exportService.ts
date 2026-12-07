import path from "node:path";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import type { Request, Response } from "express";
import { EXPORT_JOB_NAMES } from "@ytproject/shared";
import type { ExportFormat, ExportStatus, ExportType } from "@ytproject/db";
import { exportRepository } from "../repositories/exportRepository.js";
import { messageRepository } from "../repositories/messageRepository.js";
import { exportQueue } from "../queues.js";
import { env } from "../env.js";
import { badRequest, notFound } from "../lib/errors.js";
import { toOffsetPage, toSkipTake } from "../lib/pagination.js";
import { auditService } from "./auditService.js";
import { parseDateOrNull } from "@ytproject/shared";

function filtersToMessageFilters(filters: Record<string, unknown>) {
  return {
    streamId: typeof filters.streamId === "string" ? filters.streamId : undefined,
    authorId: typeof filters.authorId === "string" ? filters.authorId : undefined,
    authorChannelId:
      typeof filters.authorChannelId === "string" ? filters.authorChannelId : undefined,
    query: typeof filters.query === "string" ? filters.query : undefined,
    messageType: filters.messageType as never,
    from: parseDateOrNull(filters.from) ?? undefined,
    to: parseDateOrNull(filters.to) ?? undefined
  };
}

export const exportService = {
  list: async (status: ExportStatus | undefined, page: number, pageSize: number) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await exportRepository.list(status, skip, take);
    return toOffsetPage(items, total, page, pageSize);
  },

  preview: async (type: ExportType, filters: Record<string, unknown>) => {
    if (type === "full_stream" && !filters.streamId) {
      throw badRequest("A stream is required for a full stream export");
    }
    if (type === "user_chat" && !filters.authorId) {
      throw badRequest("A chat user is required for a user export");
    }

    const count = await messageRepository.count(filtersToMessageFilters(filters));
    return { estimatedMessages: count };
  },

  create: async (
    req: Request,
    type: ExportType,
    format: ExportFormat,
    filters: Record<string, unknown>
  ) => {
    const { estimatedMessages } = await exportService.preview(type, filters);

    if (estimatedMessages === 0) {
      throw badRequest("No messages match these filters");
    }

    const job = await exportRepository.create({
      type,
      format,
      filters: filters as never,
      status: "queued",
      totalRows: estimatedMessages,
      createdByUserId: req.currentUser!.id,
      streamId: typeof filters.streamId === "string" ? filters.streamId : null
    });

    await exportQueue.add(
      EXPORT_JOB_NAMES.create,
      { exportJobId: job.id, requestedByUserId: req.currentUser!.id },
      { removeOnComplete: 100, removeOnFail: 200, attempts: 2 }
    );

    await auditService.record(req, "export.create", { type: "ExportJob", id: job.id }, {
      exportType: type,
      format,
      estimatedMessages
    });

    return job;
  },

  retry: async (req: Request, id: string) => {
    const job = await exportRepository.findById(id);
    if (!job) throw notFound("Export job not found");
    if (job.status !== "failed") throw badRequest("Only failed exports can be retried");

    const updated = await exportRepository.update(id, {
      status: "queued",
      errorMessage: null,
      failedAt: null,
      progress: 0
    });

    await exportQueue.add(
      EXPORT_JOB_NAMES.create,
      { exportJobId: id, requestedByUserId: req.currentUser!.id },
      { removeOnComplete: 100, removeOnFail: 200, attempts: 2 }
    );

    await auditService.record(req, "export.retry", { type: "ExportJob", id });
    return updated;
  },

  download: async (req: Request, res: Response, id: string) => {
    const job = await exportRepository.findById(id);
    if (!job) throw notFound("Export job not found");
    if (job.status !== "completed" || !job.filePath) {
      throw badRequest("This export is not ready to download");
    }

    const safeRoot = path.resolve(env.EXPORT_DIR);
    const resolved = path.resolve(job.filePath);
    if (!resolved.startsWith(safeRoot)) {
      throw badRequest("Export path is outside the allowed directory");
    }

    try {
      await fs.access(resolved);
    } catch {
      throw notFound("Export file is missing from disk");
    }

    await auditService.record(req, "export.download", { type: "ExportJob", id });

    const contentTypes: Record<string, string> = {
      pdf: "application/pdf",
      csv: "text/csv; charset=utf-8",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      json: "application/json; charset=utf-8"
    };

    res.setHeader("Content-Type", contentTypes[job.format] ?? "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${(job.fileName ?? `export-${id}`).replace(/[^\w.-]/g, "_")}"`
    );

    createReadStream(resolved).pipe(res);
  },

  remove: async (req: Request, id: string) => {
    const job = await exportRepository.findById(id);
    if (!job) throw notFound("Export job not found");

    if (job.filePath) {
      try {
        await fs.unlink(path.resolve(job.filePath));
      } catch {
        // file already gone, continue
      }
    }

    await exportRepository.markDeleted(id);
    await auditService.record(req, "export.delete", { type: "ExportJob", id });
    return { id };
  },

  storageUsage: async () => {
    const root = path.resolve(env.EXPORT_DIR);
    try {
      const files = await fs.readdir(root);
      let bytes = 0;
      for (const file of files) {
        const stat = await fs.stat(path.join(root, file));
        if (stat.isFile()) bytes += stat.size;
      }
      return { directory: root, fileCount: files.length, bytes };
    } catch {
      return { directory: root, fileCount: 0, bytes: 0, available: false };
    }
  }
};
