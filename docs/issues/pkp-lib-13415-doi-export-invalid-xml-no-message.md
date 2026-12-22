# On 3.5, an "Export DOIs" that fails the Crossref schema check closes with no file and no message

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: none (fixed by `pkp/pkp-lib#13507`)
  - 3.5: OJS, OPS
  - 3.4: OJS, OPS (read in the code; an "Error" window says the export failed, not why)
  - 3.3: none (read in the code; no DOIs page, and the Crossref export tool lists each error)
- **Introduced** `pkp/ui-library#286` for `pkp/pkp-lib#8919` · [7f13651e91](https://github.com/pkp/ui-library/commit/7f13651e9137170ee513e98c61b2cf8127796168) · 2023-10-02 · Jarda Kotěšovec (jardakotesovec)
- **Upstream** pkp/pkp-lib#13415 (open), this report's origin; no pull request names it. pkp/pkp-lib#10316 (open), covering the reason the error leaves out, on 3.4 and 3.5. pkp/pkp-lib#13507 (closed) fixed both on `main` and on `ore` (pkp/pkp-lib#13542, pkp/ui-library#1020, pkp/ojs#5943), not on 3.5
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), the rows of `pkp/pkp-lib#13415` and `pkp/pkp-lib#10316`
- **Checked** 2026-12-09, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5, parts on claude-opus-5-6

## Summary

On a 3.5 journal or preprint server that registers DOIs with Crossref,
an editor ticks works on the DOIs page and chooses "Export DOIs". Before
it builds the file, the Crossref plugin checks the record against
Crossref's published schema, on the server, before anything is sent to Crossref.
When one ticked work breaks a rule of that schema (here a contributor's
family name over 60 characters), the whole export is refused: no file
comes for any of the ticked works. The confirmation window closes, and
no window or notice says that the export was refused or why.

The editor cannot tell a refused export from one still on its way.

Only "Export DOIs" is covered here. "Deposit DOIs" for the same work
skips that check on 3.5 and sends the record to Crossref, which decides.
On 3.4 the same export opens an "Error" window that says the export
failed, but not which work or rule.

## Impact

- **Lost:** the export file for every ticked work, and the reason.
  Nothing stored changes.
- **Who:** editors and managers of journals and preprint servers on 3.5
  that use Crossref, whenever a ticked work holds a value Crossref's
  schema does not take: a name over 60 characters, an ORCID iD that is
  not an `https://orcid.org/` address, or an article without a
  publication date (the Crossref error quoted in `pkp/pkp-lib#13415`).
- **Way round:** none on the page. Exporting a smaller selection finds
  the work; the rule it breaks has to come from Crossref's submission
  log or from reading the record against Crossref's schema.

Medium: the export, which editors use to check or hand-deposit records
beside "Deposit DOIs", fails with no word for a selection holding such a
work; most records pass the check. It sits above low because nothing
on the page says the export failed or why; it would be high if the
deposit failed the same way, which was not shown.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `stable-3_5_0` (OPS in square
  brackets).
- The server can reach crossref.org: the Crossref plugin checks every
  export against Crossref's schema, which it downloads from there.

1. Sign in as `dbarnes`.
2. Settings › Website › "Plugins": tick "Crossref Manager Plugin".
3. Settings › Distribution › "DOIs" › "Setup": "DOI Prefix" `10.1234`;
   "Save".
4. "Registration": "Crossref"; "Depositor name"
   `Public Knowledge Project`, "Depositor email"
   `dbarnes@mailinator.com`; "Save".
5. Open submission 17, "Antimicrobial, heavy metal resistance and
   plasmid profile of coliforms isolated from nosocomial infections in
   a hospital in Isfahan, Iran" [preprint 17, the same title]:
   "Unpublish" ["Unpost"], then "Unpublish" ["Unpost"] in the window.
6. Publication › "Contributors": "Edit" on Vajiheh Karbasizaed; set the
   English "Family Name" to
   `Karbasizaed for the Isfahan Nosocomial Infection Study Group lr1209e`
   (68 characters; Crossref takes at most 60); "Save".
7. Publication › "Title & Abstract": "Schedule For Publication", then
   "Publish" in the window [OPS: "Post", then "Post" in the window].
8. Side menu "DOIs" › "Articles" ["Preprints"]: tick submission 1, "The
   Signalling Theory Dividends: A Review Of The Literature And
   Empirical Evidence" [preprint 2, "The Facets Of Job Satisfaction: A
   Nine-Nation Comparative Study Of Construct Equivalence"], and 17;
   Bulk Actions › "Assign DOIs", then "Assign DOIs".
9. Tick 17 alone; Bulk Actions › "Export DOIs", then "Export DOIs".

