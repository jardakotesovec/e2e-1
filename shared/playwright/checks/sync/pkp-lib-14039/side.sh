#!/bin/bash
# side.sh <line> <side>: PR review of pkp/pkp-lib#14039 (round 1), run.js on a freshly loaded OJS dataset fleet
# (PKP's default test dataset) at one side of one branch, its [proxy] on the stand-in.
#   line 35:   head = ojs#6261 3e99cad5e4 (lib/pkp pkp-lib#14040 9440bba9ce, ui-library#1096 777d8494, crossref-ojs#129
#                     8283416e15 by its pointers) and medra#74 9651ed7
#              base = ojs stable-3_5_0 6e92d22ad3 (its pointers) and medra stable-3_5_0 d4896a6
#              compat = base OJS with medra#74: the plugin's own check on a 3.5 without the ojs and pkp-lib PRs
#   line main: head = ojs#6262 279afc3a2a (crossref-ojs#130 d39854ddb5 by its pointer) and medra#75 d738fa5
#              base = ojs main 2fa13d285b and medra main 1992fdd
#   line ore:  head = ojs#6263 301e8606ca; base = ojs ore 82c8530870 (no mEDRA: no PR into ore)
# mEDRA is not bundled: a worktree of pkp/medra (MEDRA_REPO, a clone made once with
#   git clone https://github.com/pkp/medra.git $MEDRA_REPO && git -C $MEDRA_REPO fetch https://github.com/bozana/medra.git
#     14039-3_5_0 14039, so that the heads above resolve) is put at plugins/generic/medra, kept out of the
# app's git status by info/exclude, and installed into the fleet's database; side.sh clean removes it again.
# Then: node run.js. Logs and facts under .reports/pr-14039/<line>-<side>/.
set -u
line=$1; side=${2:-}
cd "$(dirname "$0")/../../../../.." || exit 1
S=shared/playwright/checks/sync/pkp-lib-14039; R=.reports/pr-14039; mkdir -p $R
SLOT=$(sed -n 's/^PKP_E2E_SLOT=//p' .env); export PKP_E2E_SLOT=${SLOT:-0}
MEDRA_REPO=${MEDRA_REPO:-/tmp/pkp-medra}
case $line in
  35) L=stable-3_5_0; APP=checkouts/stable-3_5_0/ojs
      case $side in head) REF=3e99cad5e4fa1df3ca0f291656139ef053534225; MEDRA=9651ed7;;
                    base) REF=6e92d22ad3; MEDRA=d4896a6;;
                    compat) REF=6e92d22ad3; MEDRA=9651ed7;; esac;;
  main) L=; APP=checkouts/ojs
      case $side in head) REF=279afc3a2acfaf7af0a9abc7dd37bd96273d9d4b; MEDRA=d738fa5;;
                    base) REF=2fa13d285b; MEDRA=1992fdd;; esac;;
  ore) L=ore; APP=checkouts/ore/ojs; MEDRA=
      case $side in head) REF=301e8606ca618857a1709b09071ac1ce523472c1;; base) REF=82c8530870;; esac;;
  clean) for a in checkouts/stable-3_5_0/ojs checkouts/ojs; do
           [ -e $a/plugins/generic/medra/.git ] && git -C "$MEDRA_REPO" worktree remove --force "$PWD/$a/plugins/generic/medra"; done
         git -C "$MEDRA_REPO" worktree prune; echo "medra worktrees removed"; exit 0;;
esac
label=$line-$side
(cd $APP && git fetch -q upstream "$REF" 2>/dev/null; git fetch -q upstream pull/6261/head pull/6262/head pull/6263/head 2>/dev/null
 git checkout -q --detach "$REF" && git submodule update -q lib/pkp lib/ui-library plugins/generic/crossref) || { echo "checkout failed"; exit 1; }
echo "$label ojs $(git -C $APP rev-parse --short HEAD) lib/pkp $(git -C $APP/lib/pkp rev-parse --short HEAD) crossref $(git -C $APP/plugins/generic/crossref rev-parse --short HEAD)"
if [ -n "$MEDRA" ]; then
  if [ ! -e $APP/plugins/generic/medra/.git ]; then
    git -C "$MEDRA_REPO" worktree add -q --detach "$PWD/$APP/plugins/generic/medra" $MEDRA || { echo "medra worktree failed"; exit 1; }
    ex=$(git -C $APP rev-parse --git-path info/exclude); grep -qx "/plugins/generic/medra/" "$ex" 2>/dev/null || echo "/plugins/generic/medra/" >> "$ex"
  fi
  git -C $APP/plugins/generic/medra checkout -q --detach $MEDRA && echo "medra $(git -C $APP/plugins/generic/medra log -1 --format='%h %s')"
elif [ -e $APP/plugins/generic/medra/.git ]; then
  git -C "$MEDRA_REPO" worktree remove --force "$PWD/$APP/plugins/generic/medra"
fi
PKP_E2E_LINE=$L npm run -s mount > $R/mount-$label.log 2>&1 || { echo "mount failed"; tail -3 $R/mount-$label.log; exit 1; }
PKP_E2E_LINE=$L npm run -s fleet-prep -- --feature pr-14039-$line --dataset --take --reset --apps ojs > $R/prep-$label.log 2>&1 || { echo "prep failed"; tail -5 $R/prep-$label.log; exit 1; }
port=$((8770 + 10 * PKP_E2E_SLOT + 1))
cfg=$APP/config.test.ds1.inc.php
sed -i -E "s#^(https?_proxy) = .*#\1 = \"http://127.0.0.1:$port\"#" $cfg
if [ -n "$MEDRA" ]; then
  (cd $APP && PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php lib/pkp/tools/installPluginVersion.php plugins/generic/medra/version.xml) > $R/medra-install-$label.log 2>&1 || { echo "medra install failed"; tail -3 $R/medra-install-$label.log; }
fi
node $S/run.js --root $APP --config $cfg --label $label --port $port $([ -z "$MEDRA" ] && echo --no-medra)
echo "== $label done"
