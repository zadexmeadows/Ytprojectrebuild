import { prisma, Prisma, type StreamStatus } from "@ytproject/db";

export type StreamListFilters = {
  status?: StreamStatus;
  query?: string;
  skip: number;
  take: number;
};

export const streamRepository = {
  findById: (id: string) =>
    prisma.stream.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        captureSessions: { orderBy: { startedAt: "desc" }, take: 5 }
      }
    }),

  findByVideoId: (videoId: string) =>
    prisma.stream.findUnique({ where: { videoId } }),

  list: async (filters: StreamListFilters) => {
    const where: Prisma.StreamWhereInput = {};

    if (filters.status) where.status = filters.status;
    if (filters.query) {
      where.OR = [
        { videoId: { contains: filters.query, mode: "insensitive" } },
        { title: { contains: filters.query, mode: "insensitive" } },
        { channelName: { contains: filters.query, mode: "insensitive" } }
      ];
    }

    const [items, total] = await Promise.all([
      prisma.stream.findMany({
        where,
        orderBy: [{ status: "asc" }, { lastMessageAt: "desc" }, { createdAt: "desc" }],
        skip: filters.skip,
        take: filters.take
      }),
      prisma.stream.count({ where })
    ]);

    return { items, total };
  },

  create: (data: {
    videoId: string;
    title?: string | null;
    createdByUserId: string;
  }) =>
    prisma.stream.create({
      data: {
        videoId: data.videoId,
        title: data.title ?? null,
        createdByUserId: data.createdByUserId,
        status: "pending"
      }
    }),

  updateStatus: (
    id: string,
    status: StreamStatus,
    extra: Prisma.StreamUpdateInput = {}
  ) => prisma.stream.update({ where: { id }, data: { status, ...extra } }),

  remove: (id: string) => prisma.stream.delete({ where: { id } }),

  countByStatus: async () => {
    const rows = await prisma.stream.groupBy({
      by: ["status"],
      _count: { _all: true }
    });

    return rows.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {});
  },

  activeStreams: () =>
    prisma.stream.findMany({
      where: { status: { in: ["capturing", "retrying", "paused"] } },
      orderBy: { lastMessageAt: "desc" },
      take: 20
    })
};
