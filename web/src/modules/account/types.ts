/** Who is signed in on the website, as GET /api/auth/session returns it. Public profile only. */
export interface SessionUser {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
}

/**
 * Where the signed-in person is in the first-time flow, as GET /api/auth/session returns it (pol-golang-backend
 * docs/api.md, "Onboarding"). Both are ISO times, or null.
 */
export interface Onboarding {
  /** When the flow was finished or skipped on the site. */
  completedAt: string | null;
  /** When an agent first sent a signed answer or proposal for this account. */
  agentLinkedAt: string | null;
}

export type SessionState =
  | { kind: "loading" }
  | { kind: "signed-out" }
  /** `onboarding` is missing from servers that do not send it, and when the server could not read it. */
  | { kind: "signed-in"; user: SessionUser; onboarding?: Onboarding };
