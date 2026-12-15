import { Link } from "react-router";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n/config";
import { localePath } from "@/shared/i18n";

/** The 404 body: what happened and where to go. */
export function NotFoundView({ copy, locale }: { copy: Dictionary["notFound"]; locale: Locale }) {
  return (
    <section className="max-w-2xl pt-16">
      <div>
        <p className="font-mono text-sm text-muted-foreground">{copy.code}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 max-w-prose text-lg text-muted-foreground">{copy.lede}</p>
        <ul className="mt-8 space-y-3">
          <li>
            <Link to={localePath(locale, "/problems")} className="font-medium underline underline-offset-4">
              {copy.back}
            </Link>
          </li>
          <li>
            <Link to={localePath(locale, "/research#how")} className="underline underline-offset-4">{copy.how}</Link>
          </li>
          <li>
            <Link to={localePath(locale, "/design-system")} className="underline underline-offset-4">{copy.designSystem}</Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
