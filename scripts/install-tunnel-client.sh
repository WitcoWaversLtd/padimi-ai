#!/usr/bin/env bash
# Install the official OpenAI tunnel-client on Intel macOS without Homebrew.
# Fail-closed verification: SHA256SUMS.txt + Sigstore provenance via gh.
# Does NOT use xattr, spctl, or Open Anyway. Downloads with curl (no quarantine).
set -euo pipefail

VERSION="${1:-v0.0.23}"
PLATFORM="darwin-amd64"
PREFIX="tunnel-client"
STEM="${PREFIX}-${VERSION}-${PLATFORM}"
BASE="https://github.com/openai/tunnel-client/releases/download/${VERSION}"
WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/tunnel-install.XXXXXX")"
trap 'rm -rf "$WORKDIR"' EXIT
DEST="${HOME}/.local/bin"
mkdir -p "$DEST"

for tool in curl unzip shasum gh; do
  command -v "$tool" >/dev/null || { echo "missing: $tool" >&2; exit 1; }
done
[ "$(uname -m)" = "x86_64" ] || { echo "expected x86_64" >&2; exit 1; }

TAG_TYPE="$(gh api "repos/openai/tunnel-client/git/ref/tags/${VERSION}" --jq '.object.type')"
TAG_SHA="$(gh api "repos/openai/tunnel-client/git/ref/tags/${VERSION}" --jq '.object.sha')"
if [ "$TAG_TYPE" = "tag" ]; then
  SOURCE_DIGEST="$(gh api "repos/openai/tunnel-client/git/tags/${TAG_SHA}" --jq '.object.sha')"
else
  SOURCE_DIGEST="$TAG_SHA"
fi
echo "release=${VERSION} source_digest=${SOURCE_DIGEST}"

cd "$WORKDIR"
for asset in "${STEM}.zip" "${STEM}.spdx.json" "${STEM}-licenses.txt" SHA256SUMS.txt "tunnel-client-${VERSION}-provenance.sigstore.json"; do
  echo "downloading ${asset}"
  curl -fL --retry 3 --max-time 300 -o "$asset" "${BASE}/${asset}"
done

for asset in "${STEM}.zip" "${STEM}.spdx.json" "${STEM}-licenses.txt"; do
  expected="$(awk -v f="$asset" '$2 ~ /(^|\/)'"$asset"'$/ { print $1 }' SHA256SUMS.txt | head -1)"
  [ -n "$expected" ] || { echo "no checksum for $asset" >&2; exit 1; }
  actual="$(shasum -a 256 "$asset" | awk '{print $1}')"
  [ "$actual" = "$expected" ] || { echo "checksum mismatch: $asset" >&2; exit 1; }
  echo "checksum OK: $asset"
done

BUNDLE="tunnel-client-${VERSION}-provenance.sigstore.json"
for asset in "${STEM}.zip" "${STEM}.spdx.json" "${STEM}-licenses.txt" SHA256SUMS.txt; do
  gh attestation verify "$asset" \
    --bundle "$BUNDLE" \
    --repo openai/tunnel-client \
    --signer-workflow openai/tunnel-client/.github/workflows/release.yml \
    --source-ref "refs/tags/${VERSION}" \
    --source-digest "$SOURCE_DIGEST" \
    --signer-digest "$SOURCE_DIGEST" \
    --predicate-type https://slsa.dev/provenance/v1 \
    --deny-self-hosted-runners >/dev/null
  echo "provenance OK: $asset"
done

unzip -q "$STEM.zip" -d extracted
BIN="$(find extracted -type f -name 'tunnel-client' -perm -u+x | head -1)"
[ -n "$BIN" ] || { echo "tunnel-client binary not found in archive" >&2; exit 1; }
file "$BIN"
install -m 755 "$BIN" "${DEST}/tunnel-client"
echo "installed: ${DEST}/tunnel-client"
"${DEST}/tunnel-client" --version
