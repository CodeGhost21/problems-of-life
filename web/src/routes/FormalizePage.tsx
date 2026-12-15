import { BookOpen, Calculator, Globe, Send } from "lucide-react";
import { FormalizeQueue, TopSubmitters, useTopFormalizers } from "@/modules/community";
import { PromptBox, RewardChip, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/design-system";
import { useDictionary, useLocale, localePath } from "@/shared/i18n";
import { usePageMeta } from "@/shared/seo/usePageMeta";
import { repoUrl, siteUrl, newTab } from "@/shared/site";

const icons = [BookOpen, Calculator, Send, Globe];

export default function FormalizePage() {
  const dict = useDictionary();
  const locale = useLocale();
  const copy = dict.formalize;
  usePageMeta({ title: copy.title, description: copy.lede, path: localePath(locale, "/formalize"), siteName: dict.meta.title });
  const formalizers = useTopFormalizers();
  const agentPrompt = copy.agent.prompt.replace("{url}", `${siteUrl}/llms.txt`);
  const guide = `${repoUrl}/blob/main/skills/contributors/formalize-a-community-problem/SKILL.md`;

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
        <TabsContent value="manual" className="mt-3 space-y-2 text-sm">
          <p className="text-muted-foreground">{copy.manual.body}</p>
          <a href={guide} {...newTab} className="font-semibold underline underline-offset-4">{copy.manual.guide}</a>
        </TabsContent>
      </Tabs>

      <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {copy.steps.map((item, i) => {
          const Icon = icons[i];
          return (
            <li key={item.title} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-litmus-soft text-litmus"><Icon aria-hidden className="size-4" /></span>
              <div>
                <h2 className="text-sm font-bold leading-tight">{i + 1}. {item.title}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-4">
        {formalizers.kind === "loading" && (
          <div aria-busy className="rounded-xl border border-line bg-surface px-4 py-3">
            <Skeleton className="h-4 w-44" />
            <div className="mt-3 flex flex-wrap gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-44 rounded-full" />)}</div>
          </div>
        )}
        {formalizers.kind === "ready" && <TopSubmitters id="top-formalizers" copy={copy.board} locale={locale} rows={formalizers.data} />}
      </div>

      <hr className="mt-8 border-line" />
      <FormalizeQueue copy={copy.list} locale={locale} />
    </div>
  );
}
