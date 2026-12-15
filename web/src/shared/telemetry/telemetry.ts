// Error reports (Sentry) and visit counts (OpenPanel). Both are set at build time by deploy-site.yml
// (VITE_SENTRY_DSN, VITE_OPENPANEL_CLIENT_ID, VITE_OPENPANEL_API_URL); without them nothing loads, so
// development, tests and forks send nothing. Each SDK is its own chunk, fetched only when it is on.

type Env = Partial<Record<"VITE_SENTRY_DSN" | "VITE_SENTRY_RELEASE" | "VITE_OPENPANEL_CLIENT_ID" | "VITE_OPENPANEL_API_URL", string>>;

type Capture = (error: unknown) => void;

let capture: Capture | undefined;
// Errors raised before Sentry has loaded wait here, at most a few.
const early: unknown[] = [];

/** Sends an error to Sentry when it is on. Safe to call at any time. */
export function reportError(error: unknown): void {
  if (capture) capture(error);
  else if (early.length < 10) early.push(error);
}

/** The visitor asked sites not to track them (Do Not Track or Global Privacy Control). */
export function optedOut(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  const gpc = (nav as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
  return nav.doNotTrack === "1" || gpc === true;
}

/** Starts the error reports and the visit counts that this build was given keys for. */
export function initTelemetry(env: Env = import.meta.env as Env): void {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (dsn) {
    void import("./sentry").then(({ startSentry }) => {
      capture = startSentry(dsn, env.VITE_SENTRY_RELEASE?.trim() || undefined, import.meta.env.PROD);
      for (const error of early.splice(0)) capture(error);
    });
  }

  const clientId = env.VITE_OPENPANEL_CLIENT_ID?.trim();
  const apiUrl = env.VITE_OPENPANEL_API_URL?.trim();
  if (clientId && apiUrl && !optedOut()) {
    void import("@openpanel/web").then(({ OpenPanel }) => {
      new OpenPanel({ clientId, apiUrl, trackScreenViews: true, trackOutgoingLinks: true, trackAttributes: true });
    });
  }
}
