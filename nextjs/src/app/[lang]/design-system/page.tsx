import type { Metadata, ResolvingMetadata } from "next";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  LitmusStrip,
  Skeleton,
  StatusBadge,
  type Status,
} from "@/shared/design-system";
import { getDictionary, getLocale } from "@/shared/i18n/dictionaries";
import { pageMetadata } from "@/shared/site";

const colours = [
  "paper", "band", "surface", "ink", "muted-foreground", "line",
  "litmus", "litmus-soft", "proved", "proved-soft", "refuted", "refuted-soft",
] as const;

const typeScale = [
  { name: "Display", className: "font-display text-4xl font-semibold tracking-tight" },
  { name: "Heading", className: "font-display text-xl font-semibold" },
  { name: "Body", className: "text-base" },
  { name: "Small", className: "text-sm text-muted-foreground" },
  { name: "Code", className: "font-mono text-sm" },
];

const statuses: Status[] = ["open", "proved", "refuted"];

export async function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const { title, lede: description } = dict.designSystem;
  return pageMetadata(parent, { title, description, path: `/${locale}/design-system` });
}

export default async function DesignSystemPage() {
  const dict = await getDictionary();
  const ds = dict.designSystem;
  return (
    <div className="space-y-12 pt-10">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{ds.title}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{ds.lede}</p>
      </header>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold">{ds.colours}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {colours.map((name) => (
            <li key={name} className="text-sm">
              <span className="block h-14 rounded-md ring-1 ring-line" style={{ background: `var(--${name})` }} />
              <code className="mt-1 block font-mono text-xs">--{name}</code>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold">{ds.type}</h2>
        <div className="space-y-3">
          {typeScale.map((step) => (
            <p key={step.name} className={step.className}>
              {step.name}: {dict.meta.description}
            </p>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold">{ds.strips}</h2>
        <div className="flex items-end gap-4">
          <LitmusStrip status="open" progress={0} size="lg" />
          <LitmusStrip status="open" progress={0.5} size="lg" />
          <LitmusStrip status="proved" size="lg" />
          <LitmusStrip status="refuted" size="lg" />
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold">{ds.components}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>{ds.buttonPrimary}</Button>
          <Button variant="outline">{ds.buttonSecondary}</Button>
          {statuses.map((status) => (
            <StatusBadge key={status} status={status} label={dict.status[status]} />
          ))}
          <Badge variant="outline" className="rounded-sm">{dict.problems.kind["pipeline-test"]}</Badge>
        </div>
        <Alert role="note" className="mt-6 max-w-prose rounded-none border-0 border-s-4 border-litmus bg-litmus-soft p-4">
          <AlertDescription className="text-ink">{dict.problem.testNote}</AlertDescription>
        </Alert>
        <div aria-hidden="true" className="mt-6 max-w-md space-y-2">
          <Skeleton className="h-4 w-1/3 rounded-sm" />
          <Skeleton className="h-10 w-full rounded-sm" />
        </div>
      </section>
    </div>
  );
}
