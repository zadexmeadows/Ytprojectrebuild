export function formatDate(value: unknown, timeZone = "Asia/Karachi", exact = false): string {
  if (typeof value !== "string" && typeof value !== "number" && !(value instanceof Date)) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: exact ? "medium" : "short", timeStyle: exact ? "medium" : "short" }).format(date);
}
export function number(value: unknown): string {
  const n = typeof value === "bigint" ? Number(value) : Number(value ?? 0);
  return Number.isFinite(n) ? new Intl.NumberFormat().format(n) : "0";
}
export function moneyMicros(value: unknown, currency = "USD"): string {
  const amount = Number(value ?? 0) / 1_000_000;
  return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(Number.isFinite(amount) ? amount : 0);
}
export function relative(value: unknown): string {
  if (typeof value !== "string") return "—";
  const delta = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(delta)) return "—";
  const mins = Math.round(delta / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + "m ago";
  if (mins < 1440) return Math.floor(mins / 60) + "h ago";
  return Math.floor(mins / 1440) + "d ago";
}
