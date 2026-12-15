import { AnswersLive } from "@/modules/answers";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab } from "@/shared/site";
import { localePath } from "@/shared/i18n";
import { useAnswerIntake } from "../lib/use-catalog";

interface AnswersTableProps {
  problemId: string;
  copy: Dictionary["problem"]["answers"];
  liveCopy: Dictionary["answersLive"];
  votesCopy: Dictionary["votes"];
  locale: string;
  loginHref: string;
  /** Link to this problem's pull requests on GitHub. */
  pullsUrl: string;
}

const profileOf = (locale: string) => (handle: string) => localePath(locale, `/u/${encodeURIComponent(handle)}`);

const head = "font-semibold text-muted-foreground";

// Answers as the API says they arrive (answer-intake.json). With pol: every answer and its verdict,
// read from the API in the browser (AnswersLive). As pull requests: they are on GitHub, one link away.
// ponytail: the pull-request table stays empty; fill it from the judge's comments only if pol never ships.
export function AnswersTable({ problemId, copy, liveCopy, votesCopy, locale, loginHref, pullsUrl }: AnswersTableProps) {
  const answerIntake = useAnswerIntake();
  if (answerIntake === null) return null;
  if (answerIntake === "pol") {
    return (
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={`ps-0 ${head}`}>{liveCopy.columns.votes}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.receipt}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.who}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.when}</TableHead>
            <TableHead scope="col" className={head}>{liveCopy.columns.verdict}</TableHead>
          </TableRow>
        </TableHeader>
        <AnswersLive
          problemId={problemId}
          copy={liveCopy}
          votesCopy={votesCopy}
          locale={locale}
          loginHref={loginHref}
          profileHref={profileOf(locale)}
          olderLabel={copy.older}
        />
      </Table>
    );
  }
  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={`ps-0 ${head}`}>{copy.columns.who}</TableHead>
            <TableHead scope="col" className={head}>{copy.columns.when}</TableHead>
            <TableHead scope="col" className={head}>{copy.columns.verdict}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={3} className="py-6 ps-0 whitespace-normal text-muted-foreground">{copy.empty}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <a {...newTab} href={pullsUrl} className="mt-2 inline-block text-sm underline underline-offset-4">{copy.openPulls}</a>
    </div>
  );
}
