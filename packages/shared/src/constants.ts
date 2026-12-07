export const APP_NAME = "YouTube Live Chat Intelligence";

export const DEFAULT_TIMEZONE = "Asia/Karachi";

export const SESSION_COOKIE_NAME = "ytproject.sid";
export const CSRF_COOKIE_NAME = "ytproject.csrf";

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

export const DEFAULT_CAPTURE_POLL_INTERVAL_MS = 1500;
export const DEFAULT_CAPTURE_IDLE_TIMEOUT_MS = 120_000;
export const DEFAULT_MAX_CONCURRENT_STREAMS = 4;

export const USER_SESSION_GAP_MINUTES = 30;

export const STREAM_STATUS_LABELS = {
  pending: "Pending",
  capturing: "Capturing",
  paused: "Paused",
  retrying: "Retrying",
  ended: "Ended",
  stopped: "Stopped",
  failed: "Failed"
} as const;

export const MESSAGE_TYPE_LABELS = {
  text: "Text",
  paid: "Paid",
  membership: "Membership",
  milestone: "Milestone",
  moderation: "Moderation",
  system: "System",
  unknown: "Unknown"
} as const;
