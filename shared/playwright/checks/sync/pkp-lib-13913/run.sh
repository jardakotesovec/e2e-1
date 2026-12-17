#!/usr/bin/env bash
# Kept check of the PR review of pkp/pkp-lib#13913 on `main`: drive.php on a freshly reset dataset fleet 1 of OJS,
# then every file validated against Crossref's 5.5.0 schema with an XSD 1.1 processor (../crossref-ojs-111/validate.py;
# XSD11=<unpacked xmlschema+elementpath wheels>, XSD11_SCHEMAS=<gitlab.com/crossref/schema's schemas/>, see its header).
# Usage (from the repo root): shared/playwright/checks/sync/pkp-lib-13913/run.sh <label>
# Output: .reports/pr13913/<label>-ojs.json (the cases) and <label>-ojs-valid.txt (per file).
# validate.php here is the libxml check for the 3.5 and 3.4 files (5.3.1/5.4.0), which libxml reads.
set -e
label=$1
K=$(cd "$(dirname "$0")" && pwd); R=$(pwd); out=$R/.reports/pr13913
mkdir -p "$out"
npm run --silent reset:ojs -- --dataset > "$out/reset-$label-ojs.log" 2>&1
(cd checkouts/ojs && PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php "$K/drive.php" "$PWD" publicknowledge "$out/$label-ojs" > "$out/$label-ojs.json")
python3 -I "$K/../crossref-ojs-111/validate.py" "$XSD11" "$XSD11_SCHEMAS" 5.5.0 "$out/$label-ojs"/*.xml > "$out/$label-ojs-valid.txt"
cat "$out/$label-ojs-valid.txt"
