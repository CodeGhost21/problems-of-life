import { useLocation, useSearchParams } from "react-router";
import { loginPath } from "@/modules/account";
import { Calculator, Send, Trophy, Target } from "lucide-react";
import { BoardSkeleton, defaultBoardWindow, TopSubmitters, type BoardWindow } from "@/modules/community";
import { useState } from "react";
import { Fetched, ProblemCatalog, useProblemsPage, useTopSolvers, type LiveState } from "@/modules/problems";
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
  const [window, setWindow] = useState<BoardWindow>(defaultBoardWindow);
  const solvers = useTopSolvers(window);
  const pitch = dict.problems.pitch;
  const { settled, credit, ranked, reload } = useProblemsPage();
  const live: LiveState =
    ranked.kind === "ready" ? { kind: "ready", rows: ranked.data.problems } : ranked.kind === "loading" ? { kind: "loading" } : { kind: "off" };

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
      <div className="mt-4">
        {solvers.kind === "loading" && <BoardSkeleton label={pitch.loading} />}
        {solvers.kind === "ready" && <TopSubmitters id="top-solvers" copy={pitch.board} locale={locale} rows={solvers.data} empty={dict.community.window.empty} time={{ window, onWindow: setWindow, copy: dict.community.window }} />}
      </div>
      <hr className="mt-8 border-line" />
      <div className="mt-6">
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
