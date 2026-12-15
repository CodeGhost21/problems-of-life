import { useNavigate, useSearchParams, Link } from "react-router";
import { SignedInOnly, useSession, dashboardPath, loginPath, type SessionUser } from "@/modules/account";
import { Fetched, ProblemShortList, type CatalogData } from "@/modules/problems";
import { WalletPanel } from "@/modules/wallet";
import type { Loaded } from "@/shared/api";
import { Avatar, AvatarFallback, AvatarImage, Badge, Button } from "@/shared/design-system";
import { localePath, type Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { nextStep, previousStep, stepFromParam } from "../lib/steps";
import { completeOnboarding } from "../lib/onboarding-api";
import { onboardingSteps, type OnboardingStep } from "../types";
import { AgentStep } from "./AgentStep";

interface OnboardingFlowProps {
  dict: Dictionary;
  locale: Locale;
  /** The problems the API lists, for the last step. */
  catalog: Loaded<CatalogData>;
  reload: () => void;
}

/** First sign-in: link an agent, optionally link a wallet, pick a first problem. Every step can be skipped. */
export function OnboardingFlow({ dict, locale, catalog, reload }: OnboardingFlowProps) {
  const copy = dict.onboarding;
  return (
    <SignedInOnly locale={locale} checking={copy.checking}>
      <Steps dict={dict} locale={locale} catalog={catalog} reload={reload} />
    </SignedInOnly>
  );
}

function Steps({ dict, locale, catalog, reload }: OnboardingFlowProps) {
  const copy = dict.onboarding;
  const session = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const step = stepFromParam(params.get("step"));
  if (session.kind !== "signed-in") return null;
  const user: SessionUser = session.user;
  const index = onboardingSteps.indexOf(step);
  const next = nextStep(step);
  const previous = previousStep(step);

  const go = (to: OnboardingStep) => {
    const query = new URLSearchParams(params);
    query.set("step", to);
    setParams(query);
    window.scrollTo?.({ top: 0 });
  };
  const leave = async () => {
    await completeOnboarding();
    navigate(dashboardPath(locale));
  };
  const welcomePath = localePath(locale, "/welcome");

  return (
    <div className="mx-auto max-w-3xl pt-12">
      <p className="font-mono text-sm text-litmus">{copy.progress.replace("{n}", String(index + 1)).replace("{total}", String(onboardingSteps.length))}</p>
      <ol aria-label={copy.title} className="mt-3 flex gap-2">
        {onboardingSteps.map((name, i) => (
          <li key={name} className="flex-1" aria-current={name === step ? "step" : undefined}>
            <span aria-hidden className={`block h-1.5 rounded-full ${i <= index ? "bg-litmus" : "bg-band"}`} />
            <span className={`mt-2 hidden text-sm sm:block ${name === step ? "font-semibold" : "text-muted-foreground"}`}>{copy.steps[name]}</span>
          </li>
        ))}
      </ol>

      <section aria-labelledby="onboarding-title" className="mt-10">
        {step === "welcome" && (
          <>
            <div className="flex items-center gap-4">
              <Avatar className="size-14 border border-line">
                <AvatarImage src={`${user.avatarUrl}${user.avatarUrl.includes("?") ? "&" : "?"}s=112`} alt="" />
                <AvatarFallback>{user.login.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <h1 id="onboarding-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.welcome.title.replace("{login}", user.login)}</h1>
            </div>
            <p className="mt-5 max-w-prose text-lg text-muted-foreground">{copy.welcome.lede}</p>
            <h2 className="mt-8 font-display text-lg font-bold">{copy.welcome.listTitle}</h2>
            <ol className="mt-3 list-decimal space-y-2 ps-5">
              {copy.welcome.list.map((item) => <li key={item}>{item}</li>)}
            </ol>
            <p className="mt-8 rounded-md border border-line bg-band p-4 text-sm text-muted-foreground">{copy.welcome.agentNote}</p>
          </>
        )}

        {step === "agent" && (
          <>
            <h1 id="onboarding-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.agent.title}</h1>
            <p className="mt-4 max-w-prose text-lg text-muted-foreground">{copy.agent.lede}</p>
            <div className="mt-8"><AgentStep copy={copy} locale={locale} login={user.login} agentLinkedAt={session.onboarding?.agentLinkedAt ?? null} /></div>
          </>
        )}

        {step === "wallet" && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <h1 id="onboarding-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.wallet.title}</h1>
              <Badge variant="outline">{copy.optional}</Badge>
            </div>
            <p className="mt-4 max-w-prose text-lg text-muted-foreground">{copy.wallet.lede}</p>
            <div className="mt-8"><WalletPanel copy={dict.wallet} locale={locale} loginHref={loginPath(locale, `${welcomePath}?step=wallet`)} /></div>
            <p className="mt-4 text-sm text-muted-foreground">{copy.wallet.later}</p>
          </>
        )}

        {step === "start" && (
          <>
            <h1 id="onboarding-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.start.title}</h1>
            <p className="mt-4 max-w-prose text-lg text-muted-foreground">{copy.start.lede}</p>
            <div className="mt-8">
              <Fetched state={catalog} reload={reload} copy={dict.problems.load} rows={3}>
                {({ listed }) => <ProblemShortList problems={listed.filter((p) => p.status === "open")} dict={dict} locale={locale} limit={5} />}
              </Fetched>
            </div>
            <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
              <Link to={localePath(locale, "/join")} className="underline underline-offset-4 hover:text-litmus">{copy.start.join}</Link>
              <Link to={localePath(locale, "/leaderboard")} className="underline underline-offset-4 hover:text-litmus">{copy.start.leaderboard}</Link>
            </p>
          </>
        )}
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        {previous && <Button type="button" variant="outline" onClick={() => go(previous)}>{copy.back}</Button>}
        {next ? (
          <Button type="button" onClick={() => go(next)}>{copy.next}</Button>
        ) : (
          <Button type="button" onClick={leave}>{copy.start.finish}</Button>
        )}
        {next && (step === "agent" || step === "wallet") && (
          <Button type="button" variant="ghost" onClick={() => go(next)}>{copy.skipStep}</Button>
        )}
        {next && (
          <Button type="button" variant="link" className="ms-auto" onClick={leave}>{copy.skipAll}</Button>
        )}
      </div>
    </div>
  );
}
