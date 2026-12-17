#!/bin/sh
# Kept check of the PR review of pkp/pkp-lib#14019, round 2 (item 5): a galley whose text extraction gives
# nothing (a scanned PDF) ahead of one with text. On a dataset fleet (after walk.js's WALK=nb, so submission 9
# has its "TXT" galley) it gives submission 17 (one "PDF" galley) that TXT galley as a second galley, sets an
# index[application/pdf] helper that prints nothing (as pdftotext does for a page image), prints
# ArticleBody::create()'s body for submission 17 (pdf-only.php), then moves the galley back and restores the
# config. The base uses the TXT galley's paragraph; the PR heads give <body><p/></body>.
# Usage, from the app checkout: sh <this dir>/empty-first.sh <db name> [helper command]
#   (main: ojs_test_ds1; stable-3_5_0: ojs_test_3_5_ds1; the helper defaults to "/bin/true %s")
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
DB=$1
HELPER=${2:-/bin/true %s}
CFG=$PWD/config.test.ds1.inc.php
q() { PGPASSWORD=e2e psql -h 127.0.0.1 -U e2e "$DB" -Atqc "$1"; }
cp "$CFG" "$CFG.empty-first.bak"
PUB=$(q "select current_publication_id from submissions where submission_id=17")
set -- $(q "select publication_id || ' ' || galley_id from publication_galleys where label='TXT' and publication_id=(select current_publication_id from submissions where submission_id=9)")
restore() { q "update publication_galleys set publication_id=$1 where galley_id=$2"; mv "$CFG.empty-first.bak" "$CFG"; }
trap 'restore "$@"' EXIT
sed -i "/^\[search\]/a index[application/pdf] = \"$HELPER\"" "$CFG"
q "update publication_galleys set publication_id=$PUB, seq=99 where galley_id=$2"
PKP_CONFIG_FILE=$CFG php "$DIR/pdf-only.php" "$PWD" 17
