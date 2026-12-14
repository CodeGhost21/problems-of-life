/** Who is signed in on the website, as GET /api/auth/session returns it. Public profile only. */
export interface SessionUser {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
  /** In ADMIN_GITHUB_LOGINS on the server. Absent from servers older than the admin view. */
  admin?: boolean;
}

export type SessionState = { kind: "loading" } | { kind: "signed-out" } | { kind: "signed-in"; user: SessionUser };
