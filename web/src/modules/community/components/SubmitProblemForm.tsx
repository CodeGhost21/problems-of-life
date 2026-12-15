import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Button } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { submitCommunityProblem } from "../lib/community-api";
import { readProblemForm, type ProblemFieldErrors, type ProblemFields } from "../lib/problem-form";

interface SubmitProblemFormProps {
  copy: Dictionary["submit"];
  /** The login page, coming back here. */
  loginHref: string;
  /** Called with the new problem's id once the server has it. */
  onSent: (id: string) => void;
}

type Note = "none" | "signIn" | "limit" | "failed" | "off";

const field = "mt-1 w-full rounded-md border border-line bg-paper px-3 aria-invalid:border-refuted";

/** The form to send a community problem for review. */
export function SubmitProblemForm({ copy, loginHref, onSent }: SubmitProblemFormProps) {
  const [fields, setFields] = useState<ProblemFields>({ title: "", body: "", tags: "" });
  const [errors, setErrors] = useState<ProblemFieldErrors>({});
  const [note, setNote] = useState<Note>("none");
  const [sending, setSending] = useState(false);
  const [modelReview, setModelReview] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const form = readProblemForm(fields);
    if (!form.ok) {
      setErrors(form.errors);
      return;
    }
    setErrors({});
    setNote("none");
    setSending(true);
    const result = await submitCommunityProblem(modelReview ? { ...form.problem, modelReview: true } : form.problem);
    setSending(false);
    if (result.ok) return onSent(result.data.id);
    const { error } = result;
    if (error.kind === "unauthorized") setNote("signIn");
    else if (error.kind === "not_configured") setNote("off");
    else if (error.kind === "http" && error.status === 429) setNote("limit");
    else setNote("failed");
  };

  const hint = (key: keyof ProblemFields, text: string) => (
    <p id={`submit-${key}-hint`} className={`mt-1 text-sm ${errors[key] ? "text-refuted" : "text-muted-foreground"}`}>
      {errors[key] ? copy.errors[key] : text}
    </p>
  );
  const props = (key: keyof ProblemFields) => ({
    id: `submit-${key}`,
    name: key,
    value: fields[key],
    onChange: (event: { target: { value: string } }) => setFields((f) => ({ ...f, [key]: event.target.value })),
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": `submit-${key}-hint`,
  });

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-5">
      <div>
        <label htmlFor="submit-title" className="block font-semibold">{copy.fields.title}</label>
        <input {...props("title")} required maxLength={140} className={`${field} h-11`} />
        {hint("title", copy.fields.titleHint)}
      </div>
      <div>
        <label htmlFor="submit-body" className="block font-semibold">{copy.fields.body}</label>
        <textarea {...props("body")} required rows={12} maxLength={20_000} className={`${field} py-2 font-mono text-sm`} />
        {hint("body", copy.fields.bodyHint)}
      </div>
      <div>
        <label htmlFor="submit-tags" className="block font-semibold">{copy.fields.tags}</label>
        <input {...props("tags")} className={`${field} h-11`} />
        {hint("tags", copy.fields.tagsHint)}
      </div>
      <label className="flex max-w-prose items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={modelReview}
          onChange={(event) => setModelReview(event.target.checked)}
          className="mt-1"
        />
        <span>{copy.modelReview}</span>
      </label>
      <Button type="submit" disabled={sending}>{sending ? copy.sending : copy.send}</Button>
      <div aria-live="polite">
        {note === "signIn" && <Link to={loginHref} className="underline underline-offset-4">{copy.signedOut}</Link>}
        {(note === "limit" || note === "failed") && <p className="text-refuted">{copy.errors[note]}</p>}
        {note === "off" && <p className="text-muted-foreground">{copy.errors.off}</p>}
      </div>
    </form>
  );
}
