#!/usr/bin/env bash
# Kept check of the PR review of pkp/pkp-lib#14052 (crossref-ojs#132-#134, crossref-ops#89-#91 and the pointer
# bumps): on a freshly reset dataset fleet 1, the Crossref file built at the PR head and, on the same database, with
# plugins/generic/crossref checked out at <base>, then put back. Titles and subtitles through titles.php
# (../pkp-lib-13807/drive.php keeping the whitespace; every line); on `main` and `ore` also the abstracts and the
# competing-interests statements of drive.php (../pkp-lib-13912/drive.php with five cases more and its --sweep of the dataset's own
# abstracts). Before each drive the Crossref plugin is switched off in the database: on a journal an enabled plugin
# fails to register on the command line (U45 OJS17), and each drive switches it on itself.
# Usage (from the repo root): run.sh <main|ore|stable-3_5_0|stable-3_4_0> <ojs|ops> <base sha>
# Output: .reports/pr14052/<line>-<app>-<head|base>-titles.json (and -titles2.json on OJS), -cases/, -sweep/
set -e
line=$1; app=$2; base=$3
K=$(cd "$(dirname "$0")" && pwd); R=$(pwd); out=$R/.reports/pr14052
case $line in main) dir=checkouts/$app;; ore) dir=checkouts/ore/$app;; *) dir=checkouts/$line/$app;; esac
root=$R/$dir; plug=$root/plugins/generic/crossref
php=php8.3; [ "$line" = stable-3_4_0 ] && php=php8.2
head=$(git -C "$plug" rev-parse HEAD)
trap 'git -C "$plug" checkout -q --detach "$head"' EXIT
envl=; [ "$line" != main ] && envl="PKP_E2E_LINE=$line"
env $envl npm run --silent reset:$app -- --dataset > "$out/reset-$line-$app.log" 2>&1
# OJS: works 1 and 17 (the only ones in an issue in the 3.5 and 3.4 datasets), two passes; OPS: preprints 3, 8 and 2.
if [ $app = ojs ]; then works=('1|<i>The Signalling Theory Dividends</i>|<i>A Review</i>|' '17|<em>a<strong>b</strong></em><strong>c</strong>|Plain subtitle|');
  works2=('1|trees &amp; <i>shrubs</i>|<b><i>Whole</i></b>|' '17|<i>Homo</i> <i>sapiens</i>|<sup>2</sup>|The')
else works=('3|<i>The Facets Of Job Satisfaction</i>|<i>A Review</i>|-' '8|<em>a<strong>b</strong></em><strong>c</strong>|-|-' '2|trees &amp; <i>shrubs</i>|<b><i>Whole</i></b>|-'); works2=(); fi
off() { php -r '$c=parse_ini_file($argv[1],true)["database"]; echo "PGPASSWORD=$c[password] psql -qtA -h $c[host] -U $c[username] $c[name]\n";' "$root/config.test.ds1.inc.php" | { read -r cmd; env $cmd -c "UPDATE plugin_settings SET setting_value='0' WHERE plugin_name='crossrefplugin' AND setting_name='enabled'" >/dev/null; }; }
for side in head base; do
  [ $side = base ] && git -C "$plug" checkout -q --detach "$base"
  p=$out/$line-$app-$side
  off; (cd "$root" && PKP_CONFIG_FILE=$root/config.test.ds1.inc.php $php "$K/titles.php" "$root" publicknowledge "${works[@]}" > "$p-titles.json")
  if [ ${#works2[@]} -gt 0 ]; then off; (cd "$root" && PKP_CONFIG_FILE=$root/config.test.ds1.inc.php $php "$K/titles.php" "$root" publicknowledge "${works2[@]}" > "$p-titles2.json"); fi
  if [ $line = main ] || [ $line = ore ]; then
    off; (cd "$root" && PKP_CONFIG_FILE=$root/config.test.ds1.inc.php $php "$K/drive.php" "$root" publicknowledge "$p-cases" > "$p-cases.json")
    off; (cd "$root" && PKP_CONFIG_FILE=$root/config.test.ds1.inc.php $php "$K/drive.php" "$root" publicknowledge "$p-sweep" --sweep > "$p-sweep.json")
  fi
  echo "$line $app $side crossref=$(git -C "$plug" rev-parse --short HEAD) done"
done
