import "server-only";
import { log } from "./log";

/** An error the API reports to the caller as `{ error, message }` with its HTTP status. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const noStore = { "cache-control": "no-store" };

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...noStore, ...headers } });
}

/** Runs a route handler body: an ApiError becomes its response; anything else is logged and becomes a 500. */
export async function handle(route: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ error: error.code, message: error.message }, error.status, error.headers);
    }
    log.error("route failed", { route, error });
    return json({ error: "internal", message: "Something went wrong on our side. Try again in a minute." }, 500);
  }
}

/**
 * Reads a JSON body without trusting Content-Length: stops reading past `maxBytes`.
 * Throws 413 when the body is too big and 400 when it is not JSON.
 */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw new ApiError(413, "too_large", `The request is over ${maxBytes} bytes.`);
  if (!request.body) throw new ApiError(400, "bad_request", "The request has no body.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ApiError(413, "too_large", `The request is over ${maxBytes} bytes.`);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "bad_request", "The request body is not valid JSON.");
  }
}

/** The caller's address as Cloudflare and nginx pass it on; only used for rate limits, never stored. */
export function clientIp(request: Request): string {
  const h = request.headers;
  return (
    h.get("cf-connecting-ip") ??
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/** `Authorization: Bearer <token>`, or null. */
export function bearer(request: Request): string | null {
  const value = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S{1,8192})$/i.exec(value);
  return match ? match[1] : null;
}

/**
 * A small per-process rate limit (fixed one-minute windows). It is a first line only: the real limits
 * live in MongoDB per GitHub account, and Cloudflare rate-limits per IP in front of the server.
 */
export function rateLimiter(perMinute: number) {
  const windows = new Map<string, { start: number; count: number }>();
  return (key: string): void => {
    const now = Date.now();
    const current = windows.get(key);
    if (!current || now - current.start >= 60_000) {
      windows.set(key, { start: now, count: 1 });
      if (windows.size > 50_000) {
        for (const [k, w] of windows) if (now - w.start >= 60_000) windows.delete(k);
      }
      return;
    }
    current.count += 1;
    if (current.count > perMinute) {
      const retry = Math.ceil((current.start + 60_000 - now) / 1000);
      throw new ApiError(429, "rate_limited", `Too many requests. Try again in ${retry} seconds.`, {
        "retry-after": String(retry),
      });
    }
  };
}
