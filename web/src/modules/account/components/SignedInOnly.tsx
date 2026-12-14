import { useLocation, useNavigate } from "react-router";
import { useEffect, type ReactNode } from "react";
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

  if (session.kind !== "signed-in") return <p role="status" className="py-24 text-muted-foreground">{checking}</p>;
  return children;
}
