import { describe, expect, it } from "vitest";
import { explorerTxUrl, formatTokenAmount } from "./format";

describe("formatTokenAmount", () => {
  it("groups the whole part and keeps up to four decimals", () => {
    expect(formatTokenAmount("12500.5", "en")).toBe("12,500.5");
    expect(formatTokenAmount("0.123456789", "en")).toBe("0.1234");
    expect(formatTokenAmount("1000.0000", "en")).toBe("1,000");
  });
  it("never loses digits on balances too big for a float", () => {
    expect(formatTokenAmount("123456789012345678901234", "en")).toBe("123,456,789,012,345,678,901,234");
  });
  it("returns anything that is not a decimal as it came", () => {
    expect(formatTokenAmount("n/a", "en")).toBe("n/a");
  });
});

describe("explorerTxUrl", () => {
  it("links a transaction on the chain it was sent on", () => {
    expect(explorerTxUrl("base", "0xabc")).toBe("https://basescan.org/tx/0xabc");
    expect(explorerTxUrl("ethereum", "0xabc")).toBe("https://etherscan.io/tx/0xabc");
    expect(explorerTxUrl("polygon", "0xabc")).toBe("https://polygonscan.com/tx/0xabc");
    expect(explorerTxUrl("solana", "5abc")).toBe("https://solscan.io/tx/5abc");
  });
  it("links nothing for an unknown chain or a hash with odd characters", () => {
    expect(explorerTxUrl("dogechain", "0xabc")).toBeNull();
    expect(explorerTxUrl("base", "0xabc/../x")).toBeNull();
  });
});
