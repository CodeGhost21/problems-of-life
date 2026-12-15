/// <reference types="vite/client" />

// Set at build time by .github/workflows/deploy-site.yml. Unset means off (shared/telemetry).
interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_SENTRY_RELEASE?: string;
  readonly VITE_OPENPANEL_CLIENT_ID?: string;
  readonly VITE_OPENPANEL_API_URL?: string;
}
