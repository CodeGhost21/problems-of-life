/** A solid points figure with what earns it, to put where a person decides whether to act. */
export function RewardChip({ points, unit, label }: { points: string; unit: string; label: string }) {
  return (
    <p className="inline-flex w-fit items-center gap-3 rounded-xl bg-paper py-1.5 ps-1.5 pe-4 text-sm shadow-sm ring-1 ring-litmus/40">
      <span className="rounded-lg bg-litmus px-3 py-1.5 font-display text-lg font-bold leading-none text-paper">
        {points} <span className="text-xs font-semibold uppercase tracking-wide">{unit}</span>
      </span>
      <span className="font-medium">{label}</span>
    </p>
  );
}
