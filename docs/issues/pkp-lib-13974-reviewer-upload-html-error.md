# A reviewer uploading an HTML or XML file under "Reviewer Files" gets two error boxes, though the file is saved

- **Severity** low
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OMP
  - 3.5: OJS, OMP
  - 3.4: OJS, OMP (code)
  - 3.3: OJS, OMP (code)
- **Introduced** `pkp/pkp-lib#3942` for `pkp/pkp-lib#3941` · [1e60740936](https://github.com/pkp/pkp-lib/commit/1e6074093693063f8be868e543008ab85a6e943d) · 2018-07-18 · Alec Smecher (asmecher)
- **Upstream** pkp/pkp-lib#13974 (open), this report's origin; no pull request names it. pkp/pkp-lib#13258 (closed) raised it first, as its item 5
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `pkp/pkp-lib#13974`; spec U28 [A22](https://github.com/pkp/e2e/blob/main/docs/specs/U28-reviewers-review.md#a22)
- **Checked** 2026-12-08, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A reviewer who uploads an HTML or XML file under "Reviewer Files" on
step 3 of their review gets two browser alerts as the upload window
moves to "2. Review Details": "The current role does not have access to
this operation." and then "undefined". Under the file's name box a
"Loading" spinner turns for good. The same alerts come back each time
the reviewer opens the file's "Edit" window.

The alerts read as a failed upload, but the file is saved. Files of
other types, such as PDF, Word or plain text, show no alert.

It happens on every journal and press, with no setting needed. The
window tries to show a "Dependent Files" list (for a web page's images
and stylesheets) for every HTML or XML file, and a reviewer is not
allowed to open that list. It broke in 3.1.2 (2018), when that list was
added to the window; until then a reviewer's HTML upload showed no
error.

## Impact

- **Lost**: nothing. "Continue" and "Complete" still work and the file
  is listed under "Reviewer Files". The reviewer is told something
  failed when it did not.
- **Who**: a reviewer who attaches an HTML or XML file to their
  review, and again each time they open that file's "Edit".
- **Way round**: press "OK" on both alerts and carry on; the upload
  completes. A reviewer unsure whether it worked can check the "Reviewer
  Files" list.

Low: the upload completes and nothing is lost; what goes wrong is a
misleading pair of error boxes, on HTML and XML files only. Reviewers
who give up or upload the file again because of them would raise the
severity to medium.

## Steps to reproduce

Preconditions:

- The default dataset, OJS or OMP `main`.
- An HTML page on your computer, `lr4ir-review-notes.html`:
  `<!DOCTYPE html><html><head><title>Notes</title></head><body><p>Notes on the tables</p></body></html>`.

`jjanssen` is invited to review OJS submission 12, "Sodium butyrate
improves growth performance of weaned piglets during the first period
after weaning", and OMP submission 17, "Open Development: Networked
Innovations in International Development", and has not answered.

1. Sign in as `jjanssen`.
2. Open `/index.php/publicknowledge/en/reviewer/submission/12` (OMP:
   `/17`).
3. On "1. Request", tick the privacy box if shown, and press "Accept
   Review, Continue to Step #2".
4. Press "Continue to Step #3".
5. Under "Reviewer Files", press "Upload File".
6. In "1. Upload File", choose `lr4ir-review-notes.html` and press
   "Continue".
7. On "2. Review Details", press "Continue", then "Complete" on
   "3. Confirm".
8. Under "Reviewer Files", press the arrow beside the file's name to
   show its actions, then press "Edit".

**Expected**: step 6 opens "2. Review Details" with the file's name box,
no alert and no spinner. Step 7 lists the file under "Reviewer Files".
Step 8 opens "Edit a file" with no alert and no spinner.

**Observed**: step 6 opens "2. Review Details" and two browser alerts
follow, one after the other:

```
The current role does not have access to this operation.
```

```
undefined
```

Below the name box, a "Loading" spinner stays. The request behind it
answers HTTP 200 with a refusal (OJS):

```
GET /index.php/publicknowledge/$$$call$$$/grid/files/dependent/dependent-files-grid/fetch-grid?submissionId=12&submissionFileId=47&stageId=&reviewRoundId=
{"status":false,"content":"The current role does not have access to this operation.", …}
```

Step 7 completes and lists "lr4ir-review-notes.html" under "Reviewer
Files". Step 8 shows the same two alerts and the same spinner in "Edit a
file". The same steps with a plain-text file show no alert and no
spinner.

## Cause

The upload window's "2. Review Details" step and the "Edit a file"
window render
`lib/pkp/templates/controllers/wizard/fileUpload/form/submissionFileMetadataForm.tpl`.
When `$supportsDependentFiles` is true, the template loads the
"Dependent Files" list from `DependentFilesGridHandler::fetchGrid` into
the form (`{load_url_in_div}`, line 62).
`SubmissionFilesMetadataForm::fetch()` sets that flag from
`Repo::submissionFile()->supportsDependentFiles()`.

`PKP\submissionFile\Repository::supportsDependentFiles()` (lines
788–806) is true for any `text/html`, `application/xml` or `text/xml`
file whose file stage is not `SUBMISSION_FILE_DEPENDENT` or
`SUBMISSION_FILE_QUERY`. A reviewer's attachment
(`SUBMISSION_FILE_REVIEW_ATTACHMENT`) is not excluded, so every HTML or
XML review attachment gets the list. That is the rule that is wrong. A
review attachment is downloaded, never rendered as a web page, so it
has no use for images or stylesheets beside it.

`DependentFilesGridHandler::__construct()` grants `fetchGrid` to
managers, site administrators, sub editors, assistants and authors,
never to reviewers. That is right: a reviewer has no business managing
a submission's dependent files. So the reviewer's request is refused.
`UrlInDivHandler::handleLoadedContent_()` passes the refusal to
`Handler::handleJson()`, which shows its message in an `alert()` and
returns `false`. The handler then runs `alert(handledJsonData.content)`
on that `false`, which is the second box, "undefined". The div is left
holding its "Loading" placeholder.

The commit named under Introduced ("Permit dependent files anywhere in
the workflow") added the list to this form for every stage except
dependent files, and widened the exclusion to discussion files. Review
attachments, the one file stage a reviewer uploads to, were left in.

Reach:

- The reviewer's "Edit" on an HTML review attachment renders the same
  template: the same two alerts (walked).
- An editor uploading or editing an HTML review attachment for a
  reviewer is allowed the list and sees an empty "Dependent Files" list
  that serves nothing (code). The fix removes it there too.
- XML files (`application/xml`, `text/xml`) take the same path (code;
  only HTML was walked).
- No other reviewer upload reaches the form: a reviewer's discussion
  files are query files, already excluded (code).
- The callers of `supportsDependentFiles()` are this form and the OJS
  and OPS galley forms (`ArticleGalleyForm`, `PreprintGalleyForm`).
  Galley files are never review attachments, so the galley forms are
  unaffected (code).
- The "undefined" second alert follows any refused
  `{load_url_in_div}` load, not only this one. It is a fault of its own
  in `UrlInDivHandler.js` (line 119 on every version): its `else` branch
  runs only after `handleJson()` has returned `false`, having already
  shown the refusal's message when it carries one, so its
  `alert(handledJsonData.content)` can only ever show "undefined". The fix below does not cover it.

## Proposed fix

Leave review attachments out of
`Repository::supportsDependentFiles()`, beside the two stages it already
leaves out
([`fix.diff`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/reviewer-upload-html-error/fix.diff)):

```diff
         $excludedFileStages = [
             SubmissionFile::SUBMISSION_FILE_DEPENDENT,
             SubmissionFile::SUBMISSION_FILE_QUERY,
+            SubmissionFile::SUBMISSION_FILE_REVIEW_ATTACHMENT,
         ];
```

The rule lives in the repository method, which every caller asks, so
the upload window, the "Edit" window and any plugin that reads the
method all follow. Discussion files were left out the same way, for the
same reason, when the list was added to every stage. This is the
issue's option 1. It keeps that change's aim: dependent files stay
offered for HTML and XML files in every other stage.

Tried on `main` in OJS and OMP. With the fix in, the Steps show the
Expected: no alert, no spinner, the file listed, and "Edit a file"
clean. An editor's HTML upload to "Production Ready Files" still shows
the "Dependent Files" list with its "Upload File" link, with the fix in
and out.

**Alternatives**:

- Grant reviewers `fetchGrid` on `DependentFilesGridHandler`: would
  offer a reviewer "Upload File" and delete on files that serve nothing
  in a review, and widens a role's access to fix a display fault.
- Check the role in the template, or in
  `SubmissionFilesMetadataForm::fetch()`: a guard at one caller. The
  editor would still be offered a list on review attachments.
- Refuse HTML and XML uploads from reviewers, or name the accepted
  types (the issue's options 2 to 4): a product decision. It also
  changes what reviewers may send. Without the fix above, any type
  still allowed would keep the alerts.

**What goes with it**:

- No stored data to repair: the flag is computed when the form is drawn.
  The REST API is unchanged. The `SubmissionFile::supportsDependentFiles`
  hook still runs after the rule, so a plugin can still turn the list on.
- A unit test for `Repository::supportsDependentFiles()`: an HTML file
  in `SUBMISSION_FILE_REVIEW_ATTACHMENT` gives false, one in
  `SUBMISSION_FILE_PRODUCTION_READY` gives true. No test covers the
  method today.
- The same line applies as written to `stable-3_5_0` and `stable-3_4_0`.
  On `stable-3_3_0` it is
  `PKPSubmissionFileService::supportsDependentFiles()`, with the global
  constant `SUBMISSION_FILE_REVIEW_ATTACHMENT`.
- The "undefined" alert in `UrlInDivHandler.js` needs a fix of its own:
  drop the `alert(handledJsonData.content)` in
  `handleLoadedContent_()`'s `else` branch, since that branch runs only
  after `handleJson()` returned `false` and already showed the message.

Small: one line in one shared method, and a unit test. It is a
proposal; the team decides.

## Evidence

- Kept script:
  [`shared/playwright/checks/issues/reviewer-upload-html-error/walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/reviewer-upload-html-error/walk.js)
  (helpers in `lib.js` beside it). It takes the Steps as `jjanssen` on
  OJS submission 12 and OMP submission 17, records each browser alert
  and the "Dependent Files" request, then takes the same upload with a
  plain-text file as the control. From the repo root, after resetting
  the dataset fleet (`npm run fleet-prep -- --feature <f> --dataset <n> --reset`):
  `PROBE_FEATURE=<f> PROBE_AGENT=<run> node bin/probe.js ojs,omp shared/playwright/checks/issues/reviewer-upload-html-error/walk.js`
  (`MODE=nb` in front for the neighbour check; `PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35`
  in front for 3.5).
- Walked 2026-12-08 on PostgreSQL, PHP 8.3, the datasets of pkp/datasets
  `e4e9f49d` (2026-12-07): `main` OJS `baf7bfcec1`, OMP `8ce492d9bc`,
  each with pkp-lib `33a47e07db`; `stable-3_5_0` OJS `2a8ff45160`, OMP
  `a8787f4f6c`, each with pkp-lib `c9944f479a`. Both versions showed the
  same two alerts in step 6 and step 8, and the same refused request
  (HTTP 200, `"status":false`). No server error and no script error was
  recorded. On 3.5 the step-2 form is the older one (no language
  buttons); the Steps are the same.
- Fix trial: `node bin/try-fix.js apply shared/playwright/checks/issues/reviewer-upload-html-error/fix.diff ojs omp`,
  the fleet reset, the steps walk and `MODE=nb` with the fix in, the
  revert, the reset, then `MODE=nb` on the reverted code. The neighbour
  is `dbarnes` uploading an HTML file to "Production Ready Files" on OJS
  submission 5 (component "Article Text") and OMP submission 4
  ("Appendix"): "2. Review Details" showed "Dependent Files" with its
  "Upload File" link both times. The fix was not tried on 3.5; the
  method is the same there, line for line.
- Code read on `main`: `Repository::supportsDependentFiles()` (lines
  788–806), `SubmissionFilesMetadataForm::fetch()` (line 192),
  `submissionFileMetadataForm.tpl` (lines 59–64),
  `DependentFilesGridHandler::__construct()` and `authorize()`,
  `ReviewerReviewAttachmentsGridHandler` (the reviewer's "Edit"),
  `FileUploadWizardHandler`'s and `PKPManageFileApiHandler`'s role
  lists (the reviewer reaches the form only through review
  attachments), `UrlInDivHandler::handleLoadedContent_()` and
  `Handler::handleJson()` (the two alerts), the callers of
  `supportsDependentFiles()` in the three apps (OJS
  `articleGalleyForm.tpl`, OPS `PreprintGalleyForm`), and ui-library's
  `useFileManagerConfig.js` (editors' upload to "Reviewer Files").
- 3.5: the same files on `stable-3_5_0` (the method at lines 749–767,
  the template's `{load_url_in_div}` at line 69, the same role list). 3.4 (`stable-3_4_0`,
  app `792fe5d38b`, pkp-lib `c0bff44f51`): the same method, template
  and role list. 3.3 (`stable-3_3_0`, app `51f4b53f37`, pkp-lib
  `1b0700cb7f`): `PKPSubmissionFileService::supportsDependentFiles()`
  with the same two exclusions, the same template block and a role list
  without reviewers. `UrlInDivHandler.js` line 119 is the same on all
  four. OPS has no review on any version.
- Introduced: blame on the `$excludedFileStages` lines reaches
  129da5afb9 (pkp-lib#7125, the move to the repository) and 5f383f87c3
  (pkp-lib#6057, the 3.3 refactor), both of which carried the rule over.
  `git log -S supportsDependentFiles` leads to 1e60740936, which added
  the list to `submissionFileMetadataForm.tpl` and the query-file
  exclusion; merged by pull request 3942 ("Merge pull request #3942 from
  asmecher/i3941-fix"), first tagged `3_1_2-0`.
- Upstream searches (pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ui-library,
  2026-12-08): "reviewer upload html", "reviewer dependent files", the
  refusal's text with "reviewer file", "review attachment html",
  "reviewer xml file upload error", `supportsDependentFiles`,
  `DependentFilesGridHandler`. Only the origin issue and its parent
  `pkp/pkp-lib#13258` (item 5) describe this fault.
- Not walked: XML files, the editor's upload to a reviewer's "Reviewer
  Files", an OMP external review (only an internal review was walked on
  OMP; the same reviewer step 3 serves both), 3.4 and 3.3.
- Unverified: that the editor's list on a review attachment shows empty
  rather than refused (code only).
