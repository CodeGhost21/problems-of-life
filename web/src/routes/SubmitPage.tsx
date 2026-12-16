import { Bot, Coins, Target, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { loginPath, useSession } from "@/modules/account";
import { SubmitActivity, SubmitProblemForm } from "@/modules/proposals";
import { PromptBox, RewardChip, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/design-system";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { siteUrl } from "@/shared/site";

const path = (locale: string) => localePath(locale, "/submit");
const icons = [Target, Bot, Trophy, Coins];

export default function SubmitPage() {
  const dict = useDictionary();
  const locale = useLocale();
  const session = useSession();
  const navigate = useNavigate();
  const copy = dict.submit;
  usePageMeta({ title: copy.title, description: copy.lede, path: path(locale), siteName: dict.meta.title });
  const login = loginPath(locale, path(locale));
  const agentPrompt = copy.agent.prompt.replace("{url}", `${siteUrl}/llms.txt`);

  return (
    <div className="pt-8">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{copy.lede}</p>

      <Tabs defaultValue="agent" className="mt-6 rounded-2xl border border-litmus bg-litmus-soft p-4 shadow-[0_0_48px_-12px_var(--glow-open)] sm:p-5">
        <RewardChip {...copy.reward} />
        <TabsList>
          <TabsTrigger value="agent">{copy.tabs.agent}</TabsTrigger>
          <TabsTrigger value="manual">{copy.tabs.manual}</TabsTrigger>
        </TabsList>
        <TabsContent value="agent" className="mt-3 space-y-3">
          <p className="text-sm text-muted-foreground">{copy.agent.body}</p>
          <PromptBox text={agentPrompt} label={copy.agent.copy} done={dict.home.copied} />
        </TabsContent>
        <TabsContent value="manual" className="mt-3">
          {session.kind === "loading" && (
            <div className="max-w-2xl space-y-4" aria-busy>
              <p role="status" className="sr-only">{copy.checking}</p>
              <Skeleton className="h-14" />
              <Skeleton className="h-48" />
              <Skeleton className="h-10 w-36" />
            </div>
          )}
          {session.kind === "signed-out" && (
            <p>
              {copy.signedOut}{" "}
              <Link to={login} className="font-semibold underline underline-offset-4">{copy.signIn}</Link>
            </p>
          )}
          {session.kind === "signed-in" && (
            <SubmitProblemForm copy={copy} loginHref={login} onSent={(id) => navigate(localePath(locale, `/problems/proposed/${id}`))} />
          )}
        </TabsContent>
      </Tabs>

      <ul className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {copy.benefits.map((item, i) => {
          const Icon = icons[i];
          return (
            <li key={item.title} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-litmus-soft text-litmus"><Icon aria-hidden className="size-4" /></span>
              <div>
                <h2 className="text-sm font-bold leading-tight">{item.title}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>
              </div>
            </li>
          );
        })}
      </ul>

      <SubmitActivity copy={copy} locale={locale} />
    </div>
  );
}
