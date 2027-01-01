// EU VAT numbers are checked against VIES (the EU's VAT Information Exchange System).
// Shared by the registration form (client) and the lookup action (server).

/**
 * VIES member-state codes. VIES uses "EL" for Greece (not the ISO "GR"); every other code is the
 * ISO 3166 country code, which is what `isoRegion` maps to for showing the country name.
 */
export const VIES_COUNTRIES = [
  "EL",
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
] as const;

export type ViesCountry = (typeof VIES_COUNTRIES)[number];

export const DEFAULT_VIES_COUNTRY: ViesCountry = "EL";

export function isViesCountry(value: unknown): value is ViesCountry {
  return typeof value === "string" && (VIES_COUNTRIES as readonly string[]).includes(value);
}

/** The ISO region code for `Intl.DisplayNames` (EL → GR). */
export function isoRegion(country: ViesCountry): string {
  return country === "EL" ? "GR" : country;
}

/**
 * Strips spaces, dots and dashes, and a leading country prefix the customer may have typed
 * ("EL 094 014 201" → "094014201"), also when "ΕΛ" was typed with Greek letters.
 */
export function normalizeVatNumber(vatNumber: string, country: ViesCountry): string {
  const compact = vatNumber.replace(/[\s.\-]/g, "").toUpperCase();
  const prefixes = country === "EL" ? ["EL", "GR", "ΕΛ"] : [country];
  const prefix = prefixes.find((p) => compact.startsWith(p));
  return prefix ? compact.slice(prefix.length) : compact;
}

/** Check digit of a Greek ΑΦΜ: weighted sum of the first 8 digits, modulo 11, modulo 10. */
function isValidGreekVat(digits: string): boolean {
  if (!/^\d{9}$/.test(digits) || digits === "000000000") {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += Number(digits[i]) * 2 ** (8 - i);
  }
  return (sum % 11) % 10 === Number(digits[8]);
}

/**
 * Whether a VAT number can be right for its country. Strict for Greece only; for the other member
 * states just the length, so no real number is refused ("+" and "*" occur in old Irish ones).
 */
export function isPlausibleVatNumber(vatNumber: string, country: ViesCountry): boolean {
  const number = normalizeVatNumber(vatNumber, country);
  return country === "EL" ? isValidGreekVat(number) : /^[0-9A-Z+*]{2,13}$/.test(number);
}

/**
 * How a VAT number is stored on the customer: a Greek ΑΦΜ as the bare 9 digits, any other with its
 * country prefix ("DE123456789") so the admin can tell which country it is from.
 */
export function toStoredVatNumber(vatNumber: string, country: ViesCountry): string {
  const number = normalizeVatNumber(vatNumber, country);
  return !number || country === "EL" ? number : `${country}${number}`;
}

/** The country of a stored VAT number: its prefix, or Greece when it has none. */
export function storedVatCountry(vatNumber: string): ViesCountry {
  const prefix = vatNumber
    .replace(/[\s.\-]/g, "")
    .slice(0, 2)
    .toUpperCase();
  return isViesCountry(prefix) ? prefix : DEFAULT_VIES_COUNTRY;
}

export type ViesLookupResult =
  | { status: "valid"; name: string; address: string }
  | { status: "invalid" }
  | { status: "unavailable" };
