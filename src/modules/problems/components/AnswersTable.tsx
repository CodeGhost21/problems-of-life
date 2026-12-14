import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

interface AnswersTableProps {
  copy: Dictionary["problem"]["answers"];
  /** Link to this problem's pull requests on GitHub. */
  pullsUrl: string;
}

// ponytail: always empty for now. Fill rows from the judge's verdict comments (GitHub API) when wanted.
export function AnswersTable({ copy, pullsUrl }: AnswersTableProps) {
  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className="ps-0 font-semibold text-muted-foreground">{copy.columns.who}</TableHead>
            <TableHead scope="col" className="font-semibold text-muted-foreground">{copy.columns.when}</TableHead>
            <TableHead scope="col" className="font-semibold text-muted-foreground">{copy.columns.verdict}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={3} className="py-6 ps-0 whitespace-normal text-muted-foreground">{copy.empty}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <a href={pullsUrl} className="mt-2 inline-block text-sm underline underline-offset-4">{copy.openPulls}</a>
    </div>
  );
}
