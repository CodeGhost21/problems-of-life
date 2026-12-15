import { useEffect, useState } from "react";
import type { Onboarding, SessionState, SessionUser } from "../types";

// One request to /api/auth/session per page load, shared by the header and the page. Pages stay
// static; who is signed in is only known in the browser.

interface Session {
  user: SessionUser | null;
  onboarding?: Onboarding;
}

let pending: Promise<Session> | undefined;
const listeners = new Set<(session: Session) => void>();

function fetchSession(): Promise<Session> {
  pending ??= fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { user: null }))
    .then((body: Session) => ({ user: body.user, onboarding: body.onboarding }))
    .catch(() => ({ user: null }));
  return pending;
}

const toState = ({ user, onboarding }: Session): SessionState =>
  user ? { kind: "signed-in", user, ...(onboarding ? { onboarding } : {}) } : { kind: "signed-out" };

/** Drop the answer kept for this page load, so the next use asks the server again. */
export function forgetSession(): void {
  pending = undefined;
}

/** After the server changed the first-time flow state: every component using the session sees it. */
export function setSessionOnboarding(onboarding: Onboarding): void {
  pending = Promise.resolve(pending).then((session) => ({ ...(session ?? { user: null }), onboarding }));
  void pending.then((session) => listeners.forEach((listener) => listener(session)));
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    const apply = (session: Session) => live && setState(toState(session));
    fetchSession().then(apply);
    listeners.add(apply);
    return () => {
      live = false;
      listeners.delete(apply);
    };
  }, []);
  return state;
}
