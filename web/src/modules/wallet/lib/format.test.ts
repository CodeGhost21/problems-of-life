import { describe, expect, it } from "vitest";
import { explorerTxUrl, formatTokenAmount, shortAddress } from "./format";

describe("formatTokenAmount", () => {
  it("groups the whole part and keeps up to two decimals, cut not rounded", () => {
    expect(formatTokenAmount("12500.5", "en")).toBe("12,500.5");
    expect(formatTokenAmount("0.123456", "en")).toBe("0.12");
    expect(formatTokenAmount("1.999999", "en")).toBe("1.99");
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

describe("shortAddress", () => {
  it("keeps the first and last four characters of a Solana address", () => {
    expect(shortAddress("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toBe("7xKX…gAsU");
  });
  it("keeps 0x and four characters each side of an Ethereum address", () => {
    expect(shortAddress("0x52908400098527886E0F7030069857D2E4169EE7")).toBe("0x5290…9EE7");
  });
  it("leaves an address the server already shortened, or a short one, as it came", () => {
    expect(shortAddress("0x5290…9ee7")).toBe("0x5290…9ee7");
    expect(shortAddress("7xKX…gAsU")).toBe("7xKX…gAsU");
    expect(shortAddress("abc")).toBe("abc");
  });
});
