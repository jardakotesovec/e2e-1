# ORCID works sent on publication wrap each contributor's role under a numbered key instead of contributor-role

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OPS (OMP: a press sends no works)
  - 3.5: none
  - 3.4: none (code; the ORCID Profile plugin sets the role in place)
  - 3.3: none (code; the same plugin code)
- **Introduced** `pkp/pkp-lib#11765` for `pkp/pkp-lib#11378` · [52d3a0f8e7](https://github.com/pkp/pkp-lib/commit/52d3a0f8e70659ff8a1507068866a6abdeb8ec90) · 2025-11-11 · jyhein (jyhein)
- **Upstream** pkp/pkp-lib#12152 (open), this report's origin. That issue is a checklist of metadata outputs to extend for contributor roles. Its ORCID item notes a "possible bug in `contributor-attributes` shape". The pull requests that name it cover other plugins (Citation Style Language, JATS, Crossref, DataCite, Zenodo) and leave the ORCID work unchanged.
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#12152b`
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A journal or preprint server on ORCID's member API adds each published
article or posted preprint as a "work" to the ORCID record of every
contributor who authorized it. The work lists the contributors, and each
entry should carry the contributor's role as the `contributor-role` of
its `contributor-attributes`. PKP's role Author maps to ORCID's `AUTHOR`,
Editor to `EDITOR`, and Chair and Translator both to
`CHAIR_OR_TRANSLATOR`. Instead, each role is wrapped under a numbered key
("0", "1", …) inside `contributor-attributes`, a key ORCID's work format
does not define.

Nobody is told: the editor sees the item published as usual. Every
contributor whose roles include one of those four is hit, and there is no
way round on screen.

Only the development branch is affected. It is unreleased, and no
released version sends works this way.

## Impact

- **Lost**: the contributor's role on every work sent to ORCID. If ORCID
  accepts the work, it lands on the contributor's record without a role,
  so the record does not say whether they wrote, edited or translated it.
- **Who**: journals and preprint servers on ORCID's member API, on every
  publication whose contributors include one who authorized ORCID access.
- **Way round**: none. The role is built by the deposit itself, from the
  roles ticked in the contributor's "Edit" window.

Medium: one field of a machine-read output is wrong on every work sent,
silently. It would be high if ORCID's API refuses a work carrying a field
its format does not define, since every deposit would then fail in the
background; ORCID's answer was not seen, because that needs member
credentials.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (for OPS `main`, the
  differences are in brackets).
- ORCID on under the member API: as `dbarnes`, Settings › Users & Roles ›
  "ORCID", tick "Enable ORCID functionality", set "ORCID API" to "Member
  Sandbox", Client ID `APP-0000000000000000`, Client Secret
  `00000000-0000-0000-0000-000000000000`, "ORCID request log" "All",
  and "Save". The log makes the work's body visible; ORCID itself need
  not be reachable.
- Diaga Diouf's contributor entry on submission 5 [OPS: Carlo Corino's
  on submission 1] holds a verified ORCID iD and an access token with
  the scope to add works, which only ORCID's authorization creates. On a
  test install this SQL writes the settings the authorization stores:

  ```sql
  INSERT INTO author_settings (author_id, locale, setting_name, setting_value)
  SELECT a.author_id, '', v.setting_name, v.setting_value
  FROM authors a
  JOIN submissions s ON s.current_publication_id = a.publication_id
  CROSS JOIN (
    SELECT 'orcid' AS setting_name, 'https://sandbox.orcid.org/0000-0002-1825-0097' AS setting_value
    UNION ALL SELECT 'orcidIsVerified', '1'
    UNION ALL SELECT 'orcidAccessToken', '00000000-1111-2222-3333-444444444444'
    UNION ALL SELECT 'orcidAccessScope', '/activities/update'
    UNION ALL SELECT 'orcidRefreshToken', '55555555-6666-7777-8888-999999999999'
    UNION ALL SELECT 'orcidAccessExpiresOn', '2046-10-01 00:00:00'
  ) v
  WHERE s.submission_id = 5             -- OPS: 1
    AND a.email = 'ddiouf@mailinator.com';  -- OPS: 'ccorino@mailinator.com'
  ```

