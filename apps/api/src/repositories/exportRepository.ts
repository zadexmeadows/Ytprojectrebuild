import { prisma, Prisma, type ExportStatus } from "@ytproject/db";

export const exportRepository = {
  list: async (status: ExportStatus | undefined, skip: number, take: number) => {
    const where: Prisma.ExportJobWhereInput = status ? { status } : {};

    const [items, total] = await Promise.all([
      prisma.exportJob.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        include: {
          createdBy: { select: { id: true, name: true } },
          stream: { select: { id: true, videoId: true, title: true } }
        }
      }),
      prisma.exportJob.count({ where })
    ]);

    return { items, total };
  },

  findById: (id: string) =>
    prisma.exportJob.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true } },
        stream: { select: { id: true, videoId: true, title: true } }
      }
    }),

  create: (data: Prisma.ExportJobUncheckedCreateInput) =>
    prisma.exportJob.create({ data }),

  update: (id: string, data: Prisma.ExportJobUpdateInput) =>
    prisma.exportJob.update({ where: { id }, data }),

  markDeleted: (id: string) =>
    prisma.exportJob.update({
      where: { id },
      data: { status: "deleted", deletedAt: new Date() }
    }),

  countByStatus: async () => {
    const rows = await prisma.exportJob.groupBy({
      by: ["status"],
      _count: { _all: true }
    });

    return rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {});
  }
};
