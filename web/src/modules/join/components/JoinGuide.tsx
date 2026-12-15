import { useMemo } from "react";
import { Command } from "@/shared/design-system";
import type { AnswerIntake } from "@/shared/answer-intake";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { combineLoaded, Fetched, ProblemShortList, type Problem, useCatalog, useCatalogSite } from "@/modules/problems";
import { guideCopy, stepCommands } from "../lib/join-text";

interface JoinGuideProps {
  dict: Pick<Dictionary, "join" | "problems" | "status">;
  locale: Locale;
}

export function JoinGuide({ dict, locale }: JoinGuideProps) {
  const copy = dict.join;
  const [site, reloadSite] = useCatalogSite();
  const [catalog, reloadCatalog] = useCatalog();
  const state = useMemo(() => combineLoaded(site, catalog), [site, catalog]);
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <Fetched state={state} reload={() => (reloadSite(), reloadCatalog())} copy={dict.problems.load} rows={4}>
        {([{ intake, totumVersion }, { listed }]) => <Guide dict={dict} locale={locale} intake={intake} totumVersion={totumVersion} open={listed.filter((p) => p.status === "open")} />}
      </Fetched>
    </div>
  );
}

function Guide({ dict, locale, intake, totumVersion, open }: JoinGuideProps & { intake: AnswerIntake; totumVersion: string; open: Problem[] }) {
  const copy = dict.join;
  // Pull requests or pol, as answer-intake.json says (the API sends it): the guide shows one way in.
  const guide = guideCopy(copy, intake);
  const commands = stepCommands(intake, totumVersion);
  const labels = { copy: copy.copy, copied: copy.copied, failed: copy.copyFailed };
  return (
    <div className="mt-4">
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{guide.lede}</p>

      <aside className="mt-8 max-w-3xl rounded-md border border-line bg-band p-4">
        <p className="font-medium">{copy.agents.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{copy.agents.body}</p>
        <p className="mt-2 flex gap-x-5 font-mono text-sm">
          <a href="/llms.txt" className="underline underline-offset-4">/llms.txt</a>
          <a href="/join.txt" className="underline underline-offset-4">/join.txt</a>
        </p>
      </aside>

      <div className="mt-14 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-20">
        <ol className="space-y-10">
          {guide.steps.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
              <span aria-hidden="true" className="pt-1 font-mono text-sm text-litmus">{i + 1}</span>
              <div>
                <h2 className="font-display text-lg font-bold">{step.title}</h2>
                <p className="mt-1 max-w-prose text-muted-foreground">{step.body}</p>
                {commands[i + 1] && (
                  <div className="mt-4 space-y-3">
                    {commands[i + 1].map((command) => <Command key={command} command={command} labels={labels} />)}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>

        <div className="space-y-12 lg:sticky lg:top-8 lg:self-start">
          <section>
            <h2 className="font-display text-xl font-bold">{copy.problemsTitle}</h2>
            <div className="mt-5">
              <ProblemShortList problems={open} dict={dict} locale={locale} />
            </div>
          </section>
          <section className="border-s-4 border-refuted ps-4">
            <h2 className="font-display font-bold text-refuted">{guide.rules.title}</h2>
            <ul className="mt-3 list-disc space-y-2 ps-5 text-sm">
              {guide.rules.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
