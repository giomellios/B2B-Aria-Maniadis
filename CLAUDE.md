# CLAUDE.md — ARIA B2B shop (Vendure + Next.js)

B2B wholesale shop for **ARIA Bags & Hats** (Greek client, Maniadis catalogue). Customers register
with company + VAT number and can log in **only after an admin approves them**. The Shop API and
the storefront catalogue are **members-only** (signed-in customers only).

## Where to read more (load only what the task needs)

| Task touches… | Read |
|---|---|
| `src/plugins/`, `vendure-config.ts`, custom fields, GraphQL, migrations, admin Dashboard | **`vendure-plugin-dev` skill** — load it first; `references/conventions.md` has the full rules + Definition of done |
| What a plugin does, its invariants, legacy patches, upgrade history | `docs/architecture.md` |
| Catalogue photos → variant images | `catalogue-image-import` skill |

## Layout

Monorepo. **Vendure paths (`src/…`, `vite.config.mts`, `tsconfig*.json`) are relative to
`backend/apps/server/`.** `npm install` only from `backend/` (workspaces root).

```
docker-compose.yml          local Postgres 15 (+ Meilisearch, unused)
docs/architecture.md        plugin catalogue, invariants, deviations
backend/                    npm workspaces root (patches/, scripts/postinstall.js, lingui.config.js)
  apps/server/              Vendure 3.7.4: server + worker + React Dashboard (/dashboard)
  apps/storefront/          Next.js 16 / React 19, gql.tada, Tailwind 4, Radix/shadcn — Vercel
```

## Stack

- **Vendure 3.7.4**, all `@vendure/*` pinned exactly and upgraded together. PostgreSQL. Node 20.
- **npm only** (never pnpm/yarn/bun).
- Admin: React Dashboard only (no legacy Angular Admin UI), Greek (`el`) included.
- Storefront: `apps/storefront/src/` → `app/[locale]` (routes), `features/` (account, auth, cart,
  catalog, checkout, home), `design-system/` (shared UI), `lib/` (api, queries, config, i18n).
- Dev: `APP_ENV=dev` uses `synchronize: true`; outside dev, migrations run on start.

## How Vendure works here (always keep in mind)

- **Vendure = NestJS + TypeORM + GraphQL.** Everything custom is a **plugin** (`@VendurePlugin`).
- **Two processes, one codebase**: the **server** (APIs) and the **worker** (job queue — CSV import
  runs there). Plugin lifecycle hooks run in **both**; guard with `ProcessContext` when something
  must run once.
- **Two GraphQL APIs**: **Admin API** (`/admin-api`, used by the Dashboard) and **Shop API**
  (`/shop-api`, used by the storefront), extended separately. Admin-only data must never leak
  into the Shop API.
- **The Dashboard is compiled by Vite inside this project** from `@vendure/dashboard` plus each
  plugin's `dashboard/index.tsx`, and its types in `src/gql/` are generated from the live Admin
  API. The package is closed; we extend it, never edit it.
- **The docs describe the latest Vendure, not necessarily 3.7.4.** The installed code in
  `node_modules` is the source of truth. Check the skill's `version-notes.md` before using an API.

## Commands

`(backend)` = in `backend/`, `(server)` = in `backend/apps/server/`.

| Task | Command |
|---|---|
| Local DB | `docker compose up -d` (repo root) |
| Install | `npm install` (backend) — postinstall applies `patches/` + copies Greek translations |
| Dev: everything / Vendure only / storefront only | `npm run dev` / `npm run dev:server` / `npm run dev:storefront` (backend) |
| Local copy of production (prod schema + catalogue, no customers/orders; Postgres 17 on :5433) | build/refresh: `npm run db:prodlike` (backend; needs `PROD_DATABASE_URL` in the server `.env`, reads prod only) · run: `npm run dev:prodlike` (backend; photos load from production). Use it for UI work and migration rehearsals. |
| URLs | Dashboard http://localhost:3000/dashboard · storefront http://localhost:3001 |
| Type-check server | `npx tsc --noEmit` (server) |
| Build server + Dashboard | `npm run build:server` (backend) |
| Type-check storefront | `npm run check-types -w storefront` (backend) |
| Regenerate storefront Shop schema | `npm run schema:shop -w storefront` (backend) |
| Lint / format | `npm run lint`, `npm run format:check` (backend) |
| Migrations | `npx vendure migrate -g <name>` / `-r` (server) — see skill before generating |

