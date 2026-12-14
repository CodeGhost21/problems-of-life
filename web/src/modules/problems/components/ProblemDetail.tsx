import { Link } from "react-router";
import { polCommands } from "@/modules/answers";
import { answerIntake } from "@/shared/answer-intake";
import { Alert, AlertDescription, Badge, Command, LitmusStrip, CodeBlock, StatusBadge } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import { answerCommands } from "../lib/get-problems";
import type { Problem } from "../types";
import { AnswersTable } from "./AnswersTable";

interface ProblemDetailProps {
  problem: Problem;
  dict: Pick<Dictionary, "status" | "problems" | "problem" | "join" | "answersLive" | "votes">;
  locale: Locale;
  /** The login page, coming back here, for votes. */
  loginHref: string;
  /** Composed by the route from other modules: the upvote, the bounty panel, a note above the page. */
  vote?: React.ReactNode;
  bounty?: React.ReactNode;
  banner?: React.ReactNode;
}

function Section({ title, body, children }: { title: string; body?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-8">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {body && <p className="mt-2 max-w-prose text-muted-foreground">{body}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProblemDetail({ problem, dict, locale, loginHref, vote, bounty, banner }: ProblemDetailProps) {
  const copy = dict.problem;
  const commands = answerCommands(problem.id);
  const labels = { copy: dict.join.copy, copied: dict.join.copied, failed: dict.join.copyFailed };
  const folderUrl = `${repoUrl}/tree/main/problems/${problem.id}`;
  const pullsUrl = `${repoUrl}/pulls?q=${encodeURIComponent(`is:pr problems/${problem.id}`)}`;

  return (
    <article className="pt-8">
      <Link to={`/${locale}/problems`} className="text-sm underline underline-offset-4">{copy.back}</Link>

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
          </div>
        </div>
      </header>

      {problem.kind === "pipeline-test" && (
        <Alert role="note" className="mt-8 max-w-prose rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
          <AlertDescription className="text-ink">{copy.testNote}</AlertDescription>
        </Alert>
      )}

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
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

          <Section title={copy.statement.title} body={copy.statement.body}>
            <CodeBlock source={problem.statement} />
          </Section>

          <Section title={copy.program.title} body={copy.program.body}>
            <CodeBlock python source={problem.program} className="max-h-[32rem]" />
          </Section>

          <Section title={copy.answers.title}>
            <AnswersTable problemId={problem.id} copy={copy.answers} liveCopy={dict.answersLive} votesCopy={dict.votes} locale={locale} loginHref={loginHref} pullsUrl={pullsUrl} />
          </Section>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          {bounty && <div className="mb-10">{bounty}</div>}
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
            <li><Link to={`/${locale}/join`} className="font-semibold text-proved underline underline-offset-4">{copy.answer.guide}</Link></li>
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
