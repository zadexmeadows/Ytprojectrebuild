export class HttpError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, "bad_request", message, details);

export const unauthorized = (message = "Authentication required") =>
  new HttpError(401, "unauthorized", message);

export const forbidden = (message = "Not allowed") =>
  new HttpError(403, "forbidden", message);

export const notFound = (message = "Resource not found") =>
  new HttpError(404, "not_found", message);

export const conflict = (message: string, details?: unknown) =>
  new HttpError(409, "conflict", message, details);

export const tooManyRequests = (message = "Too many requests") =>
  new HttpError(429, "too_many_requests", message);

export const serverError = (message = "Unexpected server error") =>
  new HttpError(500, "server_error", message);
