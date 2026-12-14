import type { ApiError } from "@/shared/api";
import type { Wallet } from "../types";
import type { Eip1193Provider } from "./eip6963";
import { requestChallenge, verifyWallet } from "./wallet-api";

export type LinkResult =
  | { ok: true; wallet: Wallet }
  /** rejected: the person said no in the wallet. wallet: the wallet failed. api: the server said no. */
  | { ok: false; reason: "rejected" | "wallet" }
  | { ok: false; reason: "api"; error: ApiError };

/** personal_sign takes the message as 0x hex of its UTF-8 bytes; every wallet reads that form. */
export function utf8ToHex(text: string): string {
  return "0x" + [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// EIP-1193: 4001 is "user rejected the request".
const rejected = (error: unknown) => (error as { code?: unknown } | null)?.code === 4001;

/**
 * Proves an address belongs to the signed-in account: the wallet shares an address, the server
 * writes a Sign-In with Ethereum message for it, the wallet signs it (no transaction, no gas), and
 * the server checks the signature.
 */
export async function linkWallet(provider: Eip1193Provider): Promise<LinkResult> {
  let address: string;
  try {
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as unknown;
    if (!Array.isArray(accounts) || typeof accounts[0] !== "string") return { ok: false, reason: "rejected" };
    address = accounts[0];
  } catch (error) {
    return { ok: false, reason: rejected(error) ? "rejected" : "wallet" };
  }

  const challenge = await requestChallenge(address);
  if (!challenge.ok) return { ok: false, reason: "api", error: challenge.error };

  let signature: string;
  try {
    signature = String(await provider.request({ method: "personal_sign", params: [utf8ToHex(challenge.data.message), address] }));
  } catch (error) {
    return { ok: false, reason: rejected(error) ? "rejected" : "wallet" };
  }

  const verified = await verifyWallet(address, signature);
  if (!verified.ok) return { ok: false, reason: "api", error: verified.error };
  return { ok: true, wallet: verified.data };
}
