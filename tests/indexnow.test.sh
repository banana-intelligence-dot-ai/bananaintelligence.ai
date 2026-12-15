#!/bin/sh
set -eu

ROOT=$(
  CDPATH='' cd -- "$(dirname "$0")/.."
  pwd
)
cd "$ROOT"

fail() {
  printf 'FAIL: %s\n' "$1" >&2
  exit 1
}

sh -n scripts/indexnow-ping.sh
sh -n scripts/indexnow-changed-urls.sh

set +e
sh scripts/indexnow-ping.sh https://example.com/not-ours >/dev/null 2>&1
STATUS=$?
set -e
[ "$STATUS" -eq 2 ] || fail "foreign-host URL exited $STATUS instead of 2"

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' 0

cat >"$TMP_DIR/sitemap.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://bananaintelligence.ai/</loc></url>
  <url><loc>https://bananaintelligence.ai/how-we-build/</loc></url>
</urlset>
EOF

cat >"$TMP_DIR/index-files.txt" <<'EOF'
index.html
EOF

cat >"$TMP_DIR/nested-index-files.txt" <<'EOF'
how-we-build/index.html
EOF

cat >"$TMP_DIR/llms-files.txt" <<'EOF'
llms.txt
EOF

cat >"$TMP_DIR/all-files.txt" <<'EOF'
index.html
how-we-build/index.html
llms.txt
not-in-sitemap.html
README.md
EOF

ROOT_URL=https://bananaintelligence.ai/
HOW_URL=https://bananaintelligence.ai/how-we-build/

INDEX_ACTUAL=$(sh scripts/indexnow-changed-urls.sh "$TMP_DIR/sitemap.xml" <"$TMP_DIR/index-files.txt")
[ "$INDEX_ACTUAL" = "$ROOT_URL" ] || fail "index.html did not map to the root URL"

NESTED_ACTUAL=$(sh scripts/indexnow-changed-urls.sh "$TMP_DIR/sitemap.xml" <"$TMP_DIR/nested-index-files.txt")
[ "$NESTED_ACTUAL" = "$HOW_URL" ] || fail "nested index.html did not map to its directory URL"

LLMS_ACTUAL=$(sh scripts/indexnow-changed-urls.sh "$TMP_DIR/sitemap.xml" <"$TMP_DIR/llms-files.txt")
[ "$LLMS_ACTUAL" = "$ROOT_URL" ] || fail "llms.txt did not map to the root URL"

ALL_ACTUAL=$(sh scripts/indexnow-changed-urls.sh "$TMP_DIR/sitemap.xml" <"$TMP_DIR/all-files.txt")
ALL_EXPECTED='https://bananaintelligence.ai/
https://bananaintelligence.ai/how-we-build/'

[ "$ALL_ACTUAL" = "$ALL_EXPECTED" ] || fail "changed-file URL mapping did not filter or deduplicate correctly"

printf 'PASS: IndexNow scripts\n'
