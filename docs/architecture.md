# Architecture & plugin reference

Detail moved out of `CLAUDE.md` so it isn't loaded into every Claude session. Read the section
for the area you are changing. All `src/…` paths are relative to `backend/apps/server/`.

## Project facts (detail)

| Fact | Value |
|---|---|
| Vendure | **3.7.4** — `@vendure/core`, `dashboard`, `cli`, `email-plugin`, `asset-server-plugin`, `graphiql-plugin`, all pinned exactly. `typeorm` is pinned in `backend/package.json` (root) so npm hoists a single copy — keep it equal to the version `@vendure/core` uses. Dashboard runs on Vite 7 / Base UI. |
| Database | PostgreSQL (`pg`), `docker-compose.yml` locally. Env: `DB_HOST/PORT/NAME/USERNAME/PASSWORD/SCHEMA`. |
| Node | Server Docker image uses `node:20`. |
| Admin UI | React Dashboard only (no legacy `AdminUiPlugin`), served by `DashboardPlugin` at `/dashboard`. Vite `api: { host: 'auto', port: 'auto' }`. UI languages include Greek (`el`). |
| Channels | Single default channel (as far as the code shows). |
| Assets | Local `static/assets` in dev; Cloudflare R2 via S3 (`configureS3AssetStorage`) outside dev — needs `S3_*` env vars. |
| Search | `DefaultSearchPlugin` with custom `B2BPostgresSearchStrategy` (partial SKUs, accents and look-alike Greek letters ignored). |
| Auth | `requireVerification: true`, bearer + cookie tokens, superadmin from `SUPERADMIN_USERNAME/PASSWORD`. Shop login uses `ApprovalAwareNativeAuthenticationStrategy`; the "verify your email" email is disabled. |
| Customer custom fields | `vatNumber`, `company` (in `vendure-config.ts`, editable by the customer in the storefront profile — intentional) and `approved` (readonly, admin-only, from customer-approval). |
| Payments / shipping | `checkout-options`: **bank deposit** (`bank-transfer`) and **cash on delivery** (`cash-on-delivery`), both offline handlers that leave the payment *Authorized* (admin settles it in the Dashboard); shipping **ΕΛΤΑ / SPEEDEX / Μεταφορική**. `dummyPaymentHandler` still registered, its method disabled. |
| Email | Dev: files + `/mailbox`. Elsewhere: SMTP when `SMTP_HOST` is set, otherwise none. Links and the logo use `STOREFRONT_URL`. Password reset and email change are Greek or English, by the language of the page (`account-email-handlers.ts`). Env vars: typed in `src/environment.d.ts`, listed in `.env.example`. |
| Migrations | `src/migrations/`. Dev (`APP_ENV=dev`) uses `synchronize: true` and runs no migrations; outside dev `src/index.ts` runs `runMigrations` before bootstrap. `1790605810464-vendure-3-7-3-upgrade.ts` = 3.5.3→3.7.3 upgrade; the first migration uses `IF NOT EXISTS` so it's safe on DBs created by `synchronize`. |

## Custom plugins (`src/plugins/`)

