#!/usr/bin/env bash
# Kept check of the PR review of pkp/pkp-lib#13913 on 3.5 or 3.4 (crossrefReferenceLinking#54 / #55): resets the
# line's OJS dataset fleet 1, copies crossrefReferenceLinking at <ref> into the line's checkout (git archive of a
# clone of pkp/crossrefReferenceLinking with the PRs fetched as pr-54 / pr-55), registers its version, runs
# drive35.php, validates deposit.xml (libxml; 5.4.0 on 3.5, 5.3.1 on 3.4), reads the article page's references
# from the dataset fleet's server (start it first: PKP_E2E_LINE=<line> npm run probe-servers -- --start --dataset 1)
# with refs.py, and removes the copy again.
# Usage (from the repo root): run35.sh <stable-3_5_0|stable-3_4_0> <clone dir> <ref> <label>
# Output: .reports/pr13913/<label>.json, <label>/deposit.xml and <label>/article.html; the validation line and the
# page's references on stdout.
set -e
line=$1; clone=$2; ref=$3; label=$4
K=$(cd "$(dirname "$0")" && pwd); R=$(pwd); out=$R/.reports/pr13913; app=$R/checkouts/$line/ojs
dest=$app/plugins/generic/crossrefReferenceLinking
mkdir -p "$out"
trap 'rm -rf "$dest"' EXIT
PKP_E2E_LINE=$line npm run --silent reset:ojs -- --dataset > "$out/reset-$label.log" 2>&1
rm -rf "$dest"; mkdir -p "$dest"
git -C "$clone" archive "$ref" | tar -x -C "$dest"
git -C "$clone" rev-parse --short "$ref" > "$dest/.ref"
(cd "$app" && PKP_CONFIG_FILE=$app/config.test.ds1.inc.php php lib/pkp/tools/installPluginVersion.php plugins/generic/crossrefReferenceLinking/version.xml > "$out/install-$label.log" 2>&1)
(cd "$app" && PKP_CONFIG_FILE=$app/config.test.ds1.inc.php php "$K/drive35.php" "$app" publicknowledge "$out/$label" auto > "$out/$label.json")
printf '%s %s\n' "$label" "$(php "$K/validate.php" "$out/$label/deposit.xml")"
base=$(sed -nE 's/^base_url = "([^"]+)"/\1/p' "$app/config.test.ds1.inc.php")
work=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['work'])" "$out/$label.json")
curl -sL "$base/index.php/publicknowledge/article/view/$work" > "$out/$label/article.html"
python3 -I "$K/refs.py" "$out/$label/article.html"
