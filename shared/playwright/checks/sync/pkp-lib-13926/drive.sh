#!/usr/bin/env bash
# pkp-lib#13926 (PR review of pkp-lib#13996, jatsTemplate#130, ojs#6207): who can fetch a submission
# file with an API token, through the JATS record's "production-ready-file-url" link and through the
# new GET /submissions/{id}/files/{fileId}/download route. Drives OJS dataset fleet 1 (PKP's test
# dataset, `npm run fleet-prep -- --feature pr13926 --dataset --reset --apps ojs`), signed out, curl only.
# Usage: drive.sh <label>   (run at the tip and at the PR heads; each run prints one block)
# Setup it does on the fleet (idempotent): an api_key_secret in the fleet's config, an API key for
# admin, rvaca (Journal manager), dbarnes (Journal editor), dbuskins (Section editor) and rsharif
# (Reviewer, given the Subscription Manager role here), the "JATS Metadata Format" plugin enabled.
set -u
LABEL=${1:-run}
ROOT=$(cd "$(dirname "$0")/../../../../.." && pwd)
APP=${OJS_APP:-$ROOT/checkouts/ojs}
CFG=$APP/config.test.ds1.inc.php
# The fleet's address and database come from its fleet.json (they differ by slot); s0's are the fallback.
FLEET=$ROOT/.reports/pr13926/fleet.json
ORIGIN=$(grep -ohE 'http://127\.0\.0\.1:[0-9]+' "$FLEET" 2>/dev/null | head -1); ORIGIN=${ORIGIN:-http://127.0.0.1:8061}
DB=$(grep -oE '"db": "[^"]+"' "$FLEET" 2>/dev/null | head -1 | cut -d'"' -f4); DB=${DB:-ojs_test_ds1}
BASE=$ORIGIN/index.php/publicknowledge
export PGPASSWORD=e2e
q() { psql -h 127.0.0.1 -U e2e -d "$DB" -At -c "$1"; }
SECRET=e2e-pr13926-secret
sed -i "s/^api_key_secret = .*/api_key_secret = \"$SECRET\"/" "$CFG"
q "insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) select 'oaimetadataformatplugin_jats', 1, 'enabled', '1', 'bool' where not exists (select 1 from plugin_settings where plugin_name='oaimetadataformatplugin_jats' and context_id=1 and setting_name='enabled')" >/dev/null
q "insert into user_user_groups (user_id, user_group_id) select 39, 18 where not exists (select 1 from user_user_groups where user_id=39 and user_group_id=18)" >/dev/null
# A production-ready file on article 1 (as "Production Ready Files" › Upload would leave it): a copy of its
# first submission file at file stage 11, with its name (and the same on unpublished article 2). The dataset has none.
seed_ready() { # $1 = submission id
  [ -n "$(q "select 1 from submission_files where submission_id=$1 and file_stage=11")" ] && return
  q "insert into submission_files (submission_id, file_id, genre_id, file_stage, viewable, created_at, updated_at, uploader_user_id) select submission_id, file_id, genre_id, 11, 0, now(), now(), 2 from submission_files where submission_id=$1 and file_stage=2 order by submission_file_id limit 1" >/dev/null
  local nf; nf=$(q "select max(submission_file_id) from submission_files where submission_id=$1 and file_stage=11")
  q "insert into submission_file_settings (submission_file_id, locale, setting_name, setting_value) select $nf, locale, setting_name, setting_value from submission_file_settings where submission_file_id=(select min(submission_file_id) from submission_files where submission_id=$1 and file_stage=2)" >/dev/null
  q "insert into submission_file_revisions (submission_file_id, file_id) select $nf, file_id from submission_files where submission_file_id=$nf" >/dev/null
}
seed_ready 1
seed_ready 2   # article 2 is in Review, never published
declare -A TOK
for u in admin rvaca dbarnes dbuskins rsharif; do
  key="key-$u-13926"
  id=$(q "select user_id from users where username='$u'")
  q "delete from user_settings where user_id=$id and setting_name in ('apiKey','apiKeyEnabled'); insert into user_settings (user_id, locale, setting_name, setting_value) values ($id,'','apiKey','$key'),($id,'','apiKeyEnabled','1')" >/dev/null
  TOK[$u]=$(php -r 'require $argv[1]; echo Firebase\JWT\JWT::encode([$argv[2]], $argv[3], "HS256");' "$APP/lib/pkp/lib/vendor/autoload.php" "$key" "$SECRET")
done
rm -rf "$APP/cache/opcache-ds1" 2>/dev/null
show() { # who, how, url
  local who=$1 how=$2 url=$3 hdr=() out; rm -f /tmp/pr13926.body /tmp/pr13926.hdr
  [ "$how" = bearer ] && hdr=(-H "Authorization: Bearer ${TOK[$who]}")
  [ "$how" = param ] && url="$url$([[ $url == *\?* ]] && echo '&' || echo '?')apiToken=${TOK[$who]}"
  out=$(curl -sL --max-redirs 3 -o /tmp/pr13926.body -D /tmp/pr13926.hdr -w '%{http_code}' "${hdr[@]}" "$url")
  printf '  %-9s %-6s -> %s %s | %s\n' "$who" "$how" "$out" \
    "$(grep -i '^content-type' /tmp/pr13926.hdr | tail -1 | tr -d '\r' | cut -d' ' -f2-)" \
    "$(head -c 110 /tmp/pr13926.body | tr '\n\r' '  ' | tr -c '[:print:]' '.')"
}
echo "== $LABEL: ojs $(git -C "$APP" rev-parse --short HEAD), lib/pkp $(git -C "$APP/lib/pkp" rev-parse --short HEAD), jatsTemplate $(git -C "$APP/plugins/generic/jatsTemplate" rev-parse --short HEAD)"
for sub in 1 17; do
  curl -sL "$ORIGIN/index.php/publicknowledge/oai?verb=GetRecord&metadataPrefix=jats&identifier=oai:ojs2.localhost:article/$sub" > /tmp/pr13926.oai
  urls=$(perl -0ne 'while (/production-ready-file-url<\/meta-name>\s*<meta-value>\s*<ext-link[^>]*xlink:href="([^"]*)"/g) { ($u=$1) =~ s/&amp;/&/g; print "$u\n" }' /tmp/pr13926.oai)
  echo "-- article $sub, JATS record: $(grep -c 'production-ready-file-url' /tmp/pr13926.oai) production-ready-file-url link(s); $(grep -o '<error[^<]*</error>' /tmp/pr13926.oai | head -1)"
  for url in $urls; do
    echo " link: ${url#$ORIGIN}"
    show none none "$url"
    for u in rvaca rsharif admin dbarnes; do show $u bearer "$url"; done
    show rvaca param "$url"
    if [[ $url == */api/v1/* ]]; then
      echo " same link with &stageId=5:"
      for u in rvaca rsharif admin dbarnes; do show $u bearer "$url?stageId=5"; done
    fi
  done
done
echo "-- the issue's own case: a submission-stage file (fileStage 2) of article 1, stageId=1"
f=$(q "select submission_file_id from submission_files where submission_id=1 and file_stage=2 order by 1 limit 1")
for u in dbarnes dbuskins rvaca; do show $u bearer "$BASE/api/v1/submissions/1/files/$f/download?stageId=1"; done
show dbarnes bearer "$BASE/api/v1/submissions/1/files/$f/download"
show dbarnes bearer "$BASE/api/v1/submissions/1/files/$f?stageId=1"
echo "-- a Subscription Manager (rsharif) beyond the JATS link"
r1=$(q "select submission_file_id from submission_files where submission_id=1 and file_stage=11 order by 1 limit 1")
r2=$(q "select submission_file_id from submission_files where submission_id=2 and file_stage=11 order by 1 limit 1")
p1=$(q "select submission_file_id from submission_files where submission_id=1 and file_stage=10 order by 1 limit 1")
echo " production-ready file of published article 1, no stageId / stageId=1:"
show rsharif bearer "$BASE/api/v1/submissions/1/files/$r1/download"
show rsharif bearer "$BASE/api/v1/submissions/1/files/$r1/download?stageId=1"
echo " production-ready file of unpublished article 2 (stageId=5):"
show rsharif bearer "$BASE/api/v1/submissions/2/files/$r2/download?stageId=5"
show rvaca bearer "$BASE/api/v1/submissions/2/files/$r2/download?stageId=5"
echo " article 1's submission file (fileStage 2) and its proof/galley file (fileStage 10):"
show rsharif bearer "$BASE/api/v1/submissions/1/files/$f/download?stageId=1"
show rsharif bearer "$BASE/api/v1/submissions/1/files/$p1/download?stageId=5"
echo " the other file routes, article 1's production-ready file:"
show rsharif bearer "$BASE/api/v1/submissions/1/files/$r1?stageId=5"
show rsharif bearer "$BASE/api/v1/submissions/1/files?stageId=5"
for m in DELETE PUT; do
  rm -f /tmp/pr13926.body; out=$(curl -s -o /tmp/pr13926.body -w '%{http_code}' -X $m -H "Authorization: Bearer ${TOK[rsharif]}" -H 'Content-Type: application/json' -d '{"name":{"en":"x"}}' "$BASE/api/v1/submissions/1/files/$r1?stageId=5")
  printf '  %-9s %-6s -> %s | %s\n' rsharif "$m" "$out" "$(head -c 110 /tmp/pr13926.body)"
done
show rsharif bearer "$BASE/api/v1/submissions/1"
show rsharif bearer "$BASE/api/v1/submissions/1/publications/1"
show rsharif bearer "$BASE/\$\$\$call\$\$\$/api/file/file-api/download-file?submissionFileId=$r1&submissionId=1&stageId=5"
echo " still there after the DELETE and PUT: $(q "select count(*) from submission_files where submission_file_id=$r1") row, name '$(q "select setting_value from submission_file_settings where submission_file_id=$r1 and setting_name='name' and locale='en'")'"
echo " a submission that does not exist (999):"
show rsharif bearer "$BASE/api/v1/submissions/999/files/$r1/download?stageId=5"
