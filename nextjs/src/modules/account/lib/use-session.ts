"use client";

import { useEffect, useState } from "react";
import type { SessionState, SessionUser } from "../types";

// One request to /api/auth/session per page load, shared by the header and the page. Pages stay
// static; who is signed in is only known in the browser.

let pending: Promise<SessionUser | null> | undefined;

function fetchSession(): Promise<SessionUser | null> {
  pending ??= fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { user: null }))
    .then((body: { user: SessionUser | null }) => body.user)
    .catch(() => null);
  return pending;
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    fetchSession().then((user) => live && setState(user ? { kind: "signed-in", user } : { kind: "signed-out" }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
