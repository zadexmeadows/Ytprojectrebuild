import { hoursAgo, minutesAgo } from "@ytproject/shared";
import { prisma } from "@ytproject/db";
import { streamRepository } from "../repositories/streamRepository.js";
import { messageRepository } from "../repositories/messageRepository.js";
import { authorRepository } from "../repositories/authorRepository.js";
import { systemEventRepository } from "../repositories/systemRepository.js";
import { exportRepository } from "../repositories/exportRepository.js";
import { getQueueDepths } from "../queues.js";
import { redis } from "../redis.js";
import { messageService } from "./messageService.js";

const SUMMARY_CACHE_KEY = "dashboard:summary";
const SUMMARY_TTL_SECONDS = 15;

export const dashboardService = {
  summary: async (options: { refresh?: boolean } = {}) => {
    if (!options.refresh) {
      const cached = await redis.get(SUMMARY_CACHE_KEY);
      if (cached) return { ...JSON.parse(cached), cached: true };
    }

    const [
      statusCounts,
      activeStreams,
      messagesLastMinute,
      messagesLastHour,
      messagesLast24h,
      totalMessages,
      totalAuthors,
      exportCounts,
      queues,
      alerts,
      notable
    ] = await Promise.all([
      streamRepository.countByStatus(),
      streamRepository.activeStreams(),
      messageRepository.countSince(minutesAgo(1)),
      messageRepository.countSince(hoursAgo(1)),
      messageRepository.countSince(hoursAgo(24)),
      prisma.chatMessage.count(),
      prisma.chatAuthor.count(),
      exportRepository.countByStatus(),
      getQueueDepths(),
      systemEventRepository.unresolved(10),
      messageService.recentNotable()
    ]);

    const summary = {
      generatedAt: new Date().toISOString(),
      streams: {
        byStatus: statusCounts,
        active: activeStreams.map((stream) => ({
          id: stream.id,
          videoId: stream.videoId,
          title: stream.title,
          status: stream.status,
          messageCount: stream.messageCount,
          lastMessageAt: stream.lastMessageAt?.toISOString() ?? null,
          recoveryAttempts: stream.recoveryAttempts
        })),
        total: Object.values(statusCounts).reduce((a, b) => a + b, 0)
      },
      messages: {
        lastMinute: messagesLastMinute,
        lastHour: messagesLastHour,
        last24h: messagesLast24h,
        total: totalMessages
      },
      authors: { total: totalAuthors },
      exports: exportCounts,
      queues,
      alerts,
      notable,
      cached: false
    };

    await redis.setex(SUMMARY_CACHE_KEY, SUMMARY_TTL_SECONDS, JSON.stringify(summary));
    return summary;
  },

  messageRate: (minutes: number) => messageRepository.messageRate(minutes),

  topAuthors: (hours: number, take: number) =>
    authorRepository.topAuthors(hoursAgo(hours), take),

  alerts: () => systemEventRepository.unresolved(25)
};
