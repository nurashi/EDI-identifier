#!/bin/sh
set -eu

url=$1
pdfs=$2
corpus=$(dirname "$0")/../corpus/214-004010/guides

import() {
  meta() { jq -r "$1 // empty" "$corpus/$guide.json"; }
  guide=$1
  curl -fsS "$url/api/guides" \
    -F "file=@$pdfs/$guide.pdf" \
    -F "partner=$(meta .guide.partner)" \
    -F "partner_role=$(meta .guide.partner_role)" \
    -F "transaction_set=$(meta .guide.transaction_set)" \
    -F "version=$(meta .guide.version)" \
    -F "url=$(meta .guide.source.url)" |
    jq -er .guide.id
}

expect() {
  if [ "$2" != "$3" ]; then
    echo "$1: got '$2', want '$3'" >&2
    exit 1
  fi
  echo "ok: $1"
}

curl -fsS --retry 30 --retry-delay 1 --retry-all-errors -o /dev/null "$url/api/guides"
script=$(curl -fsS "$url/compare" | grep -o '/assets/[^"]*\.js' | head -n 1)
curl -fsS -o /dev/null "$url$script"
echo "ok: the viewer and its script are served"

chr=$(import chr-214)
kbx=$(import kbx-214)
again=$(import chr-214)
expect "the same PDF keeps its version" "$again" "$chr"
stored=$(curl -fsS "$url/api/guides/$kbx/pdf" | sha256sum | cut -d' ' -f1)
expect "the stored PDF is unchanged" "$stored" "$(jq -r .guide.source.sha256 "$corpus/kbx-214.json")"

pair="left=$chr&right=$kbx"
expect "status codes differ with the page of each guide" \
  "$(curl -fsS "$url/api/comparison?$pair" |
    jq -c '.findings[] | select(.category == "codes" and (.left_key | endswith("/AT701"))) | [.verdict, .left_pages, .right_pages]')" \
  '["different",[21],[18]]'
expect "the table has a row per finding" \
  "$(curl -fsS "$url/api/comparison.csv?$pair" | grep -c ",codes,different,")" \
  "$(curl -fsS "$url/api/comparison?$pair" | jq '[.findings[] | select(.category == "codes" and .verdict == "different")] | length')"
