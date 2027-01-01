/** The values of the address form, and the input of the address actions. */
export interface AddressInput {
  fullName: string;
  streetLine1: string;
  streetLine2?: string;
  city: string;
  province?: string;
  postalCode: string;
  countryCode: string;
  phoneNumber: string;
  company?: string;
}

/** An address saved in the customer's address book. */
export interface SavedAddress {
  id: string;
  fullName?: string | null;
  company?: string | null;
  streetLine1: string;
  streetLine2?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country: { id: string; code: string; name: string };
  phoneNumber?: string | null;
  defaultShippingAddress?: boolean | null;
  defaultBillingAddress?: boolean | null;
}

/** An address as the Shop API returns it on an order (the country is its name, not its code). */
export interface OrderAddress {
  fullName?: string | null;
  company?: string | null;
  streetLine1?: string | null;
  streetLine2?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  phoneNumber?: string | null;
}

/** What an order needs to be shipped and invoiced. The rest (e.g. province) is optional. */
const REQUIRED_TEXT_FIELDS = [
  "fullName",
  "streetLine1",
  "city",
  "postalCode",
  "phoneNumber",
] as const;

const clean = (value?: string | null) => value?.trim() ?? "";

const hasRequiredText = (address: Omit<OrderAddress, "country">) =>
  REQUIRED_TEXT_FIELDS.every((field) => clean(address[field]) !== "");

export function isAddressInputComplete(address: AddressInput): boolean {
  return hasRequiredText(address) && clean(address.countryCode) !== "";
}

export function isSavedAddressComplete(address: SavedAddress): boolean {
  return hasRequiredText(address) && clean(address.country.code) !== "";
}

export function isOrderAddressComplete(address?: OrderAddress | null): boolean {
  return !!address && hasRequiredText(address) && clean(address.country) !== "";
}

/** Only the known fields, without surrounding spaces. Server actions receive untrusted input. */
export function normalizeAddressInput(address: AddressInput): AddressInput {
  return {
    fullName: clean(address.fullName),
    company: clean(address.company),
    streetLine1: clean(address.streetLine1),
    streetLine2: clean(address.streetLine2),
    city: clean(address.city),
    province: clean(address.province),
    postalCode: clean(address.postalCode),
    countryCode: clean(address.countryCode),
    phoneNumber: clean(address.phoneNumber),
  };
}

const sameValues = (
  a: Omit<OrderAddress, "country">,
  b: Omit<OrderAddress, "country">,
  fields: ReadonlyArray<Exclude<keyof OrderAddress, "country">>
) => fields.every((field) => clean(a[field]) === clean(b[field]));

/** Whether an order's delivery and billing address are the same one. */
export function isSameOrderAddress(a: OrderAddress, b: OrderAddress): boolean {
  return (
    sameValues(a, b, [...REQUIRED_TEXT_FIELDS, "company", "streetLine2", "province"]) &&
    clean(a.country) === clean(b.country)
  );
}

/**
 * The saved address an order address was copied from, if it still exists. Orders keep a copy, not a
 * link, so this compares the text; an address edited since then still matches on street + postcode.
 */
export function findSavedAddress<T extends SavedAddress>(
  addresses: readonly T[],
  orderAddress?: OrderAddress | null
): T | undefined {
  if (!orderAddress?.streetLine1) return undefined;
  const matching = (fields: Parameters<typeof sameValues>[2]) =>
    addresses.find((address) => sameValues(address, orderAddress, fields));
  return (
    matching([...REQUIRED_TEXT_FIELDS, "streetLine2", "province"]) ??
    matching(["streetLine1", "postalCode"])
  );
}

/** "Ηράκλειο, Κρήτη 71305", without stray commas when a part is missing. */
export function formatCityLine(address: OrderAddress | Omit<SavedAddress, "country">): string {
  const region = [address.province, address.postalCode].map(clean).filter(Boolean).join(" ");
  return [clean(address.city), region].filter(Boolean).join(", ");
}
