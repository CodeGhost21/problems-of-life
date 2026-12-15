import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { Wallet } from "../types";
import type { SiwsInput } from "./solana-wallets";

// Every wallet route needs the sign-in cookie, so each request includes credentials on the API origin.

export const fetchMyWallet = (): Promise<ApiResult<Wallet>> => getSession<Wallet>("/api/wallets/mine");

/** Solana (SIWS): `input` for solana:signIn, `message` is the same as SIWS text. */
export const requestSolanaChallenge = (address: string) =>
  postSession<{ chain: "solana"; nonce: string; input: SiwsInput; message: string }>("/api/wallets/challenge", { chain: "solana", address });

/** `signedMessage` and `signature` are base64. */
export const verifySolanaWallet = (address: string, signedMessage: string, signature: string): Promise<ApiResult<Wallet>> =>
  postSession<Wallet>("/api/wallets/verify", { chain: "solana", address, signedMessage, signature });

export const refreshWallet = (): Promise<ApiResult<Wallet>> => postSession<Wallet>("/api/wallets/refresh", {});

export const removeWallet = (): Promise<ApiResult<unknown>> => postSession<unknown>("/api/wallets/remove", {});