1. Sign in as `dbarnes` and open submission 5, "Genetic transformation of
   forest trees" [OPS: submission 1, "The influence of lactation on the
   quantity and quality of cashmere production"].
2. Open Publication › "Contributors" [OPS: Preprint › "Contributors"].
   Diaga Diouf's row reads "Author" [OPS: Carlo Corino's].
3. Open "Publication Settings" and press "Schedule For Publication" in
   the header. In "Review Publishing Details" set Publication Stage
   "Version of Record", choose "Assign To Current/Back Issue" and "Vol. 1
   No. 2 (2014)", press "Confirm", then "Publish" in the window that
   reads "This will be published immediately in Vol. 1 No. 2 (2014)."
   [OPS: press "Post" in the header, then "Post" in "Post the preprint".]
4. Open the install's error log and find the line "Request body
   (without put-code):", the work sent to ORCID. The default test
   dataset's `config.inc.php` sets `log_channel = errorlog`, so the
   lines go to PHP's or the web server's error log; on a stock
   configuration's `daily` channel they are in
   `{files_dir}/logs/app-<date>.log`.

**Expected**: each contributor's role in `contributor-role`, inside
`contributor-attributes`, as ORCID's work format defines it and as 3.5
sends it:

```json
"contributor-attributes":{"contributor-sequence":"first","contributor-role":"AUTHOR"}
```

**Observed** (OJS and OPS alike):

```json
"contributors":{"contributor":[{"credit-name":"Diaga Diouf","contributor-attributes":{"contributor-sequence":"first","0":{"contributor-role":"AUTHOR"}},"contributor-orcid":{…}}]}
```

A later line, written by the queued deposit job after "Submitting
reviews for submission 5", is
`POST https://api.sandbox.orcid.org/v3.0/0000-0002-1825-0097/work`,
the deposit sending that body. With "Translator" also ticked in the
contributor's "Edit" window, the attributes read
`{"contributor-sequence":"first","0":{"contributor-role":"AUTHOR"},"1":{"contributor-role":"CHAIR_OR_TRANSLATOR"}}`.

## Cause

`PKP\orcid\PKPOrcidWork::buildOrcidContributors()` (lib/pkp
`classes/orcid/PKPOrcidWork.php`, lines 268–273) appends each mapped role
to the attributes array as a new list element:

```php
collect($author->getContributorRoleIdentifiers())
    ->map(fn (string $identifier) => self::getContributorRolesOrcid($identifier))
    ->filter()
    ->each(function (string $role) use (&$contributor) {
        $contributor['contributor-attributes'][] = ['contributor-role' => $role];
    });
```

`$contributor['contributor-attributes']` is already an associative array
holding `contributor-sequence`, so `[]` adds integer keys 0, 1, …, and
`json_encode()` writes an object with keys `"0"`, `"1"`, each holding a
nested `{"contributor-role": …}`. ORCID's 3.0 work schema
(`common-3.0.xsd`, type `contributor-attributes`) holds exactly two
optional elements, `contributor-sequence` and one `contributor-role`.

The line came with commit 52d3a0f8e7 ("Contributor Roles and Type"),
which replaced the contributor's user group with selectable contributor
roles, several per contributor. Before it, the method set
`$contributor['contributor-attributes']['contributor-role'] = $role` from
the user group's name; the new code kept the mapping but turned the one
assignment into a loop of appends.

Reach:

- OJS and OPS: the action class `APP\orcid\actions\SendSubmissionToOrcid`
  (`classes/orcid/actions/SendSubmissionToOrcid.php` in each app) builds
  the work in `getOrcidWork()`, called from
  `PKPSendSubmissionToOrcid::execute()`. That runs on every publish (the
  lib/pkp listener `classes/observers/listeners/SendSubmissionToOrcid.php`
  calls it) and when a contributor completes the authorization of an
  already published item (`VerifyIdentityWithOrcid`).
