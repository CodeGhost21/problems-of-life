"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Alert, AlertDescription, GitHubIcon } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { dashboardPath, githubSignInHref, loginError } from "../lib/login-links";
import { useSession } from "../lib/use-session";

interface LoginPanelProps {
  copy: Dictionary["account"]["login"];
  locale: Locale;
}

/** The sign-in card. Reads ?next= and ?error= in the browser, so the page itself stays static. */
export function LoginPanel({ copy, locale }: LoginPanelProps) {
  const params = useSearchParams();
  const session = useSession();
  const error = loginError(params.get("error"));

  if (session.kind === "signed-in") {
    return (
      <div className="space-y-4">
        <p>{copy.signedInAs.replace("{login}", session.user.login)}</p>
        <Link href={params.get("next") ?? dashboardPath(locale)} className="inline-block rounded-md bg-primary px-4 py-2.5 font-semibold text-primary-foreground hover:opacity-90">
          {copy.continue}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert role="alert" className="rounded-none border-0 border-s-4 border-refuted bg-refuted-soft p-4">
          <AlertDescription className="text-ink">{copy.errors[error]}</AlertDescription>
        </Alert>
      )}
      {/* A plain link, not next/link: it leaves the app for GitHub. */}
      <a
        href={githubSignInHref(locale, params.get("next"))}
        className="flex w-full items-center justify-center gap-3 rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground hover:opacity-90"
      >
        <GitHubIcon className="size-5" />
        {copy.button}
      </a>
      <p className="text-sm text-muted-foreground">{copy.scope}</p>
    </div>
  );
}
