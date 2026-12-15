import { useSession } from "@/modules/account";
import type { AnswerIntake } from "@/shared/answer-intake";
import { Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { DashboardStandingDocument, useQuery } from "@/shared/graphql";
import { newTab, repoUrl } from "@/shared/site";

interface YourAnswersProps {
  copy: Dictionary["dashboard"]["you"];
  /** Null while the API has not said how answers arrive. */
  intake: AnswerIntake | null;
}

/**
 * The signed-in person's answers. With pol, their row of the all-time leaderboard (GraphQL,
 * DashboardStanding; matched on the GitHub account id, so a renamed handle still finds it). With pull
 * requests, a link to theirs on GitHub.
 */
export function YourAnswers({ copy, intake }: YourAnswersProps) {
  const session = useSession();
  const userId = session.kind === "signed-in" ? session.user.id : null;
  // Their own standing should be current: kept for a few seconds only, not the usual minute.
  const { state: standing } = useQuery(DashboardStandingDocument, intake === "pol" && userId !== null ? {} : null, { ttl: 5_000 });
  const board = standing.kind === "ready" ? standing.data.leaderboard : null;
  const state =
    standing.kind === "loading"
      ? standing
      : board
        ? { kind: "ready" as const, row: (board.rows ?? []).find((r) => r.githubId === userId) ?? null }
        : { kind: "unavailable" as const };

  if (session.kind !== "signed-in" || intake === null) return null;

  if (intake !== "pol") {
    const query = encodeURIComponent(`is:pr author:${session.user.login}`);
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">{copy.pullRequests}</p>
        <a href={`${repoUrl}/pulls?q=${query}`} {...newTab} className="inline-block font-medium underline underline-offset-4 hover:text-litmus">
          {copy.pullRequestsLink}
        </a>
      </div>
    );
  }

  if (state.kind === "loading") {
    // The three figures' boxes and labels, with a bar where each number will be.
    return (
      <div aria-busy>
        <p role="status" className="sr-only">{copy.loading}</p>
        <dl className="grid grid-cols-3 gap-3">
          {[copy.rank, copy.proved, copy.sent].map((label) => (
            <div key={label} className="rounded-md bg-band p-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-display text-2xl font-bold"><Skeleton inline className="h-6 w-8" /></dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }
  if (state.kind === "unavailable") return <p className="text-muted-foreground">{copy.unavailable}</p>;
  if (!state.row) return <p className="text-muted-foreground">{copy.none}</p>;
  const figures = [
    [copy.rank, state.row.rank],
    [copy.proved, state.row.proved],
    [copy.sent, state.row.sent],
  ] as const;
  return (
    <dl className="grid grid-cols-3 gap-3">
      {figures.map(([label, value]) => (
        <div key={label} className="rounded-md bg-band p-3">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
