import { Badge } from "../ui/badge";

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
    <Badge variant="outline" className={`border-current/20 font-semibold ${styles[status]}`}>
      {label}
    </Badge>
  );
}
