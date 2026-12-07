export const QUEUES = {
  capture: "capture",
  export: "export",
  notifications: "notifications"
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export const CAPTURE_JOB_NAMES = {
  start: "capture.start",
  pause: "capture.pause",
  resume: "capture.resume",
  stop: "capture.stop",
  retry: "capture.retry",
  recoverStale: "capture.recover-stale"
} as const;

export const EXPORT_JOB_NAMES = {
  create: "export.create"
} as const;

export const NOTIFICATION_JOB_NAMES = {
  send: "notification.send"
} as const;

export type CaptureJobName =
  (typeof CAPTURE_JOB_NAMES)[keyof typeof CAPTURE_JOB_NAMES];

export type ExportJobName =
  (typeof EXPORT_JOB_NAMES)[keyof typeof EXPORT_JOB_NAMES];

export type NotificationJobName =
  (typeof NOTIFICATION_JOB_NAMES)[keyof typeof NOTIFICATION_JOB_NAMES];

export type CaptureJobData = {
  streamId: string;
  requestedByUserId?: string | null;
  reason?: string;
};

export type ExportJobData = {
  exportJobId: string;
  requestedByUserId: string;
};

export type NotificationJobData = {
  notificationEventId: string;
};
