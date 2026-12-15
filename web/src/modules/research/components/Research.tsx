import { Link } from "react-router";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl, totumUrl } from "@/shared/site";
import { localePath } from "@/shared/i18n";

/** How checking works, what a pass proves, and where to read further. */
export function Research({ copy, locale }: { copy: Dictionary["research"]; locale: Locale }) {
  const reading = [
    { ...copy.reading.totum, href: totumUrl, external: true },
    { ...copy.reading.protocol, href: `${repoUrl}/blob/main/docs/answer-protocol.md`, external: true },
    { ...copy.reading.stated, href: localePath(locale, "/problems#being-stated"), external: false },
    { ...copy.reading.worth, href: localePath(locale, "/problems#worth-solving"), external: false },
  ];
  return (
    <div className="pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{copy.lede}</p>

      <section id="how" aria-labelledby="how-title" className="mt-14 scroll-mt-8">
        <h2 id="how-title" className="font-display text-xl font-bold">{copy.how.title}</h2>
        <p className="mt-2 text-muted-foreground">{copy.how.lede}</p>
        <ol className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {copy.how.steps.map((step, i) => (
            <li key={step.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
              <span aria-hidden="true" className="font-mono text-sm text-litmus">{i + 1}</span>
              <div>
                <h3 className="font-display font-bold">{step.title}</h3>
                <p className="mt-1 text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pass-title" className="mt-14">
        <h2 id="pass-title" className="font-display text-xl font-bold">{copy.pass.title}</h2>
        <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:gap-16">
          <div className="border-s-2 border-proved ps-4">
            <h3 className="font-display font-bold text-proved">{copy.pass.proves}</h3>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              {copy.pass.provesItems.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div className="border-s-2 border-refuted ps-4">
            <h3 className="font-display font-bold text-refuted">{copy.pass.notTitle}</h3>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              {copy.pass.notItems.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="reading-title" className="mt-14">
        <h2 id="reading-title" className="font-display text-xl font-bold">{copy.reading.title}</h2>
        <ul className="mt-4 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
          {reading.map((item) => (
            <li key={item.title} className="border-t border-line py-4">
              {item.external ? (
                <a {...newTab} href={item.href} className="font-medium underline underline-offset-4">{item.title}</a>
              ) : (
                <Link to={item.href} className="font-medium underline underline-offset-4">{item.title}</Link>
              )}
              <p className="mt-1 text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
