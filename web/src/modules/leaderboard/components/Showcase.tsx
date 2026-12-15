// The leaderboard's showcase: what has been won, who is at the top and what they earned, the latest
// first proofs and prizes, every trophy and badge with its holders, and the TINY boost. Every number
// comes from the API; a part the server has switched off hides itself.

import { ArrowRight, Crown } from "lucide-react";
import { Link } from "react-router";
import type { LeaderboardRow, LeaderboardState } from "@/modules/answers";
import { AchievementIcon, achievementIds, orderAchievements, profileHref, roman, type Achievement, type AchievementId } from "@/modules/profile";
import type { Tiers } from "@/modules/wallet";
import { formatCents, type Loaded } from "@/shared/api";
import { LeaderboardPodiumDocument, useQuery, type LeaderboardPodiumQuery } from "@/shared/graphql";
import { Avatar, AvatarFallback, AvatarImage, GitHubIcon, Skeleton } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, repoUrl } from "@/shared/site";
import { boosted, type Highlights } from "../lib/highlights";
import { localePath } from "@/shared/i18n";

type Copy = Dictionary["leaderboard"];
type Items = Dictionary["profile"]["items"];

const say = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);
const avatarOf = (handle: string) => `https://github.com/${encodeURIComponent(handle)}.png?size=160`;

function Heading({ title, lede }: { title: string; lede?: string }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
      {lede && <p className="mt-2 max-w-2xl text-muted-foreground">{lede}</p>}
    </div>
  );
}

function More({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-proved underline-offset-4 hover:underline">
      {children}
      <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
    </Link>
  );
}

/** Five counts of what has been won. With `data` null (still loading), the labels with a bar for each count. */
export function SuccessNumbers({ data, copy, locale }: { data: Highlights | null; copy: Copy; locale: Locale }) {
  const n = new Intl.NumberFormat(locale);
  const t = data?.totals;
  const figures: [string, string | null][] = [
    [copy.success.people, t ? n.format(t.people) : null],
    [copy.success.firstProofs, t ? n.format(t.firstProofs) : null],
    [copy.success.proved, t ? n.format(t.proved) : null],
    [copy.success.awards, t ? n.format(t.awards) : null],
    [copy.success.prizes, t ? formatCents(t.prizeCents, locale) : null],
  ];
  return (
    <section aria-label={copy.success.title} aria-busy={!data} className="mt-10">
      <h2 className="sr-only">{copy.success.title}</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line bg-surface p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{value ?? <Skeleton inline className="h-7 w-12" />}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        {data ? (
          say(copy.success.updated, { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.updatedAt)) })
        ) : (
          <Skeleton inline className="h-3 w-44" />
        )}
      </p>
    </section>
  );
}

type PodiumUser = LeaderboardPodiumQuery["first"];

/** A podium person's achievements as the profile module shows them; none when the profile failed. */
function achievementsOf(user: PodiumUser): Achievement[] {
  return (user?.achievements ?? []).map((a) => ({ ...a, id: a.id as AchievementId, kind: a.kind === "trophy" ? "trophy" : "badge", tiers: a.tiers ?? [] }));
}

