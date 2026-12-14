import type { ApiError } from "@/shared/api";
import type { Wallet } from "../types";
import type { SignedProof, SolanaWallet } from "./solana-wallets";
import { requestSolanaChallenge, verifySolanaWallet } from "./wallet-api";

export type LinkResult =
  | { ok: true; wallet: Wallet }
  /** rejected: the person said no in the wallet. wallet: the wallet failed. api: the server said no. */
  | { ok: false; reason: "rejected" | "wallet" }
  | { ok: false; reason: "api"; error: ApiError };

/** Standard base64 with padding, as the server's verify route reads signedMessage and signature. */
export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// Wallets say no in different words; 4001 is the code Phantom and EIP-1193 use for it.
const rejected = (error: unknown) => {
  const e = error as { code?: unknown; message?: unknown } | null;
  return e?.code === 4001 || /reject|denied|cancel/i.test(String(e?.message ?? ""));
};

const failure = (error: unknown): LinkResult => ({ ok: false, reason: rejected(error) ? "rejected" : "wallet" });

/**
 * Proves a Solana address belongs to the signed-in account (Sign-In With Solana): the wallet shares
 * an address, the server writes a challenge for it, the wallet signs it (no transaction, no fee), and
 * the server checks the ed25519 signature. With solana:signIn the wallet signs the server's input and
 * writes the text itself; otherwise it signs the server's message text.
 */
export async function linkSolanaWallet(wallet: SolanaWallet): Promise<LinkResult> {
  let address: string;
  try {
    address = await wallet.connect();
  } catch (error) {
    return failure(error);
  }

  const challenge = await requestSolanaChallenge(address);
  if (!challenge.ok) return { ok: false, reason: "api", error: challenge.error };

  let proof: SignedProof;
  try {
    proof = wallet.canSignIn
      ? await wallet.signIn(challenge.data.input)
      : await wallet.signMessage(address, new TextEncoder().encode(challenge.data.message));
  } catch (error) {
    return failure(error);
  }

  const verified = await verifySolanaWallet(address, toBase64(proof.signedMessage), toBase64(proof.signature));
  if (!verified.ok) return { ok: false, reason: "api", error: verified.error };
  return { ok: true, wallet: verified.data };
}
