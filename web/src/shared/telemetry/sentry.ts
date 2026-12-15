// Loaded on demand by telemetry.ts. Named imports, so the bundle keeps only what is used.
import { browserTracingIntegration, captureException, init } from "@sentry/react";

export function startSentry(dsn: string, release: string | undefined, production: boolean): (error: unknown) => void {
  init({
    dsn,
    environment: production ? "production" : "development",
    release,
    integrations: [browserTracingIntegration()],
    tracesSampleRate: 0.1,
    // No user fields, cookies, headers or bodies: the error, the page and the browser are enough.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
  });
  return (error) => {
    captureException(error);
  };
}
