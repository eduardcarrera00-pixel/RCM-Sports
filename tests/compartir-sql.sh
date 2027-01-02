#!/usr/bin/env bash
# La dirección reservada de una nota, en un PostgreSQL local (sin tocar Supabase).
# Uso: PARTIES_PG="host=127.0.0.1 port=55432 user=postgres" bash tests/compartir-sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CONN="${PARTIES_PG:-host=127.0.0.1 port=55432 user=postgres}"
DB="cam_compartir_test_$$"
psql "$CONN dbname=postgres" -qAt -c "create database $DB" >/dev/null
trap 'psql "$CONN dbname=postgres" -qAt -c "drop database $DB" >/dev/null 2>&1 || true' EXIT
for f in tests/fixtures/compartir-stub.sql supabase/migrations/20270102150000_cam_compartir_notas.sql tests/compartir.sql; do
  PGOPTIONS='-c client_min_messages=warning' psql "$CONN dbname=$DB" -qAt -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
echo "compartir-sql: todo OK"
