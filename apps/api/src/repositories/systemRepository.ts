import { prisma, Prisma, type CaptureLogLevel } from "@ytproject/db";

export const captureLogRepository = {
  listForStream: (streamId: string, take = 100) =>
    prisma.captureLog.findMany({
      where: { streamId },
      orderBy: { createdAt: "desc" },
      take
    }),

  recent: (level: CaptureLogLevel | undefined, take = 50) =>
    prisma.captureLog.findMany({
      where: level ? { level } : {},
      orderBy: { createdAt: "desc" },
      take
    })
};

export const systemEventRepository = {
  create: (data: Prisma.SystemEventUncheckedCreateInput) =>
    prisma.systemEvent.create({ data }),

  unresolved: (take = 20) =>
    prisma.systemEvent.findMany({
      where: { resolvedAt: null },
      orderBy: { createdAt: "desc" },
      take
    }),

  resolve: (id: string) =>
    prisma.systemEvent.update({
      where: { id },
      data: { resolvedAt: new Date() }
    })
};

export const savedFilterRepository = {
  list: (area?: string) =>
    prisma.savedFilter.findMany({
      where: area ? { area } : {},
      orderBy: { updatedAt: "desc" }
    }),

  upsert: (area: string, name: string, filters: unknown) =>
    prisma.savedFilter.upsert({
      where: { area_name: { area, name } },
      update: { filters: filters as never },
      create: { area, name, filters: filters as never }
    }),

  remove: (id: string) => prisma.savedFilter.delete({ where: { id } })
};
