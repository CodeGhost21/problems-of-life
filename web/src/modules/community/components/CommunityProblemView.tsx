import type { ReactNode } from "react";
import { Link } from "react-router";
import { BountyPanel } from "@/modules/bounties";
import { useMyVotes, VoteButton } from "@/modules/votes";
import { useApiData } from "@/shared/api";
import { Alert, AlertDescription, Badge } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchCommunityProblem } from "../lib/community-api";
import { Markdown } from "./Markdown";

interface CommunityProblemViewProps {
  id: string;
  dict: Pick<Dictionary, "community" | "votes" | "bounties" | "legal">;
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** Shown when there is no such problem (or it is not visible to this visitor). */
  missing: ReactNode;
}

/** A community problem: its body, votes and bounty. It has no verifier, and says so. */
export function CommunityProblemView({ id, dict, locale, loginHref, missing }: CommunityProblemViewProps) {
  const copy = dict.community;
  const [state] = useApiData(() => fetchCommunityProblem(id), id);
  const voted = useMyVotes("problem");

  const back = <Link to={`/${locale}/problems`} className="text-sm underline underline-offset-4">{copy.back}</Link>;
  if (state.kind === "loading") return <p role="status" className="pt-12 text-muted-foreground">{copy.loading}</p>;
  if (state.kind === "off") return <div className="space-y-4 pt-8">{back}<p className="text-muted-foreground">{copy.off}</p></div>;
  if (state.kind === "error") {
    if (state.error.kind === "http" && state.error.status === 404) return missing;
    return <div className="space-y-4 pt-8">{back}<p className="text-muted-foreground">{copy.unavailable}</p></div>;
  }

  const problem = state.data;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(problem.createdAt));
  const isVoted = voted.has(problem.id);

  return (
    <article className="pt-8">
      {back}
      <header className="mt-6 flex items-start gap-5">
        <VoteButton key={`${problem.id}:${isVoted}`} target="problem" id={problem.id} votes={problem.votes} voted={isVoted} copy={dict.votes} loginHref={loginHref} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <Badge variant="outline" className="rounded-sm">{copy.badge}</Badge>
            <span>{copy.by.replace("{handle}", problem.author.handle)}</span>
            <time dateTime={problem.createdAt}>{date}</time>
          </p>
          <h1 className="mt-2 font-display text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{problem.title}</h1>
          {problem.tags.length > 0 && (
            <ul aria-label={copy.tags} className="mt-3 flex flex-wrap gap-2">
              {problem.tags.map((tag) => <li key={tag}><Badge variant="outline" className="rounded-sm font-mono">{tag}</Badge></li>)}
            </ul>
          )}
        </div>
      </header>

      {problem.status !== "approved" && (
        <Alert role="note" className="mt-8 max-w-prose rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
          <AlertDescription className="text-ink">{problem.status === "pending" ? copy.pending : copy.rejected}</AlertDescription>
        </Alert>
      )}

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-8">
          <Markdown source={problem.body} />
          <p className="max-w-prose border-s-4 border-line ps-4 text-sm text-muted-foreground">{copy.note}</p>
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <BountyPanel problemId={problem.id} locale={locale} copy={dict.bounties} legal={dict.legal} loginHref={loginHref} termsHref={`/${locale}/terms`} />
        </aside>
      </div>
    </article>
  );
}
