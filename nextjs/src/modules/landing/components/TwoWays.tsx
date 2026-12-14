import Link from "next/link";
import { Command } from "@/shared/design-system";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { checkCommand, okOutput, verifierUrl } from "../lib/verifier-example";

/** The two ways in, in the order we ask for them: answer a problem here, or use totum for your own. */
export function TwoWays({ copy, locale }: { copy: Dictionary["home"]; locale: Locale }) {
  const labels = { copy: copy.copy, copied: copy.copied, failed: copy.copyFailed };
  return (
    <section aria-labelledby="two-ways" className="mt-16">
      <h2 id="two-ways" className="text-sm text-muted-foreground">{copy.start}</h2>
      <ol className="mt-6 space-y-12">
        <li className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
          <span aria-hidden="true" className="font-mono text-sm text-litmus">1</span>
          <div>
            <h3 className="font-display text-xl font-semibold">{copy.contribute.title}</h3>
            <p className="mt-2 text-muted-foreground">{copy.contribute.body}</p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <Link href={`/${locale}/problems`} className="font-medium underline underline-offset-4">{copy.contribute.primary}</Link>
              <Link href={`/${locale}/join`} className="underline underline-offset-4">{copy.contribute.secondary}</Link>
            </p>
          </div>
        </li>
        <li className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
          <span aria-hidden="true" className="font-mono text-sm text-litmus">2</span>
          <div>
            <h3 className="font-display text-xl font-semibold">{copy.library.title}</h3>
            <p className="mt-2 text-muted-foreground">{copy.library.body}</p>
            <div className="mt-4 space-y-3">
              <Command command={checkCommand} labels={labels} />
              <figure className="border-s-2 border-proved ps-4">
                <figcaption className="text-xs text-muted-foreground">{copy.library.ok}</figcaption>
                <pre className="mt-1 overflow-x-auto font-mono text-sm">{okOutput}</pre>
              </figure>
            </div>
            <p className="mt-4">
              <a href={verifierUrl} className="underline underline-offset-4">{copy.library.link}</a>
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}