**Expected**: an "Error" window, as `main` shows it, the schema's
message as a list item under the sentence:

```
An XML validation error occurred and the XML could not be exported.
Element '{http://www.crossref.org/schema/5.4.0}surname': [facet 'maxLength'] The value has a length of '68'; this exceeds the allowed maximum length of '60'.
```

`main`'s request carries the list as HTML in the `error` field:

```
POST /index.php/publicknowledge/api/v1/dois/submissions/export   400
{"error":"An XML validation error occurred and the XML could not be exported.<ul><li>Element &#039;{http:\/\/www.crossref.org\/schema\/5.4.0}surname&#039;: [facet &#039;maxLength&#039;] The value has a length of &#039;68&#039;; this exceeds the allowed maximum length of &#039;60&#039;.<\/li><\/ul>"}
```

**Observed**: the window closes, the list reloads with nothing ticked,
and no window or notice follows; nothing downloads. The request answers
with a bare sentence the page does not show:

```
POST /index.php/publicknowledge/api/v1/dois/submissions/export   400
{"error":"An XML validation error occurred and the XML could not be exported."}
```

The server log reads:

```
Exception: XML validation failed with: … LibXMLError Object …
Exception: Filter output validation failed, expected "schema(https://www.crossref.org/schemas/crossref5.4.0.xsd)", but found "object" in …/lib/pkp/classes/filter/Filter.php:470
```

Control: the same export with submission 1 [preprint 2] alone ticked
downloads `crossrefplugin-<date>-<time>-articles-1.xml`
[`…-preprints-1.xml`].

## Cause

Two things keep the reason from the editor on 3.5.

The window. ui-library `DoiListPanel.vue` sends each bulk action from
its confirmation's button, with
`error: (response) => this.ajaxErrorCallback(response)` and
`complete: () => this.onBulkActionComplete(closeDialog)`.
`ajaxErrorCallback()` (`src/mixins/ajaxError.js`) opens the "Error"
window. `onBulkActionComplete()` (line 819) then calls `closeDialog()`,
meant for the confirmation. The modal store holds one dialog
(`src/stores/modalStore.js`: `openDialog()` replaces `dialogProps`,
`closeDialog()` clears it), and jQuery runs `error` before `complete`,
so `closeDialog()` closes the "Error" window before it is drawn. This
came with the Vue 3 migration (7f13651e91): on 3.4,
`onBulkActionComplete()` called `this.$modal.hide('bulkActions')`,
which closed the confirmation by name and left the error window open.

The message. `PKPDoiController::exportSubmissions()` (lib/pkp
`api/v1/dois/PKPDoiController.php`, lines 429–433) answers 400 with
the bare `api.dois.400.xmlExportFailed` whenever the agency returns
`xmlErrors`, although `PubObjectsExportPlugin::exportXML()` (each app's
`classes/plugins/PubObjectsExportPlugin.php`) hands back the libxml
errors themselves. OJS's `DoiController::exportIssues()`
(`api/v1/dois/DoiController.php`, line 109) does the same for issues.
This has been so since the DOIs page came (`pkp/pkp-lib#7014`), so 3.4
shows the window with that sentence alone (`pkp/pkp-lib#10316`).

Reach:

- Every refused bulk action on the 3.5 DOIs page closes the same way:
  "Deposit DOIs" or "Export DOIs" with an unpublished work ticked
  answers 400 "One or more invalid publication objects were included
  with the request." and shows nothing (seen on screen, OJS). Any
  action confirmed with no work ticked is refused and closes silently
  too (read in the code). The same change fixes them all.
- The Issues tab (OJS) uses the same component and
  `DoiController::exportIssues()` (read in the code).
- OJS's DataCite plugin returns `xmlErrors` the same way
  (`DatacitePlugin::exportSubmissions()`), so a DataCite export that
  fails its schema check is lost the same way (read in the code).
- "Deposit DOIs" on 3.5: crossref-ojs
  `CrossrefExportPlugin::exportAndDeposit()` collects the same libxml
  errors into `$exportErrors` and never reads them, so the record goes
  to Crossref unchecked (read in the code).

## Proposed fix

