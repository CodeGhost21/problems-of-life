import { getSession, postSession, type ApiResult } from "@/shared/api";
import type { MyPayout, PayoutAccount } from "../types";

// Every payouts route needs the sign-in cookie, so each request includes credentials on the API origin.

export const fetchPayoutAccount = (): Promise<ApiResult<PayoutAccount>> => getSession<PayoutAccount>("/api/payouts/account");

/** Creates the Stripe account the first time, then always answers a fresh onboarding link. */
export const startPayoutSetup = (country: string): Promise<ApiResult<{ url: string }>> =>
  postSession<{ url: string }>("/api/payouts/account", { country });

/** A login link to the solver's Stripe Express dashboard; only once payouts are enabled. */
export const openPayoutDashboard = (): Promise<ApiResult<{ url: string }>> => postSession<{ url: string }>("/api/payouts/account/dashboard", {});

export const fetchMyPayouts = (): Promise<ApiResult<{ payouts: MyPayout[] }>> => getSession<{ payouts: MyPayout[] }>("/api/payouts/mine");
