import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { Achievement, Profile } from "../types";
import { rankMilestone, type BannerSpec } from "./banner";
import { roman, shareUrl } from "./profile";

const say = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);

/** What the share banner says for a profile, or for one of its achievements, in the reader's language. */
export function bannerSpec(p: Profile, copy: Dictionary["profile"], locale: string, achievement?: Achievement): BannerSpec {
  const n = new Intl.NumberFormat(locale);
  const chips: string[] = [];
  const milestone = rankMilestone(p.rank);
  if (p.rank) chips.push(say(copy.bannerRank, { rank: p.rank }));
  if (milestone === 1) chips.push(copy.bannerFirst);
  else if (milestone) chips.push(say(copy.bannerTop, { count: milestone }));

  const stats = [
    { label: copy.points, value: n.format(p.points) },
    { label: copy.stats.proved, value: n.format(p.stats.proved) },
    { label: copy.stats.firstProofs, value: n.format(p.stats.firstProofs) },
    { label: copy.stats.sent, value: n.format(p.stats.sent) },
  ];

  if (!achievement) {
    return { handle: p.handle, avatarUrl: p.avatarUrl, eyebrow: copy.bannerProfile, headline: p.handle, sub: say(copy.statsLine, { proved: p.stats.proved, firstProofs: p.stats.firstProofs, sent: p.stats.sent }), chips, stats, url: shareUrl(p.handle) };
  }
  const item = copy.items[achievement.id];
  const multi = achievement.tiers.length > 1;
  const name = multi && achievement.tier > 0 ? `${item.name} ${roman(achievement.tier)}` : item.name;
  const achievementChips = [
    ...(multi ? [say(copy.bannerTier, { tier: achievement.tier, tiers: achievement.tiers.length })] : []),
    ...chips,
  ];
  return { handle: p.handle, avatarUrl: p.avatarUrl, eyebrow: copy.bannerAchievement, headline: name, sub: item.how, chips: achievementChips, stats, url: shareUrl(p.handle, achievement.id) };
}
