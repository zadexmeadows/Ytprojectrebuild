import { authorRepository } from "../repositories/authorRepository.js";
import { messageRepository } from "../repositories/messageRepository.js";
import { prisma } from "@ytproject/db";
import { toOffsetPage, toSkipTake } from "../lib/pagination.js";
import { topWords } from "../lib/words.js";
import { notFound } from "../lib/errors.js";

export const userIntelligenceService = {
  search: async (query: string, page: number, pageSize: number) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await authorRepository.search(query, skip, take);
    return toOffsetPage(items, total, page, pageSize);
  },

  profile: async (authorId: string) => {
    const author = await authorRepository.findById(authorId);
    if (!author) throw notFound("Chat user not found");

    const [streams, typeBreakdown, texts] = await Promise.all([
      authorRepository.streamsForAuthor(authorId),
      prisma.chatMessage.groupBy({
        by: ["messageType"],
        where: { authorId },
        _count: { _all: true }
      }),
      messageRepository.textsForAuthor(authorId, 1000)
    ]);

    return {
      author,
      streams,
      messageTypes: typeBreakdown.map((row) => ({
        type: row.messageType,
        count: row._count._all
      })),
      topWords: topWords(texts, 25),
      totals: {
        messages: author.messageCount,
        streams: streams.length
      }
    };
  },

  activity: async (authorId: string, days = 30) => {
    const since = new Date(Date.now() - days * 24 * 60 * 60_000);

    const rows = await prisma.$queryRaw<Array<{ bucket: Date; count: bigint }>>`
      SELECT date_trunc('day', "capturedAt") AS bucket, COUNT(*)::bigint AS count
      FROM "ChatMessage"
      WHERE "authorId" = ${authorId} AND "capturedAt" >= ${since}
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    return rows.map((row) => ({
      date: row.bucket.toISOString(),
      count: Number(row.count)
    }));
  },

  topAuthors: (since: Date, take = 10) => authorRepository.topAuthors(since, take)
};
