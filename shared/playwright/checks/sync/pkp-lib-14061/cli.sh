#!/bin/bash
# PR review of the Composer update into stable-3_5_0 (see crawl.js): the command-line tools on the
# 3.5 dataset fleet, at the PR heads and again with the base lock files installed.
#   shared/playwright/checks/sync/pkp-lib-14061/cli.sh <head|base>
# Writes .reports/cu-3_5-ds/cli/<tag>/<app>-<tool>.txt (exit code first, then normalised output).
set -u
TAG=$1
ROOT=$(cd "$(dirname "$0")/../../../../.." && pwd)
OUT=$ROOT/.reports/cu-3_5-ds/cli/$TAG
mkdir -p "$OUT"
norm() { sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9:]{8}(\.[0-9]+)?(Z|[+-][0-9:]{4,5})?/TIME/g; s/\b[0-9a-f]{32,64}\b/HASH/g; s/[0-9]+(\.[0-9]+)? ?(ms|s|seconds)\b/N\2/g'; }
for app in ojs omp ops; do
    dir=$ROOT/checkouts/stable-3_5_0/$app
    export PKP_CONFIG_FILE=$dir/config.test.ds1.inc.php
    run() { local name=$1; shift; (cd "$dir" && timeout 300 "$@" > "$OUT/$app-$name.raw" 2>&1; echo "exit $?" > "$OUT/$app-$name.txt"; norm < "$OUT/$app-$name.raw" >> "$OUT/$app-$name.txt"; rm -f "$OUT/$app-$name.raw"); }
    run scheduler-list php lib/pkp/tools/scheduler.php list
    run jobs-list php lib/pkp/tools/jobs.php list
    run native-usage php tools/importExport.php NativeImportExportPlugin usage
    case $app in
        ojs) run native-export php tools/importExport.php NativeImportExportPlugin export /tmp/cu-native-$app.xml publicknowledge article 1; sed -E "s/(date_[a-z_]*|export_date|created|date)=\"[^\"]*\"/\1=\"D\"/g" /tmp/cu-native-$app.xml > "$OUT/$app-native.xml" ;;
        omp) run native-export php tools/importExport.php NativeImportExportPlugin export /tmp/cu-native-$app.xml publicknowledge monograph 5; sed -E "s/(date_[a-z_]*|export_date|created|date)=\"[^\"]*\"/\1=\"D\"/g" /tmp/cu-native-$app.xml > "$OUT/$app-native.xml" ;;
        ops) run native-export php tools/importExport.php NativeImportExportPlugin export /tmp/cu-native-$app.xml publicknowledge preprint 2; sed -E "s/(date_[a-z_]*|export_date|created|date)=\"[^\"]*\"/\1=\"D\"/g" /tmp/cu-native-$app.xml > "$OUT/$app-native.xml" ;;
    esac
done
