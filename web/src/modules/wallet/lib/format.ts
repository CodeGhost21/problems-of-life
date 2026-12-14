/**
 * A token amount the API sends as a decimal string ("12500.5"), grouped for the locale with at most
 * four decimals. BigInt for the whole part: an 18-decimal balance can be past a float's precision.
 */
export function formatTokenAmount(decimal: string, locale: string): string {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(decimal.trim());
  if (!match) return decimal;
  const whole = BigInt(match[1]).toLocaleString(locale);
  const fraction = (match[2] ?? "").slice(0, 4).replace(/0+$/, "");
  if (!fraction) return whole;
  const point = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
  return whole + point + fraction;
}

const explorers: Record<string, string> = {
  base: "https://basescan.org/tx/",
  ethereum: "https://etherscan.io/tx/",
  polygon: "https://polygonscan.com/tx/",
  solana: "https://solscan.io/tx/",
};

/** Where anyone can see a payout's transaction, or null for a chain we do not know. */
export function explorerTxUrl(chain: string, txHash: string): string | null {
  const base = explorers[chain];
  return base && /^[0-9A-Za-z]+$/.test(txHash) ? base + txHash : null;
}
