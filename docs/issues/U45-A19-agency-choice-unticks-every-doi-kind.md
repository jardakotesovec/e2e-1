# Saving a DOI registration agency can untick every DOI kind and leave the DOIs page blank

- **Severity** medium
- **Effort** medium
- **Kind** defect
- **Crash** script
- **Affects**
  - main: OJS, OPS
  - 3.5: OJS, OPS
  - 3.4: OJS, OPS (code)
  - 3.3: none (code; no registration agency setting)
- **Introduced** `pkp/pkp-lib#8643` for `pkp/pkp-lib#8310` · [2d1ba43f39](https://github.com/pkp/pkp-lib/commit/2d1ba43f39a4fe418c1574dc2981d21868bb5292) · 2023-02-15 · Erik Hanson (ewhanson)
- **Upstream** none found (2026-12-22)
- **Tracked in** spec U45 [A19](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#a19)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5, parts on claude-opus-5-6

Update 2026-12-22: the severity is lowered from high to medium, because
some journals have a way back on screen and the others need an unusual
order of ticking. A preprint server never deposits automatically, which
the report had wrong.

## Summary

A manager ticks kinds of DOI under "Items with DOIs", then chooses
Crossref or DataCite as the registration agency and presses "Save". The
save drops the kinds the agency does not register, as it should. But when
a dropped kind was ticked earlier than one that stays, the save also
damages the setting. From the next page load every kind reads unticked,
and the DOIs page shows no list, because its script fails. The save said
"Saved".

DOIs can then no longer be assigned, deposited or edited by hand, and the
kinds cannot be ticked again: "Save" refuses them. Only a journal with
"Automatic Deposit" on still registers DOIs; on a preprint server that
setting has no effect
([pkp-e2e#1272](https://github.com/pkp/e2e/issues/1272)). Some journals
can get out by choosing DataCite and then Crossref again, which nothing
on screen suggests. Other journals, and preprint servers, have no way
back on screen once the page has been reloaded.

Which setups meet it depends on the order the boxes were ticked in, over
all saves, not on their order on screen:

- **Crossref, on a journal with galleys and "Peer Review" ticked:** every
  time the boxes are ticked from top to bottom.
- **Crossref, on a journal without "Peer Review"** (3.5 and 3.4 do not
  offer it): only when "Issues" or "Articles" was ticked after the
  galleys, for example added later.
- **Crossref, on a preprint server:** only when "Preprints" was unticked
  and ticked again after the galleys.
- **DataCite, on a journal:** only when "Peer Review" was ticked before
  another kind.

## Impact

- **Lost.** The DOIs page, the choice of kinds on the Setup tab, and with
  them the registration of new DOIs ("Automatic Deposit" is off by
  default). No DOI is deleted, and the setting still names the kinds that
  stay, but in a form the two screens cannot read.
- **Who.** A manager who turns on DOIs for galleys, or on a DataCite
  journal for peer reviews, before choosing the agency. "Articles"
  ("Preprints") alone, the default, is safe. The agency is usually chosen
  once.
- **Way round.** Until the page is reloaded, the Setup tab still shows the
  right boxes, and pressing "Save" there repairs the setting; nothing
  tells the manager to. Later, a journal with "Peer Review" can enable the
  "DataCite Manager Plugin", choose "DataCite", choose "Crossref" again
  and tick "Peer Review" again. That fails where "Issues" or "Articles"
  was ticked after the galleys, and a preprint server ships no second
  agency. Choosing "None" and then the agency again repairs nothing. What
  is left is a REST call, `PUT /api/v1/contexts/{id}` with the kinds as a
  list, or an edit of the database. Once repaired, the setting stays
  right when the same agency is saved again.

Medium: DOI registration stops after a save that said "Saved". But the
one order of ticking a manager is likely to use that leads here, on a
journal with galleys and "Peer Review", has the way back through
DataCite. The cases with no way back need a kind ticked out of screen
order. It would be high if one of those turned out to be common.

## Steps to reproduce

Preconditions:
- PKP's default test dataset for the version you test, `main` or
  `stable-3_5_0` (OJS or OPS), freshly loaded. Its `publicknowledge`
  journal (preprint server) has DOIs on, "Items with DOIs" set to
  "Articles" ("Preprints") only, no DOI prefix and no registration agency
  plugin enabled.
- No other setup: `dbarnes` is its Journal editor (Preprint Server
  manager) and can change its settings.

On a journal:
1. Sign in as `dbarnes`.
2. Settings › Website › "Plugins": tick "Crossref Manager Plugin".
3. Settings › Distribution › "DOIs" › "Setup". Under "Items with DOIs"
   "Articles" is ticked. Tick "Article galleys, such as a published
   PDF", then "Peer Review". [3.5, which has no "Peer Review" kind:
   tick "Issues" after the galley box.]
4. In "DOI Prefix" type `10.1234` (the dataset has none, and the form is
   refused without one) and press "Save": "Saved".
5. Open the DOIs page, `/index.php/publicknowledge/dois`: it lists the
   journal's articles.
6. Settings › Distribution › "DOIs" › "Registration": choose "Crossref"
   in "Registration Agency", type "Public Knowledge Project" in
   "Depositor name" and `dbarnes@mailinator.com` in "Depositor email",
   and press "Save": "Saved".
7. Reload the page and open "DOIs" › "Setup". Without the reload the
   boxes still look right.
8. Open the DOIs page.

Trying to put the kinds back:

9. On "Setup", tick "Articles", then "Peer Review". [3.5: "Articles",
   then "Issues".]
10. Press "Save".

On a preprint server, the same steps with step 3 as: untick
"Preprints", tick "Preprint galleys, such as a published PDF", tick
"Preprints" again (both ticked, the galley box first). Step 9 ticks
"Preprints".

**Expected:** step 7 lists "Articles", "Issues" and "Peer Review" with
"Articles" and "Peer Review" ticked; the galley box is gone, since
Crossref does not register galleys. Step 8 lists the articles as in
step 5. On a server, "Preprints" stays ticked and the DOIs page lists
the preprints.

**Observed:** step 7 lists "Articles", "Issues" and "Peer Review", none
ticked. Step 8 shows the heading "DOIs" and an "Articles" tab with
nothing under it but its name: no "Article DOIs" list, no "Search",
"Bulk Actions" or "Filters", no items. The browser console holds:

```
TypeError: this.enabledDoiTypes.includes is not a function
```

Step 9: ticking "Articles" ticks all three boxes at once, and ticking
"Peer Review" unticks all three. Step 10 is refused with the notice "The
form was not saved because 1 error(s) were encountered. Please correct
these errors and try again." and "This is not a valid array." under
"Items with DOIs"; the save request sent `enabledDoiTypes=false` and
answered 400. The server's error log gains, for that save:

```
Plugin APP\plugins\generic\crossref\CrossrefPlugin failed to handle the hook Context::validate
TypeError: array_diff(): Argument #1 ($array) must be of type array, string given in …/plugins/generic/crossref/CrossrefPlugin.php:312
```

The DOIs page stays blank. A "Save" on "Setup" that touches no box, only
the prefix for example, is accepted, and the damage stays.

On the server: "Preprints" unticked in step 7, the DOIs page's
"Preprints" tab empty with the same error, and step 10 refused the same
way (`enabledDoiTypes=true`, the log line from `CrossrefPlugin.php:252`).
On 3.5 the journal shows "Articles" and "Issues" unticked, and both DOIs
page tabs are empty, the error logged once for each.

With only "Articles" and the galley box ticked in step 3 (the dropped
kind last), the galley box goes, "Articles" stays ticked and the DOIs
page lists the articles.

## Cause

`PKPContextController::editDoiRegistrationAgencyPlugin()` (lib/pkp
`api/v1/contexts/PKPContextController.php`, from line 551) runs on the
Registration tab's "Save". When the agency differs from the stored one,
it filters the context's `enabledDoiTypes` down to the agency's
`getAllowedDoiTypes()` with
`array_intersect($enabledPubObjectTypes, $allowedPubObjectTypes)`
(line 652) and saves the result.
`array_intersect()` keeps the first array's keys, so a dropped kind
before a kept one leaves a gap: `[0 => 'publication', 2 => 'peerReview']`.

The setting is a list (each app's `schemas/context.json`,
`"type": "array"`). `PKPSchemaService::coerce()` keeps the keys, and
`DAO::convertToDB()` stores the array with `json_encode()`, which writes
an array with a gap as an object. The reproduction read
`{"0":"publication","2":"peerReview"}` from `journal_settings`
(`{"1":"publication"}` from `server_settings`).

PHP reads it back as a keyed array, which the PHP readers handle
(`in_array()`, `empty()`). In the browser it arrives as an object, and
three readers there expect an array:

- `PKPDoisHandler::index()` puts it in the DOIs page's arguments, and
  the app's `DoisHandler::getAppStateComponents()` builds the list
  panels from them. Their app variants call
  `this.enabledDoiTypes.includes(…)` (ui-library `DoiListPanelOJS.vue`
  line 28, `DoiListPanelOPS.vue` line 27), and the error stops the list
  from rendering.
- The Setup form (`DoiSetupSettingsForm`) gives it to "Items with DOIs"
  (`FieldOptions`). Its checkboxes are bound to an object rather than an
  array, so none reads ticked and a tick sets the whole value to `true`
  or `false`. The save then posts a boolean, which validation refuses.
  With no box touched, the form posts `enabledDoiTypes[0]=…` and
  `enabledDoiTypes[2]=…`, which is accepted and stored with its gap again.
- `SettingsPage.vue` (ui-library `src/components/Container/`, line 143)
  runs `fieldValues.filter(…)` on the Setup form's value after a
  Registration save that changes the agency. On the first such save the
  value is still an array, so the open page shows the right boxes and a
  Setup "Save" posts a proper list. After a reload it is an object, and
  every later change of agency throws `filter is not a function` in the
  browser: the server has saved, but no "Saved" shows and the boxes stay
  unticked until the next reload.

The stored order follows the order the boxes were ticked: `FieldOptions`
(not orderable) appends each tick to the value. A new journal or server
starts with `["publication"]`.

Choosing another agency filters again but keeps the keys, so it closes a
gap only by dropping every kind after it. DataCite drops only
`peerReview`: `{"0":"publication","2":"peerReview"}` becomes
`["publication"]`, while `{"0":"publication","2":"issue"}` stays as it
is. After damage by DataCite, choosing Crossref helps in the same way only
where galleys are the one kind ticked after "Peer Review" (read in the
code). "None" returns before the filter.

Reach:

- The DOIs page and the Setup tab on OJS (Crossref and DataCite) and OPS
  (Crossref), walked. On 3.5 and 3.4 DataCite registers every kind a
  journal offers, so only Crossref leads there (read in the code).
- OMP ships no agency plugin, so nothing filters its kinds. A press that
  installs one from elsewhere runs the same code, and would meet the
  fault if that plugin drops a kind placed before one it keeps (read in
  the code).
- An upgrade from 3.3 does not lead here by itself: 3.3's DOI form saved
  issues, articles and galleys in that order, and the 3.4 upgrade reads
  the rows in no stated order, normally the same one, so the galleys come
  last (read in the code).
- A refused Registration save leaves the gap too: the agency and the
  filtered list are saved (lines 611–660) before the agency's own fields
  are validated (line 671), so a save refused for, say, a bad depositor
  email stores both, with no "Saved" (read in the code).
- The REST API: `GET /api/v1/contexts/{id}` returns `enabledDoiTypes` as
  an object to every client (read in the code, not run).
- The PHP readers: `Context::isDoiTypeEnabled()`, `DoisEnabledPolicy`,
  OJS `doi\DAO` and the repositories read the stored value correctly, so
  assignment goes on (read in the code).
- Automatic deposit: `Repo::doi()->depositAll()` reads the stored value
  correctly too, so on OJS the daily task `PKP\task\DepositDois` still
  deposits (walked).
- The posted value: Crossref's
  `validateAllowedPubObjectTypes()` (`Context::validate` hook) calls
  `array_diff()` on the posted value, so step 10's boolean throws the
  logged TypeError above; `Hook::run()` catches it as a plugin failure,
  and the request still answers 400 (reproduced).
- The same mistake, harmless: each app's `DoiSetupSettingsForm`
  filters the kind options with `array_filter()`, which also leaves a
  gap (`{"0":…,"1":…,"3":…}` under Crossref on a journal). The options
  render anyway, because `v-for` walks an object (the dropped-kind-last
  case in Observed).

## Proposed fix

A proposal, tried on `main` as
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/fix.diff):
with it, the Steps store `["publication","peerReview"]` on the journal
and `["publication"]` on the server, step 7 shows the kept kinds
ticked, and step 8 lists the articles (preprints).

Recommended: make the filter's result a list again, in the one place
that filters the setting.

```php
// PKPContextController::editDoiRegistrationAgencyPlugin()
$filteredPubObjectTypes = array_values(array_intersect($enabledPubObjectTypes, $allowedPubObjectTypes));
```

This is the code base's pattern for a filtered list
(`FormComponent::removeField()`, `PKPSiteService`, the funder
controller's `grants`). The `!=` comparison below it is also true when
only the keys change, so with the fix in, a change of agency re-indexes a
setting already stored with a gap.

The other writers of the setting already store lists: the Setup form
posts an array, and the 3.4 upgrade (lib/pkp's `PKPI7014_DoiMigration`,
with OJS's `I7014_DoiMigration` adding `issue`) pushes onto one.

**Alternatives:**

- Re-indexing every `"type": "array"` prop in
  `PKPSchemaService::coerce()`: it covers every writer, but changes how
  every array prop is stored, and some may be keyed by design (not
  checked).
- `array_values()` in `PKPDoisHandler` or the apps'
  `DoisHandler::getAppStateComponents()` and the Setup form, or
  `Object.values()` in the ui-library's three readers: a guard at each
  reader. It leaves the stored record and the REST API wrong.

**What goes with it:**

- Repair: the code change alone leaves a damaged journal or server
  broken. Tried: after the change both screens were still broken, until
  the manager chose "None", saved, chose Crossref again and saved. That
  works but shows no "Saved" and logs the `filter` error, so an upgrade
  migration should do it instead (not written).
- The migration re-indexes `enabledDoiTypes` with `array_values()` in the
  app's context settings table: `journal_settings`, `server_settings`,
  and `press_settings` for a press with an outside agency plugin. One
  shared class in pkp-lib can take the table from the app, as
  `PKPI7014_DoiMigration` does with `getContextSettingsTable()`.
- Each app's `dbscripts/xml/upgrade.xml` has to list it, for the next
  `main` release and, with a backport, for a 3.5 point release. It is safe
  to run twice, so it can be listed in both, as
  `I13128_FixEmailUrlLinks` is.
- The options' `array_filter()` in each app's `DoiSetupSettingsForm`
  can take `array_values()` too, for a clean config.
- Backport: it applies as written to 3.5 (the same line, 639) and to
  3.4 (`api/v1/contexts/PKPContextHandler.php` line 614).
- Guard: an e2e scenario in U45 (a Planned item): tick every kind from
  top to bottom, choose Crossref, then reload the Setup tab and open the
  DOIs page.

Medium: one line in pkp-lib, plus an upgrade migration, listed in each
app, for the sites that would otherwise stay broken after the update.

## Evidence

- Kept script that takes the Steps in the browser on OJS and OPS (OMP
  is skipped, since it ships no agency plugin), on an install loaded
  from PKP's default test dataset:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/walk.js)
  (steps 1–8), run with
  `PROBE_FEATURE=issues PROBE_AGENT=walk node bin/probe.js all shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/walk.js`;
  `WALK=neighbour` in front takes the dropped-kind-last case.
  `WALK=auto` takes the Steps with a DOI assigned to one published work
  before the agency is chosen and "Enable automatic depositing" ticked in
  step 6, then runs the daily deposit task by its name
  (`php lib/pkp/tools/scheduler.php test --name='PKP\task\DepositDois'`).
  Steps 9–10 are
  [wayround.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/wayround.js),
  run the same way right after walk.js, without a reset. Both read the
  stored `enabledDoiTypes` from the database beside the screens.
- The orders of ticking and the ways back:
  [wayback.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/wayback.js),
  `CASE=<case>` in front, on a freshly loaded install for each case; its
  head lists the cases. Walked 2026-12-22 on `main` and 3.5, `datacite`
  and `repair` on `main` only.
- The fix, tried 2026-12-22 on the `main` tips below:
  `node bin/try-fix.js apply shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/fix.diff ojs ops`,
  then walk.js, and `CASE=repair` on an install walk.js had damaged before
  the change, then
  `node bin/try-fix.js revert shared/playwright/checks/issues/agency-choice-unticks-every-doi-kind/fix.diff ojs ops`.
  The neighbour check (`WALK=neighbour`, the dropped kind last) was walked
  with the fix in on 2026-10-01, at OJS bade233f73 and OPS c8af945bb7, and
  without it on 2026-12-22, with the same result. The migration was not
  written or tried.
- Walked 2026-12-22 on PostgreSQL (first walked 2026-10-01, with the same
  result), each install freshly loaded from pkp/datasets 68c0a808
  (2026-12-21), `<app>/main/pgsql` and `<app>/stable-3_5_0/pgsql`, no
  upgrade needed:
  - main: OJS dee1cf2291 (lib/pkp 5e06408cbf, ui-library 2d8999b9,
    crossref ea9ce1c), OPS 17927c3c95 (lib/pkp 9c2fa5dd11, ui-library
    f8f56a67, crossref 41b061e); OMP 23029face read only.
  - stable-3_5_0: OJS 779e32b9e9 (ui-library 0f33b2fc, crossref
    a291742), OPS 64e0b29a16 (ui-library 71c96fb7, crossref ec3d248),
    lib/pkp 9d0bd86381.
  - Automatic deposit (`WALK=auto`), `main` only: on OJS the DOI of
    article 17 went from "Unregistered" to "Error" in the database,
    because the deposit was tried and the test install reaches no agency.
    On OPS the command answered "No matching scheduled task found." and
    preprint 2's DOI stayed "Unregistered".
  - On 3.5 `php lib/pkp/tools/scheduler.php list` names `DepositDois` on
    OJS and not on OPS. On 3.4 OJS's `registry/scheduledTasks.xml` names
    it and OPS's does not (code).
  - `json_encode()` does not depend on the database, so MySQL should
    store the same object; MySQL not checked.
  - The log lines are from the installs' PHP server logs.
- 3.4, by code:
  - pkp-lib `stable-3_4_0` at c0bff44f51: the same filter in
    `api/v1/contexts/PKPContextHandler.php` line 614, and 2d1ba43f39 is
    on the branch; `DAO::convertToDB()` `json_encode()`s arrays.
  - ui-library `stable-3_4_0` at a82664be: `DoiListPanelOJS.vue` calls
    `this.enabledDoiTypes.includes(…)`.
  - OJS `stable-3_4_0` at 1f58386677: Crossref (plugin at 707c6854b6)
    accepts publication and issue, DataCite publication,
    representation and issue. OPS `stable-3_4_0` at b3c5d13f50: Crossref
    (plugin at 488b2056d5) accepts publication only.
- 3.3, by code: pkp-lib `stable-3_3_0` at 1b0700cb7f has no
  `enabledDoiTypes` or `getAllowedDoiTypes()`; DOIs are set in the DOI
  plugin there, with no registration agency choice.
- Introduced: `git blame` on the filter line in pkp-lib `main` gives
  2d1ba43f39 ("pkp/pkp-lib#8310 Allow DOI agency plugins to limit DOI
  types"), committed to `api/v1/contexts/PKPContextHandler.php` and
  moved since without change. It was merged as PR `pkp/pkp-lib#8643`
  (merge 857b95d229, 2023-02-16, branch `ewhanson/i8310_allowedTypes`).
- Upstream search in pkp/pkp-lib, pkp/ojs, pkp/ops and pkp/ui-library:
  `enabledDoiTypes`, "includes is not a function", DOI agency kinds
  unticked, "Items with DOIs", DOIs page empty with Crossref,
  `editDoiRegistrationAgencyPlugin`, `getAllowedDoiTypes`.
- Not driven: the REST API's context answer and the `PUT` way round; a
  refused Registration save.
- An upgrade from 3.3 was read, not run: `_getFormFields()` of the DOI
  plugin's settings form on `stable-3_3_0` (`enableIssueDoi`,
  `enablePublicationDoi`, `enableRepresentationDoi`; OPS has the last
  two), and `PKPI7014_DoiMigration` with OJS's `I7014_DoiMigration`, whose
  query has no `ORDER BY`. How many journals tick a kind after the galleys
  is not known.
