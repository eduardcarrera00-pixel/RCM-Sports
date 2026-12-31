#!/usr/bin/env bash
# ¿Quiénes llegan a los playoffs? en un PostgreSQL local (sin tocar Supabase ni ESPN).
# Uso: PARTIES_PG="host=127.0.0.1 port=55432 user=postgres" bash tests/clasificados-sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CONN="${PARTIES_PG:-host=127.0.0.1 port=55432 user=postgres}"
DB="cam_clasificados_test_$$"
psql "$CONN dbname=postgres" -qAt -c "create database $DB" >/dev/null
trap 'psql "$CONN dbname=postgres" -qAt -c "drop database $DB" >/dev/null 2>&1 || true' EXIT
M=supabase/migrations
for f in tests/fixtures/parties-stub.sql tests/fixtures/clasificados-stub.sql $M/20261113040000_cam_sport_tables.sql $M/20261231160230_cam_clasificados.sql tests/clasificados.sql; do
  PGOPTIONS='-c client_min_messages=warning' psql "$CONN dbname=$DB" -qAt -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
echo "clasificados-sql: todo OK"
