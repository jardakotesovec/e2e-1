#!/bin/bash
# side-r3.sh <line> [walk] [php]: PR review of pkp/pkp-lib#14039, round 3 (bozana's set after the rebase onto the
# tips of 2026-12-17 and the "Download Invalid XML" link), at the heads of one line:
#   main: ojs#6262 8cd37019ed (lib/pkp pkp-lib#14049 19367b6cee, crossref-ojs#130 b7b6361c94 by its pointers),
#         ops#1591 2d2b025959 (crossref-ops#87 9d6c097377), medra#75 7cce5d5
#   35:   ojs#6261 6446464453 (lib/pkp pkp-lib#14040 07fd8ea6bd, ui-library 71c96fb7a6, crossref-ojs#129 0cfd892a11),
#         ops#1590 6ee073c1d6 (crossref-ops#86 1ac15c418f), medra#74 f6c17c2
#   ore:  ojs#6263 cbba2c8923 (lib/pkp pkp-lib#14050 d33e33d48a); no mEDRA (no PR into ore)
#   34:   ojs#6279 7ad252adea, ops#1599 9ae02196ce (lib/pkp pkp-lib#14048 7e67644f9d by their pointers), medra#79 aef47d5
#   <line>-base: the same line's branch tip (the PRs' base) for the walk's before-evidence
# walk: link-walk.js (OJS, and OPS where the line has it) on a fresh dataset fleet, its [proxy] on the stand-in;
# dcwalk: link-walk.js with LINK_AGENCY=datacite (main's link: its Crossref export is not checked);
# php:  run.js (DataCite, mEDRA) on OJS, as round 1's side.sh (MEDRA_REPO the same clone).
# The stand-in's schema copy needs, beside `crossref-stub.js --fetch-schemas` (Crossref 5.4.0), the other agencies'
# and 3.4's Crossref 5.3.1, once per slot:
#   node -e 'const {fetchSchemas:f}=require("<repo>/shared/playwright/checks/sync/pkp-lib-13508/crossref-stub.js");
#     (async()=>{for (const u of [<url>…]) await f(".reports/pr-13507/stub", u)})()'
# with http://schema.datacite.org/meta/kernel-4/metadata.xsd,
# http://www.medra.org/schema/onix/DOIMetadata/2.0/ONIX_DOIMetadata_2.0.xsd and
# https://www.crossref.org/schemas/crossref5.3.1.xsd; mEDRA's schema names DOIMetadata2.0_Citations.xsd only inside a
# comment and medra.org answers it 404, so an empty placeholder goes in its place first.
# Logs and facts under .reports/pr-14039-r3/.
set -u
line=$1; shift; steps=${*:-walk php}
cd "$(dirname "$0")/../../../../.." || exit 1
S=shared/playwright/checks/sync/pkp-lib-14039; R=$PWD/.reports/pr-14039-r3; mkdir -p $R
SLOT=$(sed -n 's/^PKP_E2E_SLOT=//p' .env); export PKP_E2E_SLOT=${SLOT:-0}
MEDRA_REPO=${MEDRA_REPO:-/tmp/pkp-medra}
declare -A REF
case $line in
  main) L=; DIR=checkouts; REF=([ojs]=8cd37019ed55ef052c929ecbd62dbf625d4c7453 [ops]=2d2b025959); MEDRA=7cce5d5; PRS="pull/6262/head pull/1591/head";;
  main-base) L=; DIR=checkouts; REF=([ojs]=upstream/main [ops]=upstream/main); MEDRA=; PRS="main";;
  35) L=stable-3_5_0; DIR=checkouts/stable-3_5_0; REF=([ojs]=6446464453 [ops]=6ee073c1d6); MEDRA=f6c17c2; PRS="pull/6261/head pull/1590/head";;
  35-base) L=stable-3_5_0; DIR=checkouts/stable-3_5_0; REF=([ojs]=upstream/stable-3_5_0 [ops]=upstream/stable-3_5_0); MEDRA=; PRS="stable-3_5_0";;
  ore) L=ore; DIR=checkouts/ore; REF=([ojs]=cbba2c8923); MEDRA=; PRS="pull/6263/head";;
  34) L=stable-3_4_0; DIR=checkouts/stable-3_4_0; REF=([ojs]=7ad252adea [ops]=9ae02196ce); MEDRA=aef47d5; PRS="pull/6279/head pull/1599/head";;
  34-base) L=stable-3_4_0; DIR=checkouts/stable-3_4_0; REF=([ojs]=upstream/stable-3_4_0 [ops]=upstream/stable-3_4_0); MEDRA=; PRS="stable-3_4_0";;
  *) echo "unknown line $line"; exit 1;;
esac
# 3.4 builds with Node 16 and runs on PHP 8.2 (harness.md "The stable lines"): the build and run.js's `php` follow PATH;
# the harness (Playwright) stays on the system Node
BUILD_PATH=$PATH
case $line in 34*) BUILD_PATH=$PWD/checkouts/runtimes/node-v16.20.2-linux-x64/bin:$PWD/checkouts/runtimes/shims/php8.2:$PATH
                   export PATH=$PWD/checkouts/runtimes/shims/php8.2:$PATH;; esac
