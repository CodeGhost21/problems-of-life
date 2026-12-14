import {
  Alert,
  AlertDescription,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

// ponytail: layout only; the table is always empty. Fill it from merged answers and the judge's
// verdicts on GitHub once there are some, and from Neil's designs for badges and bounties.
export function Leaderboard({ copy }: { copy: Dictionary["leaderboard"] }) {
  const columns = [copy.columns.rank, copy.columns.who, copy.columns.proved, copy.columns.refuted, copy.columns.answers];
  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold tracking-tight">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>

      <div className="mt-12 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Table className="min-w-[32rem] text-base">
          <TableHeader className="[&_tr]:border-b-2 [&_tr]:border-ink">
            <TableRow className="hover:bg-transparent">
              {columns.map((column, i) => (
                <TableHead key={column} scope="col" className={`h-12 ps-0 font-semibold ${i > 1 ? "text-end" : ""}`}>{column}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr:last-child]:border-b">
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="py-10 ps-0 whitespace-normal text-muted-foreground">{copy.empty}</TableCell>
            </TableRow>
          </TableBody>
        </Table>

        <aside className="space-y-8">
          <section>
            <h2 className="font-display text-2xl font-extrabold">{copy.rules.title}</h2>
            <ul className="mt-4 list-disc space-y-2 ps-5">
              {copy.rules.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
          <Alert role="note" className="rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
            <AlertDescription className="text-ink">{copy.note}</AlertDescription>
          </Alert>
        </aside>
      </div>
    </div>
  );
}
