import { Link, useLocation, useSearchParams } from "react-router";
import { LeaderboardLive, useLeaderboard, type LeaderboardSort } from "@/modules/answers";
import { useAnswerIntake } from "@/modules/problems";
import { Alert, AlertDescription, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/design-system";
import { directionOf, localePath, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import { AwardsWall, FirstsAndPrizes, HighlightsLoading, Podium, SuccessNumbers, TinyBoost, useHighlights } from "./Showcase";
import { PointsModel } from "./PointsModel";

interface LeaderboardProps {
  copy: Dictionary["leaderboard"];
  /** Names and rules of the trophies and badges, shared with the profile pages. */
  items: Dictionary["profile"]["items"];
  locale: Locale;
  /** From ?sort= on the page: "points", or first proofs. */
  sort: LeaderboardSort;
}

export function Leaderboard({ copy, items, locale, sort }: LeaderboardProps) {
  const [params, setParams] = useSearchParams();
  const { search, hash } = useLocation();
  const tab = params.get("tab") === "details" || hash === "#points-model" ? "details" : "rankings";

  function selectTab(value: string) {
    const next = new URLSearchParams(params);
    if (value === "details") next.set("tab", value);
    else next.delete("tab");
    setParams(next, { preventScrollReset: true });
  }

  const columns = [copy.columns.rank, copy.columns.who, copy.columns.points, copy.columns.proved, copy.columns.refuted, copy.columns.answers];
  const sorts: [LeaderboardSort, string, string][] = [
    ["points", copy.sort.points, localePath(locale, "/leaderboard")],
    ["firstProofs", copy.sort.firstProofs, localePath(locale, "/leaderboard?sort=firstProofs")],
  ];
  const pol = useAnswerIntake() === "pol";
  const board = useLeaderboard(sort);
  const starBonus = board.kind === "ready" ? board.data.starBonusPoints ?? 0 : 0;
  const starBoost = board.kind === "ready" ? board.data.starMultiplier ?? 0 : 0;
  const scored = board.kind === "ready" && !!board.data.scoringVersion;
  const showBoard = pol || scored || starBonus > 0;
  const highlights = useHighlights();
  const data = highlights.kind === "ready" ? highlights.data : null;
  // Highlights hide when off or failing; while they load, their sections stand in outline.
  const highlightsLoading = highlights.kind === "loading";
  return (
    <div className="pt-12">
      <p className="text-sm font-semibold tracking-wide text-litmus uppercase">{copy.title}</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl font-bold tracking-tight text-balance sm:text-6xl">{copy.pitch}</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>

      <Tabs value={tab} onValueChange={selectTab} dir={directionOf(locale)} activationMode="manual" className="mt-8 gap-0">
        <div className="border-b border-line">
          <TabsList aria-label={copy.title} variant="line" className="group-data-horizontal/tabs:h-11 gap-4 p-0">
            <TabsTrigger value="rankings" className="px-3 text-base font-semibold after:bottom-0">{copy.tabs.rankings}</TabsTrigger>
            <TabsTrigger value="details" className="px-3 text-base font-semibold after:bottom-0">{copy.tabs.details}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="rankings" className="text-base focus-visible:outline-2 focus-visible:outline-ring">
          <Podium copy={copy} items={items} locale={locale} />

          <h2 className="mt-16 font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.tableTitle}</h2>

          {(starBoost > 0 || starBonus > 0) && (
            <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 rounded-lg border border-line bg-surface p-4">
              <a href={repoUrl} {...newTab} className="font-semibold text-litmus underline underline-offset-4">
                {copy.starBonus.link}
              </a>
              <p className="text-sm text-muted-foreground">
                {starBoost > 0
                  ? copy.starBonus.multiplier.replace("{boost}", new Intl.NumberFormat(locale).format(starBoost))
                  : copy.starBonus.detail.replace("{points}", new Intl.NumberFormat(locale).format(starBonus))}
              </p>
            </div>
          )}

          {showBoard && (
            <nav aria-label={copy.sort.label} className="mt-6 inline-flex rounded-lg border border-line bg-surface p-1">
              {sorts.map(([value, label, href]) => (
                <Link
                  key={value}
                  to={href}
                  aria-current={sort === value ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center rounded-md px-4 text-sm font-semibold ${
                    sort === value ? "bg-litmus-soft text-litmus" : "text-muted-foreground hover:text-ink"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}

          <div className="mt-8">
            <Table className="min-w-[32rem] text-base">
              <TableHeader className="[&_tr]:border-b-2 [&_tr]:border-ink">
                <TableRow className="hover:bg-transparent">
                  {columns.map((column, i) => (
                    <TableHead key={column} scope="col" className={`h-12 ps-0 font-semibold ${i > 1 ? "text-end" : ""}`}>{column}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              {showBoard ? (
                <LeaderboardLive copy={copy} columns={columns.length} state={board} locale={locale} />
              ) : (
                <TableBody className="[&_tr:last-child]:border-b">
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={columns.length} className="py-10 ps-0 whitespace-normal text-muted-foreground">{copy.empty}</TableCell>
                  </TableRow>
                </TableBody>
              )}
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="details" className="text-base focus-visible:outline-2 focus-visible:outline-ring">
          <div className="mt-10 max-w-prose space-y-8">
            <section>
              <h2 className="font-display text-xl font-bold">{copy.rules.title}</h2>
              <ul className="mt-4 list-disc space-y-2 ps-5">
                {(pol ? copy.byPol.items : copy.rules.items).map((item) => <li key={item}>{item}</li>)}
                {showBoard && <li>{scored ? copy.pointsRuleV1 : copy.pointsRule}</li>}
                <li><Link to={{ search, hash: "#points-model" }} className="underline underline-offset-4">{copy.pointsModel.jump}</Link></li>
              </ul>
            </section>
            <Alert role="note" className="rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
              <AlertDescription className="text-ink">{pol ? copy.byPol.note : copy.note}</AlertDescription>
            </Alert>
          </div>

          <PointsModel copy={copy.pointsModel} locale={locale} />

          {(data || highlightsLoading) && <SuccessNumbers data={data} copy={copy} locale={locale} />}
          {data && <FirstsAndPrizes data={data} copy={copy} locale={locale} />}
          {data && <AwardsWall data={data} copy={copy} items={items} locale={locale} />}
          {highlightsLoading && <HighlightsLoading copy={copy} locale={locale} />}
        </TabsContent>
      </Tabs>
      <TinyBoost copy={copy} locale={locale} />
    </div>
  );
}