apps=$(echo "${!REF[@]}" | tr ' ' '\n' | sort | paste -sd,)
for a in ${!REF[@]}; do
  A=$DIR/$a
  git -C $A remote | grep -qx upstream || git -C $A remote add upstream https://github.com/pkp/$a.git
  (cd $A && git fetch -q upstream $PRS 2>/dev/null; git fetch -q upstream 2>/dev/null
   git checkout -q --detach "${REF[$a]}" && git submodule update -q --init lib/pkp lib/ui-library plugins/generic/crossref) || { echo "checkout failed $a"; exit 1; }
  echo "$line $a $(git -C $A rev-parse --short HEAD) lib/pkp $(git -C $A/lib/pkp rev-parse --short HEAD) ui $(git -C $A/lib/ui-library rev-parse --short HEAD) crossref $(git -C $A/plugins/generic/crossref rev-parse --short HEAD)"
  (cd $A/lib/pkp && composer install -q --no-interaction > /dev/null 2>&1)
  (cd $A && PATH=$BUILD_PATH npm run build > $R/build-$line-$a.log 2>&1) || { echo "build failed $a"; /usr/bin/tail -n 5 $R/build-$line-$a.log; exit 1; }
done
PKP_E2E_LINE=$L npm run -s mount > $R/mount-$line.log 2>&1 || { echo "mount failed"; /usr/bin/tail -n 3 $R/mount-$line.log; exit 1; }
for m in $steps; do
  case $m in
    walk|dcwalk)
      [ $m = dcwalk ] && export LINK_AGENCY=datacite RUN=$line-dc || { unset LINK_AGENCY; RUN=$line; }
      echo "== $line $m ($apps)"
      PKP_E2E_LINE=$L npm run -s fleet-prep -- --feature pr-14039-r3-$line --dataset --take --reset --apps $apps > $R/prep-$line-walk.log 2>&1 || { echo "prep failed"; /usr/bin/tail -n 5 $R/prep-$line-walk.log; continue; }
      for a in ${!REF[@]}; do
        port=$((8770 + 10 * PKP_E2E_SLOT + $([ $a = ojs ] && echo 1 || echo 3)))
        sed -i -E "s#^(https?_proxy) = .*#\1 = \"http://127.0.0.1:$port\"#" $DIR/$a/config.test.ds1.inc.php
        PKP_E2E_LINE=$L npm run -s probe-servers -- --stop --dataset 1 --app $a > /dev/null 2>&1
        PKP_E2E_LINE=$L PHP_INI_SCAN_DIR=:$PWD/.reports/pr-13507/stub/php npm run -s probe-servers -- --start --dataset 1 --app $a > $R/server-$line-$a.log 2>&1 || { echo "server restart failed $a"; /usr/bin/tail -n 3 $R/server-$line-$a.log; }
      done
      PKP_E2E_LINE=$L PROBE_RUN=$RUN PROBE_FEATURE=pr-14039-r3-$line PROBE_AGENT=r3 node bin/probe.js $apps $S/link-walk.js > $R/walk-$RUN.log 2>&1
      echo "walk exit $?";;
    php)
      [ -n "$MEDRA" ] || { echo "php: $line has no mEDRA PR; DataCite only"; }
      A=$DIR/ojs
      if [ -n "$MEDRA" ]; then
        [ -e $A/plugins/generic/medra/.git ] || git -C "$MEDRA_REPO" worktree add -q --detach "$PWD/$A/plugins/generic/medra" $MEDRA
        ex=$(git -C $A rev-parse --git-path info/exclude); grep -qx "/plugins/generic/medra/" "$ex" 2>/dev/null || echo "/plugins/generic/medra/" >> "$ex"
        git -C $A/plugins/generic/medra checkout -q --detach $MEDRA && echo "medra $(git -C $A/plugins/generic/medra log -1 --format='%h %s')"
      fi
      PKP_E2E_LINE=$L npm run -s fleet-prep -- --feature pr-14039-r3-$line-php --dataset --take --reset --apps ojs > $R/prep-$line-php.log 2>&1 || { echo "prep failed"; /usr/bin/tail -n 5 $R/prep-$line-php.log; continue; }
      port=$((8770 + 10 * PKP_E2E_SLOT + 1)); cfg=$A/config.test.ds1.inc.php
      sed -i -E "s#^(https?_proxy) = .*#\1 = \"http://127.0.0.1:$port\"#" $cfg
      if [ -n "$MEDRA" ]; then
        (cd $A && PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php lib/pkp/tools/installPluginVersion.php plugins/generic/medra/version.xml) > $R/medra-install-$line.log 2>&1 || echo "medra install failed"
      fi
      PKP_E2E_LINE=$L node $S/run.js --root $A --config $cfg --label r3-$line --port $port $([ -z "$MEDRA" ] && echo --no-medra) > $R/php-$line.log 2>&1
      echo "php exit $?"
      if [ -e $A/plugins/generic/medra/.git ]; then git -C "$MEDRA_REPO" worktree remove --force "$PWD/$A/plugins/generic/medra"; fi;;
  esac
done
echo "== $line done"
