import { useEffect } from "react";
import { Link, useNavigate, useParams, useRouteError, isRouteErrorResponse } from "react-router";
import { Button, LitmusStrip } from "@/shared/design-system";
import { hasLocale, type Locale } from "@/shared/i18n/config";
import en from "@/shared/i18n/dictionaries/en.json";
import { localePath } from "@/shared/i18n";
import { reportError } from "@/shared/telemetry";

// The error boundary of every page. It sits outside the dictionary's reach, so it carries the `error`
// section of every locale. Add a line here with each new language.
const copyFor: Record<Locale, typeof en.error> = { en: en.error };

export default function ErrorPage() {
  const lang = useParams<{ lang: string }>().lang ?? "";
  const navigate = useNavigate();
  const error = useRouteError();
  // A page that failed to load or render: Sentry gets it when it is on (shared/telemetry).
  // A 4xx answer from a loader is not a fault.
  useEffect(() => {
    if (!(isRouteErrorResponse(error) && error.status < 500)) reportError(error);
  }, [error]);
  const locale: Locale = hasLocale(lang) ? lang : "en";
  const copy = copyFor[locale];
  return (
    <section className="flex max-w-2xl items-start gap-6 pt-16 sm:gap-10">
      <LitmusStrip status="refuted" size="lg" />
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
        <p className="mt-4 max-w-prose text-lg text-muted-foreground">{copy.lede}</p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Button onClick={() => navigate(0)}>{copy.retry}</Button>
          <Link to={localePath(locale, "/")} className="underline underline-offset-4">{copy.back}</Link>
        </div>
      </div>
    </section>
  );
}
