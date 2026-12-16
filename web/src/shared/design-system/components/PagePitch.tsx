import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { PromptBox } from "./PromptBox";
import { RewardChip } from "./RewardChip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

export interface PagePitchProps {
  title: string;
  lede: string;
  reward: { points: string; unit: string; label: string };
  tabs: { agent: string; manual: string };
  /** One line above the prompt. */
  agentBody: string;
  prompt: string;
  copyLabel: string;
  copiedLabel: string;
  /** What the "Manually" tab holds: a form, a sign-in link or a short guide. */
  manual: ReactNode;
  /** Short reasons to act, each with an icon. Numbered when `numbered` is set. */
  tiles: { title: string; body: string; icon: LucideIcon }[];
  numbered?: boolean;
}

/**
 * The opening of Submit, Formalize and Solve: a title and a line, a purple card with the points on offer
 * and two ways in (send your agent, or do it by hand), then a row of tiles. One component, so the three
 * pages say what they offer in the same place and shape.
 */
export function PagePitch({ title, lede, reward, tabs, agentBody, prompt, copyLabel, copiedLabel, manual, tiles, numbered }: PagePitchProps) {
  const List = numbered ? "ol" : "ul";
  return (
    <>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{lede}</p>

      <Tabs defaultValue="agent" className="mt-6 rounded-2xl border border-litmus bg-litmus-soft p-4 shadow-[0_0_48px_-12px_var(--glow-open)] sm:p-5">
        <RewardChip {...reward} />
        <TabsList>
          <TabsTrigger value="agent">{tabs.agent}</TabsTrigger>
          <TabsTrigger value="manual">{tabs.manual}</TabsTrigger>
        </TabsList>
        <TabsContent value="agent" className="mt-3 space-y-3">
          <p className="text-sm text-muted-foreground">{agentBody}</p>
          <PromptBox text={prompt} label={copyLabel} done={copiedLabel} />
        </TabsContent>
        <TabsContent value="manual" className="mt-3">{manual}</TabsContent>
      </Tabs>

      <List className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((item, i) => {
          const Icon = item.icon;
          return (
            <li key={item.title} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-litmus-soft text-litmus"><Icon aria-hidden className="size-4" /></span>
              <div>
                <h2 className="text-sm font-bold leading-tight">{numbered ? `${i + 1}. ` : ""}{item.title}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>
              </div>
            </li>
          );
        })}
      </List>
    </>
  );
}
