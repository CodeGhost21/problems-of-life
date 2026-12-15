import { Link } from "react-router";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fill } from "../lib/fill";
import { localePath } from "@/shared/i18n";

/** "By signing in you accept the Terms of Service and the Privacy Policy", both as links. */
export function SignInTerms({ copy, locale }: { copy: Dictionary["legal"]; locale: string }) {
  const link = (page: "terms" | "privacy") => (
    <Link to={localePath(locale, `/${page}`)} className="underline underline-offset-4">{copy.links[page]}</Link>
  );
  return <p className="text-sm text-muted-foreground">{fill(copy.signIn, { terms: link("terms"), privacy: link("privacy") })}</p>;
}
