import { formatCents, useApiData } from "@/shared/api";
import { Badge } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchMyPayouts } from "../lib/payouts-api";

interface PayoutsListProps {
  copy: Dictionary["payouts"]["list"];
  locale: string;
}

/** The signed-in solver's bounty payouts, in US dollars. Hidden until it loads, or if it can't. */
export function PayoutsList({ copy, locale }: PayoutsListProps) {
  const [state] = useApiData(fetchMyPayouts, "my-payouts");
  if (state.kind !== "ready") return null;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const payouts = state.data.payouts ?? [];

  return (
    <div className="mt-6">
      <h3 className="font-semibold">{copy.title}</h3>
      {!payouts.length ? (
        <p className="mt-2 text-sm text-muted-foreground">{copy.empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {payouts.map((payout) => (
            <li key={payout.id} data-payout={payout.id} className="py-3 text-sm">
              <p className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-display text-lg font-bold tabular-nums">{formatCents(payout.amountCents, locale)}</span>
                <Badge variant="outline" className="rounded-sm">{copy.statuses[payout.status] ?? payout.status}</Badge>
              </p>
              <p className="mt-1 font-mono break-all">{payout.problemId}</p>
              <p className="mt-1 text-muted-foreground">
                {copy.created.replace("{date}", date.format(new Date(payout.createdAt)))}
                {payout.sentAt && <> · {copy.sent.replace("{date}", date.format(new Date(payout.sentAt)))}</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
