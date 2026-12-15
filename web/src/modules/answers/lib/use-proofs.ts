import { getPublic, getPublicText, useApiData, type ApiResult, type Loaded } from "@/shared/api";
import type { ProblemAnswers, ProblemProofs, ProofRow } from "../types";

// A problem's proved answers, for the badge at the top of its page and the proof below its statement
// (docs/answer-protocol.md section 12). Proved answers are public; nothing else is ever asked for.

/** Who proved a problem, for the badge. `at` is null when the server did not say when. */
export interface ProvedBy {
  handle: string;
  at: string | null;
  first: boolean;
  provisional: boolean;
}

export interface Proofs {
  /** The badge: the first proof, or else the oldest proved answer. Null while nothing is proved. */
  provedBy: ProvedBy | null;
  /** The proofs whose files can be read. Empty on a server without GET /api/problems/{id}/proofs. */
  proofs: ProofRow[];
}

const provedByOf = (row: ProofRow): ProvedBy => ({ handle: row.handle, at: row.judgedAt ?? row.receivedAt, first: row.first, provisional: row.provisional });

/**
 * Loads the proofs. A server older than the proofs route answers 404: then the badge comes from the
 * answers list's firstProof, and no code is shown. Any other failure is quiet too: the page loses only
 * this part.
 */
export async function loadProofs(problemId: string): Promise<ApiResult<Proofs>> {
  const id = encodeURIComponent(problemId);
  const proofs = await getPublic<ProblemProofs>(`/api/problems/${id}/proofs`);
  if (proofs.ok) {
    const rows = proofs.data.proofs ?? [];
    const first = rows.find((row) => row.first) ?? rows[0];
    return { ok: true, data: { provedBy: first ? provedByOf(first) : null, proofs: rows } };
  }
  if (proofs.error.kind !== "http" || proofs.error.status !== 404 || proofs.error.code === "unknown_problem") return proofs;
  const answers = await getPublic<ProblemAnswers>(`/api/problems/${id}/answers?limit=50`);
  if (!answers.ok) return answers;
  const fp = answers.data.firstProof;
  if (!fp) return { ok: true, data: { provedBy: null, proofs: [] } };
  const row = answers.data.answers.find((a) => a.seq === fp.seq);
  return {
    ok: true,
    data: { provedBy: { handle: fp.handle, at: row?.receivedAt ?? null, first: true, provisional: answers.data.state === "proving" }, proofs: [] },
  };
}

export function useProofs(problemId: string): Loaded<Proofs> {
  return useApiData(() => loadProofs(problemId), `proofs:${problemId}`)[0];
}

/** The files of a proof, in order. A server older than `files` gives only `file`. */
export const filesOf = (row: ProofRow) => (row.files?.length ? row.files : [row.file]);

/** Where one file of a proof is served as text, and where the whole proof is served as a zip. */
export const proofFilePath = (id: string, name: string) => `/api/submissions/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}` as const;
export const proofZipPath = (id: string) => `/api/submissions/${encodeURIComponent(id)}/proof.zip` as const;

/** One file of a proved answer, as text. Throws when it cannot be read, for the code viewer's loader. */
export async function loadProofFile(id: string, name: string): Promise<string> {
  const result = await getPublicText(proofFilePath(id, name));
  if (!result.ok) throw new Error(result.error.kind);
  return result.data;
}
