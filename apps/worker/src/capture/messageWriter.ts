import { createHash } from "node:crypto";
import { prisma } from "@ytproject/db";
import { publishRealtimeEvent } from "../realtime/publish.js";
import { parseAmount, normaliseMessageType } from "./youtubeAdapter.js";
import type { RawChatItem } from "./types.js";

const MAX_REALTIME_PER_BATCH = 25;

function fallbackExternalId(streamId: string, item: RawChatItem): string {
  const hash = createHash("sha1")
    .update(`${streamId}|${item.authorName}|${item.text}|${item.observedAtText ?? ""}`)
    .digest("hex");
  return `h_${hash.slice(0, 24)}`;
}

export async function writeMessages(
  streamId: string,
  videoId: string,
  items: RawChatItem[]
): Promise<{ inserted: number; paid: number; lastCapturedAt: Date | null }> {
  if (items.length === 0) return { inserted: 0, paid: 0, lastCapturedAt: null };

  const excluded = await prisma.chatAuthor.findMany({
    where: { isExcluded: true },
    select: { channelId: true }
  });
  const excludedSet = new Set(excluded.map((row) => row.channelId));

  const authorsByChannel = new Map<string, RawChatItem>();
  for (const item of items) {
    if (item.authorChannelId && !excludedSet.has(item.authorChannelId)) {
      authorsByChannel.set(item.authorChannelId, item);
    }
  }

  const now = new Date();
  const authorIds = new Map<string, string>();

  for (const [channelId, item] of authorsByChannel) {
    const author = await prisma.chatAuthor.upsert({
      where: { channelId },
      update: {
        displayName: item.authorName,
        avatarUrl: item.authorAvatarUrl ?? undefined,
        lastSeenAt: now
      },
      create: {
        channelId,
        displayName: item.authorName,
        avatarUrl: item.authorAvatarUrl,
        firstSeenAt: now,
        lastSeenAt: now
      },
      select: { id: true }
    });
    authorIds.set(channelId, author.id);
  }

  const rows = items
    .filter((item) => !(item.authorChannelId && excludedSet.has(item.authorChannelId)))
    .map((item) => {
      const amount = parseAmount(item.amountText);
      return {
        externalId: item.externalId ?? fallbackExternalId(streamId, item),
        streamId,
        authorId: item.authorChannelId ? (authorIds.get(item.authorChannelId) ?? null) : null,
        authorChannelId: item.authorChannelId,
        authorName: item.authorName,
        authorAvatarUrl: item.authorAvatarUrl,
        messageType: normaliseMessageType(item.messageType),
        text: item.text,
        amountMicros: amount.amountMicros,
        currency: amount.currency,
        badges: item.badges.length > 0 ? item.badges : undefined,
        rawPayload: { observedAtText: item.observedAtText, amountText: item.amountText },
        capturedAt: now
      };
    });

  if (rows.length === 0) return { inserted: 0, paid: 0, lastCapturedAt: null };

  const result = await prisma.chatMessage.createMany({
    data: rows as never,
    skipDuplicates: true
  });

  if (result.count === 0) return { inserted: 0, paid: 0, lastCapturedAt: null };

  const insertedRows = await prisma.chatMessage.findMany({
    where: {
      streamId,
      capturedAt: now,
      externalId: { in: rows.map((row) => row.externalId) }
    },
    select: {
      id: true,
      authorId: true,
      authorName: true,
      messageType: true,
      text: true,
      amountMicros: true,
      currency: true,
      capturedAt: true
    }
  });

  const paid = insertedRows.filter((row) => row.messageType === "paid").length;

  const perAuthor = new Map<string, number>();
  for (const row of insertedRows) {
    if (row.authorId) perAuthor.set(row.authorId, (perAuthor.get(row.authorId) ?? 0) + 1);
  }

  await prisma.$transaction([
    prisma.stream.update({
      where: { id: streamId },
      data: {
        messageCount: { increment: insertedRows.length },
        paidMessageCount: { increment: paid },
        lastMessageAt: now
      }
    }),
    ...[...perAuthor.entries()].map(([authorId, count]) =>
      prisma.chatAuthor.update({
        where: { id: authorId },
        data: { messageCount: { increment: count } }
      })
    )
  ]);

  for (const row of insertedRows.slice(-MAX_REALTIME_PER_BATCH)) {
    await publishRealtimeEvent("chat.message", {
      id: row.id,
      streamId,
      videoId,
      authorId: row.authorId,
      authorName: row.authorName,
      messageType: row.messageType,
      text: row.text,
      amountMicros: row.amountMicros === null ? null : Number(row.amountMicros),
      currency: row.currency,
      capturedAt: row.capturedAt.toISOString()
    });
  }

  return { inserted: insertedRows.length, paid, lastCapturedAt: now };
}
