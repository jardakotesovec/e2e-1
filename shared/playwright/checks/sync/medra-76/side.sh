#!/bin/bash
# side.sh <line> <side>: PR review of pkp/medra#76 (round 1), run.js on a freshly loaded OJS dataset fleet (PKP's
# default test dataset) with the mEDRA plugin at one side of one branch, the fleet's [proxy] on the stand-in.
# OJS stays at the branch tip (the PRs move only the plugin).
#   line 35:   head = medra#77 8c8ba1d08e; base = medra stable-3_5_0 d4896a6   (OJS stable-3_5_0)
#   line main: head = medra#78 0e1efd3f8f; base = medra main 1992fdd           (OJS main)
#              base75 = medra#75 d738fa5 (its filterConfig.xml namespaced: medra main refuses every work on OJS
#              main without it); head75 = m78on75, #78 merged onto #75 in the clone (git checkout -B m78on75 pr-75
#              && git merge pr-78; clean); set = head75 on ojs#6262 279afc3a2a (pkp-lib#14039's main PR, which
#              #75's deposit needs: getSchemaValidityErrorMessages()); OJS goes back to its tip afterwards
#   clean:     the mEDRA worktrees removed from both OJS checkouts
# mEDRA is not bundled: a worktree of the clone .reports/medra-76/medra (git clone https://github.com/pkp/medra.git,
# then git fetch origin pull/77/head:pr-77 pull/78/head:pr-78) at plugins/generic/medra, kept out of the app's git
# status by info/exclude, installed into the fleet's database. Logs and facts under .reports/medra-76/<line>-<side>/.
set -u
line=$1; side=${2:-}
cd "$(dirname "$0")/../../../../.." || exit 1
S=shared/playwright/checks/sync/medra-76; R=.reports/medra-76; mkdir -p $R
SLOT=$(sed -n 's/^PKP_E2E_SLOT=//p' .env); export PKP_E2E_SLOT=${SLOT:-0}
MEDRA_REPO=${MEDRA_REPO:-$PWD/$R/medra}
case $line in
  35)   L=stable-3_5_0; APP=checkouts/stable-3_5_0/ojs
        case $side in head) MEDRA=8c8ba1d08e;; base) MEDRA=d4896a6;; esac;;
  main) L=; APP=checkouts/ojs
        case $side in head) MEDRA=0e1efd3f8f;; base) MEDRA=1992fdd;;
                       base75) MEDRA=d738fa5;; head75) MEDRA=m78on75;;
                       set) MEDRA=m78on75; OJSREF=279afc3a2acfaf7af0a9abc7dd37bd96273d9d4b;; esac;;
  clean) for a in checkouts/stable-3_5_0/ojs checkouts/ojs; do
           [ -e $a/plugins/generic/medra/.git ] && git -C "$MEDRA_REPO" worktree remove --force "$PWD/$a/plugins/generic/medra"; done
         git -C "$MEDRA_REPO" worktree prune; echo "medra worktrees removed"; exit 0;;
esac
label=$line-$side
if [ -n "${OJSREF:-}" ]; then
  TIP=$(git -C $APP rev-parse HEAD)
  (cd $APP && git fetch -q upstream pull/6262/head && git checkout -q --detach $OJSREF && git submodule update -q lib/pkp lib/ui-library plugins/generic/crossref) || { echo "ojs checkout failed"; exit 1; }
  trap "cd $PWD/$APP && git checkout -q --detach $TIP && git submodule update -q lib/pkp lib/ui-library plugins/generic/crossref && echo 'ojs back at '\$(git rev-parse --short HEAD)" EXIT
fi
echo "$label ojs $(git -C $APP rev-parse --short HEAD) lib/pkp $(git -C $APP/lib/pkp rev-parse --short HEAD)"
if [ ! -e $APP/plugins/generic/medra/.git ]; then
  git -C "$MEDRA_REPO" worktree add -q --detach "$PWD/$APP/plugins/generic/medra" $MEDRA || { echo "medra worktree failed"; exit 1; }
  ex=$(git -C $APP rev-parse --path-format=absolute --git-path info/exclude); grep -qx "/plugins/generic/medra/" "$ex" 2>/dev/null || echo "/plugins/generic/medra/" >> "$ex"
fi
git -C $APP/plugins/generic/medra checkout -q --detach $MEDRA && echo "medra $(git -C $APP/plugins/generic/medra log -1 --format='%h %s')"
PKP_E2E_LINE=$L npm run -s mount > $R/mount-$label.log 2>&1 || { echo "mount failed"; tail -n 3 $R/mount-$label.log; exit 1; }
PKP_E2E_LINE=$L npm run -s fleet-prep -- --feature medra-76-$line --dataset --take --reset --apps ojs > $R/prep-$label.log 2>&1 || { echo "prep failed"; tail -n 5 $R/prep-$label.log; exit 1; }
port=$((8770 + 10 * PKP_E2E_SLOT + 1))
cfg=$APP/config.test.ds1.inc.php
sed -i -E "s#^(https?_proxy) = .*#\1 = \"http://127.0.0.1:$port\"#" $cfg
(cd $APP && PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php lib/pkp/tools/installPluginVersion.php plugins/generic/medra/version.xml) > $R/medra-install-$label.log 2>&1 || { echo "medra install failed"; tail -n 3 $R/medra-install-$label.log; }
node $S/run.js --root $APP --config $cfg --label $label --port $port
echo "== $label done"
