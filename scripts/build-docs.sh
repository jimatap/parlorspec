#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
VERSIONS=("v0.2" "v0.3")

if command -v generate-schema-doc >/dev/null 2>&1; then
  JSFH_BIN="generate-schema-doc"
elif [[ -x "$ROOT_DIR/.venv/bin/generate-schema-doc" ]]; then
  JSFH_BIN="$ROOT_DIR/.venv/bin/generate-schema-doc"
else
  echo "Error: generate-schema-doc not found. Install it with: pip install json-schema-for-humans" >&2
  exit 1
fi

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

# Copy landing page and CNAME
cp "$ROOT_DIR/site/index.html" "$DIST_DIR/index.html"
cp "$ROOT_DIR/site/CNAME" "$DIST_DIR/CNAME"

for VERSION in "${VERSIONS[@]}"; do
  mkdir -p "$DIST_DIR/schemas/$VERSION" "$DIST_DIR/docs/$VERSION"

  # Copy raw versioned schema
  cp "$ROOT_DIR/schemas/$VERSION/script.schema.json" "$DIST_DIR/schemas/$VERSION/script.schema.json"

  # Generate human-readable HTML schema documentation
  "$JSFH_BIN" \
    --config-file "$ROOT_DIR/jsfh-config.yaml" \
    "$ROOT_DIR/schemas/$VERSION/script.schema.json" \
    "$DIST_DIR/docs/$VERSION/index.html"

  # Apply Editorial Parlor theme overrides to json-schema-for-humans output
  cat "$ROOT_DIR/site/parlorspec-docs.css" >> "$DIST_DIR/docs/$VERSION/schema_doc.css"

  # Inject compact Editorial Parlor navigation bar into generated schema docs
  python3 - "$DIST_DIR/docs/$VERSION/index.html" "$VERSION" <<'PY'
import sys
from pathlib import Path

html_path = Path(sys.argv[1])
version = sys.argv[2]
other_version = "v0.2" if version == "v0.3" else "v0.3"
other_label = "v0.2 (Archived)" if other_version == "v0.2" else "v0.3 (Latest)"
html = html_path.read_text(encoding="utf-8")

topbar = f"""<nav class="ps-topbar">
  <a class="ps-brand" href="../../">
    <span class="ps-brand-name">ParlorSpec</span>
    <span class="ps-version-pill">{version}</span>
  </a>
  <div class="ps-nav">
    <a href="../../">Overview</a>
    <a href="../{other_version}/">{other_label}</a>
    <a href="../../schemas/{version}/script.schema.json">Raw Schema (JSON)</a>
    <a href="https://github.com/jimatap/parlorspec/blob/main/SPEC.md">SPEC.md</a>
    <a href="https://github.com/jimatap/parlorspec">GitHub</a>
  </div>
</nav>"""

marker = '<body onload="anchorOnLoad();" id="root">'
if marker in html:
    html = html.replace(marker, marker + "\n" + topbar, 1)
    html_path.write_text(html, encoding="utf-8")
PY
done

echo "Static site built in $DIST_DIR"
