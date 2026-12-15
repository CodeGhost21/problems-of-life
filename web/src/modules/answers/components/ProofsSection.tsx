import { useMemo, useState } from "react";
import { BadgeCheck, FileArchive } from "lucide-react";
import { Link } from "react-router";
import type { Loaded } from "@/shared/api";
import { Avatar, AvatarFallback, AvatarImage, Badge, CodeViewer, type CodeFile, type CodeViewerCopy } from "@/shared/design-system";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { apiUrl } from "@/shared/site";
import { filesOf, loadProofFile, proofFilePath, proofZipPath, type Proofs, type ProvedBy } from "../lib/use-proofs";
import type { ProofRow } from "../types";

// The proof on a problem's page: who proved it (ProvedByBadge, at the top), and the first proof's source
// in full below the statement (ProofsSection), in the code viewer: its files in a tree, the entry file
// starred and open, search across them, copy, download and the whole proof as a zip. The viewer's
// explorer starts hidden when a proof has one file. The other provers sit in a short list that opens one
// at a time, each in its own viewer. Only the first proof's viewer follows the page's #file= link.
// Only proved answers are ever shown; the API serves no other answer's file.

type Copy = Dictionary["proofs"];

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

/**
 * The files of a proof for the code viewer, each fetched only when opened. The main file is the entry
 * the checker runs (`entry`, protocol 12), or the first file on servers that do not name it.
 */
function viewerFiles(row: ProofRow): CodeFile[] {
  const files = filesOf(row);
  const entry = files.some((f) => f.name === row.entry) ? row.entry : files[0]?.name;
  return files.map((f) => ({
    path: f.name,
    size: f.size,
    sha256: f.sha256,
    main: f.name === entry,
    loader: () => loadProofFile(row.id, f.name),
    rawHref: apiUrl(proofFilePath(row.id, f.name)),
  }));
}

/** The zip of a whole proof: a plain link, since the API sends it as an attachment. */
function ZipLink({ row, copy }: { row: ProofRow; copy: Copy }) {
  return (
    <a
      href={apiUrl(proofZipPath(row.id))}
      download
      title={copy.zip}
      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-muted-foreground hover:bg-litmus-soft hover:text-ink"
    >
      <FileArchive aria-hidden size={14} /><span className="sr-only sm:not-sr-only">{copy.zip}</span>
    </a>
  );
}

/** Every file of a proof in the code viewer, with the zip beside copy and download. */
function ProofFiles({ row, copy, viewer, deepLink = false }: { row: ProofRow; copy: Copy; viewer: CodeViewerCopy; deepLink?: boolean }) {
  const files = useMemo(() => viewerFiles(row), [row]);
  return (
    <CodeViewer
      key={row.id}
      files={files}
      copy={viewer}
      label={copy.viewer.replace("{handle}", row.handle)}
      actions={<ZipLink row={row} copy={copy} />}
      deepLink={deepLink}
      className="mt-4"
    />
  );
}

/** Another prover: a line that opens to their file, which loads only then. */
function OtherProof({ row, copy, viewer, locale, profileHref }: { row: ProofRow; copy: Copy; viewer: CodeViewerCopy; locale: string; profileHref: (handle: string) => string }) {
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
            <ProofFiles row={row} copy={copy} viewer={viewer} />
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
export function ProofsSection({ state, copy, viewer, locale, profileHref }: {
  state: Loaded<Proofs>;
  copy: Copy;
  viewer: CodeViewerCopy;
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
      <div className="mt-4">
        <ProvedByBadge proof={main ? { handle: main.handle, at: main.judgedAt ?? main.receivedAt, first: main.first, provisional: main.provisional } : provedBy} copy={copy} locale={locale} profileHref={profileHref} size="small" />
      </div>
      {main && <ProofFiles row={main} copy={copy} viewer={viewer} deepLink />}
      {others.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold">{copy.others}</h3>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface px-4 sm:px-5">
            {others.map((row) => <OtherProof key={row.id} row={row} copy={copy} viewer={viewer} locale={locale} profileHref={profileHref} />)}
          </ul>
        </div>
      )}
    </section>
  );
}
