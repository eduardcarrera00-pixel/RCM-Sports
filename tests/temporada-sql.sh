#!/usr/bin/env bash
# La Temporada y los puntos nuevos en un PostgreSQL local (sin tocar Supabase).
# Uso: PARTIES_PG="host=127.0.0.1 port=55432 user=postgres" bash tests/temporada-sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CONN="${PARTIES_PG:-host=127.0.0.1 port=55432 user=postgres}"
DB="cam_temporada_test_$$"
psql "$CONN dbname=postgres" -qAt -c "create database $DB" >/dev/null
trap 'psql "$CONN dbname=postgres" -qAt -c "drop database $DB" >/dev/null 2>&1 || true' EXIT
for f in tests/fixtures/parties-stub.sql tests/fixtures/playoffs-stub.sql tests/fixtures/temporada-stub.sql tests/fixtures/temporada-funciones.sql tests/fixtures/temporada-triggers.sql supabase/migrations/20270101011954_cam_temporada.sql tests/temporada.sql; do
  PGOPTIONS='-c client_min_messages=warning' psql "$CONN dbname=$DB" -qAt -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
echo "temporada-sql: todo OK"
