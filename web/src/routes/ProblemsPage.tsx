import { useLocation, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { Calculator, Send, Trophy, Target } from "lucide-react";
import { BoardSkeleton, defaultBoardWindow, TopSubmitters, type BoardWindow } from "@/modules/proposals";
import { useMemo, useRef, useState } from "react";
import { parseCatalogQuery, ProblemCatalog, useProblemsPage, useTopSolvers } from "@/modules/problems";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Locale } from "@/shared/i18n";
import { useNearViewport } from "@/shared/lazy";
import { PagePitch } from "@/shared/design-system";
import { Link } from "react-router";
import { siteUrl } from "@/shared/site";
import { useDictionary, useLocale } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { localePath } from "@/shared/i18n";

const icons = [Target, Calculator, Send, Trophy];

export default function ProblemsPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const [search] = useSearchParams();
  const { pathname, search: url } = useLocation();
  usePageMeta({
    title: dict.problems.title,
    description: dict.problems.lede,
    path: localePath(locale, "/problems"),
    siteName: dict.meta.title,
  });
  // One request for the page: one page of the table for the URL's filters, cut out by the server, with
  // the credit and the vote counts. A new filter or page asks again; the mini board asks for itself
  // once it nears the screen.
  const pitch = dict.problems.pitch;
  const params = search.toString();
  const query = useMemo(() => parseCatalogQuery(Object.fromEntries(new URLSearchParams(params))), [params]);
  const { table, updating, credit, reload } = useProblemsPage(query);

  return (
    <div className="pt-8">
      <PagePitch
        title={dict.problems.heading}
        lede={dict.problems.lede}
        reward={pitch.reward}
        tabs={pitch.tabs}
        agentBody={pitch.agentBody}
        prompt={pitch.prompt.replace("{url}", `${siteUrl}/llms.txt`)}
        copyLabel={pitch.copy}
        copiedLabel={dict.home.copied}
        manual={
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">{pitch.manualBody}</p>
            <Link to={localePath(locale, "/join")} className="font-semibold underline underline-offset-4">{pitch.manualLink}</Link>
          </div>
        }
        tiles={pitch.tiles.map((item, i) => ({ ...item, icon: icons[i] }))}
        numbered
      />
      <SolversBoard dict={dict} locale={locale} />
      <hr className="mt-8 border-line" />
      <div className="mt-6">
        <ProblemCatalog query={query} table={table} updating={updating} reload={reload} dict={dict} locale={locale} votes={{ copy: dict.votes, loginHref: loginPath(locale, pathname + url) }} />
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

/** The people with the most first proofs, asked for only once the board nears the screen. */
function SolversBoard({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  return (
    <div ref={ref} className="mt-4">
      {near ? <Solvers dict={dict} locale={locale} /> : <BoardSkeleton label={dict.problems.pitch.loading} />}
    </div>
  );
}

function Solvers({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const [window, setWindow] = useState<BoardWindow>(defaultBoardWindow);
  const solvers = useTopSolvers(window);
  const pitch = dict.problems.pitch;
  if (solvers.kind === "loading") return <BoardSkeleton label={pitch.loading} />;
  if (solvers.kind !== "ready") return null;
  return <TopSubmitters id="top-solvers" copy={pitch.board} locale={locale} rows={solvers.data} empty={dict.proposed.window.empty} time={{ window, onWindow: setWindow, copy: dict.proposed.window }} />;
}