| Plugin | What it does |
|---|---|
| `csv-import` | Upload → job queue on the **worker** → creates/updates products. Permission `ImportProductsFromCsv`; Admin API `startCsvProductImport` / `csvProductImportJob`. |
| `customer-approval` | `Customer.approved` flag, `approveCustomer` / `revokeCustomerApproval` mutations, login gate, Dashboard button + bulk action. Emails the customer (Greek, `customer-approved` template) when approved, not when revoked. |
| `members-only` | Global interceptor: the **Shop API answers signed-in users only**, except `PUBLIC_SHOP_OPERATIONS` (sign-in, registration, password reset, `activeChannel`, `availableCountries`). |
| `greek-translations` | Dashboard `el.po` + branded login page. |
| `root-redirect` | `GET /` → 302 `/dashboard/`. Nothing else. |
| `translation-sync` | Fills missing product/variant translations for all channel languages. |
| `category-filters` | Extra Collection filter (`product-name-collection-filter.ts`) for auto-filling categories. Dashboard: Catalog › Collections › Filters. |
| `product-image-filter` | Exposes `Product.featuredAssetId` / `ProductVariant.featuredAssetId` in the Admin API so product/variant lists can sort by image (DESC = without image first) and filter `isNull`. Dashboard column "Εικόνα" (✓ / "Χωρίς εικόνα"). |
| `order-notifications` | Dashboard bell alert "Νέα παραγγελία" for placed orders no admin has seen. Internal `Order.adminSeenAt`; Admin API `unseenOrders` / `markOrdersSeen` (ReadOrder). Opening an order marks it seen. |
| `checkout-options` | Payment handlers (above). `ShippingMethod.requiresCarrierDetails` + `Order.carrierDetails` — "Μεταφορική" asks for the customer's transport company, enforced by an `OrderProcess` on → ArrangingPayment. `CheckoutOptionsSeedService` creates methods on first start. `netFlatRateShippingCalculator`: delivery price without VAT, taxed at the rate of the order's products. Tracking: admin-only `Order.trackingNumber` + `ShippingMethod.trackingUrl` (`{code}` = number), exposed read-only as Shop API `Order.tracking`. Bank details: translated `PaymentMethod.paymentInstructions`, written in the Dashboard, exposed as Shop API `PaymentMethodQuote.paymentInstructions` and `Order.paymentInstructions` (null once the payment is settled). |
| `facet-comments` | FacetValue custom fields `commentEnabled` / `commentRequired` / `commentLabel` / `commentPlaceholder`. Variants tagged with such a value (directly or via product) ask the customer for a comment, stored in `OrderLine.customFields.comment`. An `OrderInterceptor` refuses Shop API lines missing a required comment. Dashboard block "Σχόλια πελάτη" on order detail. |
| `search/` | `b2b-search-strategy.ts` (partial SKUs + price filters), `search-text.ts` (normalises the term and the searched columns the same way: case, accents, final ς; for SKUs also Greek letters that look Latin, so a Greek `Α1034` finds `A1034`; tests: `npm test -w server`) and `b2b-search.plugin.ts` (`B2BSearchPlugin`, only extends Shop API `SearchInput` with `priceRange` and `priceRangeWithTax`). The storefront shows net prices, so it filters with `priceRange` (net). Quick order repeats the look-alike mapping in `features/cart/utils/product-code.ts`. |

## Plugin invariants & traps

- **Customer approval**: `approved === true` ⇔ admin approved. Approve also sets `user.verified = true`;
  revoke sets it back to `false` and deletes the customer's sessions, so pending customers get
  `NotVerifiedError` at login (storefront shows "wait for admin verification"). Never re-enable the
  `emailVerificationHandler`, never make `approved` writable through the API. Unapproved customers
  cannot complete a password reset.
- **New-order email** (`order-notifications`, Greek, `new-order` template): sent to `ORDER_NOTIFICATION_EMAIL` once per
  placed order, not again on settlement. Unset = no email. The Dashboard link uses `PUBLIC_SERVER_URL`, else Render's URL.
- **CSV import** runs on the worker: dev starts it via `npm run dev:server`; in production the worker
  must be deployed too, or imports stay PENDING. New products use the shared option groups
  `color` / `characteristic`; products imported before Sept 2026 keep per-product `color-<code>`
  groups (still recognised). SKU format `<code>-<color>-<characteristic>` — changing it breaks
  re-import matching. The import tags every variant with shared facets `color` / `characteristic`
  (storefront filters); re-importing back-fills them, hand-assigned facet values are kept.
  Products also get a `destination` value read from their name (`csv-import/destinations.ts`). An
  existing value is reused by code or by name, whoever created it; the codes of new values must
  match `ISLAND_RUNS` in the storefront's `features/home/data/catalogue.ts`.
- **Members-only catalogue**: anonymous Shop API calls get `FORBIDDEN` for everything not in
  `PUBLIC_SHOP_OPERATIONS`. Every storefront catalogue query must send the customer's token —
  `"use cache"` loaders take it as an argument (`getAuthToken()`), uncached ones use
  `useAuthToken: true` — and page-shell data (navbar/footer categories, cart badge, home counts)
  returns empty when signed out. Recognise that with `isForbiddenError()` (`lib/api/client.ts`),
  never `instanceof`: in production an error thrown inside `"use cache"` reaches the caller with
  only its `digest`. Catalogue and account pages are listed in
  `apps/storefront/src/lib/config/members-only.ts` (proxy redirect) and call
  `requireActiveCustomer()`. Only add to `PUBLIC_SHOP_OPERATIONS` if signed-out visitors truly need
  it and it exposes no product data.
