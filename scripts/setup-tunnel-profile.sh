#!/usr/bin/env bash
# Generate the tunnel-client profile for the Padi Mi bridge.
# The bridge stays on loopback; the tunnel client launches its STDIO MCP child.
# The API key is referenced by file, never embedded.
# Usage: bash scripts/setup-tunnel-profile.sh tunnel_xxxxxxxx
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TUNNEL_ID="${1:-}"
if [ -z "$TUNNEL_ID" ] && [ -f "${ROOT}/config/tunnel.json" ]; then
  TUNNEL_ID="$(node -e 'process.stdout.write(require(process.argv[1]).tunnelId)' "${ROOT}/config/tunnel.json")"
fi
if [[ ! "$TUNNEL_ID" =~ ^tunnel_[A-Za-z0-9]{16,}$ ]]; then
  echo "usage: $0 tunnel_<id>" >&2
  exit 1
fi
SECRET_FILE="${HOME}/.config/tunnel-client/runtime.key"
if [ ! -f "$SECRET_FILE" ]; then
  echo "missing runtime key: run scripts/set-tunnel-credentials.sh first" >&2
  exit 1
fi
MODE="$(stat -f '%Lp' "$SECRET_FILE")"
[ "$MODE" = "600" ] || { echo "runtime key mode must be 600 (got $MODE)" >&2; exit 1; }

PROFILE_DIR="${HOME}/.config/tunnel-client"
PROFILE_FILE="${PROFILE_DIR}/padimi-local.yaml"
mkdir -p "$PROFILE_DIR"
chmod 700 "$PROFILE_DIR"
umask 077
cat > "$PROFILE_FILE" <<YAML
config_version: 1
control_plane:
  base_url: "https://api.openai.com"
  tunnel_id: "${TUNNEL_ID}"
  api_key: "file:${SECRET_FILE}"
health:
  listen_addr: "127.0.0.1:8080"
  url_file: "${ROOT}/logs/tunnel-client-health.url"
admin_ui:
  open_browser: false
log:
  level: info
  format: json
  file: "${ROOT}/logs/tunnel-client.log"
mcp:
  stdio_send_initialized_notification: true
  commands:
    - channel: main
      command: "/usr/local/bin/node /Users/mac/PadiMi-Bridge/bridge/main.mjs"
YAML
chmod 600 "$PROFILE_FILE"
echo "profile written: ${PROFILE_FILE}"
echo "tunnel id: ${TUNNEL_ID}"
echo "mcp child: /usr/local/bin/node /Users/mac/PadiMi-Bridge/bridge/main.mjs (STDIO, loopback-only health)"
