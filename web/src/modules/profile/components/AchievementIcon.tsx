import { Atom, Award, CalendarDays, CircleCheck, Crown, FileCheck, HandCoins, Lightbulb, Puzzle, Send, Split, Sunrise, ThumbsUp, Trophy, type LucideIcon } from "lucide-react";
import type { AchievementId } from "../types";

const icons: Record<AchievementId, LucideIcon> = {
  "first-answer": Send,
  solver: CircleCheck,
  "first-proof": Trophy,
  "piece-solver": Puzzle,
  reducer: Split,
  polymath: Atom,
  regular: CalendarDays,
  "well-received": ThumbsUp,
  proposer: Lightbulb,
  formalizer: FileCheck,
  backer: HandCoins,
  "prize-winner": Award,
  "top-ten": Crown,
  early: Sunrise,
};

/** The mark of one trophy or badge. Decorative: its name is always written beside it. */
export function AchievementIcon({ id, className }: { id: AchievementId; className?: string }) {
  const Icon = icons[id] ?? Award;
  return <Icon aria-hidden className={className} />;
}
