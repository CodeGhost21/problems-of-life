import { Command } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { polStepCommands } from "@/modules/answers";
import { getProblems, ProblemList } from "@/modules/problems";
import { stepCommands } from "../lib/join-text";

interface JoinGuideProps {
  dict: Pick<Dictionary, "join" | "problems" | "status">;
  locale: Locale;
}

export function JoinGuide({ dict, locale }: JoinGuideProps) {
  const copy = dict.join;
  const commands = stepCommands();
  const polCommands = polStepCommands();
  const labels = { copy: copy.copy, copied: copy.copied, failed: copy.copyFailed };
  const open = getProblems().filter((p) => p.status === "open");
  return (
    <div className="pt-10">
      <h1 className="font-display text-5xl font-extrabold tracking-tight">{copy.title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.lede}</p>

      <aside className="mt-8 max-w-2xl border-s-4 border-litmus bg-litmus-soft p-4">
        <p className="font-semibold">{copy.agents.title}</p>
        <p className="mt-1 text-sm">
          {copy.agents.body}{" "}
          <a href="/join.txt" className="font-mono text-proved underline underline-offset-4">/join.txt</a>
        </p>
      </aside>

      <div className="mt-14 grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ol className="space-y-10">
          {copy.steps.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
              <span className="font-display text-3xl leading-none font-extrabold text-litmus">{i + 1}</span>
              <div>
                <h2 className="text-lg font-semibold">{step.title}</h2>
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
        <section className="border-t border-line pt-10 lg:col-start-1">
          <h2 className="font-display text-3xl font-extrabold">{copy.pol.title}</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">{copy.pol.lede}</p>
          <ol className="mt-8 space-y-8">
            {copy.pol.steps.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
                <span className="font-display text-2xl leading-none font-extrabold text-litmus">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1 max-w-prose text-muted-foreground">{step.body}</p>
                  <div className="mt-4 space-y-3">
                    {(polCommands[i + 1] ?? []).map((command) => <Command key={command} command={command} labels={labels} />)}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-12 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <section>
            <h2 className="font-display text-2xl font-extrabold">{copy.problemsTitle}</h2>
            <div className="mt-5">
              <ProblemList problems={open} dict={dict} locale={locale} />
            </div>
          </section>
          <section className="border-s-4 border-refuted ps-4">
            <h2 className="font-semibold text-refuted">{copy.rules.title}</h2>
            <ul className="mt-3 list-disc space-y-2 ps-5 text-sm">
              {copy.rules.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
