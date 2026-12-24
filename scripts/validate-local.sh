#!/usr/bin/env bash
set -euo pipefail
umask 077
tmp=$(mktemp -d /tmp/circuit.XXXXXXXX)
cleanup() {
  pg_ctl -D "$tmp/data" -m fast -w stop >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
# Private socket only, inside the freshly created per-run directory.
initdb -D "$tmp/data" --no-sync --locale=C --encoding=UTF8 -U circuit --auth-local=trust --auth-host=reject >/dev/null
pg_ctl -D "$tmp/data" -l "$tmp/log" -o "-h '' -k $tmp -p 55039" -w start
node scripts/validate-local.mjs "$tmp"
