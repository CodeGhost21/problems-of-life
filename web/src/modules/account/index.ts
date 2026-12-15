// Public surface of the account module: signing in with GitHub, from the browser's side. The
// session itself (cookie, OAuth) is server-only, in shared/server/auth/ and app/api/auth/.
export { AccountMenu } from "./components/AccountMenu";
export { LoginPanel } from "./components/LoginPanel";
export { SessionGreeting } from "./components/SessionGreeting";
export { SignedInOnly } from "./components/SignedInOnly";
export { SignOutForm } from "./components/SignOutForm";
export { forgetSession, setSessionOnboarding, useSession } from "./lib/use-session";
export { dashboardPath, githubSignInHref, loginPath } from "./lib/login-links";
export type { Onboarding, SessionState, SessionUser } from "./types";
