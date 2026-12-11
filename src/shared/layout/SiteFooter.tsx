import { getDictionary } from "@/shared/i18n/dictionaries";

export async function SiteFooter() {
  const dict = await getDictionary();
  const copy = dict.landing.footer;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6">
        <p>{copy.note}</p>
        <nav className="flex gap-5">
          <a href="https://github.com/tinyhumansai/litmas" className="underline underline-offset-4">{copy.verifier}</a>
          <a href="https://github.com/tinyhumansai/problems-of-life" className="underline underline-offset-4">{copy.source}</a>
        </nav>
      </div>
    </footer>
  );
}
