#!/usr/bin/env bash

# Reset all local JSON TODO databases used by the CLI apps.
# This is safe to run at any time; the stores will recreate the
# files on the next write.
#
# Usage:
#   ./scripts/reset-todos.sh

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Removing TODO JSON databases under: $ROOT_DIR/apps"

find "$ROOT_DIR/apps" -maxdepth 2 -type f -name 'todos*.json' -print -delete || true

echo "Done. Fresh runs will recreate the JSON files as needed."

