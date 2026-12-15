import { Lock } from "lucide-react";
import { useMemo } from "react";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { XIcon } from "@/shared/design-system";
import { bannerSpec } from "../lib/banner-spec";
import { progressOf, roman, shareUrl } from "../lib/profile";
import { shareLabels } from "../lib/share-labels";
import type { Achievement, Profile } from "../types";
import { AchievementIcon } from "./AchievementIcon";
import { XShareDialog } from "./XShareDialog";

type Copy = Dictionary["profile"];
const say = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);

interface AchievementCardProps {
  achievement: Achievement;
  profile: Profile;
  copy: Copy;
  locale: string;
  /** Only the owner's own page offers sharing; anyone's page could, but this keeps it personal. */
  shareable: boolean;
}

/** One trophy or badge: its mark, name, tier, what it takes, and how close the next tier is. */
export function AchievementCard({ achievement: a, profile, copy, locale, shareable }: AchievementCardProps) {
  const handle = profile.handle;
  const banner = useMemo(() => bannerSpec(profile, copy, locale, a), [profile, copy, locale, a]);
  const item = copy.items[a.id];
  const earned = a.tier > 0;
  const tone = a.kind === "trophy" ? "text-litmus" : "text-proved";
  const ring = a.kind === "trophy" ? "ring-litmus bg-litmus-soft" : "ring-proved bg-proved-soft";
  const name = a.tiers.length > 1 && earned ? `${item.name} ${roman(a.tier)}` : item.name;
  const date = a.earnedAt ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(a.earnedAt)) : null;

  return (
    <li className={`flex gap-4 rounded-lg border p-4 ${earned ? "border-line bg-surface" : "border-dashed border-line"}`}>
      <span
        aria-hidden
        className={`relative grid size-12 shrink-0 place-items-center rounded-full ring-2 ${earned ? `${ring} ${tone}` : "text-muted-foreground ring-line"}`}
      >
        <AchievementIcon id={a.id} className="size-6" />
        {!earned && <Lock className="absolute -end-1 -bottom-1 size-4 rounded-full bg-paper p-0.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className={`font-semibold ${earned ? "" : "text-muted-foreground"}`}>{name}</span>
          <span className="text-xs text-muted-foreground">{earned ? copy.achievements.earned : copy.achievements.locked}</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{item.how}</p>
        {a.tiers.length > 1 && earned && (
          <p className="mt-1 text-xs text-muted-foreground">{say(copy.achievements.tier, { tier: a.tier, tiers: a.tiers.length })}</p>
        )}
        {a.next !== null ? (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-band ring-1 ring-line" aria-hidden>
              <div className={`h-full ${a.kind === "trophy" ? "bg-litmus" : "bg-proved"}`} style={{ width: `${progressOf(a) * 100}%` }} />
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">{say(copy.achievements.progress, { have: a.have, next: a.next })}</span>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">{date ? say(copy.achievements.earnedOn, { date }) : copy.achievements.maxed}</p>
        )}
        {earned && shareable && (
          <XShareDialog text={say(copy.shareAchievement, { name })} url={shareUrl(handle, a.id)} banner={banner} labels={shareLabels(copy)} trigger={
            <button type="button" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold underline-offset-4 hover:underline">
              <XIcon className="size-3.5" />{copy.achievements.share}
            </button>
          } />
        )}
      </div>
    </li>
  );
}
