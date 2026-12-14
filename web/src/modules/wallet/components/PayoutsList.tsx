import { formatCents, useApiData } from "@/shared/api";
import { Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { newTab } from "@/shared/site";
import { explorerTxUrl } from "../lib/format";
import { fetchMyPayouts } from "../lib/wallet-api";

interface PayoutsListProps {
  copy: Dictionary["wallet"]["payouts"];
  unavailable: string;
  locale: string;
}

const head = "font-semibold text-muted-foreground";

/** The signed-in account's bounty payouts. Hidden when payouts are off on the server. */
export function PayoutsList({ copy, unavailable, locale }: PayoutsListProps) {
  const [state] = useApiData(fetchMyPayouts, "payouts");
  if (state.kind === "off" || state.kind === "loading") return null;

  return (
    <section className="mt-12">
      <h2 className="font-display text-xl font-bold">{copy.title}</h2>
      {state.kind === "error" ? (
        <p className="mt-3 text-muted-foreground">{unavailable}</p>
      ) : !state.data.payouts.length ? (
        <p className="mt-3 text-muted-foreground">{copy.empty}</p>
      ) : (
        <Table className="mt-4">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className={`ps-0 ${head}`}>{copy.problem}</TableHead>
              <TableHead scope="col" className={head}>{copy.amount}</TableHead>
              <TableHead scope="col" className={head}>{copy.status}</TableHead>
              <TableHead scope="col" className={head}>{copy.tx}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.data.payouts.map((payout) => {
              const tx = payout.txHash ? explorerTxUrl(payout.chain, payout.txHash) : null;
              return (
                <TableRow key={payout.id} className="hover:bg-transparent">
                  <TableCell className="ps-0 font-mono text-sm">{payout.problemId}</TableCell>
                  <TableCell className="text-sm tabular-nums">
                    {formatCents(payout.amountCents, locale)} <span className="text-muted-foreground">{payout.token} · {payout.chain}</span>
                  </TableCell>
                  <TableCell><Badge variant="outline" className="rounded-sm">{copy.statuses[payout.status]}</Badge></TableCell>
                  <TableCell className="max-w-48 truncate font-mono text-sm">
                    {payout.txHash && (tx ? <a {...newTab} href={tx} className="underline underline-offset-4">{payout.txHash}</a> : payout.txHash)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
