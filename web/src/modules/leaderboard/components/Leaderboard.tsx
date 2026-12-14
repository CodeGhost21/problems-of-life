import { Link } from "react-router";
import { LeaderboardLive, type LeaderboardSort } from "@/modules/answers";
import { answerIntake } from "@/shared/answer-intake";
import { Alert, AlertDescription, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

// With pol (data/clean/answer-intake.json), rows come from the API in the browser (LeaderboardLive).
// While answers arrive as pull requests the table stays empty, as before.
interface LeaderboardProps {
  copy: Dictionary["leaderboard"];
  locale: string;
  /** From ?sort= on the page: "points", or first proofs by default. */
  sort: LeaderboardSort;
}

export function Leaderboard({ copy, locale, sort }: LeaderboardProps) {
  const columns = [copy.columns.rank, copy.columns.who, copy.columns.points, copy.columns.proved, copy.columns.refuted, copy.columns.answers];
  const sorts: [LeaderboardSort, string, string][] = [
    ["firstProofs", copy.sort.firstProofs, `/${locale}/leaderboard`],
    ["points", copy.sort.points, `/${locale}/leaderboard?sort=points`],
  ];
  const pol = answerIntake === "pol";
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>

      {pol && (
        <nav aria-label={copy.sort.label} className="mt-10 inline-flex rounded-lg border border-line bg-surface p-1">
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

      <div className="mt-8 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <Table className="min-w-[32rem] text-base">
          <TableHeader className="[&_tr]:border-b-2 [&_tr]:border-ink">
            <TableRow className="hover:bg-transparent">
              {columns.map((column, i) => (
                <TableHead key={column} scope="col" className={`h-12 ps-0 font-semibold ${i > 1 ? "text-end" : ""}`}>{column}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          {pol ? (
            <LeaderboardLive copy={copy} columns={columns.length} sort={sort} locale={locale} />
          ) : (
            <TableBody className="[&_tr:last-child]:border-b">
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="py-10 ps-0 whitespace-normal text-muted-foreground">{copy.empty}</TableCell>
              </TableRow>
            </TableBody>
          )}
        </Table>

        <aside className="space-y-8">
          <section>
            <h2 className="font-display text-xl font-bold">{copy.rules.title}</h2>
            <ul className="mt-4 list-disc space-y-2 ps-5">
              {(pol ? copy.byPol.items : copy.rules.items).map((item) => <li key={item}>{item}</li>)}
              {pol && <li>{copy.pointsRule}</li>}
            </ul>
          </section>
          <Alert role="note" className="rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
            <AlertDescription className="text-ink">{pol ? copy.byPol.note : copy.note}</AlertDescription>
          </Alert>
        </aside>
      </div>
    </div>
  );
}
