// Countries where Stripe offers Express accounts that can receive transfers from a US platform
// (https://stripe.com/global). The server takes any ISO 3166-1 alpha-2 code; Stripe refuses the rest.
const codes = [
  "US", "AE", "AT", "AU", "BE", "BG", "CA", "CH", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GB",
  "GI", "GR", "HK", "HR", "HU", "IE", "IT", "JP", "LI", "LT", "LU", "LV", "MT", "MX", "MY", "NL", "NO",
  "NZ", "PL", "PT", "RO", "SE", "SG", "SI", "SK", "TH",
];

export interface Country {
  code: string;
  name: string;
}

/** The countries a solver can pick for payouts: the United States first, the rest by name in `locale`. */
export function payoutCountries(locale: string): Country[] {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const [us, ...rest] = codes.map((code) => ({ code, name: names.of(code) ?? code }));
  return [us, ...rest.sort((a, b) => a.name.localeCompare(b.name, locale))];
}
