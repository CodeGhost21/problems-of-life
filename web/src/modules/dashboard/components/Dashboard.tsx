import { Link } from "react-router";
import { SessionGreeting, SignedInOnly } from "@/modules/account";
import { OnboardingRedirect } from "@/modules/onboarding";
import { PayoutsSection } from "@/modules/payouts";
import { Fetched, ProblemShortList, useAnswerIntake, type CatalogData } from "@/modules/problems";
import type { Loaded } from "@/shared/api";
import { LitmusStrip, Skeleton, type Status } from "@/shared/design-system";
import { plural, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab, pypiUrl } from "@/shared/site";
import { summarize } from "../lib/summarize";
import { PointNotices } from "./PointNotices";
import { YourAnswers } from "./YourAnswers";
import { localePath } from "@/shared/i18n";

interface DashboardProps {
  dict: Dictionary;
  locale: Locale;
  /** Every problem, from the API. */
  catalog: Loaded<CatalogData>;
  reload: () => void;
}

const card = "rounded-lg border border-line bg-surface p-5 sm:p-6";
const statuses: Status[] = ["open", "proved", "refuted"];
const stepLink = "font-medium underline underline-offset-4 hover:text-litmus";

/**
 * The signed-in view: the same problems as the public pages, arranged as a dashboard. The problems are
 * come from the API (GET /api/catalog); who is signed in, and their answers, come from the API.
 */
export function Dashboard({ dict, locale, catalog, reload }: DashboardProps) {
  const copy = dict.dashboard;
  const intake = useAnswerIntake();
  const data = catalog.kind === "ready" ? catalog.data : null;
  const summary = summarize(data?.listed ?? [], data?.stated ?? [], data?.worth ?? []);
  const most = Math.max(1, ...summary.statedByTopic.map((t) => t.count));
  const tiles = [
    ...statuses.map((status) => ({ key: status, label: copy.stats[status], value: summary.byStatus[status], status })),
    { key: "stated", label: copy.stats.stated, value: summary.stated, status: null },
    { key: "worth", label: copy.stats.worth, value: summary.worth, status: null },
  ];
  const steps = [
    { href: localePath(locale, "/welcome"), label: dict.onboarding.setupLink, note: dict.onboarding.lede, external: false },
    { href: localePath(locale, "/join"), label: copy.next.join, note: copy.next.joinNote, external: false },
    { href: "https://github.com/settings/keys", label: copy.next.keys, note: copy.next.keysNote, external: true },
    { href: pypiUrl, label: copy.next.totum, note: copy.next.totumNote, external: true },
    { href: localePath(locale, "/wallet"), label: copy.next.wallet, note: copy.next.walletNote, external: false },
    { href: localePath(locale, "/leaderboard"), label: copy.next.leaderboard, note: copy.next.leaderboardNote, external: false },
  ];

  return (
    <SignedInOnly locale={locale} checking={copy.checking}>
      <OnboardingRedirect locale={locale} />
      <div className="pt-12">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
          <SessionGreeting greeting={copy.greeting} />
        </div>

        <PointNotices copy={copy.points} />

        <section aria-label={copy.stats.label} className="mt-10">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {tiles.map((tile) => (
              <div key={tile.key} className={`${card} flex items-center gap-4`}>
                {tile.status && <LitmusStrip status={tile.status} progress={0.5} />}
                <div>
                  <dt className="text-sm text-muted-foreground">{tile.label}</dt>
                  <dd className="mt-1 font-display text-3xl font-bold tabular-nums">{data ? new Intl.NumberFormat(locale).format(tile.value) : <Skeleton inline className="h-7 w-10" />}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:gap-10">
          <div className="space-y-14">
            <section>
              <h2 className="font-display text-xl font-bold">{copy.open.title}</h2>
              <p className="mt-2 text-muted-foreground">{copy.open.lede}</p>
              <div className="mt-6">
                <Fetched state={catalog} reload={reload} copy={dict.problems.load} rows={4}>
                  {({ listed }) => <ProblemShortList problems={listed} dict={dict} locale={locale} />}
                </Fetched>
              </div>
              <Link to={localePath(locale, "/problems")} className="mt-5 inline-block font-medium underline underline-offset-4 hover:text-litmus">
                {copy.open.all}
              </Link>
            </section>

            <section>
              <h2 className="font-display text-xl font-bold">{copy.stated.title}</h2>
              <p className="mt-2 text-muted-foreground">{copy.stated.lede}</p>
              <ul className={`${card} mt-6 space-y-4`}>
                {!data && <li><Skeleton className="h-10 w-full" /></li>}
                {summary.statedByTopic.map(({ topic, count }) => (
                  <li key={topic}>
                    <Link to={localePath(locale, `/problems?utopic=${topic}#being-stated`)} className="group block">
                      <span className="flex items-baseline justify-between gap-4">
                        <span className="font-medium group-hover:underline group-hover:underline-offset-4">{dict.problems.topic[topic]}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">{plural(locale, copy.stated.count, count)}</span>
                      </span>
                      <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-band">
                        <span className="block h-full rounded-full bg-litmus" style={{ width: `${(count / most) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to={localePath(locale, "/problems#being-stated")} className="mt-5 inline-block font-medium underline underline-offset-4 hover:text-litmus">
                {copy.stated.all}
              </Link>
            </section>

            <section>
              <h2 className="font-display text-xl font-bold">{copy.worth.title}</h2>
              <p className="mt-2 text-muted-foreground">{copy.worth.lede}</p>
              <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(data?.worth ?? []).map((problem) => (
                  <li key={problem.id}>
                    <Link to={localePath(locale, `/problems/${problem.id}`)} className={`${card} block h-full hover:border-litmus`}>
                      <span className="block font-semibold text-balance">{problem.title}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">{problem.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="order-first space-y-6 lg:sticky lg:top-20 lg:order-none lg:self-start">
            <section className={card}>
              <h2 className="font-display text-lg font-bold">{copy.you.title}</h2>
              <div className="mt-4">
                <YourAnswers copy={copy.you} intake={intake} />
              </div>
            </section>
            <PayoutsSection copy={dict.payouts} locale={locale} className={card} />
            <section className={card}>
              <h2 className="font-display text-lg font-bold">{copy.next.title}</h2>
              <ul className="mt-4 space-y-4">
                {steps.map((step) => (
                  <li key={step.href}>
                    {step.external ? (
                      <a href={step.href} {...newTab} className={stepLink}>{step.label}</a>
                    ) : (
                      <Link to={step.href} className={stepLink}>{step.label}</Link>
                    )}
                    <p className="mt-1 text-sm text-muted-foreground">{step.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </SignedInOnly>
  );
}
