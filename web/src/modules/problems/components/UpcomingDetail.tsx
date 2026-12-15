// A problem being stated, on its own page. It has the same shape as a listed problem's page, and
// says plainly what it does not have: no pinned statement, no problem file, nothing to answer yet.
// What it does have is what it would take to list it, and where it was read from.

import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { UpcomingProblem } from "../types";
import { apiUrl, newTab } from "@/shared/site";
import { CodeBlock } from "@/shared/design-system";
import { localePath } from "@/shared/i18n";

interface UpcomingDetailProps {
  problem: UpcomingProblem;
  dict: Pick<Dictionary, "problems" | "problem" | "stated">;
  locale: Locale;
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

export function UpcomingDetail({ problem, dict, locale }: UpcomingDetailProps) {
  const copy = dict.stated;
  return (
    <article className="pt-8">
      <Link to={localePath(locale, "/problems?source=stated")} className="text-sm underline underline-offset-4">
        {copy.back}
      </Link>

      <header className="mt-6 flex items-start gap-6 sm:gap-8">
        {/* A blank, dashed strip: there is nothing to dip yet. */}
        <span
          aria-hidden="true"
          className="block h-40 w-12 shrink-0 rounded-sm border border-dashed border-muted-foreground"
        />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <span>{dict.problems.topic[problem.topic]}</span>
            {problem.field && <span className="rounded-sm border border-line px-1.5 text-xs">{problem.field}</span>}
          </p>
          <h1 className="mt-2 font-display text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
            {problem.title}
          </h1>
          <p className="mt-4">
            <span className="inline-block rounded-full border border-dashed border-muted-foreground px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
              {problem.program ? copy.draftBadge : copy.badge}
            </span>
          </p>
        </div>
      </header>

      <p className="mt-8 max-w-prose border-s-4 border-litmus bg-litmus-soft p-4 text-sm">{problem.program ? copy.draftNote : copy.note}</p>
      {problem.needsApproval && (
        <p className="mt-4 max-w-prose border-s-4 border-refuted p-4 text-sm">{copy.approval}</p>
      )}

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
        <div className="space-y-12">
          {problem.program && (
            <Section title={dict.problem.program.title} body={copy.draftProgramBody}>
              <a {...newTab} href={apiUrl(`/api/catalog/${encodeURIComponent(problem.id)}/problem.totum.py`)} className="text-sm underline underline-offset-4">
                {dict.problem.program.raw}
              </a>
              <CodeBlock python source={problem.program} className="mt-4 max-h-[48rem]" />
            </Section>
          )}
          {problem.goal && (
            <Section title={copy.goal.title} body={copy.goal.body}>
              <p className="max-w-prose">{problem.goal}</p>
            </Section>
          )}

          <Section
            title={problem.claim ? copy.claim.title : copy.question.title}
            body={problem.claim ? copy.claim.body : copy.question.body}
          >
            <p className="max-w-prose whitespace-pre-line">{problem.claim ?? problem.detail ?? problem.summary}</p>
          </Section>

          {problem.matters && (
            <Section title={copy.matters.title}>
              <p className="max-w-prose">{problem.matters}</p>
            </Section>
          )}

          {problem.doesNotProve && (
            <Section title={copy.limit.title} body={copy.limit.body}>
              <p className="max-w-prose border-s-4 border-line ps-4">{problem.doesNotProve}</p>
            </Section>
          )}

          <Section title={copy.waiting.title} body={problem.program ? copy.draftWaitingBody : copy.waiting.body}>
            <p className="max-w-prose">{problem.waitingOn}</p>
            <ol className="mt-5 max-w-prose list-decimal space-y-2 ps-5 text-sm text-muted-foreground">
              {(problem.program ? copy.draftWaitingSteps : copy.waiting.steps).map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Section>

          {problem.programs && problem.programs.length > 0 && (
            <Section title={copy.programs.title} body={copy.programs.body}>
              <ul className="flex flex-wrap gap-2">
                {problem.programs.map((name) => (
                  <li
                    key={name}
                    className="rounded-md border border-line bg-band px-3 py-1.5 font-mono text-sm"
                  >
                    {name}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {!problem.programs && problem.articles && problem.articles.length > 0 && (
            <Section title={copy.reading.title} body={copy.reading.body}>
              <ul className="flex flex-wrap gap-2">
                {problem.articles.map((entry) => (
                  <li key={entry.url}>
                    <a
                      {...newTab}
                      href={entry.url}
                      className="inline-block rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-litmus"
                    >
                      {entry.title}
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <h2 className="font-display text-xl font-bold">{copy.where.title}</h2>
          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="font-semibold">{copy.where.source}</dt>
              <dd className="mt-1 text-muted-foreground">
                {problem.sourceUrl || problem.link ? <a {...newTab} href={problem.sourceUrl ?? problem.link} className="text-proved underline underline-offset-4">
                  {problem.source ?? copy.where.ours}
                </a> : <span>{problem.source ?? copy.where.ours}</span>}
              </dd>
            </div>
            {problem.field && (
              <div>
                <dt className="font-semibold">{copy.where.section}</dt>
                <dd className="mt-1 text-muted-foreground">{problem.field}</dd>
              </div>
            )}
            {problem.revision ? (
              <div>
                <dt className="font-semibold">{copy.where.revision}</dt>
                <dd className="mt-1 font-mono text-muted-foreground">{problem.revision}</dd>
              </div>
            ) : null}
            {problem.license && (
              <div>
                <dt className="font-semibold">{copy.where.license}</dt>
                <dd className="mt-1 text-muted-foreground">{problem.license}</dd>
              </div>
            )}
          </dl>
          {problem.sources && problem.sources.length > 0 && (
            <div className="mt-6 text-sm">
              <p className="font-semibold">{copy.sources}</p>
              <ul className="mt-2 space-y-1">
                {problem.sources.map((entry) => (
                  <li key={entry.url}>
                    <a {...newTab} href={entry.url} className="text-proved underline underline-offset-4">
                      {entry.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ul className="mt-6 space-y-2 text-sm">
            {problem.link && (
              <li>
                <a {...newTab} href={problem.link} className="font-semibold text-proved underline underline-offset-4">
                  {copy.where.read}
                </a>
              </li>
            )}
            <li>
              <Link to={localePath(locale, "/join")} className="underline underline-offset-4">
                {copy.where.help}
              </Link>
            </li>
          </ul>
        </aside>
      </div>
    </article>
  );
}