- **Checkout seed**: methods matched by code, never updated. On the first boot that creates them it
  also removes every other shipping method and disables every other payment method — a one-time
  cleanup; don't make it run on every boot. Shipping prices start at 0; the admin sets real rates.
- **Order confirmation email**: `orderConfirmationEmailHandler` (checkout-options) replaces Vendure's
  handler, which waits for the payment to be settled. Ours sends it when the order is placed, with the
  payment instructions, and not again on settlement.
- **Addresses**: name, street, city, postcode, country and phone are required in the address book and in
  checkout. The rules live in the storefront's `lib/utils/address.ts` and are checked again in the server
  actions; the Shop API itself still accepts incomplete addresses.
- **Tracking links**: ΕΛΤΑ / SPEEDEX have no shipment deep link, so `trackingUrl` defaults are the
  carriers' search pages (storefront shows the number with a copy button). Put `{code}` in a method's
  tracking page in the Dashboard if a direct link becomes available.
- **Dashboard alerts** start checking 5 s after load, then every `recheckInterval`; a failed check
  (e.g. before sign-in) returns null, so the bell may need up to a minute.
- **Storefront checkout** moves an order stuck in `ArrangingPayment` back to `AddingItems` before
  changing it (a failed payment attempt would otherwise block address/delivery changes and retries).
- `README.md` mentions Meilisearch, but Vendure uses the Postgres search strategy.

## Legacy deviations (don't copy these patterns)

- **`backend/patches/@vendure+dashboard+3.7.4.patch`** (patch-package) removes the "Explore Platform &
  Cloud" link from the Dashboard user menu (`nav-user.tsx`). Tied to the exact version — **will fail
  on the next upgrade**. Regenerate: edit the file in `node_modules`, then
  `npx patch-package @vendure/dashboard` (restore the pristine `lingui.config.js` and remove
  `src/i18n/locales/el.po` from the package first, or the Greek setup files end up in the patch).
- **`scripts/setup-greek-translations.js`** copies `backend/lingui.config.js` and
  `src/plugins/greek-translations/dashboard/el.po` into `node_modules/@vendure/dashboard` on every
  install. A plugin cannot add a new Dashboard UI language, so this is still needed.
  `backend/lingui.config.js` = 3.7.4 upstream config + `'el'` — re-sync on every Dashboard upgrade.
  Strings added after 3.5.3 show in English until added to `el.po`.
- **`search/b2b-search-strategy.ts`** subclasses Vendure's **internal** `PostgresSearchStrategy` via
  `require('@vendure/core/dist/...')` and re-implements the private `applyTermAndFilters` (mirrors
  3.7.4 + partial SKUs, normalised text, price filters). On every upgrade, diff it against the new
  core file and re-test that searching "1034" finds SKU "A1034…", "καπέλο" finds "ΚΑΠΕΛΟ" and a
  price range works.

## Upgrade history

- **3.7.3 → 3.7.4** (Nov 2026): fixes the dev Dashboard going blank after the login form flashes
  (Vendure #5451/#5459, triggered by `@tanstack/react-router` 1.170.x) and two security issues
  (API-key permissions, stock overselling). No schema change; Dashboard patch renamed (file
  unchanged), `lingui.config.js` and `nav-user.tsx` identical upstream, search strategy unaffected.
- **3.5.3 → 3.7.3** (Sept 2026, branch `chore/vendure-3.7.3-upgrade`): packages bumped, Radix→Base UI
  codemod on `src/plugins/`, Dashboard patch regenerated, Greek lingui config re-synced, search
  strategy updated, upgrade migration generated and tested against a copy of a 3.5.3 schema.
- Next upgrade: follow the runbook in `.claude/skills/vendure-plugin-dev/references/version-notes.md`
  and the legacy deviations above.
