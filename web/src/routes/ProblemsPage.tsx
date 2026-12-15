import { useLocation, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { Fetched, ProblemCatalog, useProblemsPage, type LiveState } from "@/modules/problems";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

export default function ProblemsPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [search] = useSearchParams();
  const { pathname, search: query } = useLocation();
  usePageMeta({
    title: dict.problems.title,
    description: dict.problems.lede,
    path: localePath(locale, "/problems"),
    siteName: dict.meta.title,
  });
  // One request for the whole page: it primes the catalog, the site data and the vote counts below.
  // Votes, answers, bounties and the hot score for every problem, and the community problems, come with
  // it. The table works without them.
  const { settled, credit, ranked, reload } = useProblemsPage();
  const live: LiveState =
    ranked.kind === "ready" ? { kind: "ready", rows: ranked.data.problems } : ranked.kind === "loading" ? { kind: "loading" } : { kind: "off" };

  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{dict.problems.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{dict.problems.lede}</p>
      <div className="mt-10">
        {settled ? (
          <ProblemCatalog searchParams={Object.fromEntries(search)} live={live} dict={dict} locale={locale} votes={{ copy: dict.votes, loginHref: loginPath(locale, pathname + query) }} />
        ) : (
          <Fetched state={{ kind: "loading" }} reload={reload} copy={dict.problems.load} rows={8}>{() => null}</Fetched>
        )}
      </div>
      {/* The licence the ingested descriptions come under. It has to stay wherever they are shown. */}
      {credit && (
        <p className="mt-12 max-w-prose text-xs text-muted-foreground">
          {credit.attribution} {dict.problems.catalog.fetched.replace("{date}", credit.fetched)}
        </p>
      )}
    </div>
  );
}
