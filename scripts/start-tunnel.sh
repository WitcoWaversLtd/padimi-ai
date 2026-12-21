#!/usr/bin/env bash
# Start the Padi Mi tunnel-client runtime in the background and wait for readiness.
# Uses the existing 0600 key file and loopback-only health listener. No secrets printed.
set -euo pipefail
export PATH="${HOME}/.local/bin:${PATH}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROFILE="${HOME}/.config/tunnel-client/padimi-local.yaml"
KEY="${HOME}/.config/tunnel-client/runtime.key"
PID_FILE="${ROOT}/logs/tunnel-client.pid"
OUT="${ROOT}/logs/tunnel-client.stdout.log"

[ -f "$PROFILE" ] || { echo "missing profile" >&2; exit 1; }
[ -f "$KEY" ] || { echo "missing runtime key" >&2; exit 1; }
[ "$(stat -f '%Lp' "$KEY")" = "600" ] || { echo "runtime key must be 0600" >&2; exit 1; }

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "already running pid=$(cat "$PID_FILE")"
else
  : > "$OUT"
  chmod 600 "$OUT"
  tunnel-client run --profile-file "$PROFILE" >>"$OUT" 2>&1 &
  echo $! > "$PID_FILE"
  chmod 600 "$PID_FILE"
  echo "started pid=$(cat "$PID_FILE")"
fi

URL_FILE="${ROOT}/logs/tunnel-client-health.url"
for i in $(seq 1 40); do
  if [ -f "$URL_FILE" ]; then
    URL="$(cat "$URL_FILE")"
    if curl -fsS --max-time 2 "${URL}/readyz" >/dev/null 2>&1; then
      echo "ready: ${URL}"
      curl -fsS --max-time 3 "${URL}/healthz" | head -c 600
      echo
      exit 0
    fi
  fi
  sleep 1
done
echo "not ready after 40s; log tail:" >&2
tail -20 "$OUT" >&2
exit 1
