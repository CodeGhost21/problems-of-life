import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { DipRack } from "./DipRack";

export function Hero({ copy }: { copy: Dictionary["landing"]["hero"] }) {
  return (
    <section className="grid grid-cols-1 items-end gap-12 pt-6 pb-16 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pt-14 md:pb-24">
      <div>
        <h1 className="font-display text-[clamp(2.6rem,6vw,4.75rem)] leading-[1.02] font-extrabold tracking-tight text-balance">
          {copy.title}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{copy.lede}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild className="px-5 text-base font-semibold">
            <a href="#problems">{copy.primary}</a>
          </Button>
          <Button asChild variant="outline" className="px-5 text-base font-semibold">
            <a href="#how">{copy.secondary}</a>
          </Button>
        </div>
      </div>
      <DipRack label={copy.rackLabel} />
    </section>
  );
}
