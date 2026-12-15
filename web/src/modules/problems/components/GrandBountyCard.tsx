// One grand bounty: a big goal, pitched, with the checkable problems under it and what a pass would not
// show (docs/brand/2026-12-11-approved-claims.md). The compact form is for the home page. Each wears a
// living 3D object (bounty-orb/), with the moving badge below as its fallback.

import { ArrowRight, Brain, Microscope, Orbit, Pill, Sparkles, Sun, Telescope, Wind, Zap, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { formatCents } from "@/shared/api";
import type { Locale } from "@/shared/i18n";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import type { GrandBountyView } from "../lib/grand-bounties";
import { BountyOrb } from "./bounty-orb/BountyOrb";
import { StatusMark } from "./StatusMark";
import { localePath } from "@/shared/i18n";

const icons: Record<string, LucideIcon> = {
  cancer: Microscope,
  "brain-tumours": Brain,
  "new-drug": Pill,
  "black-holes": Orbit,
  "dark-matter": Sparkles,
  "room-temperature-superconductor": Zap,
  fusion: Sun,
  turbulence: Wind,
};

/** How each icon moves (globals.css, .grand-icon-*): the orbit turns, the brain pulses, the pill wobbles. */
const motions: Record<string, string> = {
  cancer: "focus",
  "brain-tumours": "pulse",
  "new-drug": "wobble",
  "black-holes": "orbit",
  "dark-matter": "twinkle",
  "room-temperature-superconductor": "flicker",
  fusion: "sun",
  turbulence: "drift",
};

const tones = ["text-litmus bg-litmus-soft ring-litmus", "text-proved bg-proved-soft ring-proved", "text-refuted bg-refuted-soft ring-refuted"];

const say = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text);

interface GrandBountyCardProps {
  bounty: GrandBountyView;
  /** Its place in the list: picks the accent colour. */
  index: number;
  copy: Dictionary["grand"];
  statuses: Dictionary["problems"]["catalog"]["statuses"];
  locale: Locale;
  compact?: boolean;
}

export function GrandBountyCard({ bounty: b, index, copy, statuses, locale, compact = false }: GrandBountyCardProps) {
  const Icon = icons[b.id] ?? Telescope;
  const tone = tones[index % tones.length];
  const motion = `grand-icon grand-icon-${motions[b.id] ?? "focus"}`;
  // Staggered, so the cards do not all move in step.
  const stagger = { animationDelay: `${-((index * 0.7) % 3.6)}s` };
  const pieceHref = (id: string) => localePath(locale, `/problems/${id}`);
  const listed = b.found.some((piece) => piece.kind === "listed");
  const money =
    b.poolCents === null ? null : b.poolCents > 0 ? (
      <p className="font-display text-2xl font-bold text-proved tabular-nums">{say(copy.pool, { amount: formatCents(b.poolCents, locale) })}</p>
    ) : (
      <p className="text-sm text-muted-foreground">{listed ? copy.poolNone : copy.poolStated}</p>
    );

  if (compact) {
    return (
      <li className="group relative flex flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-litmus">
        <BountyOrb id={b.id} seed={index + 1} size="compact" className="-mt-2 mb-4 self-center">
          <span aria-hidden style={stagger} className={`grand-badge grid size-11 place-items-center rounded-full ring-1 ${tone}`}>
            <Icon className={`size-5 ${motion}`} />
          </span>
        </BountyOrb>
        <h3 className="mt-2 font-display text-xl leading-tight font-bold">
          <Link to={localePath(locale, `/bounties#${b.id}`)} className="after:absolute after:inset-0">{b.title}</Link>
        </h3>
        <p className="mt-2 flex-1 text-sm text-muted-foreground">{b.tagline}</p>
        <p className="mt-4 text-xs font-semibold text-litmus">{say(copy.progress, { proved: b.proved, total: b.found.length })}</p>
        {b.poolCents !== null && b.poolCents > 0 && (
          <p className="mt-1 text-sm font-bold text-proved tabular-nums">{say(copy.pool, { amount: formatCents(b.poolCents, locale) })}</p>
        )}
      </li>
    );
  }

  return (
    <article id={b.id} className="scroll-mt-20 rounded-xl border border-line bg-surface p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-10">
            <BountyOrb id={b.id} seed={index + 1} size="full" className="-my-4 -ms-4">
              <span aria-hidden style={stagger} className={`grand-badge grid size-14 shrink-0 place-items-center rounded-full ring-1 ${tone}`}>
                <Icon className={`size-7 ${motion}`} />
              </span>
            </BountyOrb>
            <div className="min-w-0">
              <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{b.title}</h2>
              <p className="mt-2 text-lg font-semibold">{b.tagline}</p>
            </div>
          </div>
          <p className="mt-5 max-w-prose text-muted-foreground">{b.pitch}</p>
          <p className="mt-5 max-w-prose border-s-4 border-line ps-4 text-sm">
            <span className="font-semibold">{copy.doesNotShow}:</span> <span className="text-muted-foreground">{b.doesNotShow}</span>
          </p>
          <div className="mt-6">{money}</div>
        </div>
        <div>
          <h3 className="flex items-baseline justify-between gap-3 text-sm font-semibold">
            {copy.piecesTitle}
            <span className="text-xs text-litmus">{say(copy.progress, { proved: b.proved, total: b.found.length })}</span>
          </h3>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {b.found.map((piece) => (
              <li key={piece.id} className="flex items-center gap-3 py-2.5">
                <span className="shrink-0">
                  <StatusMark status={piece.status} label={statuses[piece.status]} badge={false} />
                  <span className="sr-only">{statuses[piece.status]}</span>
                </span>
                <div className="min-w-0">
                  <Link to={pieceHref(piece.id)} className="line-clamp-2 text-sm font-semibold hover:underline hover:underline-offset-4">{piece.title}</Link>
                  <p className="text-xs text-muted-foreground">{statuses[piece.status]}</p>
                </div>
              </li>
            ))}
          </ul>
          {b.found[0] && (
            <Link
              to={pieceHref((b.found.find((piece) => piece.status === "open") ?? b.found[0]).id)}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
            >
              {copy.takeOn}
              <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
