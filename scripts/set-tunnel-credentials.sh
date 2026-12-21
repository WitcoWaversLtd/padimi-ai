#!/usr/bin/env bash
# Read the restricted Runtime API key silently from stdin and store it locally
# with 0600 permissions. The key is never echoed, logged, or placed in a profile.
# Usage:  printf '%s' "$KEY" | bash scripts/set-tunnel-credentials.sh
#     or: bash scripts/set-tunnel-credentials.sh   (interactive hidden prompt)
set -euo pipefail

SECRET_DIR="${HOME}/.config/tunnel-client"
SECRET_FILE="${SECRET_DIR}/runtime.key"
mkdir -p "$SECRET_DIR"
chmod 700 "$SECRET_DIR"
umask 077

if [ -t 0 ]; then
  printf 'Runtime API key (input hidden): ' >&2
  read -rs key
  printf '\n' >&2
else
  key="$(cat)"
fi
key="$(printf '%s' "$key" | tr -d '\r\n')"

case "$key" in
  sk-*) [ "${#key}" -ge 20 ] || { echo "key too short" >&2; exit 1; } ;;
  *) echo "unexpected key format (expected sk-...)" >&2; exit 1 ;;
esac

printf '%s\n' "$key" > "$SECRET_FILE"
chmod 600 "$SECRET_FILE"
unset key
echo "stored runtime key at ${SECRET_FILE} mode=$(stat -f '%Lp' "$SECRET_FILE")" >&2
echo "key value redacted (not printed)"
