import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useApiData } from "@/shared/api";
import { Badge, Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { localePath } from "@/shared/i18n";
import { Fetched } from "@/modules/problems";
import { fetchQueue } from "../lib/queue-api";
import { queueKinds, type QueueItem, type QueueKind, type QueuePage } from "../types";

/** How often the page asks again, in milliseconds. */
export const refreshMs = 30_000;
const pageSize = 200;

interface QueueProps {
  copy: Dictionary["queue"];
  load: Dictionary["problems"]["load"];
  locale: string;
}

/** Everything waiting on the site, grouped by the stage it waits at. Public; asks again every 30 seconds. */
export function Queue({ copy, load, locale }: QueueProps) {
  const [kind, setKind] = useState<QueueKind | "all">("all");
  const [limit, setLimit] = useState(pageSize);
  const [state, reload] = useApiData(() => fetchQueue(kind, limit), `${kind}:${limit}`);
  useEffect(() => {
    const timer = setInterval(reload, refreshMs);
    return () => clearInterval(timer);
  }, [reload]);

  // Keep the last page on screen while a refresh or a filter change loads the next one.
  const [shown, setShown] = useState<QueuePage | null>(null);
  if (state.kind === "ready" && state.data !== shown) setShown(state.data);
  const view = state.kind === "ready" ? state : shown ? ({ kind: "ready", data: shown } as const) : state;

  return (
    <div className="pt-8 sm:pt-12">
      <p className="text-sm font-semibold tracking-wide text-litmus uppercase">{copy.title}</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-tight text-balance sm:text-6xl">{copy.pitch}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground sm:mt-5">{copy.lede}</p>
      <Fetched state={view} reload={reload} copy={load} className="mt-10">
        {(page) => (
          <QueueBody
            copy={copy}
            locale={locale}
            page={page}
            kind={kind}
            onKind={(next) => {
              setKind(next);
              setLimit(pageSize);
            }}
            onMore={() => setLimit((n) => n + pageSize)}
          />
        )}
      </Fetched>
    </div>
  );
}

interface BodyProps {
  copy: Dictionary["queue"];
  locale: string;
  page: QueuePage;
  kind: QueueKind | "all";
  onKind: (kind: QueueKind | "all") => void;
  onMore: () => void;
}

function QueueBody({ copy, locale, page, kind, onKind, onMore }: BodyProps) {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const kindName = (k: QueueKind) => copy.kinds[k];
  const stageName = (stage: string, fallback: string) => (copy.stages as Record<string, string>)[stage] ?? fallback;
  const groups = page.counts.byStage.filter((g) => kind === "all" || g.kind === kind);
  const byGroup = new Map<string, QueueItem[]>();
  for (const item of page.items) {
    const key = `${item.kind}:${item.stage}`;
    byGroup.set(key, [...(byGroup.get(key) ?? []), item]);
  }
  return (
    <div className="mt-10">
      <div role="group" aria-label={copy.filter} className="flex flex-wrap gap-2">
        <Button variant={kind === "all" ? "default" : "outline"} size="sm" aria-pressed={kind === "all"} onClick={() => onKind("all")}>
          {copy.all} <span className="tabular-nums">{page.counts.total}</span>
        </Button>
        {queueKinds.map((k) => (
          <Button key={k} variant={kind === k ? "default" : "outline"} size="sm" aria-pressed={kind === k} onClick={() => onKind(k)}>
            {kindName(k)} <span className="tabular-nums">{page.counts.byKind[k] ?? 0}</span>
          </Button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {copy.updated.replace("{time}", date.format(new Date(page.generatedAt)))}
        {page.hidden > 0 && <> {copy.hidden.replace("{count}", String(page.hidden))}</>}
        {page.truncated && <> {copy.truncated}</>}
      </p>

      {groups.length === 0 ? (
        <p className="mt-10 border-y border-line py-8 text-muted-foreground">{copy.empty}</p>
      ) : (
        groups.map((group) => {
          const items = byGroup.get(`${group.kind}:${group.stage}`) ?? [];
          return (
            <section key={`${group.kind}:${group.stage}`} data-stage={`${group.kind}:${group.stage}`} className="mt-10">
              <h2 className="flex flex-wrap items-center gap-3 font-display text-2xl font-bold">
                <span>{kindName(group.kind)}: {stageName(group.stage, group.label)}</span>
                <Badge variant="outline" className="rounded-sm tabular-nums">{group.count}</Badge>
              </h2>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {items.map((item) => (
                  <li key={`${item.kind}:${item.id}`} data-item={item.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 text-sm">
                    <span className="min-w-0 max-w-full break-words font-semibold">
                      {item.link ? <Link to={localePath(locale, item.link)} className="hover:underline">{item.title}</Link> : item.title}
                    </span>
                    <span className="text-muted-foreground">
                      {item.author && <>{copy.by.replace("{handle}", item.author)} · </>}
                      {item.qualityScore !== null && <>{copy.score.replace("{score}", String(item.qualityScore))} · </>}
                      {copy.since.replace("{date}", date.format(new Date(item.since)))}
                    </span>
                  </li>
                ))}
              </ul>
              {items.length < group.count && items.length > 0 && <p className="mt-2 text-sm text-muted-foreground">{copy.moreInGroup}</p>}
            </section>
          );
        })
      )}
      {page.total > page.items.length && (
        <Button variant="outline" className="mt-8" onClick={onMore}>{copy.more}</Button>
      )}
    </div>
  );
}
