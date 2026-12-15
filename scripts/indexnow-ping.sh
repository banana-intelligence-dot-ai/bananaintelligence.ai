#!/bin/sh
# Pings IndexNow with every sitemap URL or an explicit list of site URLs.
set -eu

HOST=bananaintelligence.ai
KEY=11f611a301914c3286f06579baea72ec
KEY_LOCATION=https://bananaintelligence.ai/11f611a301914c3286f06579baea72ec.txt
SITE_PREFIX=https://bananaintelligence.ai/
DRY_RUN=0

if [ "$#" -eq 1 ] && [ "$1" = "--dry-run" ]; then
  DRY_RUN=1
  shift
fi

if [ "$#" -eq 0 ]; then
  if ! SITEMAP=$(curl -fsS https://bananaintelligence.ai/sitemap.xml); then
    printf 'Error: could not fetch sitemap.xml\n' >&2
    exit 1
  fi

  URLS=$(printf '%s\n' "$SITEMAP" \
    | grep -o '<loc>[^<]*</loc>' \
    | sed 's#^<loc>##; s#</loc>$##')

  if [ -z "$URLS" ]; then
    printf 'Error: sitemap.xml contained no URLs\n' >&2
    exit 1
  fi
else
  for URL do
    case $URL in
      "$SITE_PREFIX"*) ;;
      *)
        printf 'Error: URL must start with %s: %s\n' "$SITE_PREFIX" "$URL" >&2
        exit 2
        ;;
    esac
  done
  URLS=$(printf '%s\n' "$@")
fi

URLS=$(printf '%s\n' "$URLS" | awk 'NF && !seen[$0]++')

URL_JSON=
URL_COUNT=0
while IFS= read -r URL; do
  ESCAPED_URL=$(printf '%s' "$URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
  if [ -n "$URL_JSON" ]; then
    URL_JSON="$URL_JSON,"
  fi
  URL_JSON="$URL_JSON\"$ESCAPED_URL\""
  URL_COUNT=$((URL_COUNT + 1))
done <<EOF
$URLS
EOF

BODY="{\"host\":\"$HOST\",\"key\":\"$KEY\",\"keyLocation\":\"$KEY_LOCATION\",\"urlList\":[$URL_JSON]}"

printf 'IndexNow URLs to send: %s\n' "$URL_COUNT"
printf '%s\n' "$URLS"

if [ "$DRY_RUN" -eq 1 ]; then
  printf 'JSON body:\n%s\n' "$BODY"
  exit 0
fi

if HTTP_CODE=$(curl -sS -o /dev/null -w '%{http_code}' \
  -X POST https://api.indexnow.org/indexnow \
  -H 'Content-Type: application/json; charset=utf-8' \
  -d "$BODY"); then
  printf 'IndexNow %s\n' "$HTTP_CODE"
else
  printf 'IndexNow %s\n' "${HTTP_CODE:-000}"
  exit 1
fi

case $HTTP_CODE in
  200|202) exit 0 ;;
  *) exit 1 ;;
esac
