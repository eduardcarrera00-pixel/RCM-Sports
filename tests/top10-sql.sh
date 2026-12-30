#!/usr/bin/env bash
# El top 10 de la gente y de su grupo, en un PostgreSQL local (sin tocar Supabase).
# Uso: PARTIES_PG="host=127.0.0.1 port=55432 user=postgres" bash tests/top10-sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CONN="${PARTIES_PG:-host=127.0.0.1 port=55432 user=postgres}"
DB="cam_top10_test_$$"
psql "$CONN dbname=postgres" -qAt -c "create database $DB" >/dev/null
trap 'psql "$CONN dbname=postgres" -qAt -c "drop database $DB" >/dev/null 2>&1 || true' EXIT
M=supabase/migrations
for f in tests/fixtures/parties-stub.sql $M/20261101230000_cam_parties_tables.sql $M/20261101230100_cam_parties_functions.sql $M/20261103180000_cam_parties_quiniela.sql \
  $M/20261103180100_cam_profile_overview.sql $M/20261223193000_cam_party_takes.sql tests/fixtures/top10-stub.sql $M/20261230000732_cam_top10_gente.sql tests/top10.sql; do
  PGOPTIONS='-c client_min_messages=warning' psql "$CONN dbname=$DB" -qAt -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
echo "top10-sql: todo OK"
