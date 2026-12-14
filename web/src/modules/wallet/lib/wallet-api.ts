import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { Payout, Wallet } from "../types";

// Every wallet route needs the sign-in cookie, so all of them are same-origin.

export const fetchMyWallet = (): Promise<ApiResult<Wallet>> => getSession<Wallet>("/api/wallets/mine");

export const requestChallenge = (address: string) =>
  postSession<{ message: string; nonce: string }>("/api/wallets/challenge", { address });

export const verifyWallet = (address: string, signature: string): Promise<ApiResult<Wallet>> =>
  postSession<Wallet>("/api/wallets/verify", { address, signature });

export const refreshWallet = (): Promise<ApiResult<Wallet>> => postSession<Wallet>("/api/wallets/refresh", {});

export const removeWallet = (): Promise<ApiResult<unknown>> => postSession<unknown>("/api/wallets/remove", {});

export const fetchMyPayouts = (): Promise<ApiResult<{ payouts: Payout[] }>> => getSession<{ payouts: Payout[] }>("/api/payouts/mine");
