import { z } from "zod";

export const realtimeEventNames = [
  "chat.message",
  "stream.status",
  "stream.log",
  "worker.heartbeat",
  "export.status",
  "system.alert",
  "notification.event"
] as const;

export type RealtimeEventName = (typeof realtimeEventNames)[number];

export const chatMessageEventSchema = z.object({
  id: z.string(),
  streamId: z.string(),
  videoId: z.string(),
  authorId: z.string().nullable(),
  authorName: z.string(),
  messageType: z.string(),
  text: z.string(),
  amountMicros: z.number().nullable().optional(),
  currency: z.string().nullable().optional(),
  capturedAt: z.string()
});

export const streamStatusEventSchema = z.object({
  streamId: z.string(),
  videoId: z.string(),
  status: z.string(),
  title: z.string().nullable().optional(),
  messageCount: z.number().optional(),
  lastMessageAt: z.string().nullable().optional(),
  reason: z.string().nullable().optional()
});

export const streamLogEventSchema = z.object({
  streamId: z.string(),
  level: z.enum(["debug", "info", "warn", "error"]),
  code: z.string(),
  message: z.string(),
  createdAt: z.string()
});

export const workerHeartbeatEventSchema = z.object({
  workerId: z.string(),
  activeCaptures: z.number(),
  maxCaptures: z.number(),
  captureQueueDepth: z.number().optional(),
  exportQueueDepth: z.number().optional(),
  createdAt: z.string()
});

export const exportStatusEventSchema = z.object({
  exportJobId: z.string(),
  status: z.string(),
  progress: z.number().nullable().optional(),
  fileName: z.string().nullable().optional(),
  error: z.string().nullable().optional()
});

export const systemAlertEventSchema = z.object({
  id: z.string(),
  severity: z.enum(["info", "warning", "error"]),
  title: z.string(),
  message: z.string(),
  createdAt: z.string()
});

export const notificationEventSchema = z.object({
  id: z.string(),
  status: z.string(),
  title: z.string(),
  createdAt: z.string()
});

export type ChatMessageEvent = z.infer<typeof chatMessageEventSchema>;
export type StreamStatusEvent = z.infer<typeof streamStatusEventSchema>;
export type StreamLogEvent = z.infer<typeof streamLogEventSchema>;
export type WorkerHeartbeatEvent = z.infer<typeof workerHeartbeatEventSchema>;
export type ExportStatusEvent = z.infer<typeof exportStatusEventSchema>;
export type SystemAlertEvent = z.infer<typeof systemAlertEventSchema>;
export type NotificationRealtimeEvent = z.infer<typeof notificationEventSchema>;

export type RealtimeEventPayloadMap = {
  "chat.message": ChatMessageEvent;
  "stream.status": StreamStatusEvent;
  "stream.log": StreamLogEvent;
  "worker.heartbeat": WorkerHeartbeatEvent;
  "export.status": ExportStatusEvent;
  "system.alert": SystemAlertEvent;
  "notification.event": NotificationRealtimeEvent;
};

export type RealtimeEnvelope<TName extends RealtimeEventName = RealtimeEventName> = {
  id: string;
  name: TName;
  payload: RealtimeEventPayloadMap[TName];
  createdAt: string;
};
