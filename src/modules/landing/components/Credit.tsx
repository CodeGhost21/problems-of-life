import type { Dictionary } from "@/shared/i18n/dictionaries";

export function Credit({ copy }: { copy: Dictionary["landing"]["credit"] }) {
  return (
    <section className="rounded-lg bg-band px-6 py-14 sm:px-10 md:py-16">
      <div className="flex flex-col gap-8 md:flex-row md:items-center">
        <div aria-hidden="true" className="flex shrink-0 gap-2">
          <span className="block h-28 w-6 rounded-t-sm bg-proved" />
          <span className="block h-28 w-6 rounded-t-sm bg-refuted" />
        </div>
        <div>
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-balance">{copy.title}</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{copy.body}</p>
        </div>
      </div>
    </section>
  );
}
