export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const origin = (process.env.NEXT_PUBLIC_API_ORIGIN || "http://localhost:4000").replace(/\/$/, "");
const apiRoot = origin + "/api";
let csrfToken: string | null = null;

async function readError(response: Response): Promise<ApiError> {
  let body: unknown;
  try { body = await response.json(); } catch { body = null; }
  const record = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const error = record.error && typeof record.error === "object" ? record.error as Record<string, unknown> : {};
  return new ApiError(response.status, String(error.code || "request_failed"), String(error.message || response.statusText), error.details);
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    if (!csrfToken) {
      const tokenResponse = await fetch(apiRoot + "/auth/csrf", { credentials: "include" });
      if (!tokenResponse.ok) throw await readError(tokenResponse);
      const tokenBody = await tokenResponse.json() as { csrfToken?: string };
      csrfToken = tokenBody.csrfToken || null;
    }
    if (csrfToken) headers.set("X-CSRF-Token", csrfToken);
  }
  const response = await fetch(apiRoot + path, { ...options, method, headers, credentials: "include" });
  if (!response.ok) {
    const error = await readError(response);
    if (error.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.assign("/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
    }
    throw error;
  }
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return await response.json() as T;
  return await response.blob() as T;
}

export function setCsrfToken(value: string | null) { csrfToken = value; }
export function apiOrigin() { return apiRoot; }
export function queryString(values: Record<string, string | number | boolean | null | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  const result = params.toString();
  return result ? "?" + result : "";
}
