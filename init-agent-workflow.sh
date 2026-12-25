#!/usr/bin/env bash
# Bash entry point for the shared Node.js 18+ initializer.
# Usage: ./init-agent-workflow.sh <app> --technologies dotnet-api,flutter-mobile -y
# Legacy positionals: <app> [target] [backend-repo] [mobile-repo] [signalr-repo]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18+ is required." >&2
  exit 1
fi
args=()
positionals=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    -t|--target|-d|--display-name|--domain|--desc|--description|--technologies|--backend-repo|--mobile-repo|--desktop-repo|--web-repo|--signalr-repo|--source-server|--source-owner|--source-project|--mcp-url)
      if [[ $# -lt 2 ]]; then echo "$1 requires a value." >&2; exit 1; fi
      args+=("$1" "$2")
      shift 2
      ;;
    -*) args+=("$1"); shift ;;
    *) positionals+=("$1"); shift ;;
  esac
done
if [[ ${#positionals[@]} -gt 5 ]]; then echo "Too many positional arguments." >&2; exit 1; fi
if [[ ${#positionals[@]} -gt 1 ]]; then args+=(--target "${positionals[1]}"); fi
if [[ ${#positionals[@]} -gt 2 ]]; then args+=(--backend-repo "${positionals[2]}"); fi
if [[ ${#positionals[@]} -gt 3 ]]; then args+=(--mobile-repo "${positionals[3]}"); fi
if [[ ${#positionals[@]} -gt 4 ]]; then args+=(--with-signalr --signalr-repo "${positionals[4]}"); fi
if [[ ${#positionals[@]} -gt 0 ]]; then args=("${positionals[0]}" "${args[@]}"); fi
exec node "$SCRIPT_DIR/bin/software-factory.js" init "${args[@]}"
