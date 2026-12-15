import { Link } from "react-router";
import { polCommands } from "@/modules/answers";
import { Alert, AlertDescription, Badge, Command, LitmusStrip, CodeBlock, StatusBadge } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import { answerCommands } from "../lib/answer-commands";
import { useAnswerIntake } from "../lib/use-catalog";
import type { Problem } from "../types";
import { AnswersTable } from "./AnswersTable";
import { ProblemPieces } from "./ProblemPieces";
import { ProblemPoints } from "./ProblemPoints";
import { localePath } from "@/shared/i18n";

interface ProblemDetailProps {
  problem: Problem;
  /** The other listed problems (summaries), to name this one's parent and pieces. */
  others: Problem[];
  /** The PyPI release of totum the judges run, from GET /api/catalog/site. */
  totumVersion: string;
  dict: Pick<Dictionary, "status" | "problems" | "problem" | "join" | "answersLive" | "votes">;
  locale: Locale;
  /** The login page, coming back here, for votes. */
  loginHref: string;
  /** Composed by the route from other modules: the upvote, the bounty panel, a note above the page. */
  vote?: React.ReactNode;
  bounty?: React.ReactNode;
  banner?: React.ReactNode;
}

function Section({ id, title, body, children }: { id?: string; title: string; body?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-line pt-8">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {body && <p className="mt-2 max-w-prose text-muted-foreground">{body}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProblemDetail({ problem, others, totumVersion, dict, locale, loginHref, vote, bounty, banner }: ProblemDetailProps) {
  const copy = dict.problem;
  const commands = answerCommands(problem.id, totumVersion);
  const answerIntake = useAnswerIntake();
  const labels = { copy: dict.join.copy, copied: dict.join.copied, failed: dict.join.copyFailed };
  const folderUrl = `${repoUrl}/tree/main/problems/${problem.id}`;
  const pullsUrl = `${repoUrl}/pulls?q=${encodeURIComponent(`is:pr problems/${problem.id}`)}`;
  const all = others;
  const parent = problem.parent ? all.find((p) => p.id === problem.parent) : undefined;
  const pieces = problem.children.map((id) => all.find((p) => p.id === id)).filter((p): p is Problem => !!p);
  const say = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);
  const tabs = [
    ["overview", copy.tabs.overview],
    ["answers", copy.tabs.answers],
    ["pieces", copy.tabs.pieces],
    ["files", copy.tabs.files],
  ] as const;

  return (
    <article className="pt-8">
      <nav className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        <Link to={localePath(locale, "/problems")} className="underline underline-offset-4">{copy.back}</Link>
        {parent && (
          <>
            <span aria-hidden>/</span>
            <Link to={localePath(locale, `/problems/${parent.id}`)} className="underline underline-offset-4">{parent.title}</Link>
          </>
        )}
      </nav>

      {banner}

      <header className="mt-6 flex items-start gap-6 sm:gap-8">
        {vote}
        <LitmusStrip status={problem.status} progress={0.15} size="lg" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>{dict.problems.topic[problem.topic]}</span>
            {problem.kind === "pipeline-test" && (
              <Badge variant="outline" className="rounded-sm">{dict.problems.kind["pipeline-test"]}</Badge>
            )}
          </p>
          <h1 className="mt-2 font-display text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
            {problem.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <StatusBadge status={problem.status} label={dict.status[problem.status]} />
            <code className="font-mono text-sm text-muted-foreground">{problem.theorem}</code>
            {problem.pieces.total > 0 && (
              <a href="#pieces" className="text-sm font-semibold text-litmus underline-offset-4 hover:underline">
                {say(copy.pieces.progress, problem.pieces)}
              </a>
            )}
          </div>
        </div>
      </header>

      {parent && problem.gap && (
        <div className="mt-8 max-w-prose border-s-4 border-litmus ps-4">
          <p className="text-sm font-semibold">{say(copy.piece.of, { title: parent.title })}</p>
          <p className="mt-1 text-sm text-muted-foreground">{copy.piece.fills}</p>
          <p className="mt-2 font-mono text-sm">sorry("{problem.gap}")</p>
          <Link to={localePath(locale, `/problems/${parent.id}#pieces`)} className="mt-2 inline-block text-sm text-proved underline underline-offset-4">
            {copy.piece.parent}
          </Link>
        </div>
      )}

      <nav aria-label={copy.tabs.label} className="sticky top-0 z-10 -mx-4 mt-10 border-b border-line bg-paper/90 px-4 backdrop-blur">
        <ul className="flex gap-1 overflow-x-auto">
          {tabs.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-flex min-h-11 items-center px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground hover:text-ink">
                {label}
                {id === "pieces" && problem.pieces.total > 0 && <span className="ms-1.5 tabular-nums">{problem.pieces.total}</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {problem.kind === "pipeline-test" && (
        <Alert role="note" className="mt-8 max-w-prose rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
          <AlertDescription className="text-ink">{copy.testNote}</AlertDescription>
        </Alert>
      )}

      <div id="overview" className="mt-10 grid scroll-mt-20 grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-12">
          <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="border-s-4 border-proved ps-4">
              <dt className="text-sm font-semibold text-proved">{copy.proves}</dt>
              <dd className="mt-1">{problem.proves}</dd>
            </div>
            <div className="border-s-4 border-line ps-4">
              <dt className="text-sm font-semibold text-muted-foreground">{copy.doesNotProve}</dt>
              <dd className="mt-1">{problem.doesNotProve}</dd>
            </div>
          </dl>

          <Section id="answers" title={copy.answers.title}>
            <div className="overflow-x-auto">
              <AnswersTable problemId={problem.id} copy={copy.answers} liveCopy={dict.answersLive} votesCopy={dict.votes} locale={locale} loginHref={loginHref} pullsUrl={pullsUrl} />
            </div>
          </Section>

          <Section id="pieces" title={copy.pieces.title}>
            <ProblemPieces problem={problem} pieces={pieces} dict={dict} locale={locale} />
          </Section>

          <div id="files" className="scroll-mt-20 space-y-12">
            <Section title={copy.statement.title} body={copy.statement.body}>
              <CodeBlock source={problem.statement} />
            </Section>

            <Section title={copy.program.title} body={copy.program.body}>
              <CodeBlock python source={problem.program} className="max-h-[32rem]" />
            </Section>
          </div>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          {bounty && <div className="mb-10">{bounty}</div>}
          <ProblemPoints key={problem.id} id={problem.id} copy={dict.problem.points} locale={locale} />
          <h2 className="font-display text-xl font-bold">{copy.answer.title}</h2>
          <p className="mt-2 text-muted-foreground">{copy.answer.body}</p>
          <ol className="mt-5 space-y-5">
            {([["install", commands.install], ["check", commands.check], ["certificate", commands.certificate]] as const).map(
              ([key, command], i) => (
                <li key={key}>
                  <p className="mb-2 text-sm font-semibold">
                    {i + 1}. {copy.answer[key]}
                  </p>
                  <Command command={command} labels={labels} />
                </li>
              ),
            )}
          </ol>
          {answerIntake === "pol" && problem.status === "open" && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold">{copy.answer.submit}</p>
              <Command command={polCommands(problem.id).submit} labels={labels} />
            </div>
          )}
          <ul className="mt-6 space-y-2 text-sm">
            <li><Link to={localePath(locale, "/join")} className="font-semibold text-proved underline underline-offset-4">{copy.answer.guide}</Link></li>
            <li><a {...newTab} href={folderUrl} className="underline underline-offset-4">{copy.onGitHub}</a></li>
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">
            <span className="font-semibold text-ink">{copy.source}:</span> {problem.source}
          </p>
        </aside>
      </div>
    </article>
  );
}
