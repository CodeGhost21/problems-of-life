import { apiUrl } from "@/shared/site";

// Three ways to call the API, and one answer shape for all of them.
// - getPublic: a public, cookie-free GET, through apiUrl() (the api host in production).
// - getSession and postSession: routes that need the sign-in cookie on the API origin.
// A feature whose settings are missing on the server answers 503 not_configured: callers hide it.

export type ApiError =
  | { kind: "not_configured" }
  | { kind: "unauthorized" }
  | { kind: "network" }
  | { kind: "http"; status: number; code: string; message: string; retryAfter?: number };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

type Path = `/api/${string}`;

async function read<T>(request: () => Promise<Response>, decode = (response: Response): Promise<unknown> => response.json()): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await request();
  } catch {
    return { ok: false, error: { kind: "network" } };
  }
  let body: unknown = null;
  try {
    body = response.ok ? await decode(response) : await response.json();
  } catch {
    if (response.ok) return { ok: false, error: { kind: "network" } };
  }
  if (response.ok) return { ok: true, data: body as T };

  const { error: code = "", message = "" } = (body ?? {}) as { error?: string; message?: string };
  if (response.status === 503 && code === "not_configured") return { ok: false, error: { kind: "not_configured" } };
  if (response.status === 401) return { ok: false, error: { kind: "unauthorized" } };
  const error: ApiError = { kind: "http", status: response.status, code, message };
  const retryAfter = Number(response.headers.get("retry-after"));
  if (retryAfter > 0) error.retryAfter = retryAfter;
  return { ok: false, error };
}

/** A public GET, through apiUrl(): no cookie, and it may be on another host. */
export function getPublic<T>(path: Path): Promise<ApiResult<T>> {
  return read<T>(() => fetch(apiUrl(path), { cache: "no-store" }));
}

/** A public GET whose successful response is plain text. Errors still use the API's JSON shape. */
export function getPublicText(path: Path): Promise<ApiResult<string>> {
  return read<string>(() => fetch(apiUrl(path), { cache: "no-store" }), (response) => response.text());
}

/** A GET that needs the sign-in cookie: a relative path on the site's own origin. */
export function getSession<T>(path: Path): Promise<ApiResult<T>> {
  return read<T>(() => fetch(apiUrl(path), { cache: "no-store", credentials: "include" }));
}

/** A POST with a JSON body that needs the sign-in cookie, on the site's own origin. */
export function postSession<T>(path: Path, body: unknown): Promise<ApiResult<T>> {
  return read<T>(() =>
    fetch(apiUrl(path), {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}
