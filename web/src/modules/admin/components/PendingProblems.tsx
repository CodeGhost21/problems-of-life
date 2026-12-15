import { useState } from "react";
import { Link } from "react-router";
import { useApiData } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchPendingProblems, reviewProblem } from "../lib/admin-api";
import { localePath } from "@/shared/i18n";

interface PendingProblemsProps {
  copy: Dictionary["admin"];
  locale: string;
}

/** Community problems waiting for an admin: approve or reject each, with an optional note. */
export function PendingProblems({ copy, locale }: PendingProblemsProps) {
  const [state] = useApiData(fetchPendingProblems, "pending");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (state.kind === "off" || state.kind === "loading") return null;
  const rows = state.kind === "ready" ? state.data.filter((p) => !done.has(p.id)) : [];

  const review = async (id: string, title: string, status: "approved" | "rejected") => {
    setBusy(id);
    const result = await reviewProblem(id, status, (notes[id] ?? "").trim());
    setBusy(null);
    if (!result.ok) return setMessage(copy.errors.failed);
    setDone((d) => new Set(d).add(id));
    setMessage(copy.pending.done.replace("{title}", title).replace("{status}", copy.pending.statuses[status]));
  };

  return (
    <section>
      <h3 className="font-display text-lg font-bold">{copy.pending.title}</h3>
      {state.kind === "error" && <p className="mt-3 text-muted-foreground">{copy.errors.unavailable}</p>}
      {state.kind === "ready" && !rows.length && <p className="mt-3 text-muted-foreground">{copy.pending.empty}</p>}
      <ul className="mt-3 divide-y divide-line">
        {rows.map((problem) => (
          <li key={problem.id} className="space-y-3 py-4">
            <p>
              <Link to={localePath(locale, `/community/${problem.id}`)} className="font-semibold underline underline-offset-4">{problem.title}</Link>{" "}
              <span className="text-sm text-muted-foreground">{copy.pending.by.replace("{handle}", problem.author.handle)}</span>
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-48 flex-1 text-sm">
                <span className="block text-muted-foreground">{copy.pending.note}</span>
                <input
                  name="note"
                  value={notes[problem.id] ?? ""}
                  onChange={(event) => setNotes((n) => ({ ...n, [problem.id]: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-md border border-line bg-paper px-3"
                />
              </label>
              <Button type="button" size="sm" disabled={busy === problem.id} onClick={() => review(problem.id, problem.title, "approved")}>{copy.pending.approve}</Button>
              <Button type="button" size="sm" variant="destructive" disabled={busy === problem.id} onClick={() => review(problem.id, problem.title, "rejected")}>{copy.pending.reject}</Button>
            </div>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="text-sm text-muted-foreground">{message}</p>
    </section>
  );
}
