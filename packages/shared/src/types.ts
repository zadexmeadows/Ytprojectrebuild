export type StreamStatus =
  | "pending"
  | "capturing"
  | "paused"
  | "retrying"
  | "ended"
  | "stopped"
  | "failed";

export type MessageType =
  | "text"
  | "paid"
  | "membership"
  | "milestone"
  | "moderation"
  | "system"
  | "unknown";

export type ExportFormat = "pdf" | "csv" | "xlsx" | "json";

export type ExportType =
  | "full_stream"
  | "filtered_chat"
  | "user_chat"
  | "date_range"
  | "conversation_session";

export type ExportStatus =
  | "queued"
  | "processing"
  | "completed"
  | "failed"
  | "deleted";

export type CaptureLogLevel = "debug" | "info" | "warn" | "error";

export type SystemEventSeverity = "info" | "warning" | "error";

export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type OffsetPage<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type HealthStatus = "healthy" | "degraded" | "unhealthy";