function PodiumCard({ row, place, copy, items, locale, achievements }: { row: LeaderboardRow; place: number; copy: Copy; items: Items; locale: Locale; achievements: Achievement[] | null }) {
  const n = new Intl.NumberFormat(locale);
  const earned = achievements ? orderAchievements(achievements).filter((a) => a.tier > 0).slice(0, 5) : [];
  const first = place === 1;
  return (
    <li
      className={`relative flex flex-col items-center rounded-xl border p-6 text-center ${
        first ? "border-litmus bg-litmus-soft lg:-mt-6 lg:pb-10" : "border-line bg-surface"
      } ${place === 1 ? "lg:order-2" : place === 2 ? "lg:order-1" : "lg:order-3"}`}
    >
      <span className={`font-display text-4xl font-bold tabular-nums ${first ? "text-litmus" : "text-muted-foreground"}`}>
        {first && <Crown aria-hidden className="mx-auto mb-1 size-6" />}#{place}
      </span>
      <Avatar className={`mt-3 ring-2 ${first ? "size-24 ring-litmus" : "size-20 ring-line"}`}>
        <AvatarImage src={avatarOf(row.handle)} alt="" />
        <AvatarFallback className="font-display text-2xl">{row.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
      </Avatar>
      <Link
        to={profileHref(locale, row.handle)}
        aria-label={say(copy.podium.profile, { handle: row.handle })}
        className="mt-3 max-w-full truncate font-display text-xl font-bold hover:underline hover:underline-offset-4"
      >
        {row.handle}
      </Link>
      <p className="mt-1 font-semibold tabular-nums">{say(copy.podium.points, { points: n.format(row.points ?? 0) })}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {plural(locale, copy.podium.firstProofs, row.firstProofs)} · {say(copy.podium.proved, { count: row.proved })}
      </p>
      {row.boost != null && row.boost > 1 && (
        <p className="mt-2 rounded-full border border-litmus/40 px-2.5 py-0.5 text-xs font-semibold text-litmus">{say(copy.podium.boost, { boost: n.format(row.boost) })}</p>
      )}
      {achievements === null && (
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      )}
      {earned.length > 0 && (
        <ul className="mt-4 flex flex-wrap justify-center gap-1.5">
          {earned.map((a) => {
            const name = a.tiers.length > 1 ? `${items[a.id].name} ${roman(a.tier)}` : items[a.id].name;
            return (
              <li
                key={a.id}
                title={name}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  a.kind === "trophy" ? "border-litmus/40 text-litmus" : "border-proved/40 text-proved"
                }`}
              >
                <AchievementIcon id={a.id} className="size-3.5" />
                {name}
              </li>
            );
          })}
        </ul>
      )}
      <a
        {...newTab}
        href={`https://github.com/${encodeURIComponent(row.handle)}`}
        aria-label={say(copy.podium.github, { handle: row.handle })}
        title={say(copy.podium.github, { handle: row.handle })}
        className="absolute end-3 top-3 grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-band hover:text-ink"
      >
        <GitHubIcon className="size-4" />
      </a>
    </li>
  );
}

/**
 * The top three by points (`state`, the points order of the chosen window), each with their best
 * trophies and badges: one request for the three profiles (GraphQL, LeaderboardPodium).
 */
export function Podium({ copy, items, locale, state }: { copy: Copy; items: Items; locale: Locale; state: LeaderboardState }) {
  const top = state.kind === "ready" ? state.data.rows.slice(0, 3) : [];
  const handles = top.map((row) => row.handle);
  const last = handles[handles.length - 1];
  const { state: people } = useQuery(LeaderboardPodiumDocument, last ? { first: handles[0], second: handles[1] ?? last, third: handles[2] ?? last } : null);
  if (state.kind === "unavailable") return null;
  if (state.kind === "loading") return <PodiumLoading />;
  const users = people.kind === "ready" ? [people.data.first, people.data.second, people.data.third] : null;
  // A profile that failed shows no awards rather than a skeleton for ever.
  const achievementsAt = (i: number): Achievement[] | null => (people.kind === "loading" ? null : users ? achievementsOf(users[i]) : []);
  return (
    <div className="mt-10 lg:mt-14">
      {top.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted-foreground">{copy.podium.empty}</p>
      ) : (
        <ol className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {top.map((row, i) => (
            <PodiumCard key={row.githubId} row={row} place={i + 1} copy={copy} items={items} locale={locale} achievements={achievementsAt(i)} />
          ))}
        </ol>
      )}
    </div>
  );
}

/** The podium in outline while the leaderboard loads: three cards with their places, the first raised. */
function PodiumLoading() {
  return (
    <div className="mt-10 lg:mt-14" aria-busy>
      <ol className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        {[1, 2, 3].map((place) => {
          const first = place === 1;
          return (
            <li
              key={place}
              className={`flex flex-col items-center rounded-xl border p-6 ${first ? "border-litmus bg-litmus-soft lg:-mt-6 lg:pb-10" : "border-line bg-surface"} ${
                place === 1 ? "lg:order-2" : place === 2 ? "lg:order-1" : "lg:order-3"
              }`}
            >
              <span className={`font-display text-4xl font-bold tabular-nums ${first ? "text-litmus" : "text-muted-foreground"}`}>
                {first && <Crown aria-hidden className="mx-auto mb-1 size-6" />}#{place}
              </span>
              <Skeleton className={`mt-3 rounded-full ${first ? "size-24" : "size-20"}`} />
              <Skeleton className="mt-4 h-5 w-28" />
              <Skeleton className="mt-3 h-4 w-20" />
              <Skeleton className="mt-2 h-3.5 w-40" />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Three rows shaped like a first proof or a prize while the highlights load. */
function HighlightRowsLoading({ money }: { money: boolean }) {
  return (
    <ol className="mt-6 divide-y divide-line border-y border-line" aria-busy>
      {["w-48", "w-40", "w-56"].map((width) => (
        <li key={width} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <Skeleton inline className="h-4 w-24" />
            </span>
            <Skeleton className={`mt-2 h-3.5 max-w-full ${width}`} />
          </div>
          {money ? (
            <span className="flex flex-col items-end gap-1.5">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-3 w-20" />
            </span>
          ) : (
            <Skeleton className="h-3 w-20" />
          )}
        </li>
      ))}
    </ol>
  );
}

export function FirstsAndPrizesLoading({ copy, locale }: { copy: Copy; locale: Locale }) {
  return (
    <section className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-2">
      <div>
        <Heading title={copy.firsts.title} lede={copy.firsts.lede} />
        <HighlightRowsLoading money={false} />
        <More to={localePath(locale, "/problems?status=open")}>{copy.firsts.browse}</More>
      </div>
      <div>
        <Heading title={copy.prizes.title} lede={copy.prizes.lede} />
        <HighlightRowsLoading money />
        <More to={localePath(locale, "/problems?sort=bounty")}>{copy.prizes.browse}</More>
      </div>
    </section>
  );
}

export function AwardsWallLoading({ copy }: { copy: Copy }) {
  return (
    <section aria-busy>
      <Heading title={copy.awards.title} lede={copy.awards.lede} />
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {achievementIds.map((id) => (
          <li key={id} className="rounded-lg border border-dashed border-line p-4">
            <div className="flex items-start gap-3">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-2 h-3.5 w-full" />
                <Skeleton className="mt-1.5 h-3.5 w-3/4" />
                <Skeleton className="mt-3 h-4 w-24" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The latest first proofs beside the latest prizes paid. */
export function FirstsAndPrizes({ data, copy, locale }: { data: Highlights; copy: Copy; locale: Locale }) {
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));
  const who = (handle: string) => (
    <Link to={profileHref(locale, handle)} className="inline-flex items-center gap-2 font-semibold hover:underline hover:underline-offset-4">
      <Avatar className="size-7">
        <AvatarImage src={avatarOf(handle)} alt="" />
        <AvatarFallback>{handle.slice(0, 1).toUpperCase()}</AvatarFallback>
      </Avatar>
      {handle}
    </Link>
  );
  return (
    <section className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-2">
      <div>
        <Heading title={copy.firsts.title} lede={copy.firsts.lede} />
        {data.firstProofs.length === 0 ? (
          <p className="mt-6 border-y border-line py-6 text-muted-foreground">{copy.firsts.empty}</p>
        ) : (
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {data.firstProofs.map((f) => (
              <li key={`${f.problem}-${f.at}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  {who(f.handle)}
                  <Link to={localePath(locale, `/problems/${f.problem}`)} className="mt-1 block truncate text-sm text-muted-foreground hover:text-ink hover:underline">
                    {f.title}
                    {f.parent && <span className="ms-2 rounded-full border border-line px-1.5 text-xs">{copy.firsts.piece}</span>}
                  </Link>
                </div>
                <span className="text-xs text-muted-foreground">{date(f.at)}</span>
              </li>
            ))}
          </ol>
        )}
        <More to={localePath(locale, "/problems?status=open")}>{copy.firsts.browse}</More>
      </div>
      <div>
        <Heading title={copy.prizes.title} lede={copy.prizes.lede} />
        {data.prizes.length === 0 ? (
          <p className="mt-6 border-y border-line py-6 text-muted-foreground">{copy.prizes.empty}</p>
        ) : (
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {data.prizes.map((p) => (
              <li key={`${p.problem}-${p.at}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  {who(p.handle)}
                  <Link to={localePath(locale, `/problems/${p.problem}`)} className="mt-1 block truncate text-sm text-muted-foreground hover:text-ink hover:underline">{p.title}</Link>
                </div>
                <span className="text-end">
                  <span className="block font-display text-xl font-bold text-proved tabular-nums">{formatCents(p.amountCents, locale)}</span>
                  <span className="text-xs text-muted-foreground">{date(p.at)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <More to={localePath(locale, "/problems?sort=bounty")}>{copy.prizes.browse}</More>
      </div>
    </section>
  );
}

/** Every trophy and badge: what it takes, how many hold it, and who holds it highest. */
export function AwardsWall({ data, copy, items, locale }: { data: Highlights; copy: Copy; items: Items; locale: Locale }) {
  const awards = [...data.awards].sort((a, b) => Number(b.kind === "trophy") - Number(a.kind === "trophy"));
  return (
    <section>
      <Heading title={copy.awards.title} lede={copy.awards.lede} />
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {awards.map((a) => {
          const item = items[a.id as AchievementId];
          if (!item) return null;
          const trophy = a.kind === "trophy";
          return (
            <li key={a.id} className={`rounded-lg border p-4 ${a.holders ? "border-line bg-surface" : "border-dashed border-line"}`}>
              <div className="flex items-start gap-3">
                <span
                  aria-hidden
                  className={`grid size-11 shrink-0 place-items-center rounded-full ring-2 ${
                    trophy ? "bg-litmus-soft text-litmus ring-litmus" : "bg-proved-soft text-proved ring-proved"
                  }`}
                >
                  <AchievementIcon id={a.id} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{item.name}</span>
                    <span className="text-xs text-muted-foreground">{trophy ? copy.awards.trophy : copy.awards.badge}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.how}</p>
                  <p className={`mt-2 text-sm font-semibold ${a.holders ? "" : "text-muted-foreground"}`}>
                    {a.holders ? plural(locale, copy.awards.holders, a.holders) : copy.awards.none}
                  </p>
                  {a.top.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {a.top.map((h) => (
                        <li key={h.handle}>
                          <Link
                            to={profileHref(locale, h.handle)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 ps-0.5 pe-2 text-xs font-semibold hover:border-litmus"
                          >
                            <Avatar className="size-5">
                              <AvatarImage src={avatarOf(h.handle)} alt="" />
                              <AvatarFallback>{h.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            {h.handle}
                            {item && a.top.length > 0 && h.tier > 1 && <span className="text-muted-foreground">{roman(h.tier)}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The leaderboard boost card, with wallet tiers and the GitHub star offer. */
export function TinyBoost({
  copy, locale, state, starMultiplier = 0, starBonusPoints = 0,
}: { copy: Copy; locale: Locale; state: Loaded<Tiers>; starMultiplier?: number; starBonusPoints?: number }) {
  const showTiny = state.kind !== "off";
  const showStar = starMultiplier > 0 || starBonusPoints > 0;
  if (!showTiny && !showStar) return null;
  const c = copy.tinyBoost;
  const n = new Intl.NumberFormat(locale);
  const tiers = state.kind === "ready" ? [...state.data.tiers].sort((a, b) => a.min - b.min) : [];
  const top = tiers[tiers.length - 1];
  const token = state.kind === "ready" && state.data.chain === "solana" ? state.data.token : null;
  const lede = showTiny ? (showStar ? c.combinedLede : c.lede) : copy.starBonus.lede;
  return (
    <section className="relative mt-12 overflow-hidden rounded-xl border border-litmus/50 bg-litmus-soft p-5 sm:mt-16 sm:p-8">
      <img src="/tiny-mascot.png" alt="" aria-hidden="true" className="pointer-events-none absolute -left-8 inset-y-0 h-full w-auto max-w-none animate-tiny-mascot-float object-contain opacity-5" />
      <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight">{c.title}</h2>
          <p className="mt-3 max-w-prose text-lg">{lede}</p>
          {state.kind === "loading" && (
            <p className="mt-4 max-w-prose">
              <Skeleton inline className="h-4 w-full max-w-md" />
            </p>
          )}
          {top && (
            <p className="mt-4 max-w-prose font-semibold text-litmus">
              {say(c.example, { amount: n.format(top.min), points: n.format(boosted(10_000, top.boost)) })}
            </p>
          )}
          <p className="mt-4 max-w-prose text-sm text-muted-foreground">
            {showTiny && c.fine}
            {showTiny && showStar && " "}
            {showStar && copy.starBonus.fine}
            {showTiny && starMultiplier > 0 && ` ${copy.starBonus.stacks}`}
          </p>
          {showTiny && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link to={localePath(locale, "/wallet")} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/85">
                {c.cta}
                <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
              </Link>
              {token && (
                <a {...newTab} href={`https://solscan.io/token/${encodeURIComponent(token)}`} className="text-sm font-semibold underline underline-offset-4">
                  {c.token}
                </a>
              )}
            </div>
          )}
        </div>
        <div className="grid content-start gap-3">
          <ul className="grid gap-3 empty:hidden" aria-busy={state.kind === "loading"}>
            {showStar && (
              <li className="flex items-center justify-between gap-4 rounded-lg border border-line bg-paper/70 px-5 py-4">
                <a href={repoUrl} {...newTab} className="inline-flex items-center gap-2 font-semibold underline underline-offset-4 hover:text-litmus">
                  <GitHubIcon className="size-5 shrink-0" />
                  {copy.starBonus.link}
                </a>
                <span className="shrink-0 font-display text-2xl font-bold tabular-nums text-litmus">
                  {starMultiplier > 0
                    ? say(c.boost, { boost: n.format(starMultiplier) })
                    : say(copy.starBonus.points, { points: n.format(starBonusPoints) })}
                </span>
              </li>
            )}
            {state.kind === "loading" && ["h-8", "h-9", "h-10"].map((height) => (
              <li key={height} className="flex items-center justify-between gap-4 rounded-lg border border-line bg-paper/70 px-5 py-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className={`${height} w-16`} />
              </li>
            ))}
            {tiers.map((t, i) => (
              <li key={t.min} className="flex items-center justify-between gap-4 rounded-lg border border-line bg-paper/70 px-5 py-4">
                <span className="font-semibold">{say(c.line, { amount: n.format(t.min) })}</span>
                <span className={`shrink-0 font-display font-bold tabular-nums text-litmus ${i === tiers.length - 1 ? "text-4xl" : i === 0 ? "text-2xl" : "text-3xl"}`}>
                  {say(c.boost, { boost: n.format(t.boost) })}
                </span>
              </li>
            ))}
          </ul>
          {state.kind === "error" && <p className="text-muted-foreground">{c.off}</p>}
        </div>
      </div>
    </section>
  );
}
