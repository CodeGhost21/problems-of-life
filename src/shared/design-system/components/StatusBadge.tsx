export type Status = "open" | "proved" | "refuted";

const styles: Record<Status, string> = {
  open: "bg-litmus-soft text-litmus",
  proved: "bg-proved-soft text-proved",
  refuted: "bg-refuted-soft text-refuted",
};

interface StatusBadgeProps {
  status: Status;
  /** Translated text. Colour is never the only signal. */
  label: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span className={`inline-block rounded-full border border-current/20 px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}>
      {label}
    </span>
  );
}
