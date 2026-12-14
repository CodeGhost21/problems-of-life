import { describe, expect, it } from "vitest";
import type { ApiError } from "@/shared/api";
import { walletNote } from "./wallet-errors";

const http = (status: number, code: string): ApiError => ({ kind: "http", status, code, message: "" });

describe("walletNote", () => {
  it("names each reason the server refuses a signature", () => {
    expect(walletNote(http(400, "bad_signature"), "link")).toBe("signature");
    expect(walletNote(http(400, "bad_message"), "link")).toBe("badMessage");
    expect(walletNote(http(400, "expired"), "link")).toBe("expired");
    expect(walletNote(http(409, "wallet_taken"), "link")).toBe("taken");
  });
  it("treats any other 400 at link as a bad signature, as older servers sent", () => {
    expect(walletNote(http(400, "invalid"), "link")).toBe("signature");
  });
  it("sends a signed-out person to sign in and hides a feature that is off", () => {
    expect(walletNote({ kind: "unauthorized" }, "link")).toBe("signIn");
    expect(walletNote({ kind: "not_configured" }, "refresh")).toBe("off");
  });
  it("says too soon only for a refresh, and failed for the rest", () => {
    expect(walletNote(http(429, "rate_limited"), "refresh")).toBe("tooSoon");
    expect(walletNote(http(429, "rate_limited"), "link")).toBe("failed");
    expect(walletNote(http(500, "internal"), "remove")).toBe("failed");
    expect(walletNote({ kind: "network" }, "link")).toBe("failed");
  });
});
