import type { Locale } from "@/shared/i18n";
import { localePath } from "@/shared/i18n";
import { apiUrl } from "@/shared/site";

// The API starts GitHub sign-in and redirects the browser back to the site.

export const loginErrors = ["denied", "expired", "failed", "not-configured"] as const;
export type LoginError = (typeof loginErrors)[number];

export const dashboardPath = (locale: Locale) => localePath(locale, "/dashboard");

/** The login page, remembering where to come back to. */
export function loginPath(locale: Locale, next = dashboardPath(locale)): string {
  return localePath(locale, `/login?next=${encodeURIComponent(next)}`);
}

/** Off to GitHub, then back to `next` (a path on this site; the server checks it again). */
export function githubSignInHref(locale: Locale, next: string | null): string {
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : dashboardPath(locale);
  return apiUrl(`/api/auth/github?next=${encodeURIComponent(target)}`);
}

/** The error the callback sent back in ?error=, if it is one we have words for. */
export function loginError(value: string | null): LoginError | null {
  return (loginErrors as readonly string[]).includes(value ?? "") ? (value as LoginError) : null;
}
