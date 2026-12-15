import type { ApiResult, Loaded } from "@/shared/api";
import { fieldState, graphql, ProblemProofsDocument, ProofFileDocument, useQuery } from "@/shared/graphql";
import type { ProofRow } from "../types";
import { proofsFromGraph } from "./from-graph";

// A problem's proved answers, for the badge at the top of its page and the proof below its statement
// (docs/answer-protocol.md section 12). Proved answers are public; nothing else is ever asked for. The
// problem page's one query primes ProblemProofsDocument, so on that page this asks nothing.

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
  /** The proofs whose files can be read. */
  proofs: ProofRow[];
}

const provedByOf = (row: ProofRow): ProvedBy => ({ handle: row.handle, at: row.judgedAt ?? row.receivedAt, first: row.first, provisional: row.provisional });

export function proofsOf(rows: ProofRow[]): Proofs {
  const first = rows.find((row) => row.first) ?? rows[0];
  return { provedBy: first ? provedByOf(first) : null, proofs: rows };
}

export function useProofs(problemId: string): Loaded<Proofs> {
  const query = useQuery(ProblemProofsDocument, { id: problemId });
  const state = fieldState(query, (d) => d.problemProofs, "problemProofs");
  return state.kind === "ready" ? { kind: "ready", data: proofsOf(proofsFromGraph(state.data).proofs) } : state;
}

/** The files of a proof, in order. A server older than `files` gives only `file`. */
export const filesOf = (row: ProofRow) => (row.files?.length ? row.files : [row.file]);

/** Where one file of a proof is served as text, and where the whole proof is served as a zip. */
export const proofFilePath = (id: string, name: string) => `/api/submissions/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}` as const;
export const proofZipPath = (id: string) => `/api/submissions/${encodeURIComponent(id)}/proof.zip` as const;

/** One file of a proved answer, as text. */
export async function fetchProofFile(id: string, name: string): Promise<ApiResult<string>> {
  const result = await graphql.request(ProofFileDocument, { id, name }, { ttl: 10 * 60_000 });
  if (!result.ok) return result;
  if (result.data.proofFile === null) return { ok: false, error: result.errors[0]?.error ?? { kind: "http", status: 404, code: "not_found", message: "" } };
  return { ok: true, data: result.data.proofFile };
}

/** One file of a proved answer, as text. Throws when it cannot be read, for the code viewer's loader. */
export async function loadProofFile(id: string, name: string): Promise<string> {
  const result = await fetchProofFile(id, name);
  if (!result.ok) throw new Error(result.error.kind);
  return result.data;
}
