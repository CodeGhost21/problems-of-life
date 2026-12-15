import { useState } from "react";
import { ArrowUpRight, BadgeCheck, Download, FileArchive } from "lucide-react";
import { Link } from "react-router";
import type { Loaded } from "@/shared/api";
import { Avatar, AvatarFallback, AvatarImage, Badge, Button, CodeBlock, CopyButton, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl, newTab } from "@/shared/site";
import { filesOf, proofFilePath, proofZipPath, useProofFile, type Proofs, type ProvedBy } from "../lib/use-proofs";
import type { ProofFileRef, ProofRow } from "../types";

// The proof on a problem's page: who proved it (ProvedByBadge, at the top), and the first proof's source
// in full below the statement (ProofsSection): one code panel per file, with line numbers, copy, download
// and the whole proof as a zip. The other provers sit in a short list that opens one at a time.
// Only proved answers are ever shown; the API serves no other answer's file.

type Copy = Dictionary["proofs"];
type CopyLabels = { copy: string; copied: string; failed: string };

const avatarOf = (handle: string) => `https://github.com/${encodeURIComponent(handle)}.png?size=80`;
const textLink = "underline decoration-line underline-offset-4 hover:decoration-current";

function formatDate(at: string | null, locale: string): string | null {
  if (!at) return null;
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

/** "Proved by @handle", with their avatar, the date, and "First proof" for the first prover. */
export function ProvedByBadge({ proof, copy, locale, profileHref, size = "large" }: {
  proof: ProvedBy;
  copy: Copy;
  locale: string;
  profileHref: (handle: string) => string;
  size?: "large" | "small";
}) {
  const date = formatDate(proof.at, locale);
  const large = size === "large";
  return (
    <div data-proved-by={proof.handle} className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 ${large ? "rounded-lg border border-proved/40 bg-proved-soft px-3 py-2" : ""} text-sm`}>
      <BadgeCheck aria-hidden size={large ? 18 : 16} className="text-proved" />
      <Avatar className={large ? "size-7 ring-2 ring-proved/50" : "size-5"}>
        <AvatarImage src={avatarOf(proof.handle)} alt="" />
        <AvatarFallback>{proof.handle.slice(0, 1).toUpperCase()}</AvatarFallback>
      </Avatar>
      <span>
        {copy.provedBy}{" "}
        <Link to={profileHref(proof.handle)} className={`font-mono font-semibold ${textLink}`}>@{proof.handle}</Link>
        {date && <span className="text-muted-foreground"> {copy.on.replace("{date}", date)}</span>}
      </span>
      {proof.first && (
        <Badge variant="outline" className="rounded-sm border-proved/60 text-proved">
          {copy.first}
          {proof.provisional && <span className="text-muted-foreground">({copy.provisional})</span>}
        </Badge>
      )}
    </div>
  );
}

/** Saves text as a file, from the page: the API's host may differ, so a plain link could not name it. */
function saveText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** One file of a proof, in full: its name, line count, copy, download and raw link, then the code. */
function ProofFilePanel({ row, file, copy, labels }: { row: ProofRow; file: ProofFileRef; copy: Copy; labels: CopyLabels }) {
  const [text, reload] = useProofFile(row.id, file.name);

  if (text.kind === "off") return null;
  if (text.kind === "loading") {
    return (
      <div aria-busy className="mt-3">
        <span role="status" className="sr-only">{copy.loading}</span>
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (text.kind === "error") {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        {copy.error}{" "}
        <button type="button" onClick={reload} className={`font-semibold text-ink ${textLink}`}>{copy.retry}</button>
      </p>
    );
  }
  const count = text.data.trimEnd().split("\n").length;
  return (
    <div data-proof-file={file.name} className="mt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="text-sm text-muted-foreground">
          <span className="font-mono text-ink">{file.name}</span> · {copy.lines.replace("{count}", String(count))}
        </span>
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-2">
          <CopyButton text={text.data} labels={labels} />
          <Button variant="outline" size="sm" className="font-semibold" onClick={() => saveText(file.name, text.data)}>
            <Download aria-hidden />{copy.download}
          </Button>
          <a {...newTab} href={apiUrl(proofFilePath(row.id, file.name))} className={`inline-flex items-center gap-1.5 py-1 text-sm text-muted-foreground ${textLink}`}>
            {copy.raw}<ArrowUpRight aria-hidden size={15} />
          </a>
        </span>
      </div>
      <CodeBlock python={/\.py$/i.test(file.name)} lineNumbers source={text.data} className="max-h-[40rem]" />
    </div>
  );
}

/** Every file of a proof: one panel for one file, a tab for each when there are several. */
function ProofFiles({ row, copy, labels }: { row: ProofRow; copy: Copy; labels: CopyLabels }) {
  const files = filesOf(row);
  if (files.length === 1) return <ProofFilePanel row={row} file={files[0]} copy={copy} labels={labels} />;
  return (
    <Tabs defaultValue={files[0].name} className="mt-3 gap-0">
      <TabsList aria-label={copy.files} variant="line" className="flex-wrap gap-3 p-0">
        {files.map((f) => <TabsTrigger key={f.name} value={f.name} className="px-2 font-mono text-sm">{f.name}</TabsTrigger>)}
      </TabsList>
      {files.map((f) => (
        <TabsContent key={f.name} value={f.name}>
          <ProofFilePanel row={row} file={f} copy={copy} labels={labels} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** The zip of a whole proof: a plain link, since the API sends it as an attachment. */
function ZipLink({ row, copy }: { row: ProofRow; copy: Copy }) {
  return (
    <a
      href={apiUrl(proofZipPath(row.id))}
      download
      className="inline-flex min-h-9 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-semibold hover:border-litmus"
    >
      <FileArchive aria-hidden size={16} />{copy.zip}
    </a>
  );
}

/** Another prover: a line that opens to their file, which loads only then. */
function OtherProof({ row, copy, labels, locale, profileHref }: { row: ProofRow; copy: Copy; labels: CopyLabels; locale: string; profileHref: (handle: string) => string }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <details onToggle={(e) => setOpen(e.currentTarget.open)} className="group">
        <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
          <ProvedByBadge proof={{ handle: row.handle, at: row.judgedAt ?? row.receivedAt, first: row.first, provisional: row.provisional }} copy={copy} locale={locale} profileHref={profileHref} size="small" />
          <span className="font-mono text-muted-foreground">#{row.seq}</span>
          <span className="text-muted-foreground group-open:hidden">{copy.show}</span>
        </summary>
        {open && (
          <div className="pb-4">
            <ProofFiles row={row} copy={copy} labels={labels} />
            <div className="mt-3"><ZipLink row={row} copy={copy} /></div>
          </div>
        )}
      </details>
    </li>
  );
}

/**
 * The proof below a problem's statement. Nothing while it loads or when the API cannot say; a quiet
 * "Not proved yet" when nothing is proved; the badge without code on a server that cannot serve files.
 */
export function ProofsSection({ state, copy, labels, locale, profileHref }: {
  state: Loaded<Proofs>;
  copy: Copy;
  labels: CopyLabels;
  locale: string;
  profileHref: (handle: string) => string;
}) {
  if (state.kind !== "ready") return null;
  const { provedBy, proofs } = state.data;
  if (!provedBy) return <p data-testid="not-proved" className="mt-6 text-sm text-muted-foreground">{copy.notYet}</p>;
  const main = proofs.find((row) => row.first) ?? proofs[0];
  const others = proofs.filter((row) => row !== main);
  return (
    <section id="proof" aria-labelledby="proof-heading" className="mt-8 scroll-mt-28 md:scroll-mt-20">
      <h2 id="proof-heading" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">{copy.body}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <ProvedByBadge proof={main ? { handle: main.handle, at: main.judgedAt ?? main.receivedAt, first: main.first, provisional: main.provisional } : provedBy} copy={copy} locale={locale} profileHref={profileHref} size="small" />
        {main && <ZipLink row={main} copy={copy} />}
      </div>
      {main && <ProofFiles row={main} copy={copy} labels={labels} />}
      {others.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold">{copy.others}</h3>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface px-4 sm:px-5">
            {others.map((row) => <OtherProof key={row.id} row={row} copy={copy} labels={labels} locale={locale} profileHref={profileHref} />)}
          </ul>
        </div>
      )}
    </section>
  );
}
