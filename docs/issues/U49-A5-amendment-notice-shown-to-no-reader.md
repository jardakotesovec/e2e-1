# Under the default theme readers never see a new version's Summary of Changes, though the editor is told it appears publicly

- **Severity** high
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS (default theme), OMP, OPS
  - 3.5: none (no Summary of Changes field)
  - 3.4: none (code; no Summary of Changes field)
  - 3.3: none (code; no Summary of Changes field)
- **Introduced** `pkp/pkp-lib#12622` for `pkp/pkp-lib#12584` · [de26641811](https://github.com/pkp/pkp-lib/commit/de2664181146787103afbf094a8d6c8105bbe7b6) · 2026-05-28 · Blesilda Biazon (blesildaramirez), with the app sides in [ojs eb14c0b9d3](https://github.com/pkp/ojs/commit/eb14c0b9d3ee07e512423fd87708544ff3e9e752), [omp 187598aa5](https://github.com/pkp/omp/commit/187598aa5b2e15bb0b6a8f2adf1570cc90ec268e) and [ops 84c0e0c06b](https://github.com/pkp/ops/commit/84c0e0c06b5f2e4417871367185bb041c0437d39)
- **Upstream** pkp/pkp-lib#12624 (open, the amendment notice's umbrella issue): its one item about the reader page, "Consider exact placement of Amendment notice for OPS/OMP", is open, and no item covers a journal's default theme
- **Tracked in** spec U49 [A5](https://github.com/pkp/e2e/blob/main/docs/specs/U49-publish-schedule-and-versions.md#a5)
- **Checked** 2026-12-15, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-15: narrowed to the default theme, because OJS's new
Eidos theme (`pkp/pkp-lib#13242`,
[ojs 7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295),
2026-12-01) shows the notice; the Proposed fix now follows Eidos's block.

## Summary

An editor who publishes a new version of an article, book or preprint
with an Update Type such as "Correction" and a Summary of Changes is
promised on the form that "This will appear publicly as the version
amendment notice". After publishing, the new version's reader page
under the default theme does not show it. Readers see a new entry in
the "Versions" list and an "Updated on" date, with no word on what
changed.

The publish goes through and the form keeps the text, so the editor has
no reason to check. "Retraction" and "Withdrawal" are Update Types too,
and the apps offer no other way to mark a published work retracted or
withdrawn, so a retraction published this way looks to readers like any
other update.

The default theme never got the display: the change that added the
field left the themes for later. OJS's second theme, Eidos, does show
the summary. Every published version with a summary is affected,
whatever its Update Type.

## Impact

- **Lost.** Readers are not told what a new version changed, nor that
  it retracts or withdraws the work. The text stays stored, and on OJS
  the JATS and OAI-PMH MARC records carry it; OMP and OPS have no
  output that does.
- **Who.** Every reader of an amended version, and the editors and
  managers who publish one. The default theme is what every new
  journal, press and server starts with, and a press or a server has
  no other.
- **Way round.** On every app, the editor can write the notice into the
  version's abstract or title, but finds out it is needed only by
  checking the reader page.

High. Readers of an amended version lose the one statement of what
changed, a retraction included, on every press and server and on every
journal using the default theme. With a way round on screen that alone
is medium; but the form promises the notice and nothing tells the editor
it did not appear, and a fault nobody is told about sits one level
higher.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, in each app its context
  `publicknowledge`, which uses the default theme, and a published work
  with one version: OJS submission 17, "Antimicrobial, heavy metal
  resistance and plasmid profile of coliforms isolated from nosocomial
  infections in a hospital in Isfahan, Iran"; OMP submission 14, "From
  Bricks to Brains: The Embodied Cognitive Science of LEGO Robots"; OPS
  submission 2, "The Facets Of Job Satisfaction: A Nine-Nation
  Comparative Study Of Construct Equivalence".

Steps:

1. Sign in as `dbarnes`.
2. Open the submission's workflow
   (`/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=17`;
   14 on OMP, 2 on OPS).
3. In the side menu press "Create New Version". The window arrives with
   the published version, its stage and "Minor Revision" chosen; press
   "Confirm". The menu gains "Version of Record 1.1"
   ("Author's Original 1.1" on OPS).
4. Under the new version open "Publication Settings" ("Catalog Entry" on
   OMP, "Preprint entry" on OPS). The "Summary of Changes (Amendment
   Notice)" box reads "This will appear publicly as the version
   amendment notice. Ensure it accurately reflects the changes made in
   this version before publishing."
5. In "Update Type" choose "Correction", type "Figure 2 corrected." into
   "Summary of Changes (Amendment Notice)" and press "Save".
6. Press "Publish" ("Post" on OPS) and confirm with "Publish" ("Post")
   in the window naming "Version of Record 1.1" ("Author's Original 1.1").
   On none of the three apps does "Review Publishing Details" open
   first: the version has its stage from step 3, and on OJS the save in
   step 5 also made it ready to publish.
7. Sign out and open the reader page:
   `/index.php/publicknowledge/en/article/view/17`,
   `/index.php/publicknowledge/en/catalog/book/14` or
   `/index.php/publicknowledge/en/preprint/view/2`.
8. In its "Versions" list, open the earlier version (1.0).

**Expected.** Step 7: the new version's page shows "Figure 2
corrected." under the heading "Amendment Notice", as the form promised.
Step 8: the earlier version's page reads "This is an outdated version
published on {the first version's publication date}. Read the most
recent version." and links to the page that carries the notice.

**Observed.** Step 8 is as expected. On step 7, neither "Figure 2
corrected." nor "Amendment Notice" is anywhere in the page's HTML. The
version stores `"updateType":"correction"` and
`"summaryOfChanges":{"en":"<p>Figure 2 corrected.</p>"}`, and the page
changes only in its date line and "Versions" list:

```
Published  2026-12-13 — Updated on 2026-12-15
Versions   2026-12-15 (Version of Record 1.1)
           2026-12-13 (Version of Record 1.0)
```

## Cause

`pkp/pkp-lib#12584` added Update Type and Summary of Changes to the
publication (`updateType`, `summaryOfChanges` in
`lib/pkp/schemas/publication.json`, schema description "Public-facing
amendment notice describing what changed in this version of the
publication.") and to the forms that edit it: OJS's and OPS's
`IssueEntryForm`, OMP's `CatalogEntryForm` and the publish panel
(ui-library `useWorkflowVersionForm.js` in publish mode, shown in
`WorkflowVersionSideModal.vue`). Each form describes the field with
`publication.summaryOfChanges.description` ("This will appear publicly
as the version amendment notice. …").

The same change added a second, file-level Summary of Changes, which an
author writes when uploading a revision file (`summaryOfChanges` in
`lib/pkp/schemas/submissionFile.json`, `SubmissionFilesMetadataForm`).
The file list marks such a file with the badge
`submission.files.amendmentNotice` ("Amendment Notice", ui-library
`FileManagerCellType.vue`).

The issue did not ask for the reader side. On the issue, the reviewer
asked about "the default, but maybe also other themes"
([comment](https://github.com/pkp/pkp-lib/issues/12584#issuecomment-4370740294)),
and the author answered "I will create a separate issue for that"
([comment](https://github.com/pkp/pkp-lib/issues/12584#issuecomment-4371804758));
no such issue was found. None of the default theme's reader templates
reads either publication field:

- OJS `templates/frontend/objects/article_details.tpl`
- OMP `templates/frontend/objects/monograph_full.tpl`
- OPS `templates/frontend/objects/preprint_details.tpl`

They render the date line (`submission.updatedOn`), the "Versions" list
and, on an earlier version, `submission.outdatedVersion`, and nothing of
the version's summary.

Where else this applies:

- OMP's chapter pages and every other reader template (code): no
  template in the three apps, in `plugins/themes/default` or in
  `lib/pkp/templates` reads `summaryOfChanges` or `updateType`.
- Themes (code, and on screen for Eidos): OMP and OPS ship only
  `plugins/themes/default`. OJS also ships `plugins/themes/eidos`
  (`pkp/pkp-lib#13242`), whose
  `templates/components/article/tab-article.blade` prints the shown
  publication's `summaryOfChanges` before the abstract, under
  `submission.files.amendmentNotice`, through
  `ViewHelper::sanitizeHtml()`. It shows no `updateType`.
- Retractions and withdrawals (code): `UpdateType` has `RETRACTION`,
  `PARTIAL_RETRACTION` and `WITHDRAWAL`. Elsewhere in the three apps,
  `lib/pkp` and ui-library the words name only review-round decisions
  (`DecisionRetractable`) and DOI deposits, so a version's Update Type
  is the only way to mark a published work retracted or withdrawn.
- Machine outputs carry the summary on OJS (code): the JATS template
  writes it as `<notes notes-type="update-notice">`
  (`plugins/generic/jatsTemplate/classes/ArticleFront.php`) and the
  OAI-PMH MARC and MARC21 formats as a 500 note; the Crossref deposit
  carries the Update Type only.

## Proposed fix

Show the notice in each app's default theme, on the reader page of the
version that carries it, as Eidos does: before the abstract, under the
heading "Amendment Notice", the summary through `strip_unsafe_html`.
The default theme keeps each publication field inline in the app's
template, as `pkp/pkp-lib#11540` added the Plain Language Summary, so
the block goes into each of the three templates.

The heading reuses `submission.files.amendmentNotice`, the key Eidos
reads. It is the file-level summary's badge, hence "files" in its name,
but its text is the name the publication's own form gives the field
("Summary of Changes (Amendment Notice)"). Reusing it keeps the two
bundled themes worded alike and adds no string to translate; a key of
the publication's own is the first alternative below.

On a reader page `strip_unsafe_html` is `PKPString::stripUnsafeHtml()`,
the cleaning Eidos's `ViewHelper::sanitizeHtml()` applies. Eidos also
escapes Vue's `{{`, which the default theme needs only inside its
`data-vue-root` sections; the block sits outside them, as the abstract
does.

The diff for OJS
([fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/fix-ojs.diff);
OPS identical in
[fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/fix-ops.diff),
OMP in its `<div class="item">` markup in
[fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/fix-omp.diff)):

```diff
--- a/templates/frontend/objects/article_details.tpl
+++ b/templates/frontend/objects/article_details.tpl
@@ -200,6 +200,14 @@
 			</section>
 			{/if}
 
+			{* Amendment notice: what this version changed *}
+			{if $publication->getLocalizedData('summaryOfChanges')}
+				<section class="item amendment_notice">
+					<h2 class="label">{translate key="submission.files.amendmentNotice"}</h2>
+					{$publication->getLocalizedData('summaryOfChanges')|strip_unsafe_html}
+				</section>
+			{/if}
+
 			{* Abstract *}
 			{if $publication->getLocalizedData('abstract')}
 				<section class="item abstract">
```

Tried on all three apps: with the diffs applied, step 7's page shows
"Figure 2 corrected." under "Amendment Notice" and step 8's page shows
no notice. A second check took steps 1–5 with "Draft note u49v1." and
left the version unpublished: the signed-out page shows neither the
draft's text nor a notice, with the fix in or out.

- **Alternatives.**
  - A new `publication.amendmentNotice` key ("Amendment Notice") in
    `lib/pkp`, read by the default theme and by Eidos: the heading no
    longer depends on the file list's badge, at the cost of one new
    string and a change to Eidos.
  - A shared partial in `lib/pkp/templates/frontend/objects/` included
    by the three templates: one place for the markup, but each app's
    template would still need the include.
  - Heading the notice with the version's Update Type ("Correction",
    "Retraction") instead of "Amendment Notice": neither theme names
    the Update Type on a reader page, and whether a retraction's notice
    should say so is an open product question; the fix keeps Eidos's
    heading, so the two themes agree.
  - Repeating the notice on the earlier versions' pages beside the
    "outdated version" line: it matters most for a retraction, and is a
    product call.
  - Dropping the promise from `publication.summaryOfChanges.description`
    instead: it would be wrong for a journal using Eidos, the field
    would have no reader on OMP and OPS, and it loses the purpose
    `pkp/pkp-lib#12624` gives it.
- **What goes with it.** The OMP and OPS placement is
  `pkp/pkp-lib#12624`'s open item, and its linked design shows only a
  journal's article page; the block can go in where Eidos puts it and
  move if that item decides otherwise, so it waits on no decision.
  Stored data needs no repair: published versions with a summary show
  it once the templates read it. The default theme's stylesheet may
  want a rule for `.amendment_notice`. The test to add with it: an e2e
  check that a published version's summary shows on its reader page.

Medium: the same few lines in three app repositories, which the effort
scale counts as medium.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/walk.js)
  with its helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/lib.js),
  run on an install freshly loaded from PKP's default test dataset
  (pkp/datasets 27ee8da6, 2026-12-13), PostgreSQL:
  `node bin/probe.js all shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/walk.js`
  (`WALK=neighbour` runs the draft check). It reads each reader page's
  full HTML for the summary and the words "Amendment Notice" and
  "Correction". No server error or page script error in any run. No
  app opened "Review Publishing Details": ui-library
  `useWorkflowActions.js`
  `workflowAssignToIssueAndScheduleForPublication()` skips it on OMP
  and OPS for a version with a stage, and on OJS for a version with a
  stage whose status is ready to publish or ready to schedule; the OJS
  save in step 5 answered status 6, ready to publish.
- Fix trial (2026-12-15, each app alone):
  `node bin/try-fix.js apply shared/playwright/checks/issues/amendment-notice-shown-to-no-reader/fix-<app>.diff <app>`,
  the walk and `WALK=neighbour` on a freshly loaded dataset, `revert`,
  then `WALK=neighbour` again.
- Eidos on screen: the kept check
  [i1215.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/U49/I1215/i1215.js)
  (`PART=eidos`, two runs, 2026-12-15) published a new version with
  Update Type "Correction" and a summary on a journal created for the
  check and set to Eidos, so that the theme change left the shared test
  journal as it was. Signed out, the article page's "Article" tab
  opened with the summary under "Amendment Notice", before "Abstract",
  and the page had no "Correction".
- 3.5 walked (the same script on `stable-3_5_0`): the steps stop at step
  4. The "Issue" (OJS), "Catalog Entry" (OMP) and "Preprint entry" (OPS)
  pages and the other publication pages carry no "Update Type" or
  "Summary of Changes" field; the 3.5 checkouts' `lib/pkp/schemas` and
  templates hold no `summaryOfChanges`, and OJS 3.5 ships no Eidos.
- 3.4 and 3.3 read in the code: `git grep summaryOfChanges` finds
  nothing on the three apps' `upstream/stable-3_4_0` and
  `upstream/stable-3_3_0` or `lib/pkp`'s `origin/stable-3_4_0` and
  `origin/stable-3_3_0`.
- Branch tips: `main` OJS 54fbd386bd, OMP 70c832a12, OPS 5706ab4a74
  (lib/pkp 97af0bead4, ui-library bb10ceeb); `stable-3_5_0` OJS
  0a7927900e, OMP f9910f58e, OPS d32fe2c0b1 (lib/pkp ce61febf00);
  `stable-3_4_0` OJS 792fe5d38b, OMP a8de4e90f, OPS 145015da42 (lib/pkp
  c0bff44f51); `stable-3_3_0` OJS 8c435cf489, OMP d63a38982, OPS
  38428a2f62 (lib/pkp 1b0700cb7f).
- Introduced: `git blame` on `publication.summaryOfChanges.description`
  in `lib/pkp/locale/en/submission.po` gives de26641811, which also
  added `submission.files.amendmentNotice`; the GitHub API names its PR
  `pkp/pkp-lib#12622`. The theme follow-up is in the two comments on
  `pkp/pkp-lib#12584` the Cause links (2026-05-04). Searches of pkp/pkp-lib,
  pkp/ojs, pkp/omp, pkp/ops and pkp/ui-library for "amendment notice",
  "summary of changes", "summaryOfChanges", "amendment" with "theme",
  "default theme" or "eidos" found no issue for the default theme
  (2026-12-15). `pkp/pkp-lib#12623` covers the machine outputs, not the
  reader pages. Ojs 7e31b4ebe5 (Eidos) also touched `article_details.tpl`,
  in the JATS link's test and the comments heading's key, nothing of
  the notice.
- Not driven: the published version's chapter pages (OMP), themes
  other than the two bundled ones (not checked), languages other than
  English, and the Steps on the dataset's journal switched to Eidos.
- Retractions read in the code: `grep -ril 'retract\|withdraw'` over
  the three apps' `classes` and `templates`, `lib/pkp/classes`,
  `lib/pkp/templates`, `lib/pkp/api` and `lib/ui-library/src`.
