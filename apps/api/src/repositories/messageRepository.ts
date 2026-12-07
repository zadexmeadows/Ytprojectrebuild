import { prisma, Prisma, type MessageType } from "@ytproject/db";

export type MessageFilters = {
  streamId?: string;
  videoId?: string;
  authorId?: string;
  authorChannelId?: string;
  authorQuery?: string;
  query?: string;
  messageType?: MessageType;
  from?: Date;
  to?: Date;
};

export function buildMessageWhere(filters: MessageFilters): Prisma.ChatMessageWhereInput {
  const where: Prisma.ChatMessageWhereInput = {};

  if (filters.streamId) where.streamId = filters.streamId;
  if (filters.videoId) where.stream = { videoId: filters.videoId };
  if (filters.authorId) where.authorId = filters.authorId;
  if (filters.authorChannelId) where.authorChannelId = filters.authorChannelId;
  if (filters.messageType) where.messageType = filters.messageType;

  if (filters.authorQuery) {
    where.authorName = { contains: filters.authorQuery, mode: "insensitive" };
  }

  if (filters.query) {
    where.text = { contains: filters.query, mode: "insensitive" };
  }

  if (filters.from || filters.to) {
    where.capturedAt = {};
    if (filters.from) where.capturedAt.gte = filters.from;
    if (filters.to) where.capturedAt.lte = filters.to;
  }

  return where;
}

const messageSelect = {
  id: true,
  streamId: true,
  authorId: true,
  authorChannelId: true,
  authorName: true,
  authorAvatarUrl: true,
  messageType: true,
  text: true,
  amountMicros: true,
  currency: true,
  badges: true,
  observedAt: true,
  capturedAt: true,
  stream: { select: { videoId: true, title: true } }
} satisfies Prisma.ChatMessageSelect;

export const messageRepository = {
  search: async (filters: MessageFilters, skip: number, take: number) => {
    const where = buildMessageWhere(filters);

    const [items, total] = await Promise.all([
      prisma.chatMessage.findMany({
        where,
        select: messageSelect,
        orderBy: { capturedAt: "desc" },
        skip,
        take
      }),
      prisma.chatMessage.count({ where })
    ]);

    return { items, total };
  },

  count: (filters: MessageFilters) =>
    prisma.chatMessage.count({ where: buildMessageWhere(filters) }),

  findById: (id: string) =>
    prisma.chatMessage.findUnique({
      where: { id },
      include: { stream: { select: { videoId: true, title: true } } }
    }),

  recentNotable: () =>
    prisma.chatMessage.findMany({
      where: { messageType: { in: ["paid", "membership", "milestone"] } },
      select: messageSelect,
      orderBy: { capturedAt: "desc" },
      take: 10
    }),

  textsForAuthor: async (authorId: string, limit = 2000) => {
    const rows = await prisma.chatMessage.findMany({
      where: { authorId, messageType: "text" },
      select: { text: true },
      orderBy: { capturedAt: "desc" },
      take: limit
    });
    return rows.map((row) => row.text);
  },

  messageRate: async (minutes: number) => {
    const since = new Date(Date.now() - minutes * 60_000);

    const rows = await prisma.$queryRaw<Array<{ bucket: Date; count: bigint }>>(
      Prisma.sql`
        SELECT date_trunc('minute', "capturedAt") AS bucket, COUNT(*)::bigint AS count
        FROM "ChatMessage"
        WHERE "capturedAt" >= ${since}
        GROUP BY bucket
        ORDER BY bucket ASC
      `
    );

    return rows.map((row) => ({
      bucket: row.bucket.toISOString(),
      count: Number(row.count)
    }));
  },

  countSince: (since: Date) =>
    prisma.chatMessage.count({ where: { capturedAt: { gte: since } } }),

  deleteOlderThan: (cutoff: Date) =>
    prisma.chatMessage.deleteMany({ where: { capturedAt: { lt: cutoff } } }),

  countOlderThan: (cutoff: Date) =>
    prisma.chatMessage.count({ where: { capturedAt: { lt: cutoff } } }),

  deleteByAuthorChannelIds: (channelIds: string[]) =>
    prisma.chatMessage.deleteMany({
      where: { authorChannelId: { in: channelIds } }
    })
};
