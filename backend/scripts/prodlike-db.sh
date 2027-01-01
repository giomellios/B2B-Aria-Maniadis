#!/usr/bin/env bash
# Build a local copy of production's database for UI work and migration rehearsals.
#
#   - structure: production's exact schema (pg_dump --schema-only), on the same Postgres major
#     version as production (docker-compose service `postgres-prodlike`, port 5433)
#   - data: catalogue only (products, variants, prices, facets, collections, assets, search index,
#     channels, tax, shipping/payment methods, roles). NO customers, orders, sessions, admins,
#     payments, history or jobs: no personal data leaves production.
#   - target: database `aria_prodlike` on localhost:5433. Dropped and re-created on every run.
#     The normal dev database (vendure-b2b on port 5432) is never touched.
#
# Production is only READ (pg_dump / SELECT). Image files stay on production.
#
# Usage (repo root, Docker running):
#   bash backend/scripts/prodlike-db.sh
#
# Needs PROD_DATABASE_URL: either exported in the shell, or a line
#   PROD_DATABASE_URL=postgresql://...neon.tech/...?sslmode=require
# in backend/apps/server/.env (git-ignored). Never put it in any other file inside the repo.
set -euo pipefail

TARGET_DB=aria_prodlike
SERVICE=postgres-prodlike
LOCAL_USER=vendure
ENV_FILE="backend/apps/server/.env"

if [ -z "${PROD_DATABASE_URL:-}" ] && [ -f "$ENV_FILE" ]; then
  PROD_DATABASE_URL=$(grep -E '^PROD_DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | sed -E "s/^['\"]//; s/['\"]\$//")
fi
if [ -z "${PROD_DATABASE_URL:-}" ]; then
  echo "PROD_DATABASE_URL not set (shell or $ENV_FILE)." >&2; exit 1
fi
export PROD_DATABASE_URL

echo "Starting local $SERVICE ..."
docker compose --profile prodlike up -d "$SERVICE" >/dev/null 2>&1
CONTAINER=$(docker compose --profile prodlike ps -q "$SERVICE" 2>/dev/null)
# On first boot the image starts a temporary server for initdb and then restarts:
# wait until it answers over TCP 3 times in a row.
ok=0
for _ in $(seq 1 60); do
  if docker exec "$CONTAINER" psql -h 127.0.0.1 -U "$LOCAL_USER" -d postgres -Atc "select 1" >/dev/null 2>&1; then
    ok=$((ok + 1)); [ "$ok" -ge 3 ] && break
  else
    ok=0
  fi
  sleep 1
done
[ "$ok" -ge 3 ] || { echo "Local $SERVICE did not start." >&2; exit 1; }

# Production and the local copy must run the same Postgres major version.
LOCAL_MAJOR=$(docker exec "$CONTAINER" psql -U "$LOCAL_USER" -d postgres -Atc "show server_version_num" | cut -c1-2)
prod_sql() {  # read-only query against production
  docker run --rm -e PROD_DATABASE_URL "postgres:$LOCAL_MAJOR" \
    sh -c 'psql "$PROD_DATABASE_URL" -X -q -At -v ON_ERROR_STOP=1 -c "set default_transaction_read_only = on" -c "$0"' "$1"
}
PROD_MAJOR=$(prod_sql "show server_version_num" | cut -c1-2)
if [ "$PROD_MAJOR" != "$LOCAL_MAJOR" ]; then
  echo "Production runs Postgres $PROD_MAJOR, local $SERVICE runs $LOCAL_MAJOR." >&2
  echo "Change the image of $SERVICE in docker-compose.yml to postgres:$PROD_MAJOR, delete the" >&2
  echo "db-prodlike-data volume, and run again." >&2
  exit 1
fi
echo "Postgres $PROD_MAJOR on both sides."

# Tables whose DATA is not copied (structure is). Customers, orders and everything personal.
EXCLUDE=(
  address administrator authentication_method api_key session user user_roles_role
  customer customer_channels_channel customer_groups_customer_group
  order order_channels_channel order_fulfillments_fulfillment order_line order_line_reference
  order_modification order_promotions_promotion payment refund fulfillment shipping_line surcharge
  stock_movement history_entry job_record job_record_buffer scheduled_task_record settings_store_entry
)
EXCLUDE_ARGS=""
for t in "${EXCLUDE[@]}"; do EXCLUDE_ARGS+=" --exclude-table-data=public.$t"; done

local_psql() { docker exec -i "$CONTAINER" psql -q -X -U "$LOCAL_USER" -v ON_ERROR_STOP=1 "$@"; }
prod_dump() {
  docker run --rm -e PROD_DATABASE_URL "postgres:$PROD_MAJOR" \
    sh -c "pg_dump \"\$PROD_DATABASE_URL\" --no-owner --no-privileges --schema=public $1"
}

echo "Re-creating local database $TARGET_DB ..."
local_psql -d postgres -c "DROP DATABASE IF EXISTS $TARGET_DB WITH (FORCE);" -c "CREATE DATABASE $TARGET_DB;"
local_psql -d "$TARGET_DB" -c "DROP SCHEMA public CASCADE;"   # the dump re-creates it

echo "Copying production schema ..."
SCHEMA_FILE="${TMPDIR:-${TEMP:-/tmp}}/aria-prodlike-schema.sql"   # kept for inspection; no data in it
prod_dump "--schema-only" > "$SCHEMA_FILE"
# Neon-only column bookkeeping (SET (pg_attver=...)) does not exist in plain Postgres: skip it.
grep -v "SET (pg_attver=" "$SCHEMA_FILE" | local_psql -d "$TARGET_DB" >/dev/null

echo "Copying catalogue data ..."
{
  echo "SET session_replication_role = replica;"   # load tables in any order (FKs checked off)
  prod_dump "--data-only $EXCLUDE_ARGS" 2>/dev/null
} | local_psql -d "$TARGET_DB" >/dev/null

echo
echo "Checking the structure matches production ..."
SHAPE="select (select count(*) from information_schema.tables where table_schema='public')
  ||' tables, '|| (select count(*) from information_schema.columns where table_schema='public')
  ||' columns, '|| (select count(*) from information_schema.table_constraints where constraint_schema='public')
  ||' constraints, '|| (select count(*) from pg_indexes where schemaname='public')
  ||' indexes, '|| (select count(*) from migrations) ||' migrations'"
PROD_SHAPE=$(prod_sql "$SHAPE")
LOCAL_SHAPE=$(local_psql -d "$TARGET_DB" -Atc "$SHAPE")
echo "  production: $PROD_SHAPE"
echo "  local:      $LOCAL_SHAPE"
if [ "$PROD_SHAPE" != "$LOCAL_SHAPE" ]; then echo "STRUCTURE DIFFERS" >&2; exit 1; fi
echo "  identical."

echo
echo "Rows in $TARGET_DB:"
local_psql -d "$TARGET_DB" -Atc "select 'products', count(*) from product union all
  select 'variants', count(*) from product_variant union all select 'assets', count(*) from asset union all
  select 'collections', count(*) from collection union all select 'facet values', count(*) from facet_value union all
  select 'search index', count(*) from search_index_item union all select 'customers (must be 0)', count(*) from customer union all
  select 'orders (must be 0)', count(*) from \"order\";"
cat <<'EOF'

Run everything against it (in backend/):
  npm run dev:prodlike
The superadmin from your .env is created on first start.
EOF
