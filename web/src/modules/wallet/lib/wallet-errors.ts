import type { ApiError } from "@/shared/api";

/** A line on the wallet page: a key of the wallet copy's errors, or signIn (a link to the login page). */
export type WalletNote = "signIn" | "off" | "failed" | "tooSoon" | "taken" | "signature" | "badMessage" | "expired";

/** The 400 codes verify sends (docs/plans/siws.md in pol-golang-backend). */
const linkCodes: Record<string, WalletNote> = { bad_signature: "signature", bad_message: "badMessage", expired: "expired" };

/** Which line to show for a server refusal while linking, refreshing or removing a wallet. */
export function walletNote(error: ApiError, during: "link" | "refresh" | "remove"): WalletNote {
  if (error.kind === "unauthorized") return "signIn";
  if (error.kind === "not_configured") return "off";
  if (error.kind !== "http") return "failed";
  if (during === "refresh" && error.status === 429) return "tooSoon";
  if (during === "link" && error.status === 409) return "taken";
  if (during === "link" && error.status === 400) return linkCodes[error.code] ?? "signature";
  return "failed";
}