- OMP: `SendSubmissionToOrcid::getOrcidWork()` returns null and
  `canDepositSubmission()` is false, so a press sends no works (code).
- Reviews sent to ORCID (`DepositOrcidReview`) carry no contributors
  (code).
- No other code writes `contributor-attributes` or calls
  `getContributorRolesOrcid()` (searched in OJS, OMP and OPS with their
  `lib/pkp`).

## Proposed fix

Set the one role ORCID's format allows, in place, choosing "Author" when
the contributor holds it and the first mapped role otherwise
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/orcid-work-contributor-role-numbered-key/fix.diff),
lib/pkp `classes/orcid/PKPOrcidWork.php`):

```diff
-            collect($author->getContributorRoleIdentifiers())
+            // ORCID's work schema holds one contributor-role per contributor:
+            // prefer Author, as the Crossref export does, else the first mapped role.
+            $roles = collect($author->getContributorRoleIdentifiers())
                 ->map(fn (string $identifier) => self::getContributorRolesOrcid($identifier))
-                ->filter()
-                ->each(function (string $role) use (&$contributor) {
-                    $contributor['contributor-attributes'][] = ['contributor-role' => $role];
-                });
+                ->filter();
+            $role = $roles->contains('AUTHOR') ? 'AUTHOR' : $roles->first();
+            if ($role) {
+                $contributor['contributor-attributes']['contributor-role'] = $role;
+            }
```

The fix is in the one shared builder, so OJS and OPS and both paths that
send a work are covered. It restores 3.5's shape and keeps what
52d3a0f8e7 was for: the role still comes from the contributor roles.
It follows the Crossref export's "Author first" rule for an organization
contributor (`ArticleCrossrefXmlFilter::createContributorsNode()`), but
differs in the fallback. Crossref falls back to the first raw role
identifier (`$contribRoleIds[0]`), which may be a role with no ORCID
value. This fix falls back to the first role that maps to an ORCID value,
so a contributor holding a journal-defined role beside Translator still
goes out as `CHAIR_OR_TRANSLATOR` instead of with no role.

Tried on OJS and OPS `main`: with the fix in, the steps send
`{"contributor-sequence":"first","contributor-role":"AUTHOR"}`, and the
rest of the work is identical to the unfixed one. Neighbour check, walked
with the fix in and out: a contributor with "Author" and "Translator"
ticked goes out with the one role `AUTHOR` with the fix and with keys
`"0"` and `"1"` without it, and the rest of the work is the same both ways.

**Alternatives**:

- One `contributor` entry per role, repeating the name, would keep every
  role. But it changes how ORCID lists the contributors, and how ORCID
  displays a repeated contributor was not checked.
- Taking the first role alone would follow the order of the journal's
  role list, so a contributor listed as Translator and Author could go
  out as `CHAIR_OR_TRANSLATOR`.

**What goes with it**:

- No data repair: nothing is stored wrong in the database. The deposit
  builds the whole body afresh each time it sends a work (code), so a
  work already sent from `main` is corrected whenever it is sent again.
- The guard: a unit test. No test of `PKPOrcidWork` or `OrcidWork`
  exists, `buildOrcidContributors()` is private, and `build()` pulls in
  `Repo`, `Application` and the plugin registry. So pull the role choice
  into a public static helper beside `getContributorRolesOrcid()` (say
  `getContributorRoleOrcid(array $identifiers): ?string`), and test it
  for Author with Translator (`AUTHOR`), Translator alone
  (`CHAIR_OR_TRANSLATOR`), an unmapped role beside Translator
  (`CHAIR_OR_TRANSLATOR`) and an unmapped role alone (null).

Small: a few lines in the shared builder, moved into one static helper
so a plain unit test reaches the role choice without building a work.

## Evidence

