#!/bin/sh
# Maps changed site files from stdin to canonical URLs in a supplied sitemap.
set -eu

HOST=https://bananaintelligence.ai

if [ "$#" -ne 1 ]; then
  printf 'Usage: %s SITEMAP_FILE\n' "$0" >&2
  exit 2
fi

SITEMAP_FILE=$1
if [ ! -r "$SITEMAP_FILE" ]; then
  printf 'Error: cannot read sitemap file: %s\n' "$SITEMAP_FILE" >&2
  exit 1
fi

SITEMAP_URLS=$(grep -o '<loc>[^<]*</loc>' "$SITEMAP_FILE" \
  | sed 's#^<loc>##; s#</loc>$##')

if [ -z "$SITEMAP_URLS" ]; then
  printf 'Error: sitemap contained no URLs\n' >&2
  exit 1
fi

SEEN=
while IFS= read -r FILE; do
  case $FILE in
    index.html|llms.txt|sitemap.xml)
      URL="$HOST/"
      ;;
    */index.html)
      DIRECTORY=${FILE%/index.html}
      URL="$HOST/$DIRECTORY/"
      ;;
    *.html)
      URL="$HOST/${FILE%.html}"
      ;;
    *)
      continue
      ;;
  esac

  if printf '%s\n' "$SITEMAP_URLS" | grep -Fqx "$URL" \
    && ! printf '%s\n' "$SEEN" | grep -Fqx "$URL"; then
    printf '%s\n' "$URL"
    SEEN="$SEEN
$URL"
  fi
done
