export type CaptureErrorCode =
  | "stream_offline"
  | "chat_disabled"
  | "video_unavailable"
  | "login_required"
  | "age_restricted"
  | "selector_not_found"
  | "navigation_timeout"
  | "browser_crashed"
  | "idle_timeout"
  | "stream_ended"
  | "unknown";

export class CaptureError extends Error {
  public readonly code: CaptureErrorCode;
  public readonly retryable: boolean;

  constructor(code: CaptureErrorCode, message: string, retryable: boolean) {
    super(message);
    this.name = "CaptureError";
    this.code = code;
    this.retryable = retryable;
  }
}

const NON_RETRYABLE: CaptureErrorCode[] = [
  "chat_disabled",
  "video_unavailable",
  "login_required",
  "age_restricted",
  "stream_ended"
];

export function classifyError(error: unknown): CaptureError {
  if (error instanceof CaptureError) return error;

  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes("timeout") && lower.includes("navigation")) {
    return new CaptureError("navigation_timeout", message, true);
  }
  if (
    lower.includes("target closed") ||
    lower.includes("browser has been closed") ||
    lower.includes("page closed") ||
    lower.includes("context closed")
  ) {
    return new CaptureError("browser_crashed", message, true);
  }
  if (lower.includes("waiting for selector") || lower.includes("locator")) {
    return new CaptureError("selector_not_found", message, true);
  }

  return new CaptureError("unknown", message, true);
}

export function isRetryable(code: CaptureErrorCode): boolean {
  return !NON_RETRYABLE.includes(code);
}
