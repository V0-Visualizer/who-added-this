#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SPICETIFY_BIN="${SPICETIFY_BIN:-}"
if [ -z "$SPICETIFY_BIN" ]; then
    if command -v spicetify >/dev/null 2>&1; then
        SPICETIFY_BIN="$(command -v spicetify)"
    elif [ -x "${HOME}/.spicetify/spicetify" ]; then
        SPICETIFY_BIN="${HOME}/.spicetify/spicetify"
    fi
fi

if [ -z "$SPICETIFY_BIN" ]; then
    echo "Spicetify was not found. Install it first: https://spicetify.app/docs/getting-started" >&2
    echo "If it is installed elsewhere, run: SPICETIFY_BIN=/path/to/spicetify ./install.sh" >&2
    exit 1
fi

# "spicetify -c" prints the path of the config file.
EXT_DIR="$(dirname "$("$SPICETIFY_BIN" -c)")/Extensions"

mkdir -p "$EXT_DIR"
cp "$SCRIPT_DIR/who-added-this.js" "$EXT_DIR/who-added-this.js"

"$SPICETIFY_BIN" config extensions who-added-this.js
"$SPICETIFY_BIN" apply

echo "Who Added This?! is installed."
