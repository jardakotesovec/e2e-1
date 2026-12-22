# "Export DOIs" on a journal issue downloads nothing and leaves its window open with no message

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Crash** script
- **Affects**
  - main: OJS
  - 3.5: none
  - 3.4: none (code)
  - 3.3: none (code; no DOIs page)
- **Introduced** `pkp/ui-library#883` for `pkp/pkp-lib#12509` · [cce6f71d](https://github.com/pkp/ui-library/commit/cce6f71d88e8c25954cf8715983f637411586792) · 2026-07-01 · Taslan A. Graham (taslangraham)
- **Upstream** pkp/pkp-lib#14039 (open), wider: about the agencies' validation errors, and lists this fault too; fix in PR pkp/ojs#6262 (its commit 8cd37019ed), not yet in main (2026-12-22)
- **Tracked in** spec U45 [OJS15](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#ojs15)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

On the "Issues" tab of a journal's DOIs page, a Journal Manager ticks a
published issue and confirms "Export DOIs". The page's script fails in
the browser: no file downloads, no message shows, and the "Export DOIs"
window stays open with its spinner turning, as if still at work, until
"Cancel" is pressed. The manager expects the issue's file and "Items successfully exported", as
for an article.

It fails on every try. The issue can still be registered another way:
"Deposit DOIs" sends it to the agency, and with Crossref the export file
of one of its articles holds the issue's record too, though nothing on
screen says so.

It needs a registration agency (Crossref or DataCite) and "Issues"
ticked under "Items with DOIs", which is off by default.

## Impact

- **Lost**: the export file of every issue. No DOI or status changes.
- **Who**: Journal Managers and Journal editors who download issue
  records, to check them or to register them by hand.
- **Way round**: "Deposit DOIs" sends the issue's record without a file,
  with the journal's own agency account. With Crossref, "Export DOIs" on
  an article of the issue ("Articles" tab) gives a file that also holds
  the issue's record. A DataCite journal with no agency account set up in
  OJS has no way round.

Medium: the export never works for issues, but issue DOIs are an option
that is off by default, and most journals that use them can deposit
instead. It would be high if many journals registered issue DOIs from the
downloaded file.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`, freshly loaded. Its journal
  `publicknowledge` has a published issue, "Vol. 1 No. 2 (2014)", and
  `dbarnes` is its Journal editor.
- The dataset has no DOI prefix, no registration agency and "Issues"
  unticked, so steps 2 to 4 set them.
- [3.5 only: the server must reach `www.crossref.org`, because 3.5 checks
  the file against Crossref's schema and `main` does not.]

Setting up:

1. Sign in as `dbarnes`.
2. Settings › Website › "Plugins": tick "Crossref Manager Plugin".
3. Settings › Distribution › "DOIs" › "Setup": tick "Issues" under "Items
   with DOIs", type `10.1234` in "DOI Prefix", press "Save".
4. "DOIs" › "Registration": choose "Crossref" in "Registration Agency",
   type "Public Knowledge Project" in "Depositor name" and
   `dbarnes@mailinator.com` in "Depositor email", press "Save".
5. Open the DOIs page (`/index.php/publicknowledge/dois`), tab "Issues".
   Tick "Vol. 1 No. 2 (2014)", choose "Bulk Actions" › "Assign DOIs" and
   press "Assign DOIs".

Exporting:

6. Tick "Vol. 1 No. 2 (2014)" again, choose "Bulk Actions" › "Export
   DOIs" and press "Export DOIs" in the window.
7. Press "Export DOIs" in the window again.
8. Press "Cancel".

**Expected:** at step 6 the window closes, the issue's XML file downloads
(`crossrefplugin-<date>-<time>-issues-1.xml`), the page shows "Items
successfully exported" and the issue is unticked. 3.5 does this.

**Observed:** at step 6 nothing downloads and no message shows. The
window keeps its question ("You are about to export DOI metadata records
for 1 item(s) for Crossref. Are you sure you want to export these
records?") and both buttons, with a spinner beside them that does not
stop. The server accepted the export; the browser console holds the
script error:

```
POST /index.php/publicknowledge/api/v1/dois/issues/export   (X-Http-Method-Override: PUT)
200 {"temporaryFileId":1}

TypeError: e.temporaryFileIds is not iterable
```

Step 7 gives the same again, with `{"temporaryFileId":2}`. Step 8 closes
the window, and the issue stays ticked until the page is reloaded.

An article exports as it should: on the "Articles" tab, submission 17
given a DOI ("Bulk Actions" › "Assign DOIs") and then exported downloads
its file, closes the window and shows "Items successfully exported".

## Cause

ui-library's `DoiListPanel.vue` serves both tabs. Its `openBulkExport()`
loops over the answer's `temporaryFileIds`, a list (line 579). For
articles, lib/pkp's `PKPDoiController::exportSubmissions()` answers that
list. For issues, OJS's own `DoiController::exportIssues()`
(`api/v1/dois/DoiController.php`, line 117) still answers one number under
the old name, `temporaryFileId`. The loop gets `undefined` and throws.

The throw happens inside jQuery's `success` callback, so jQuery never
calls `complete`. That callback runs `onBulkActionComplete()`, which
closes the window, reloads the list and unticks the items.

`pkp/pkp-lib#12509` made an article export give two files, the second for
its peer reviews, so the answer became a list. Three pull requests carried
it: `pkp/ui-library#883` changed the shared page,
`pkp/pkp-lib#12605` changed the articles' answer, and `pkp/ojs#5517`
edited `DoiController.php` but left the issues' answer as it was.

Reach:

- Crossref and DataCite, both walked. The mismatch sits after the plugin's
  work, so an agency plugin from elsewhere that exports issues meets it
  too (read in the code).
- An export the server refuses is not affected: ticking an unpublished
  issue too closes the window and shows the "Error" window (walked).
- `exportIssues()` is the only place left that answers a DOI export in the
  old form; OMP and OPS have no issues and use the shared method (read in
  the code).
- The REST API description, `docs/dev/swagger-source.json`, still
  documents `temporaryFileId` for both exports, so it is already wrong for
  articles.

## Proposed fix

The fix is already written: commit
[8cd37019ed](https://github.com/pkp/ojs/commit/8cd37019ed55ef052c929ecbd62dbf625d4c7453)
in the open pull request `pkp/ojs#6262`. The rest of that pull request is
the validation-error work of `pkp/pkp-lib#14039`; if it takes longer, this
commit can be merged without it. Tried alone on today's `main`, as
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/issue-export-dois-window-stays-open/fix.diff).

It lets the issue export answer the list the page reads, as
`exportSubmissions()` does.

```php
// ojs api/v1/dois/DoiController.php, exportIssues()
return response()->json([
    'temporaryFileIds' => [$responseData['temporaryFileId']]
], Response::HTTP_OK);
```

The same diff corrects both entries in `docs/dev/swagger-source.json`.

With it, step 6 gives what Expected says, with Crossref and with
DataCite. An article's export and the refusal of an unpublished issue are
the same with and without it.

**Alternatives:**

- Let `DoiListPanel.vue` accept either name: it keeps two answer formats
  for one action, and each new reader has to know both.
- Answer both names from `exportIssues()`: it spares REST clients the
  change, but the articles' answer already dropped the old name.

**What goes with it:**

- REST clients: a program that exports issues and reads `temporaryFileId`
  has to read the list, as it already must for articles on `main`.
- A DataCite journal whose server has no tar program configured: the
  export has no file to give there, a separate fault
  ([pkp-e2e#1221](https://github.com/pkp/e2e/issues/1221)). With this fix
  alone, the issue export then says "Items successfully exported" and
  downloads nothing, as the article export does today (walked). That
  report's fix gives both exports a file (read in the code).
- No stored data to repair, and no backport: 3.5 and 3.4 use the old name
  on both sides.
- Guard: `cypress/tests/integration/DoiCrossref.cy.js` checks
  `temporaryFileIds` for an article's export only; the same check for
  `issues/export` would have caught this. An e2e scenario (U45) that
  exports a published issue is planned.

Small: one line in one OJS method, the API description and a test.

## Evidence

- Kept script that takes the Steps in the browser, on an install loaded
  from PKP's default test dataset:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/issue-export-dois-window-stays-open/walk.js),
  run with
  `PROBE_FEATURE=issues PROBE_AGENT=walk node bin/probe.js ojs shared/playwright/checks/issues/issue-export-dois-window-stays-open/walk.js`.
  `AGENCY=datacite` in front takes DataCite, `WALK=nb` the neighbour check
  (the refused export of a published and an unpublished issue, and an
  article's export), `WALK=notar` DataCite with `[cli] tar` empty.
- Walked 2026-12-22 on PostgreSQL, each install freshly loaded from
  pkp/datasets 68c0a808 (2026-12-21):
  - main: OJS dee1cf2291 (lib/pkp 5e06408cbf, ui-library 2d8999b9,
    crossref ea9ce1c). OMP and OPS have no issues.
  - stable-3_5_0: OJS 779e32b9e9 (lib/pkp 9d0bd86381, ui-library 0f33b2fc,
    crossref a291742), Crossref only. The issue's file downloaded, the
    window closed and "Items successfully exported" showed.
  - The test installs' outgoing proxy is a dead address. The script empties
    it on 3.5 and for DataCite, so that the server can fetch the agency's
    schema. Nothing was deposited.
  - Nothing here depends on the database; MySQL not checked.
- The fix, tried 2026-12-22 on the `main` tips above:
  `node bin/try-fix.js apply shared/playwright/checks/issues/issue-export-dois-window-stays-open/fix.diff ojs`,
  then the walk with Crossref, with `AGENCY=datacite`, `WALK=nb` and
  `WALK=notar`, then
  `node bin/try-fix.js revert shared/playwright/checks/issues/issue-export-dois-window-stays-open/fix.diff ojs`
  and `WALK=nb` again. The rest of `pkp/ojs#6262` was not part of the
  trial.
- 3.5, by code: `DoiController::exportIssues()` (line 116),
  `PKPDoiController::exportSubmissions()` (line 436) and
  `DoiListPanel.vue` (line 580) all use `temporaryFileId`.
- 3.4, by code: OJS 1f58386677 `api/v1/dois/DoiHandler.php` (line 123),
  pkp-lib c0bff44f51 `api/v1/dois/PKPDoiHandler.php` (line 419) and
  ui-library a82664be `DoiListPanel.vue` (line 562) all use
  `temporaryFileId`.
- 3.3, by code: OJS a75ac8122d has no `api/v1/dois` or `pages/dois`; the
  Crossref plugin exports from its own Tools page.
- Introduced: `git blame` on `DoiListPanel.vue` line 579 gives cce6f71d,
  merged as `pkp/ui-library#883`. `pkp/pkp-lib#12605` is 8899a88fd8 and
  `pkp/ojs#5517` is 04f14061d5, all of 2026-07-01. The issues' line dates
  from 2022 and was right until then.
- The way round through Crossref: the downloaded file of submission 17
  held the issue's `journal_issue` record with its DOI and address. The
  DataCite file of the same article names the issue's DOI only as a
  related identifier. "Deposit DOIs" on an issue was not walked here;
  [the report on U45 OJS4](https://github.com/pkp/e2e/blob/main/docs/issues/U45-OJS4-issue-deposit-dois-stays-unregistered.md)
  walked it.
- Upstream search in pkp/pkp-lib, pkp/ojs and pkp/ui-library: issue export
  window stays open, export issue DOIs Crossref, "is not iterable",
  `temporaryFileIds`, `exportIssues`, `DoiListPanel`. `pkp/pkp-lib#13519`
  (closed) is another fault of the same button, a server error with
  DataCite, fixed on `main`.
- Not driven: several published issues ticked together (the dataset has
  one; both agencies' plugins return one file id for any number, read in
  the code), and a request sent by a REST client.
