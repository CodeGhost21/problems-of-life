/** Who is signed in on the website, as GET /api/auth/session returns it. Public profile only. */
export interface SessionUser {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
}

export type SessionState = { kind: "loading" } | { kind: "signed-out" } | { kind: "signed-in"; user: SessionUser };