- Kept script:
  [shared/playwright/checks/issues/orcid-work-contributor-role-numbered-key/walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/orcid-work-contributor-role-numbered-key/walk.js)
  with its `lib.js`; its header gives the command
  (`PROBE_FEATURE=<dataset fleet feature> PROBE_AGENT=<id> [MODE=nb] node bin/probe.js <ojs|ops|all> …/walk.js`,
  `PKP_E2E_LINE=stable-3_5_0` in front for 3.5). It runs on an install
  loaded from PKP's default dataset (pkp/datasets
  [80d7524e](https://github.com/pkp/datasets/commit/80d7524e1c5ad8c01bbfde7c7b184b4d6c19592e),
  2026-12-20), PHP 8.3, PostgreSQL, with outbound HTTP going nowhere, so
  each deposit then fails at connection (`cURL error 7`), which is the
  test install's doing. The dataset's config logs to `errorlog`, so the
  walk read the lines from the server's error output. The SQL copies what
  `PKP\orcid\actions\VerifyIdentityWithOrcid` stores for an author.
- main (ojs 66a863333d, lib/pkp 9ad78fb9db; ops 58e50592eb, lib/pkp
  9c2fa5dd11, the same `PKPOrcidWork.php`): steps walked on OJS and OPS.
  The fix trial walked the steps (fix in) and the neighbour (`MODE=nb`,
  fix in and out) on both apps, each after a reset; `fix.diff` is one
  diff for both app roots. The OJS steps walk ran before the script's
  publish helper picked the asking window by excluding the workflow
  dialog (needed on 3.5); every other walk ran on the kept script as it
  is.
- 3.5 (ojs e674e90135, ops 174984c98e, lib/pkp 9d0bd86381): steps walked
  on OJS and OPS; the work reads
  `"contributor-attributes":{"contributor-sequence":"first","contributor-role":"AUTHOR"}`.
  3.5 has no contributor roles: the role comes from the contributor's
  user group ("Author"), and the ORCID log is `{files_dir}/orcid.log`.
  Code: `buildOrcidContributors()` sets `['contributor-role']` from
  `USER_GROUP_TO_ORCID_ROLE`; 52d3a0f8e7 is not on the branch.
- 3.4 (code; ojs `upstream/stable-3_4_0` 56a16de500, ops b664458f8e, both
  with orcidProfile f0c6c3d; lib/pkp `origin/stable-3_4_0` c0bff44f51):
  `OrcidProfilePlugin.php` line 1616 sets
  `$contributor['contributor-attributes']['contributor-role'] = $role`.
- 3.3 (code; ojs 470a578c08, ops 0d8ac417dd, both with orcidProfile
  4a8e07c; lib/pkp 1b0700cb7f): `OrcidProfilePlugin.inc.php` line 1471,
  the same assignment.
- Introduced: `git blame` on lines 268–273 gives 52d3a0f8e7 (jyhein,
  2025-11-11), PR `pkp/pkp-lib#11765` "Contributor Roles and Type",
  merged 2025-11-20; its issue `pkp/pkp-lib#11378` as the other reports
  on that PR name it. The diff replaces the user-group assignment
  shown in the Cause.
- Schema: ORCID's `common_3.0/common-3.0.xsd` in ORCID/orcid-model
  (`master`), type `contributor-attributes`.
- Upstream search 2026-12-21 (pkp/pkp-lib, pkp/ojs, pkp/ops,
  pkp/ui-library; words "orcid contributor role", "orcid
  contributor-attributes", "orcid work contributor-role", "orcid deposit
  role", and `buildOrcidContributors`, `getContributorRolesOrcid`,
  `PKPOrcidWork`): only `pkp/pkp-lib#12152` and the PR that brought the
  code.
- Unverified: what ORCID's API answers to the work (it drops the unknown
  members or refuses the work); that needs member sandbox credentials.
  The role values are written in capitals (`AUTHOR`) while the schema's
  documentation lists them in lower case (`author`); 3.5 sends the same
  capitals, and whether ORCID accepts them was not checked.
