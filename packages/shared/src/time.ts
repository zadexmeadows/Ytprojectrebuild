import { DEFAULT_TIMEZONE } from "./constants.js";

export function toIsoDate(value: Date | string | number): string {
  return new Date(value).toISOString();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseDateOrNull(value: unknown): Date | null {
  if (!value || typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

export function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60_000);
}

export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60_000);
}

export function formatDateTime(
  value: Date | string | number,
  timeZone = DEFAULT_TIMEZONE
): string {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone
  }).format(new Date(value));
}
