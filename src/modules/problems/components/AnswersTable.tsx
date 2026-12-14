import { AnswersLive } from "@/modules/answers";
import { Table, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

interface AnswersTableProps {
  problemId: string;
  copy: Dictionary["problem"]["answers"];
  liveCopy: Dictionary["answersLive"];
  locale: string;
  /** Link to this problem's pull requests on GitHub (answers sent the older way). */
  pullsUrl: string;
}

// Answers sent with pol come from the API (AnswersLive, in the browser); answers sent as pull requests
// are on GitHub, one link away.
export function AnswersTable({ problemId, copy, liveCopy, locale, pullsUrl }: AnswersTableProps) {
  const head = "font-semibold text-muted-foreground";
  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={`ps-0 ${head}`}>{liveCopy.columns.receipt}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.who}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.when}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.verdict}</TableHead>
          </TableRow>
        </TableHeader>
        <AnswersLive problemId={problemId} copy={liveCopy} locale={locale} />
      </Table>
      <a href={pullsUrl} className="mt-2 inline-block text-sm underline underline-offset-4">{copy.openPulls}</a>
    </div>
  );
}
