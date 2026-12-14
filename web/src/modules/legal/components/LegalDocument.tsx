import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fill, formatLegalDate } from "../lib/fill";
import { legalIdentity } from "../lib/identity";

type LegalCopy = Dictionary["legal"]["terms"] | Dictionary["legal"]["privacy"];

interface LegalDocumentProps {
  copy: LegalCopy;
  /** "Last updated {date}." */
  updated: string;
  locale: string;
}

/** A legal page (the Terms or the Privacy Policy): the date, a short intro, then one section each. */
export function LegalDocument({ copy, updated, locale }: LegalDocumentProps) {
  return (
    <article className="max-w-3xl pt-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-4 text-sm text-muted-foreground">{updated.replace("{date}", formatLegalDate(legalIdentity.effectiveDate, locale))}</p>
      {copy.intro.map((text) => (
        <p key={text} className="mt-4 text-lg text-muted-foreground">{fill(text)}</p>
      ))}
      {copy.sections.map((section) => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="mt-10 scroll-mt-24">
          <h2 id={`${section.id}-title`} className="font-display text-xl font-bold">{section.title}</h2>
          {section.body.map((text) => (
            <p key={text} className="mt-3">{fill(text)}</p>
          ))}
          {section.list.length > 0 && (
            <ul className="mt-3 list-disc space-y-2 ps-6">
              {section.list.map((text) => (
                <li key={text}>{fill(text)}</li>
              ))}
            </ul>
          )}
          {section.after.map((text) => (
            <p key={text} className="mt-3">{fill(text)}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
