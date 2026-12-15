import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useApiData } from "@/shared/api";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { fetchFormalizations, submitFormalization } from "../lib/community-api";
import type { FormalizationTopic } from "../types";

interface Props {
  id: string;
  copy: Dictionary["community"]["formalization"];
  loginHref: string;
}

const topics: FormalizationTopic[] = ["physics", "astronomy", "chemistry", "quantum"];
const field = "mt-1 block w-full rounded-md border border-line bg-paper p-2";

export function FormalizationForm({ id, copy, loginHref }: Props) {
  const [drafts, reloadDrafts] = useApiData(() => fetchFormalizations(id), id);
  const [message, setMessage] = useState<"fileError" | "received" | "error" | "limited" | null>(null);
  const [sending, setSending] = useState(false);
  const signedOut = drafts.kind === "error" && drafts.error.kind === "unauthorized";

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("program");
    if (!(file instanceof File) || !file.name.endsWith(".totum.py") || file.size === 0 || file.size > 16_384) {
      setMessage("fileError");
      return;
    }
    setMessage(null);
    setSending(true);
    try {
      const program = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      const result = await submitFormalization(id, {
        program,
        scope: String(data.get("scope")),
        topic: data.get("topic") as FormalizationTopic,
      });
      if (result.ok) {
        form.reset();
        setMessage("received");
        reloadDrafts();
      } else {
        setMessage(result.error.kind === "http" && result.error.status === 429 ? "limited" : "error");
      }
    } catch {
      setMessage("fileError");
    } finally {
      setSending(false);
    }
  };

  if (drafts.kind === "off") return null;

  return (
    <section className="max-w-prose space-y-4">
      <h2 className="font-display text-xl font-bold">{copy.title}</h2>
      <p>{copy.prompt}</p>
      <a className="text-sm underline underline-offset-4" href="https://github.com/tinyhumansai/problems-of-life/blob/main/docs/community-formalizations.md">
        {copy.guide}
      </a>
      {signedOut ? (
        <Link className="underline underline-offset-4" to={loginHref}>{copy.signIn}</Link>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block font-medium">
            {copy.file}
            <input name="program" required type="file" accept=".py" className={field} />
          </label>
          <label className="block font-medium">
            {copy.topic}
            <select name="topic" className={field}>
              {topics.map((topic) => <option key={topic} value={topic}>{copy.topics[topic]}</option>)}
            </select>
          </label>
          <label className="block font-medium">
            {copy.scope}
            <textarea name="scope" required minLength={20} maxLength={2000} rows={4} aria-describedby="formalization-scope-hint" className={field} />
          </label>
          <p id="formalization-scope-hint" className="text-sm text-muted-foreground">{copy.scopeHint}</p>
          <Button type="submit" disabled={sending}>{sending ? copy.sending : copy.submit}</Button>
        </form>
      )}
      {message && <p role="status">{copy[message]}</p>}
      {drafts.kind === "ready" && drafts.data.formalizations.length > 0 && (
        <div>
          <h3 className="font-semibold">{copy.drafts}</h3>
          <ul className="mt-2 space-y-3">
            {drafts.data.formalizations.map((draft) => (
              <li key={draft.id} className="border-s-2 border-line ps-3">
                <p>{copy.status[draft.status]}</p>
                {draft.statement && <pre className="whitespace-pre-wrap break-words text-sm">{draft.statement}</pre>}
                {draft.checkError && <p className="text-sm">{draft.checkError}</p>}
                {draft.note && <p className="text-sm">{draft.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
