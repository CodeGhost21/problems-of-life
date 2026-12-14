import "server-only";
import { importPKCS8, SignJWT } from "jose";
import { createPrivateKey } from "node:crypto";
import { env } from "../env";
import { ApiError } from "../http";
import { log } from "../log";

// The few GitHub calls the backend makes. With the project's GitHub App configured, API calls use an
// installation token (5,000 requests an hour); without it (development) they go unauthenticated.

const API = "https://api.github.com";
const TIMEOUT_MS = 8_000;

let installationToken: { token: string; expiresAt: number } | undefined;

async function appJwt(): Promise<string> {
  const e = env();
  if (!e.GITHUB_APP_ID || !e.GITHUB_APP_PRIVATE_KEY) throw new Error("The GitHub App is not configured.");
  // GitHub gives App keys as PKCS#1 PEM; jose wants PKCS#8.
  const pem = e.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n");
  const pkcs8 = createPrivateKey(pem).export({ type: "pkcs8", format: "pem" }).toString();
  const key = await importPKCS8(pkcs8, "RS256");
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({}).setProtectedHeader({ alg: "RS256" }).setIssuedAt(now - 60).setExpirationTime(now + 9 * 60).setIssuer(e.GITHUB_APP_ID).sign(key);
}

export function appConfigured(): boolean {
  const e = env();
  return Boolean(e.GITHUB_APP_ID && e.GITHUB_APP_PRIVATE_KEY && e.GITHUB_APP_INSTALLATION_ID);
}

const unavailable = (what: string) =>
  new ApiError(503, "github_unavailable", `GitHub did not answer (${what}). Try again in a minute.`, { "retry-after": "60" });

async function appToken(): Promise<string> {
  if (installationToken && installationToken.expiresAt - Date.now() > 5 * 60_000) return installationToken.token;
  const response = await fetchWithTimeout(`${API}/app/installations/${env().GITHUB_APP_INSTALLATION_ID}/access_tokens`, {
    method: "POST",
    headers: { authorization: `Bearer ${await appJwt()}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
  });
  if (!response.ok) {
    log.error("GitHub App token request failed", { status: response.status });
    throw unavailable("app token");
  }
  const body = (await response.json()) as { token: string; expires_at: string };
  installationToken = { token: body.token, expiresAt: Date.parse(body.expires_at) };
  return body.token;
}

/** fetch with a timeout; a network error or timeout becomes 503 "github_unavailable". */
async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch (error) {
    log.warn("GitHub unreachable", { url: url.replace(/\?.*$/, ""), error });
    throw unavailable("network");
  }
}

/** A REST call with the App token when there is one. */
async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "problems-of-life",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (appConfigured()) headers.authorization = `Bearer ${await appToken()}`;
  return fetchWithTimeout(`${API}${path}`, { ...init, headers });
}

export interface GithubUser {
  id: number;
  login: string;
  createdAt: Date;
  type: string;
}

/** A user's id and creation date, or null when no such account exists. */
export async function getUser(handle: string): Promise<GithubUser | null> {
  const response = await rest(`/users/${encodeURIComponent(handle)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw unavailable(`account lookup, HTTP ${response.status}`);
  const body = (await response.json()) as { id: number; login: string; created_at: string; type: string };
  return { id: body.id, login: body.login, createdAt: new Date(body.created_at), type: body.type };
}

/**
 * The public keys GitHub lists for a handle (github.com/<handle>.keys). `limited` (GitHub is throttling
 * us) is kept apart from `down`: only an outage may fall back on keys read earlier.
 */
export type KeysFetch = { kind: "ok"; text: string } | { kind: "missing" } | { kind: "limited" } | { kind: "down" };

export async function fetchPublicKeys(handle: string): Promise<KeysFetch> {
  let response: Response;
  try {
    response = await fetchWithTimeout(`https://github.com/${encodeURIComponent(handle)}.keys`, {
      headers: { "user-agent": "problems-of-life" },
      redirect: "error",
    });
  } catch {
    return { kind: "down" };
  }
  if (response.status === 404) return { kind: "missing" };
  if (response.status === 429 || response.status === 403) {
    log.warn("github keys throttled", { status: response.status });
    return { kind: "limited" };
  }
  if (!response.ok) return { kind: "down" };
  try {
    const text = await response.text();
    return { kind: "ok", text: text.length > 200_000 ? text.slice(0, 200_000) : text };
  } catch {
    return { kind: "down" };
  }
}

function repoPath(): string {
  return `/repos/${env().GITHUB_REPOSITORY}`;
}

/** Starts verify.yml on main for one batch. */
export async function dispatchVerify(batchId: string): Promise<void> {
  const response = await rest(`${repoPath()}/actions/workflows/verify.yml/dispatches`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs: { batch_id: batchId } }),
  });
  if (response.status !== 204) throw new Error(`workflow_dispatch failed: HTTP ${response.status}`);
}

export interface WorkflowRun {
  id: number;
  displayTitle: string;
  event: string;
  path: string;
  headBranch: string | null;
  runAttempt: number;
  status: string; // queued, in_progress, completed, waiting, requested, pending
  conclusion: string | null;
  triggeringActor: string | null;
}

/** A workflow run of this repository, or null if it does not exist. */
export async function getRun(runId: string): Promise<WorkflowRun | null> {
  if (!/^\d{1,20}$/.test(runId)) return null;
  const response = await rest(`${repoPath()}/actions/runs/${runId}`);
  if (response.status === 404) return null;
  if (!response.ok) throw unavailable(`run lookup, HTTP ${response.status}`);
  const b = (await response.json()) as {
    id: number; display_title: string; event: string; path: string; head_branch: string | null; run_attempt: number;
    status: string; conclusion: string | null; triggering_actor?: { login: string } | null;
  };
  return {
    id: b.id,
    displayTitle: b.display_title,
    event: b.event,
    path: b.path,
    headBranch: b.head_branch,
    runAttempt: b.run_attempt,
    status: b.status,
    conclusion: b.conclusion,
    triggeringActor: b.triggering_actor?.login ?? null,
  };
}

/** Asks GitHub to cancel a run; a run that already ended is fine. */
export async function cancelRun(runId: string): Promise<void> {
  if (!/^\d{1,20}$/.test(runId)) return;
  const response = await rest(`${repoPath()}/actions/runs/${runId}/cancel`, { method: "POST" });
  if (![202, 409, 404].includes(response.status)) throw new Error(`cancel failed: HTTP ${response.status}`);
}
