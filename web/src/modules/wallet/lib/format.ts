/**
 * A token amount the API sends as a decimal string ("12500.5"), grouped for the locale with at most
 * two decimals, cut rather than rounded (TINY has 6). BigInt for the whole part: an 18-decimal
 * balance can be past a float's precision.
 */
export function formatTokenAmount(decimal: string, locale: string): string {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(decimal.trim());
  if (!match) return decimal;
  const whole = BigInt(match[1]).toLocaleString(locale);
  const fraction = (match[2] ?? "").slice(0, 2).replace(/0+$/, "");
  if (!fraction) return whole;
  const point = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
  return whole + point + fraction;
}

/**
 * A wallet address short enough for a badge: 0x and four characters each side for an Ethereum address
 * (linked before payouts moved to Stripe), the first and last four for a Solana base58 key. An address
 * already shortened (it has "…") comes back as is.
 */
export function shortAddress(address: string): string {
  if (address.includes("…")) return address;
  const head = address.startsWith("0x") ? 6 : 4;
  return address.length > head + 6 ? `${address.slice(0, head)}…${address.slice(-4)}` : address;
}
