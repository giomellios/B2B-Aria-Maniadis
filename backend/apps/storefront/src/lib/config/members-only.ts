/**
 * Pages that show products, prices or orders: only signed-in customers (who are always approved,
 * see the customer-approval plugin) may open them. The proxy sends visitors without a session
 * cookie to sign-in; the pages also check the session with Vendure (requireActiveCustomer), which
 * catches expired or revoked sessions.
 */
const MEMBERS_ONLY_PATHS = [
  "/product",
  "/collection",
  "/search",
  "/cart",
  "/checkout",
  "/order-confirmation",
];

function isUnder(path: string, prefixes: string[]): boolean {
  const pathname = path.split("?")[0];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** `path` without the locale prefix, with or without a query string. */
export function isMembersOnlyPath(path: string): boolean {
  return isUnder(path, MEMBERS_ONLY_PATHS);
}

/**
 * Members-only pages plus the customer's own account. Separate from isMembersOnlyPath because
 * sign-in explains the members-only catalogue only to visitors who came from it. Includes
 * /account/verify-email (opened from an email): Vendure confirms the change only when signed in.
 */
export function requiresSignIn(path: string): boolean {
  return isMembersOnlyPath(path) || isUnder(path, ["/account"]);
}
