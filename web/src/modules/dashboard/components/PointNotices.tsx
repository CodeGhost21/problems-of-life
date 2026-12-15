import { useState, type FormEvent } from "react";
import { getSession, postSession, useApiData } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";

interface PointDecision {
  id: string;
  action: "sanction" | "appeal";
  target?: string;
  reason: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejection?: string;
  source?: string;
}

type Copy = Dictionary["dashboard"]["points"];

function AppealForm({ id, copy, reload }: { id: string; copy: Copy; reload: () => void }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (!reason || status === "sending") return;
    setStatus("sending");
    const result = await postSession(`/api/points/mine/${encodeURIComponent(id)}/appeal`, { reason });
    setStatus(result.ok ? "sent" : "error");
    if (result.ok) reload();
  }

  if (status === "sent") return <p className="mt-3 text-sm" role="status">{copy.pending}</p>;
  return (
    <form onSubmit={submit} className="mt-3 space-y-2">
      <label className="block text-sm">{copy.appealReason}<textarea name="reason" required maxLength={1000} rows={3} className="mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2" /></label>
      <Button type="submit" size="sm" disabled={status === "sending"}>{copy.appeal}</Button>
      {status === "error" && <p className="text-sm" role="alert">{copy.error}</p>}
    </form>
  );
}

export function PointNotices({ copy }: { copy: Copy }) {
  const [state, reload] = useApiData(() => getSession<{ decisions: PointDecision[] }>("/api/points/mine"), "point-notices");
  if (state.kind !== "ready" || state.data.decisions.length === 0) return null;
  const { decisions } = state.data;
  return (
    <section className="mt-10 rounded-lg border border-line bg-surface p-5">
      <h2 className="font-display text-xl font-bold">{copy.title}</h2>
      <ul className="mt-3 space-y-4">
        {decisions.filter((item) => item.action === "sanction").map((item) => {
          const appeal = decisions.find((decision) => decision.action === "appeal" && decision.target === item.id);
          return (
            <li key={item.id}>
              <p>{item.reason}</p>
              {item.source && <p className="mt-2 break-words text-sm text-muted-foreground">{copy.evidence} {item.source}</p>}
              {appeal ? <p className="mt-2 text-sm text-muted-foreground">{appeal.approvedAt ? copy.reversed : appeal.rejectedAt ? appeal.rejection : copy.pending}</p> :
                <AppealForm id={item.id} copy={copy} reload={reload} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
