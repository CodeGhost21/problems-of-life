import { useLocation, useNavigate } from "react-router";
import { useEffect, type ReactNode } from "react";
import { Skeleton } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import { loginPath } from "../lib/login-links";
import { useSession } from "../lib/use-session";

interface SignedInOnlyProps {
  locale: Locale;
  checking: string;
  children: ReactNode;
}

/** Shows its children to a signed-in visitor; sends anyone else to the login page and back. */
export function SignedInOnly({ locale, checking, children }: SignedInOnlyProps) {
  const session = useSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (session.kind === "signed-out") navigate(loginPath(locale, pathname), { replace: true });
  }, [session.kind, navigate, locale, pathname]);

  // While the session loads (or the redirect to sign in runs): the page's heading, lede and first block
  // in outline, with the words for screen readers only.
  if (session.kind !== "signed-in") {
    return (
      <div className="pt-12" aria-busy>
        <p role="status" className="sr-only">{checking}</p>
        <Skeleton className="h-9 w-56 sm:h-10" />
        <Skeleton className="mt-5 h-5 w-full max-w-2xl" />
        <Skeleton className="mt-2 h-5 w-2/3 max-w-xl" />
        <Skeleton className="mt-10 h-40 max-w-2xl rounded-lg" />
      </div>
    );
  }
  return children;
}
