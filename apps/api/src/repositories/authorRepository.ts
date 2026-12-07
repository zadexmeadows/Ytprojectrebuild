import { prisma, Prisma } from "@ytproject/db";

export const authorRepository = {
  search: async (query: string, skip: number, take: number) => {
    const where: Prisma.ChatAuthorWhereInput = {
      OR: [
        { displayName: { contains: query, mode: "insensitive" } },
        { channelId: { contains: query, mode: "insensitive" } }
      ]
    };

    const [items, total] = await Promise.all([
      prisma.chatAuthor.findMany({
        where,
        orderBy: [{ messageCount: "desc" }, { lastSeenAt: "desc" }],
        skip,
        take
      }),
      prisma.chatAuthor.count({ where })
    ]);

    return { items, total };
  },

  findById: (id: string) => prisma.chatAuthor.findUnique({ where: { id } }),

  findByChannelId: (channelId: string) =>
    prisma.chatAuthor.findUnique({ where: { channelId } }),

  topAuthors: async (since: Date, take = 10) => {
    const rows = await prisma.chatMessage.groupBy({
      by: ["authorId", "authorName"],
      where: { capturedAt: { gte: since }, authorId: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { authorId: "desc" } },
      take
    });

    return rows.map((row) => ({
      authorId: row.authorId,
      authorName: row.authorName,
      messageCount: row._count._all
    }));
  },

  streamsForAuthor: async (authorId: string) => {
    const rows = await prisma.chatMessage.groupBy({
      by: ["streamId"],
      where: { authorId },
      _count: { _all: true },
      _max: { capturedAt: true },
      _min: { capturedAt: true }
    });

    const streams = await prisma.stream.findMany({
      where: { id: { in: rows.map((row) => row.streamId) } },
      select: { id: true, videoId: true, title: true, status: true }
    });

    const streamMap = new Map(streams.map((stream) => [stream.id, stream]));

    return rows
      .map((row) => ({
        stream: streamMap.get(row.streamId) ?? null,
        messageCount: row._count._all,
        firstMessageAt: row._min.capturedAt,
        lastMessageAt: row._max.capturedAt
      }))
      .filter((row) => row.stream !== null)
      .sort((a, b) => b.messageCount - a.messageCount);
  },

  setExcluded: (channelId: string, isExcluded: boolean, reason?: string) =>
    prisma.chatAuthor.update({
      where: { channelId },
      data: {
        isExcluded,
        excludedReason: isExcluded ? (reason ?? null) : null,
        excludedAt: isExcluded ? new Date() : null
      }
    }),

  listExcluded: () =>
    prisma.chatAuthor.findMany({
      where: { isExcluded: true },
      orderBy: { excludedAt: "desc" }
    })
};
