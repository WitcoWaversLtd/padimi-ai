# Automation scripts

All scripts are in `/Users/mac/PadiMi-Bridge/scripts/`. None prints or logs secret values.

| Script | Purpose |
| --- | --- |
| `install-tunnel-client.sh [version]` | Install the official OpenAI tunnel-client for Intel macOS. Verifies SHA256 sums and Sigstore provenance; no Homebrew, no Gatekeeper bypass. |
| `set-tunnel-credentials.sh` | Read the restricted Runtime API key from a hidden interactive prompt or stdin, store it at `~/.config/tunnel-client/runtime.key` with mode `0600`. Never echoes it. |
| `setup-tunnel-profile.sh <tunnel_id>` | Generate `~/.config/tunnel-client/padimi-local.yaml`, referencing the key via `file:`; tunnel health stays loopback-only; MCP target is the bridge STDIO child. |
| `tunnel-diagnostics.sh` | Report binary, credential mode, profile, process, doctor result and local health. Values are never printed. |
| `diagnose-agents.mjs [--sandbox]` | Probe Codex App Server and OpenCode ACP initialization, with and without the bridge sandbox; prints sanitized diagnostics. |
| `debug-agent-protocol.mjs <agent> [flags]` | Protocol-level debug of one agent under the bridge sandbox; writes redacted JSONL under `logs/`. Flags: `--no-sandbox`, `--real-home`, `--full-env`, `--copy-auth`, `--allow-all-profile`, `--allow-temp-writes`, `--no-plugins`. |
| `probe-agents-live.mjs <codex|opencode> [waitMs]` | Submit one benign read-only task through the real bridge runner, approve it explicitly, and print a redacted model response. Exit 0 only on a real response. |
| `chatgpt-control.jxa.js <action> [args]` | JXA controller for the ChatGPT desktop app using System Events and CoreGraphics. Actions: `state`, `frontmost`, `open-settings`, `click`, `realclick`, `keystroke`, `paste`, `selectall`, `keycode`, `screenshot`. Requires macOS Accessibility/Automation permission. |
| `acceptance-test.mjs [--live-agents]` | Run the acceptance checks, optionally including live model probes, and write a redacted evidence file to `results/acceptance-*.json`. |

`config/tunnel.json` records the non-secret tunnel ID retrieved from the authenticated Platform Tunnels page in the ChatGPT app. `setup-tunnel-profile.sh` reads it automatically when no argument is given.

Owner-only steps: supplying the tunnel ID and Runtime API key, creating/verifying the ChatGPT custom MCP connector, and calling `decide_change`/`apply_approved_change` for any repository change. No script performs commits, pushes or deployments.
