#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"

if command -v generate-schema-doc >/dev/null 2>&1; then
  JSFH_BIN="generate-schema-doc"
elif [[ -x "$ROOT_DIR/.venv/bin/generate-schema-doc" ]]; then
  JSFH_BIN="$ROOT_DIR/.venv/bin/generate-schema-doc"
else
  echo "Error: generate-schema-doc not found. Install it with: pip install json-schema-for-humans" >&2
  exit 1
fi

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR/schemas/v0.2" "$DIST_DIR/docs/v0.2"

# Copy landing page and CNAME
cp "$ROOT_DIR/site/index.html" "$DIST_DIR/index.html"
cp "$ROOT_DIR/site/CNAME" "$DIST_DIR/CNAME"

# Copy raw versioned schema
cp "$ROOT_DIR/schemas/v0.2/script.schema.json" "$DIST_DIR/schemas/v0.2/script.schema.json"

# Generate human-readable HTML schema documentation
"$JSFH_BIN" \
  --config-file "$ROOT_DIR/jsfh-config.yaml" \
  "$ROOT_DIR/schemas/v0.2/script.schema.json" \
  "$DIST_DIR/docs/v0.2/index.html"

# Apply Editorial Parlor theme overrides to json-schema-for-humans output
cat "$ROOT_DIR/site/parlorspec-docs.css" >> "$DIST_DIR/docs/v0.2/schema_doc.css"

# Inject compact Editorial Parlor navigation bar into generated schema docs
python3 - "$DIST_DIR/docs/v0.2/index.html" <<'PY'
import sys
from pathlib import Path

html_path = Path(sys.argv[1])
html = html_path.read_text(encoding="utf-8")

topbar = """<nav class="ps-topbar">
  <a class="ps-brand" href="../../">
    <span class="ps-brand-name">ParlorSpec</span>
    <span class="ps-version-pill">v0.2</span>
  </a>
  <div class="ps-nav">
    <a href="../../">Overview</a>
    <a href="../../schemas/v0.2/script.schema.json">Raw Schema (JSON)</a>
    <a href="https://github.com/jimatap/parlorspec/blob/main/SPEC.md">SPEC.md</a>
    <a href="https://github.com/jimatap/parlorspec">GitHub</a>
  </div>
</nav>"""

marker = '<body onload="anchorOnLoad();" id="root">'
if marker in html:
    html = html.replace(marker, marker + "\n" + topbar, 1)
    html_path.write_text(html, encoding="utf-8")
PY

echo "Static site built in $DIST_DIR"