Never run an interactive CLI prompt: pass every flag and `< /dev/null`.

## Rules (non-negotiable)

1. **Never edit** `node_modules/`, `dist/`, or `src/gql/` (generated). Never patch `@vendure/*`;
   extend via plugins, strategies, custom fields, `defineDashboardExtension`. The two existing
   exceptions (Dashboard patch, Greek postinstall) are legacy — don't add more.
2. **All server code lives in a plugin** under `src/plugins/<feature>/`, registered in
   `vendure-config.ts`, one plugin per business capability. Scaffold with `npx vendure add …`
   (non-interactive flags) and reuse an existing plugin when the feature belongs there.
3. **Every schema change needs a reviewed migration.** Never `synchronize: true` against a shared
   or production DB.
4. **Resolvers**: `@Allow(...)` on every method, `@Transaction()` on every mutation. New features
   get custom permissions registered in `authOptions.customPermissions`.
5. **`RequestContext` everywhere**: services take `ctx` first, use
   `this.connection.getRepository(ctx, Entity)` (never an injected raw repository), and pass `ctx`
   to every Vendure service call.
6. **Channel isolation**: customer/tenant data is `ChannelAware` and read channel-scoped.
   "Customer A sees customer B's data" is a severity-1 bug.
7. **No `process.env` inside plugins** (read env in `vendure-config.ts`, pass via `.init({...})`).
   **No `RequestContext` in job data** (`ctx.serialize()` / `RequestContext.deserialize()`).
8. **Dashboard code** (`src/plugins/**/dashboard/`) imports UI, hooks, forms, `z` from
   `@vendure/dashboard` and `graphql` from `@/gql` — never Radix/Base UI/TanStack/react-hook-form
   directly; Base UI `render` prop, not `asChild`. No legacy Angular Admin UI APIs. Restart Vite
   after adding a new dashboard file. (The storefront is separate and does use Radix/shadcn.)
9. **Money is integer minor units** (cents). Never floats.
10. **Greek first-class**: admin labels, custom fields, permissions get `en` + `el`.
11. **Storefront impact**: when a Shop API type changes, update the storefront's gql.tada queries
   and run its type-check. Storefront catalogue queries must send the customer's token
   (members-only — see `docs/architecture.md`).
12. **Customer approval**: never re-enable email verification, never make `approved` writable
   through the API.
13. **Secrets** live in `.env` / `.env.local` (git-ignored). Never print, copy or commit them.

## Git workflow

- **Never commit to or push `main` directly.** Every change goes: feature branch → PR into `main`
  → CI green + review by the other developer → merge. Merging to `main` auto-deploys to
  production (Render backend, Vercel storefront) and runs pending migrations there.
- Branch names: `feature/<short-name>`, `fix/<short-name>`, `chore/<short-name>`.
- Check storefront changes on the PR's Vercel preview before merging.
- Rehearse every migration on the local production copy (`npm run db:prodlike`, then run the
  migration against `aria_prodlike`) before the PR is merged.
- The `staging` branch is parked until a staging environment exists (planned with the VPS move).
  Don't target it.

## Ask before

Deleting data or migrations · reverting migrations · changing auth/session settings · changing
money/tax/price strategies · upgrading `@vendure/*` · any write to the production database or
production assets that isn't an already-approved kind of change.

## Done means

**Test everything you build — type-checks are not enough.** Run the change in the real app and
see it work: call the API for backend changes, open the page (Playwright screenshot) for Dashboard
and storefront changes, and add/update an e2e test for non-trivial backend logic. Report what you
tested and how; if something couldn't be tested, say so explicitly.

- Server: `npx tsc --noEmit` passes; Dashboard changes: `npx vite build` passes.
- Storefront changes: `npm run check-types -w storefront` passes.
- Schema changes: migration generated and reviewed.
- Summary to the user: files changed, migration name, new permissions to assign, manual steps
  (restart Vite after new dashboard files, run migration on prod, …).
