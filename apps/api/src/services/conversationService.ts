import { USER_SESSION_GAP_MINUTES } from "@ytproject/shared";
import { prisma } from "@ytproject/db";
import { notFound } from "../lib/errors.js";

type SessionBucket = {
  id: string;
  streamId: string;
  videoId: string | null;
  streamTitle: string | null;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  messageCount: number;
  preview: string;
};

export const conversationService = {
  forAuthor: async (authorId: string, gapMinutes = USER_SESSION_GAP_MINUTES) => {
    const author = await prisma.chatAuthor.findUnique({ where: { id: authorId } });
    if (!author) throw notFound("Chat user not found");

    const messages = await prisma.chatMessage.findMany({
      where: { authorId },
      select: {
        id: true,
        streamId: true,
        text: true,
        capturedAt: true,
        stream: { select: { videoId: true, title: true } }
      },
      orderBy: { capturedAt: "asc" },
      take: 5000
    });

    const gapMs = gapMinutes * 60_000;
    const sessions: SessionBucket[] = [];
    let current: {
      streamId: string;
      videoId: string | null;
      title: string | null;
      start: Date;
      end: Date;
      count: number;
      firstText: string;
    } | null = null;

    const flush = () => {
      if (!current) return;
      sessions.push({
        id: `${current.streamId}:${current.start.getTime()}`,
        streamId: current.streamId,
        videoId: current.videoId,
        streamTitle: current.title,
        startedAt: current.start.toISOString(),
        endedAt: current.end.toISOString(),
        durationMinutes: Math.max(
          1,
          Math.round((current.end.getTime() - current.start.getTime()) / 60_000)
        ),
        messageCount: current.count,
        preview: current.firstText.slice(0, 160)
      });
    };

    for (const message of messages) {
      const sameStream = current?.streamId === message.streamId;
      const withinGap =
        current && message.capturedAt.getTime() - current.end.getTime() <= gapMs;

      if (current && sameStream && withinGap) {
        current.end = message.capturedAt;
        current.count += 1;
      } else {
        flush();
        current = {
          streamId: message.streamId,
          videoId: message.stream?.videoId ?? null,
          title: message.stream?.title ?? null,
          start: message.capturedAt,
          end: message.capturedAt,
          count: 1,
          firstText: message.text
        };
      }
    }

    flush();

    return {
      author: {
        id: author.id,
        channelId: author.channelId,
        displayName: author.displayName,
        avatarUrl: author.avatarUrl
      },
      gapMinutes,
      sessions: sessions.reverse()
    };
  },

  sessionMessages: async (
    authorId: string,
    streamId: string,
    from: Date,
    to: Date
  ) => {
    const messages = await prisma.chatMessage.findMany({
      where: {
        streamId,
        capturedAt: { gte: from, lte: to }
      },
      select: {
        id: true,
        authorId: true,
        authorName: true,
        authorAvatarUrl: true,
        messageType: true,
        text: true,
        capturedAt: true
      },
      orderBy: { capturedAt: "asc" },
      take: 2000
    });

    const participants = new Map<string, { name: string; count: number }>();
    for (const message of messages) {
      const key = message.authorId ?? message.authorName;
      const entry = participants.get(key) ?? { name: message.authorName, count: 0 };
      entry.count += 1;
      participants.set(key, entry);
    }

    return {
      focusAuthorId: authorId,
      messages: messages.map((message) => ({
        ...message,
        capturedAt: message.capturedAt.toISOString()
      })),
      participants: [...participants.entries()]
        .map(([id, value]) => ({ id, name: value.name, messageCount: value.count }))
        .sort((a, b) => b.messageCount - a.messageCount)
    };
  }
};
