import type { Dictionary } from "@/shared/i18n/dictionaries";
import { PayoutQueue } from "./PayoutQueue";
import { PendingProblems } from "./PendingProblems";

interface AdminPanelProps {
  copy: Dictionary["admin"];
  locale: string;
}

/** The dashboard's admin view: community problems to review and the payout queue. */
export function AdminPanel({ copy, locale }: AdminPanelProps) {
  return (
    <section aria-labelledby="admin-title" className="rounded-lg border border-litmus/40 bg-surface p-5 sm:p-6">
      <h2 id="admin-title" className="font-display text-xl font-bold">{copy.title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <PendingProblems copy={copy} locale={locale} />
        <PayoutQueue copy={copy} locale={locale} />
      </div>
    </section>
  );
}
