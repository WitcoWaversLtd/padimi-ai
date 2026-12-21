#!/usr/bin/env bash
# Report tunnel-client installation/config/health state without printing secrets.
set -uo pipefail
export PATH="${HOME}/.local/bin:${PATH}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROFILE_FILE="${HOME}/.config/tunnel-client/padimi-local.yaml"
SECRET_FILE="${HOME}/.config/tunnel-client/runtime.key"

echo "=== binary ==="
if command -v tunnel-client >/dev/null; then
  tunnel-client --version
else
  echo "NOT INSTALLED"
fi
echo "=== credentials (value never printed) ==="
if [ -f "$SECRET_FILE" ]; then
  echo "runtime key: present, mode=$(stat -f '%Lp' "$SECRET_FILE")"
else
  echo "runtime key: MISSING"
fi
echo "=== profile ==="
if [ -f "$PROFILE_FILE" ]; then
  echo "profile: present, mode=$(stat -f '%Lp' "$PROFILE_FILE")"
  grep -E 'tunnel_id:|api_key:|listen_addr:|command:' "$PROFILE_FILE" | sed -E 's#api_key: .*#api_key: file:<redacted>#'
else
  echo "profile: MISSING"
fi
echo "=== process ==="
pgrep -fl 'tunnel-client (run|--config)' || echo "not running"
echo "=== doctor ==="
if [ -f "$PROFILE_FILE" ] && [ -f "$SECRET_FILE" ]; then
  tunnel-client doctor --profile-file "$PROFILE_FILE" --explain 2>&1 | tail -40
else
  echo "skipped: credentials/profile not configured"
fi
echo "=== local health ==="
if [ -f "${ROOT}/logs/tunnel-client-health.url" ]; then
  URL="$(cat "${ROOT}/logs/tunnel-client-health.url")"
  echo "health url: ${URL}"
  curl -fsS --max-time 5 "${URL}/healthz" 2>&1 | head -20 || echo "health unreachable"
  curl -fsS --max-time 5 "${URL}/readyz" 2>&1 | head -20 || echo "readiness unreachable"
else
  echo "no health url file"
fi