Proposed, for the team to decide: cherry-pick to `stable-3_5_0` the
export half of `pkp/pkp-lib#13507` as it was merged on `ore`: ui-library
[95e73650](https://github.com/pkp/ui-library/commit/95e73650056220bfe3a76944fec685b49e2bfc57) (`pkp/ui-library#1020`),
pkp-lib [b34350ab1b](https://github.com/pkp/pkp-lib/commit/b34350ab1bd3a6fca0e62af7a052156f1867e074)
(`pkp/pkp-lib#13542`) and ojs
[87b0ec4048](https://github.com/pkp/ojs/commit/87b0ec40483c0764368aec9109ffb1da0cd8b638)
(`pkp/ojs#5943`), and for OPS the one line of ops
[1d9e29ffc2](https://github.com/pkp/ops/commit/1d9e29ffc249674379cc3b266ee2a14adc3ccfff) (`pkp/ops#1447`).
The cut, as applied to 3.5, is
[fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-export-invalid-xml-no-message/fix-ojs.diff)
and [fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-export-invalid-xml-no-message/fix-ops.diff).

`onBulkActionComplete()` closes the dialog only while it is still the
confirmation:

```diff
 		onBulkActionComplete(closeDialog) {
-			closeDialog();
+			// An error dialog opened by the request has replaced the confirmation dialog
+			if (useModalStore().dialogProps.name === 'bulkActions') {
+				closeDialog();
+			}
```

`PKPDoiController` gains `getXmlExportFailedMessage()`, which lists
each distinct libxml message, escaped, as `<li>` items under the
sentence, and `exportSubmissions()` and OJS's `exportIssues()` answer
with it. The `error` field thus carries HTML; the "Error" window shows
it through `Dialog.vue`'s `v-strip-unsafe-html`, and a REST client gets
the markup, as on `main` and `ore` today. `exportXML()` calls
`libxml_clear_errors()` before the filter runs, so the list holds only
this export's errors: without it, anything libxml buffered earlier in
the same PHP process would be listed too. That matters in a queue
worker that runs many exports; one export request runs `exportXML()`
once, so the walk could not show stale errors either way, and the line
is kept because it costs nothing and matches `main` and `ore`. The
swagger text for the two 400 answers (`docs/dev/swagger-source.json`)
goes with it.

Left out of the cut:

- b34350ab1b's peer-review hunk: 3.5 has no peer-review DOIs.
- b34350ab1b's `locale/en/manager.po` rewording of
  `manager.dois.registrationAgency.errorMessagePreamble`: it is the
  preamble of a deposit's "View error", which this fault does not reach.

Tried on 3.5, on OJS and OPS: with the change in, step 9 shows the
Expected "Error" window and its "OK" closes it; a successful export
(submission 1 [preprint 2] alone) downloads its file and its
confirmation closes, with the change in and out.

**Alternatives**:

- Fix the window alone: the editor would see "An XML validation error
  occurred…" with no reason, which is 3.4's state and
  `pkp/pkp-lib#10316`.
- Close the confirmation only on success, from jQuery's `textStatus` in
  `complete`, as the other list panels close theirs in `success`: it
  works as well, but the backported change keeps 3.5 the same as `main`
  and `ore`.

**What goes with it**:

- The submodule updates in ojs and ops, and the JavaScript rebuilt.
- The deposit half of `pkp/pkp-lib#13507` (`pkp/crossref-ojs#114` and
  `pkp/crossref-ops#73`: no deposit of a record that fails the check, and
  Crossref's failure messages kept for "View error") is a separate
  backport, not needed for this fault.
- 3.4 would need only the message part: lib/pkp
  `PKPDoiHandler::exportSubmissions()` (line 417) and OJS
  `api/v1/dois/DoiHandler.php` line 121 (`exportIssues()`), both
  answering the bare `api.dois.400.xmlExportFailed`; a backport past the
  3.5 LTS is not expected.
- The guard: a Vitest of `DoiListPanel` whose export answers 400 and
  expects the "Error" dialog open afterwards, and a pkp-lib unit test of
  `getXmlExportFailedMessage()`.

Small: commits already merged on `main` and `ore` that apply to
`stable-3_5_0` with only the peer-review hunk dropped, about 30 lines
in all, with the two tests.

## Alternative proposed fix

No second design is needed: most of this fix has since been made on `stable-3_5_0`, and the rest is in open pull requests.

- **The lost window** is fixed. `pkp/ui-library#1098` (merged 2026-12-17) gives each dialog an id, so a confirmation that finishes late closes only itself and not the "Error" window that replaced it. This puts the rule in the dialog store, where every confirmation gets it, and not in `DoiListPanel.vue` as proposed above; a second design made for this comparison, following `main`, came to the same change.
- **The missing reasons** are in `pkp/pkp-lib#14040`, `pkp/ojs#6261` and `pkp/ops#1590` (open on 2026-12-21), which list the schema's errors in that window.

What is left for this issue is to merge those three.

## Evidence

- Kept script:
  [shared/playwright/checks/issues/doi-export-invalid-xml-no-message/walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-export-invalid-xml-no-message/walk.js)
  with its `lib.js`; its header gives the commands for `main` and 3.5.
  Run with the argument `neighbour`, it takes only the successful
  export (steps 1–4, "Assign DOIs" on submission 1 [preprint 2], and
  its export), the check that the fix leaves a good export alone. It runs on an install loaded from PKP's default
  dataset (pkp/datasets
  [4442b7e2](https://github.com/pkp/datasets/commit/4442b7e22a8fcf78af4b837e4c0b717fbd582242), 2026-12-08),
  PHP 8.3, PostgreSQL, with the install's `[proxy]` keys emptied so the
  schema can be fetched from crossref.org. MySQL not checked; nothing
  here depends on the database.
- main (ojs a57f39a5c9, ops 309f8eef78; lib/pkp ec9b4fe8c2;
  ui-library 33d2f897; crossref-ojs f5bf67b, crossref-ops 1b8340e):
  the Steps walked on OJS and OPS, with "Review Publishing Details" ›
  "Confirm" before "Publish"/"Post" in step 7. Step 9 showed the
  Expected window and its "OK" closed it; the Control downloaded the
  file.
- 3.5 (ojs de74352074, ops d32fe2c0b1; lib/pkp ce61febf00; ui-library
  da8eeb50; crossref-ojs ca66178, crossref-ops e45d4a5): the Steps
  walked on OJS and OPS as written; Observed is that walk. No request
  answered 500 and no page script failed.
- 3.4 (read in the code; ojs `upstream/stable-3_4_0` 792fe5d38b, lib/pkp
  `origin/stable-3_4_0` c0bff44f51, ui-library `origin/stable-3_4_0`
  ab1cff85): `DoiListPanel.vue` `onBulkActionComplete()` hides the
  named `bulkActions` modal; lib/pkp `PKPDoiHandler::exportSubmissions()`
  (line 417) and OJS `DoiHandler::exportIssues()` (line 121) answer
  `withJsonError('api.dois.400.xmlExportFailed')`.
- 3.3 (read in the code; ojs `upstream/stable-3_3_0` 8c435cf489, lib/pkp
  `origin/stable-3_3_0` 1b0700cb7f): no DOIs page; the Crossref
  export tool's `PubObjectsExportPlugin::exportXML()` calls
  `ImportExportPlugin::displayXMLValidationErrors()`, which prints each
  message and the XML.
- Introduced: `git blame` of `DoiListPanel.vue` line 820 on 3.5 gives
  7f13651e91 ("I8919 vue3&vite migration (#286)"), which replaced each
  `this.onBulkActionComplete()` with `onBulkActionComplete(closeDialog)`.
  The bare message goes back to pkp-lib 75f5c71339
  (`pkp/pkp-lib#7014`, 2021-06-08, Erik Hanson).
- `pkp/pkp-lib#13507`'s own fix PRs for `main` were `pkp/pkp-lib#13508`,
  `pkp/ui-library#1016`, `pkp/ojs#5928`, `pkp/ops#1447` (and `pkp/crossref-ojs#114`,
  `pkp/crossref-ops#73` for deposits); its `ore` PRs `pkp/pkp-lib#13542`,
  `pkp/ui-library#1020` and `pkp/ojs#5943` were merged on 2026-10-16, with
  the same changes as `main`'s. None of these commits is in the 3.5
  checkouts' history.
- Fix trial on 3.5: the two diffs applied to the 3.5 checkouts, the
  Steps walked, then the successful export walked with the change in and
  again after it was taken out, each walk on a freshly loaded dataset.
- Not covered here: `pkp/pkp-lib#13415`'s deposit part. On 3.5 and 3.4,
  crossref-ojs `CrossrefExportPlugin::depositXML()` keeps no message
  when Crossref answers 200 with `failure_count` above 0, but no test
  install can reach a Crossref account, Crossref's documentation does
  not say which answer a schema failure gets, and `pkp/pkp-lib#13507`
  says Crossref's rejection did show under "View error" before its fix.
  `pkp/pkp-lib#13415`'s other two complaints, the 30-work limit on one
  selection and published articles missing from the DOIs page, are a
  request and a state that could not be shown to be a fault.
- Unverified: how often production records fail Crossref's check.

Report: refresh owed — ui-library `71c96fb7` (`pkp/ui-library#1098` for `pkp/pkp-lib#14039`, 2026-12-17, in the 3.5 apps' pointers) keeps a dialog that replaces another open: a refused DataCite export on 3.5, walked 2026-12-22 for `pkp/pkp-lib#14039`, now opens an "Error" window that says the export failed and still gives no reason. The Crossref walk, the title, the Summary, the severity and the fix (its ui-library half is in) are to be redone; `pkp/pkp-lib#14039` replaces `pkp/pkp-lib#10316`, and its open 3.5 pull requests bring the reasons (2026-12-22)
