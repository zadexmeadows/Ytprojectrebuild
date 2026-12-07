import { messageRepository, type MessageFilters } from "../repositories/messageRepository.js";
import { toOffsetPage, toSkipTake } from "../lib/pagination.js";
import { microsToAmount } from "../lib/serialize.js";
import { notFound } from "../lib/errors.js";

function presentMessage(message: any) {
  return {
    id: message.id,
    streamId: message.streamId,
    videoId: message.stream?.videoId ?? null,
    streamTitle: message.stream?.title ?? null,
    authorId: message.authorId,
    authorChannelId: message.authorChannelId,
    authorName: message.authorName,
    authorAvatarUrl: message.authorAvatarUrl,
    messageType: message.messageType,
    text: message.text,
    amount: microsToAmount(message.amountMicros),
    currency: message.currency,
    badges: message.badges ?? null,
    observedAt: message.observedAt?.toISOString() ?? null,
    capturedAt: message.capturedAt.toISOString()
  };
}

export const messageService = {
  search: async (filters: MessageFilters, page: number, pageSize: number) => {
    const { skip, take } = toSkipTake(page, pageSize);
    const { items, total } = await messageRepository.search(filters, skip, take);
    return toOffsetPage(items.map(presentMessage), total, page, pageSize);
  },

  get: async (id: string) => {
    const message = await messageRepository.findById(id);
    if (!message) throw notFound("Message not found");

    return {
      ...presentMessage(message),
      rawPayload: message.rawPayload ?? null
    };
  },

  count: (filters: MessageFilters) => messageRepository.count(filters),

  recentNotable: async () => {
    const items = await messageRepository.recentNotable();
    return items.map(presentMessage);
  }
};
