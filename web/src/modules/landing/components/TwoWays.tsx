import { Link } from "react-router";
import { CodeBlock, Command } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { checkCommand, exampleProgram, okOutput, verifierUrl } from "../lib/verifier-example";
import { newTab } from "@/shared/site";

const card = "flex flex-col rounded-xl border border-line bg-surface p-5 sm:p-6";

/** The two ways in, in the order we ask for them: answer a problem here, or use totum for your own. */
export function TwoWays({ copy, locale }: { copy: Dictionary["home"]; locale: Locale }) {
  const labels = { copy: copy.copy, copied: copy.copied, failed: copy.copyFailed };
  return (
    <section aria-labelledby="two-ways" className="mt-16 lg:mt-24">
      <h2 id="two-ways" className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{copy.start}</h2>
      <ol className="mt-4 grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <li className={card}>
          <span aria-hidden="true" className="font-mono text-sm text-litmus">01</span>
          <h3 className="mt-2 font-display text-xl font-bold">{copy.contribute.title}</h3>
          <p className="mt-2 text-muted-foreground">{copy.contribute.body}</p>
          <ol className="mt-6 space-y-3 border-t border-line pt-6">
            {copy.contribute.steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-litmus-soft font-mono text-xs text-litmus">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-6">
            <Link to={`/${locale}/problems`} className="font-medium underline underline-offset-4">{copy.contribute.primary}</Link>
            <Link to={`/${locale}/join`} className="underline underline-offset-4">{copy.contribute.secondary}</Link>
          </p>
        </li>
        <li className={card}>
          <span aria-hidden="true" className="font-mono text-sm text-proved">02</span>
          <h3 className="mt-2 font-display text-xl font-bold">{copy.library.title}</h3>
          <p className="mt-2 text-muted-foreground">{copy.library.body}</p>
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted-foreground">{copy.library.file}</p>
            <CodeBlock python source={exampleProgram} className="max-h-96 text-[0.8rem]" />
            <Command command={checkCommand} labels={labels} />
            <figure className="border-s-2 border-proved ps-4">
              <figcaption className="text-xs text-muted-foreground">{copy.library.ok}</figcaption>
              <pre className="mt-1 font-mono text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{okOutput}</pre>
            </figure>
          </div>
          <p className="mt-auto pt-6">
            <a {...newTab} href={verifierUrl} className="underline underline-offset-4">{copy.library.link}</a>
          </p>
        </li>
      </ol>
    </section>
  );
}
