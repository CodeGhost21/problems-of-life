import type { ReactNode } from "react";
import { Link } from "react-router";
import { BountyPanel } from "@/modules/bounties";
import { useMyVotes, VoteButton } from "@/modules/votes";
import { Alert, AlertDescription, Avatar, AvatarFallback, AvatarImage, Badge, Skeleton } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { useProposedProblem } from "../lib/proposed-page";
import { FormalizationForm } from "./FormalizationForm";
import { POINTS, plus } from "@/shared/points";
import { Markdown } from "./Markdown";
import { localePath } from "@/shared/i18n";

interface ProposedProblemViewProps {
  id: string;
  dict: Pick<Dictionary, "proposed" | "votes" | "bounties" | "legal">;
  locale: string;
  /** The login page, coming back here. */
  loginHref: string;
  /** Shown when there is no such problem (or it is not visible to this visitor). */
  missing: ReactNode;
}

/** A proposed problem: its body, votes and bounty. It has no verifier, and says so. */
export function ProposedProblemView({ id, dict, locale, loginHref, missing }: ProposedProblemViewProps) {
  const copy = dict.proposed;
  const state = useProposedProblem(id);
  const voted = useMyVotes("problem");

  const back = <Link to={localePath(locale, "/problems")} className="text-sm underline underline-offset-4">{copy.back}</Link>;
  if (state.kind === "loading") return <Loading label={copy.loading} back={back} />;
  if (state.kind === "off") return <div className="space-y-4 pt-8">{back}<p className="text-muted-foreground">{copy.off}</p></div>;
  if (state.kind === "error") {
    if (state.error.kind === "http" && state.error.status === 404) return missing;
    return <div className="space-y-4 pt-8">{back}<p className="text-muted-foreground">{copy.unavailable}</p></div>;
  }

  const problem = state.data;
  const review = problem.review;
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
            <span className="inline-flex items-center gap-2">
              {copy.by.split("{handle}")[0]}
              <Link to={localePath(locale, `/u/${encodeURIComponent(problem.author.handle)}`)} className="inline-flex items-center gap-1.5 font-semibold text-ink hover:underline">
                <Avatar className="size-6">
                  <AvatarImage src={`https://github.com/${encodeURIComponent(problem.author.handle)}.png?size=48`} alt="" />
                  <AvatarFallback className="text-xs">{problem.author.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
                @{problem.author.handle}
              </Link>
            </span>
            <time dateTime={problem.createdAt}>{date}</time>
            {problem.qualityScore != null && (
              <span>{copy.review.score.replace("{score}", new Intl.NumberFormat(locale).format(problem.qualityScore))}</span>
            )}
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
      {review && (review.rubric || review.reasons?.length) ? (
        <section className="mt-6 max-w-prose space-y-2 text-sm">
          <h2 className="font-semibold">{copy.review.feedback}</h2>
          {review.rubric && (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              {Object.entries(copy.review.criteria).map(([id, label]) => (
                <div key={id} className="contents">
                  <dt>{label}</dt>
                  <dd>{review.rubric?.[id as keyof typeof copy.review.criteria]}/20</dd>
                </div>
              ))}
            </dl>
          )}
          {review.reasons?.length ? (
            <ul className="list-disc space-y-1 ps-4">
              {review.reasons.map((reason, i) => (
                <li key={`${reason}-${i}`}>{copy.review.reasons[reason as keyof typeof copy.review.reasons] ?? copy.review.reasons.manual_review}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-8">
          {problem.formalProblemId ? (
            <Link to={localePath(locale, `/problems/${problem.formalProblemId}`)} className="underline underline-offset-4">
              {copy.formalization.open}
            </Link>
          ) : (
            problem.status === "approved" && <FormalizationForm key={id} id={id} copy={{ ...copy.formalization, reward: { ...copy.formalization.reward, points: plus(POINTS.formalize) } }} loginHref={loginHref} />
          )}
          <Markdown source={problem.body} copy={copy.link} />
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <BountyPanel problemId={problem.id} locale={locale} copy={dict.bounties} legal={dict.legal} loginHref={loginHref} termsHref={localePath(locale, "/terms")} />
        </aside>
      </div>
    </article>
  );
}

/** The problem's page in outline while it loads: the upvote, the byline, the title, the body and the bounty box. */
function Loading({ label, back }: { label: string; back: ReactNode }) {
  return (
    <div className="pt-8" aria-busy>
      <p role="status" className="sr-only">{label}</p>
      {back}
      <div className="mt-6 flex items-start gap-5">
        <Skeleton className="size-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <Skeleton inline className="h-5 w-20" />
            <Skeleton inline className="h-3.5 w-24" />
            <Skeleton inline className="h-3.5 w-20" />
          </p>
          <Skeleton className="mt-3 h-7 w-full max-w-xl sm:h-8" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <div className="max-w-prose space-y-3">
          {["w-full", "w-full", "w-11/12", "w-full", "w-4/5", "w-2/3"].map((width, i) => (
            <Skeleton key={i} className={`h-4 ${width}`} />
          ))}
        </div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    </div>
  );
}
