import type { MessageType } from "@ytproject/db";

export type RawChatItem = {
  externalId: string | null;
  authorName: string;
  authorChannelId: string | null;
  authorAvatarUrl: string | null;
  text: string;
  messageType: MessageType;
  amountText: string | null;
  badges: string[];
  observedAtText: string | null;
};

export type ParsedAmount = {
  amountMicros: bigint | null;
  currency: string | null;
};

export type CaptureHandle = {
  streamId: string;
  videoId: string;
  captureSessionId: string;
  startedAt: Date;
  stop: (reason: "stopped" | "paused" | "ended" | "failed") => Promise<void>;
};
