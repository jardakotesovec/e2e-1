# CI triage — known problems & failing tests

Known-red tests on `main`, confirmed upstream regressions awaiting a fix,
the flake classes that mimic regressions, and the companion branches
waiting on app PRs. MAINTENANCE "Standing duties"
and "A developer's PR fails the suite" say what to do with them.

**Where to look.** Besides this repo's `e2e` workflow, every app repo runs
the suite through its thin hook on every push to its `main`. The latest run
on `pkp/<app>` Actions (main branch) is the authoritative answer to "is the
app's tip red?", and its head SHA is the commit to reproduce against.
`gh run view -R pkp/<app> <run> --log-failed` names the failed tests and
`gh run download -R pkp/<app> <run>` fetches the Playwright artifacts
(error contexts and `.server-logs/`) since 2026-09-12, when the bot's
token was reissued under the pkp org's 366-day lifetime cap for
fine-grained tokens; should it lapse again (`gh -R pkp/<app>` answers
403), run and job metadata stay reachable unauthenticated through the
public REST API and per-test detail comes from a local reproduction at
the head SHA. A local reproduction is still the evidence for a verdict;
the log only says where to look.

## Open — known-red tests on `main`

| ID | Signature (what CI shows) | Apps | Canonical entry | Status | First seen / last confirmed |
|----|---------------------------|------|-----------------|--------|-----------------------------|
| K-U64-A19 | U64 S8 (COUNTER reports on "Counter R5"): `input[name="begin_date"]` expected the first of next month, received the first of the month after (2026-10-31: expected "2026-11-01", received "2026-12-01"), red at both tries. Journal B's only article is published on the day the test runs, and the app's month arithmetic overflows on 29–31 January and on 31 March, May, August and October | OJS OMP OPS | U64 A19, `docs/issues/U64-A19-counter-r5-earliest-date-skips-month-after-31st.md`, pkp-e2e#1079 (an app defect; the test is right) | Dormant: green on other days, red again on 2027-01-29 … 31 and every overflow day until `CounterR5Report::getEarliestDate()` is fixed upstream; a red on those days is this row, not a regression | 2026-10-31 (nightly 41164101437) / 2026-11-02 (walked on `main` and `stable-3_5_0`) |
| K-U13-A18 | OJS and OPS U13 S7, OMP U69 S2 (the "Downloads" chart of an item published today): the chart's month labels expected January to the current month, received `[]`, red at both tries, only on the 1st of a month (UTC). `ThemePlugin::downloadStatsCacheMiss()` starts the timeline at the item's first `datePublished` and `getTimeline()` ends it at yesterday; on the 1st they fall in different months and no month comes back | OJS OMP OPS | U13 A18, U69 A29 (an app defect; the tests are right) | Dormant: green on other days, red again on 2027-01-01 and every 1st of a month until the timeline covers the publication month upstream; a red of these three tests on a 1st is this row, not a regression | 2026-12-01 (push run 46569799270, branch run 46575045146; reproduced locally on reset OPS and OMP fleets) / 2026-12-01 |

## Open — red on a configuration only

Tests red in the daily configurations run (MAINTENANCE "The
configurations run") and green on the usual configuration, each a
confirmed fault of the app on that database or PHP version, filed as an
issue labeled `environment-specific` and awaiting its fix. `node bin/ci.js matrix` reads this table to tell
known reds from new ones: the ID starts with `C-`, the Signature names
each red test as `U<nn> S<n>`, and Apps names the apps.

| ID | Signature (what the run shows) | Apps | Configurations | Issue and reproduction | First seen / last confirmed |
|----|--------------------------------|------|----------------|-------------------------|-----------------------------|
| C-U50-1 | U50 S5 (Vol. 4 first in "Back Issues"): an issue published after the order was saved goes to the top | OJS | PHP 8.2 MySQL 8.0, PHP 8.2 MariaDB 10.11, PHP 8.3 MySQL 8.0 | [pkp-e2e#1097](https://github.com/pkp/e2e/issues/1097) (U50 A23); `shared/playwright/checks/issues/back-issues-new-issue-on-top-mysql/walk.js` | 2026-11-12 / 2026-11-13 (run 43340246182; `mysql` and `mariadb` lines) |
| C-U16-1 | U16 S7 ("Mathematics" first in the French "Browse" block): a category with no name in the page's language is listed first | OJS OPS | PHP 8.2 MySQL 8.0, PHP 8.2 MariaDB 10.11, PHP 8.3 MySQL 8.0 | [pkp-e2e#1098](https://github.com/pkp/e2e/issues/1098) (U16 A26); `shared/playwright/checks/issues/category-without-translation-listed-first-mysql/walk.js` | 2026-11-12 / 2026-11-13 (run 43340246182; `mysql` and `mariadb` lines) |

## Open regressions — confirmed upstream regressions awaiting a fix

One row per regression the sync loop confirmed on reset databases and
filed as an issue for the team (MAINTENANCE step 5), in territory no shipped suite
reds on. The "Reported" cell links the issue and its report,
`[pkp-e2e#<n>](…) ([docs/issues/<file>](…))`, with the date and who
was assigned and tagged. Re-checked against the new tips every sync (step 6) by re-running
its kept reproduction under `shared/playwright/checks/sync/`; deleted when
the fix lands (for a shared fix, its merge into pkp-lib or ui-library
`main`; MAINTENANCE step 6). A regression only the stable line shows (MAINTENANCE "The
stable line") names `stable-3_5_0` in its Apps cell and is re-run on that
line's fleet.

| Commit / PR | Surface | Apps | Reproduction | Reported | Note (one line) |
|-------------|---------|------|--------------|----------|-----------------|
| pkp/ojs#6229 and pkp/ops#1576 for pkp/pkp-lib#13144 (ojs `2fa13d285b`, ops `f25ed30cfb`, kaitlinnewson, merged by bozana 2026-12-16; 3.5 pkp/ojs#6228 `6e92d22ad3`, pkp/ops#1575 `be4e3f76fb`; not on `ore`) | Native XML Plugin and a section abbreviated "0", which `LocalizedData::getBestLocalizedData()`'s `empty()` reads as none: (1) {OJS} an issue file bringing in such a section is refused whole ("…does not have both a title and an abbreviation."), where the base imported it; (2) an article or preprint of such a section exports with the no-abbreviation warning and `section_ref=""`, and the import refuses the file (never worked: before, the export failed) | OJS OPS · stable-3_5_0 too (walked on both) · 3.4, 3.3 the article export only (code) · ore not (no port) | `checks/sync/ojs-6229/zero-abbrev-walk.js` on a dataset fleet (`MODE=article`, `issue`); fixed when the issue file imports and the article file carries `section_ref="0"`; fix `fix.diff` in the same folder (core, tried) | 2026-12-16, [pkp-e2e#1257](https://github.com/pkp/e2e/issues/1257) ([docs/issues/2026-12-16-ojs-6229.md](../issues/2026-12-16-ojs-6229.md)), assigned kaitlinnewson, posted in the daily thread (@beaug, @kaitlin) | The PR review's items 1 and 3, merged unanswered (MAINTENANCE "PR review" step 9); U63 A29, OJS15 |
| pkp/ui-library#418 for pkp/pkp-lib#7495 (`619f90a9`, Jarda Kotěšovec, merged 2024-10-03: the Vue Participants panel reads `GET submissions/{id}/participants/{stageId}`; in every release from 3.5.0) | Workflow "Participants" panel: `PKPSubmissionController::getParticipants()` builds the list with the user collector's defaults (`STATUS_ACTIVE` account and role), so a participant whose account is disabled, or whose role ended, is left out on every stage while their stage assignment stays, with no row to "Remove"; 3.4's grid listed every assignment | OJS OMP OPS · stable-3_5_0 too (walked on both) · 3.4 not affected (walked) · 3.3 not affected (code) | `checks/sync/ui-library-418/walk.js` on a dataset fleet (all apps; `ended-role.js` for the ended role); fixed when its header's "Reads fixed when" holds; fix `fix.diff` in the same folder | 2026-12-03, [pkp-e2e#1152](https://github.com/pkp/e2e/issues/1152) ([docs/issues/2026-12-03-ui-library-418.md](../issues/2026-12-03-ui-library-418.md)), posted in the requesting thread | Medium. Asked for by the maintainer; U35 A19 |
| pkp/ojs#6013 for pkp/pkp-lib#13530 (OJS `265efabb2a`, with pkp/pkp-lib#13672 `cfceb678bf` and pkp/ui-library#1038 `9d1430bf`, taslangraham, merged 2026-11-30; `ore` pkp/ojs#6091 `bcdf983c3f`) | Settings › Distribution › DOIs › "Setup": a journal whose stored `enabledDoiTypes` holds `authorResponse` (the settings API took it before the change) gets 400 "The selected enabledDoiTypes.2 is invalid." on every "Save" and stores nothing, since `DoiSetupSettingsForm` sends the stored list back and `schemas/context.json` now refuses the kind | OJS (walked at the merged tip) · ore too (walked on OJS `ore` `fa9821b6e2`) · 3.5, 3.4, 3.3 not affected (code; no such kind) | `checks/sync/pkp-lib-13672/stored-kind.js` (dataset fleet; fixed when its three saves answer 200) + `way-round.js` (the Registration tab clears the kind) | 2026-12-01 (thread, @beaug, @taslan) | Report: [pkp-e2e#1151](https://github.com/pkp/e2e/issues/1151) ([docs/issues/2026-12-01-pkp-lib-13672.md](../issues/2026-12-01-pkp-lib-13672.md)) (item 2 of the PR review, unanswered at the merge); U45 OJS14. Medium, small. Fix tried in the review: `fix-ojs-stored-kind.diff` (`main` and `ore`). |
| pkp/pkp-lib#11699 (`aff80d393e`, 2025-08-21, `I11702_ExtendTasks`; on `ore` too) | The 3.6 upgrade keeps `edit_tasks.status` (smallint, not null, default 1) that a fresh install lacks: `Blueprint::removeColumn('status')` drops nothing. No screen differs; upgraded and fresh schemas part | OJS OMP OPS · ore (code) | `checks/sync/pkp-lib-11699/check.sh <app> <n>` after a 3.5-dataset upgrade on a dataset fleet | 2026-11-09, [pkp-e2e#1172](https://github.com/pkp/e2e/issues/1172) ([docs/issues/2026-11-09-pkp-lib-11699.md](../issues/2026-11-09-pkp-lib-11699.md)), posted in the daily thread | From the housekeeping Lead of 2026-11-09 (U12 sweep NOTE); fixed when both DBs print "absent" |
| pkp/pkp-lib#13545 for pkp/pkp-lib#13543 (pkp-lib `85e618b07f` lock removed and `d830a2a01b` map without context, Vitaliy-1, 2026-10-20; merged 2026-11-07 as `b793c1688b`, tree `6035a6fed8`; OJS `9cab42ec39` pkp/ojs#5946; `main` only) | Body Text "Export" (`PKP\bodyText\Repository::createGalleyFile()`): (1) exports of one version sent at the same moment each add a galley (four at once: 3 "HTML", 2 "PDF"); (2) `createHtmlFile()` without a journal in the request (CLI, job) throws `TypeError … Schema::__construct(): Argument #4 ($context) … null given` at `classes/bodyText/Repository.php:407`, the PDF export works | OJS (walked at the merged tip) · OMP, OPS: no Body Text API (code) · not ore, 3.5, 3.4, 3.3 (code) | `checks/sync/pkp-lib-13545/race.js` (dataset fleet; fixed when R1 and R2 each list one galley) + `cli.php` (`PKP_CONFIG_FILE=<ojs>/config.test.ds1.inc.php php …/cli.php <ojs root>`; fixed when H1, H2, N3 store an "HTML" galley) | 2026-11-09 (thread, @beaug) | Report: [pkp-e2e#1164](https://github.com/pkp/e2e/issues/1164) ([docs/issues/2026-10-16-pkp-lib-13545.md](../issues/2026-10-16-pkp-lib-13545.md)) (U48 A23), [pkp-e2e#1165](https://github.com/pkp/e2e/issues/1165) ([docs/issues/2026-10-16-pkp-lib-13545-html-export-without-journal.md](../issues/2026-10-16-pkp-lib-13545-html-export-without-journal.md)) (U48 A24). Low, low. Fixes tried during the review: `lock-fix.diff`, `context-fix.diff` (both apply to `main`). |
| pkp/pkp-lib#9469 for pkp/pkp-lib#8887 (`aafa2d56e5`, `0a492918f1`, merged 2023-11-13; in every release from 3.5.0) | Editorial dashboard: the "Declined" view's role list (`Repository::mapDashboardViews()`, `TYPE_DECLINED`) leaves out `ROLE_ID_SUB_EDITOR` and `ROLE_ID_ASSISTANT`, so a section editor, series editor, moderator or assistant has no "Declined" entry and their declined assigned submissions drop out of every view; 3.4's "Archived" tab listed them. `main`'s "Search submissions" still finds them, 3.5 has no such box | OJS OMP OPS · stable-3_5_0 too (walked on all three) · ore by code · 3.4, 3.3 not affected (code) | `checks/sync/pkp-lib-8887/walk.js` on a dataset fleet (the report's kept walk); fixed when `dbuskins` and `svogt` see "Declined (1)" listing the submission, while the unassigned `minoue` sees "Declined (0)" | 2026-10-28 (thread, untagged: asked in the channel) | Report: [pkp-e2e#1149](https://github.com/pkp/e2e/issues/1149) ([docs/issues/2026-10-28-pkp-lib-8887.md](../issues/2026-10-28-pkp-lib-8887.md)); U23 A1. Medium. Upstream `pkp/pkp-lib#13347` (open, Triage). Fix (`fix.diff`: the two roles added) tried on `main` OJS, OMP, OPS: assigned editor and assistant get "Declined (1)", an unassigned editor "Declined 0". |
| pkp/pkp-lib#13637 (pkp-lib `df42984b46`, OJS `c51c5caf1d` pkp/ojs#5994, OPS `ff72e607ef` pkp/ops#1465, 2026-10-27; 3.5 `a6ed3df00a`, `dce1f05be5`, `ef55e33bcd`; 3.4 and 3.3 ports merged) | "Create New Version" on a published article or posted preprint with a file galley: the Activity Log adds "Revision "article.pdf" was uploaded for file {n}." under the editor's name, and the copied file's history an upload, though nobody uploaded | OJS OPS · stable-3_5_0 too (walked, OJS and OPS) · 3.4, 3.3 by code · ore too (walked 2026-11-16 on OJS `ore` `4359df21be`, the twins ojs `8075e3711c` and pkp-lib `f2512b8e55`, campaign fleet, 2 runs `logs-upload`); OMP has always logged its formats' copies this way | `checks/sync/pkp-lib-13637/version-log.js` (dataset or scratch mode); fixed when its header's "Reads fixed when" holds | 2026-10-28 (thread, @beaug) | Report: [pkp-e2e#1148](https://github.com/pkp/e2e/issues/1148) ([docs/issues/2026-10-28-pkp-lib-13637.md](../issues/2026-10-28-pkp-lib-13637.md)); U49 A18. Low. Fix tried on OPS `main` (`fix.diff`: a `$log` flag on `SubmissionFile\Repository::add()` as `edit()` has, `version()` passing false), reads fixed; `fix-ojs.diff`, `fix-omp.diff` dry-run only. Regression read rr13637. |
| pkp/pkp-lib#13608 (fix merged 2026-10-23 on every line: `main` `4271093dc3` #13613, 3.5 `dc1a84c50d` #13612, 3.4 `83e78a85e5` #13611, 3.3 `93722c9179` #13610; each `=` its reviewed head; the issue closed at the merge) | An intention gap left by the fix, not a regression: a site whose core version a plugin update already overwrote (OJS 3.4.0-10 after Dataverse 3.4.6.2: core 3.4.6.2) keeps it, and its next upgrade skips that release's steps scoped to its real version while reporting success | stable-3_4_0 (OJS walked; OPS by code) · main, 3.5, 3.3: none known (code) | `checks/sync/pkp-lib-13608/walk.js` (`--relabel … --core-upgrade` on the 3.4 line); fixed when an affected 3.4 site's upgrade records its real version and runs `I12140_MissingDecisionConstantsUpdate` | 2026-10-23 (PR review thread, untagged) | Report: [pkp-e2e#1170](https://github.com/pkp/e2e/issues/1170) ([docs/issues/2026-10-23-pkp-lib-13608.md](../issues/2026-10-23-pkp-lib-13608.md)) (the merged fix carries no repair, so the team has not acted on the finding). Medium. Repair diff tried on 3.4 (the report's Proposed fix). pkp/plugin-gallery#564 merged 2026-10-26 (`5cc30b2960`, `plugins.xml` = head `921d8a0936`): Dataverse 3.4.6.2 replaced by 3.4.6.3, whose `upgrade.xml` is a bare `<install>` (read 2026-11-03); it repairs no affected site. Moved here from the companion row at its merge, 2026-10-26. |
| pkp/pkp-lib#8920 (lib/pkp `b44cf27793` via pkp/pkp-lib#11578, OJS `71a7bfccec` pkp/ojs#4963, OMP `a25dff8b5` pkp/omp#2081, OPS `43359941c6` pkp/ops#1067, 2025-08-01; `main` only, no 3.5 twin) | (1) an edit of a published item's metadata ("Title & Abstract", "Save") sends nothing to its contributors' verified ORCID records (OJS, OPS; a press deposits no works); (2) an item imported already published with Native XML is never indexed, so search does not find it until `tools/rebuildSearchIndex.php`: `MetadataChanged` / `BatchMetadataChanged` are still dispatched but nothing listens since the search rewrite | OJS OPS (1), OJS OMP OPS (2) · ore (code: pkp-lib `ore` carries `b44cf27793`) · stable-3_5_0 not affected (walked on OJS: the edit queues `MetadataChangedJob`, the import `BatchMetadataChangedJob`, which indexes it) | `checks/sync/pkp-lib-8920/metadata-changed.js` (helper `run-one.php`) on the sync fleet; fixed when the edit queues a send for the verified contributor (OJS, OPS) and the imported item is found by search without a rebuild | 2026-10-22 (thread, @beaug) | Report: [pkp-e2e#1147](https://github.com/pkp/e2e/issues/1147) ([docs/issues/2026-10-22-pkp-lib-8920.md](../issues/2026-10-22-pkp-lib-8920.md)); U04 A23, U15 A19 (the edit's search half is U15 A3, pkp-e2e#704). Medium. Lead handed over by housekeeping 2026-10-22, read by rr1022d; ORCID side read from the `jobs` table (no ORCID stand-in on the slot fleet). Related open upstream: pkp/pkp-lib#8435. |
| pkp/pkp-lib `7269eaf6f0` (2026-10-20, "Improve hygeine of file upload validation", issue pkp/pkp-lib#13560, direct commit; 3.5 twins `aeacc41746` + `68512b5fda`, 3.4 `85f47442cf`, ore `82d1313c58`) | `POST …/submissions/{id}/publications` (a new version by program) with an accepted cover image answers 200 and creates the version without its cover; the moved picture stays in the public folder with nothing pointing to it | OJS OMP OPS (their `lib/pkp` pointers at `1f415a07ca` carry `7269eaf6f0` since 2026-10-21; walked with `lib/pkp` pinned there the same day) · stable-3_5_0 too (walked on OJS) · ore (OJS `ore`'s pointer `6d2e143ee0` carries `82d1313c58` since 2026-10-21; by code) · 3.4 by code | `checks/sync/pkp-lib-13561/cover-on-add.js` on a dataset fleet; fixed when its header's "Reads fixed when" holds (the console line's `coverImage.en` names `submission_<id>_<p>_coverImage_en.png`) | 2026-10-21 (thread, @beaug) | Report: [pkp-e2e#1146](https://github.com/pkp/e2e/issues/1146) ([docs/issues/2026-10-21-pkp-lib-13561.md](../issues/2026-10-21-pkp-lib-13561.md)); U49 A16. Low. Before on OMP and OPS's lagging pointer (cover stored), after on OJS with lib/pkp at pkp-lib `main` and on OPS pinned there, and OJS 3.5. Fix tried on OPS (`fix.diff`: `$publication->setData('coverImage', $value)` before `add()`'s `edit()`), reads fixed. Regression read rr13561 (found it independently). |
| pkp/pkp-lib `07bc43fe67` + `042726ebf6` (2026-10-16, issue pkp/pkp-lib#13512, direct commits; 3.5 twin `092ec34b0f`) | (1) Settings › Website › Setup › Highlights: replacing a highlight's picture with one the new check refuses (a PNG named `photo.jpg`) answers "There was an error uploading this image." after the old picture is deleted; the slideshow shows a broken image; (2) a category picture stored with no extension (`8-category`); (3) `POST …/submissions/{id}/publications` with a refused cover answers 400 yet adds the version | OJS OMP OPS · stable-3_5_0 too ((1) and (3), walked; (2) `main` only) | `checks/sync/pkp-lib-13512/followup.js` on a dataset fleet; fixed when its header's "Reads fixed when" holds | 2026-10-19 (thread, @beaug) | Issue reports: (1) [pkp-e2e#1166](https://github.com/pkp/e2e/issues/1166) ([docs/issues/2026-10-19-pkp-lib-13512.md](../issues/2026-10-19-pkp-lib-13512.md)), (2) [pkp-e2e#1167](https://github.com/pkp/e2e/issues/1167) ([docs/issues/2026-10-19-pkp-lib-13512-category-picture-no-extension.md](../issues/2026-10-19-pkp-lib-13512-category-picture-no-extension.md)), (3) [pkp-e2e#1169](https://github.com/pkp/e2e/issues/1169) ([docs/issues/2026-10-19-pkp-lib-13512-refused-cover-version-created.md](../issues/2026-10-19-pkp-lib-13512-refused-cover-version-created.md)), (4) [pkp-e2e#1168](https://github.com/pkp/e2e/issues/1168) ([docs/issues/2026-10-19-pkp-lib-13512-one-cover-two-languages.md](../issues/2026-10-19-pkp-lib-13512-one-cover-two-languages.md)); register entries U11 A11, U16 A25, U49 A12, U49 A15 (and A13 ❓, its question in (1)). Medium (1), low (2), (3); the question (a PNG named `cover.jpg` now refused) is a ❓. Fix tried (`fix-followup.diff`: `ValidatorFactory::temporaryFilesAreImages()` in the highlight, publication and announcement `validate()`, the category controller passing the picture's extension), reads fixed on OJS, OMP, OPS. For (1) the refreshed report (2026-12-07) proposes `fix-highlight.diff` instead: an `after()` rule in `PKP\highlight\Repository::validate()`, as pkp-lib `334906a436` did for announcements, tried on OJS, OMP, OPS. Regression read rr13512. ore does not have the commits. 2026-10-21 (daily sync): finding 4 added from the housekeeping lead (U49 A15: one temporary cover file under two languages answers 500, leaves a stray copy, and a POSTed version is created; before the change 200 with the English cover; fix tried, `fix-one-file-two-languages.diff`, reads fixed on OPS; `checks/U49/H21/h21.js` phase `cover`); `followup.js` re-run on OJS with lib/pkp at pkp-lib `main` `7269eaf6f0`: (1), (2), (3) and the question still as reported. |
| pkp/pkp-lib#10744 (merge `ce214a4820`, OJS `e2766a92b3`, OPS `21ba689811`, 2025-01-13; in every release from 3.5.0-0; `main` has no such path since OJS `71a7bfccec`) | ORCID on the Member API, jobs run by the CLI worker: publishing (or editing) an item whose contributor has a verified iD fails its `UpdateSubmissionSearchJob` and `MetadataChangedJob` three times ("Call to a member function getLocalizedName() on null", `CitationStyleLanguagePlugin.php:461`) into Failed Jobs; the search index's ORCID re-deposit is lost, and by the code the galley text index | stable-3_5_0 (OJS, OPS; OMP has no such call) | `checks/sync/pkp-lib-10744/cli-worker.js` on the line's campaign fleet; fixed when its header's "Reads fixed when" holds (no search or metadata job in `failedJobs`, `depositUrls` under the journal's own path) | 2026-10-21 (thread, @beaug) | Report: [pkp-e2e#1145](https://github.com/pkp/e2e/issues/1145) ([docs/issues/2026-10-21-pkp-lib-10744-stable-3_5_0.md](../issues/2026-10-21-pkp-lib-10744-stable-3_5_0.md)). Medium. No register entry (`main` has no such path). Fix tried on OJS 3.5 (`fix-stable-3_5_0.diff`, a citationStyleLanguage plugin change), reads fixed. From the housekeeping lead of 2026-10-21 (U04 claim check cc21d), read by rr10744. |
| pkp/pkp-lib `266505ecd8` (2026-10-13, issue pkp/pkp-lib#13512, direct commit; 3.5 twin `2196fa2775`, the same patch) | Settings › Website › "Appearance": a "Logo", "Homepage Image" or thumbnail in a picture type the box accepts but `getImageExtension()` lacks (BMP, SVG), or a journal style sheet that finfo reads as `text/x-asm`, `text/troff` or empty, shows "Saved", is not stored, and `[]` replaces the setting: an existing logo or style sheet disappears from every page, with no message | ore (OJS) only: fixed on `main` by `07bc43fe67` + `042726ebf6` and on stable-3_5_0 by `092ec34b0f` (2026-10-16; walked 2026-10-19 on OJS, OMP, OPS of both lines) | `checks/sync/pkp-lib-13512/refused-uploads.js` on a dataset fleet; fixed when its header's "Reads fixed when" holds (`logo-bmp`, `home-bmp` stored or refused with a message while the PNG logo stays; `css-asm` stored and applied) | 2026-10-14 (thread, @beaug) | Report: [pkp-e2e#1144](https://github.com/pkp/e2e/issues/1144) ([docs/issues/2026-10-14-pkp-lib-13512.md](../issues/2026-10-14-pkp-lib-13512.md)); U10 A21. Medium. Before side on OMP's lagging pointer (`1836046394`): all stored and shown. Fix tried (`fix.diff`, `fix-ojs.diff`: refuse with a message in the API's validation, keep the old value, take a `.css` name with a `text/*` type), reads fixed on OJS `main`. 3.4 and 3.3 do not have the commit. 2026-10-19: reads fixed on `main` and 3.5 (`.reports/r13512/s1019/`, `.reports/r13512-3_5/s1019/`); `ore` at lib/pkp `186654a359` (has `266505ecd8`, not the fix) still shows it, walked on the ore worktree (`.reports/r13512-ore/s1019/`); delete this row and the report once `ore` takes the fix. U10 A21 retired. |
| WeblateOrg/language-data `1d5b84f67d` (2026-09-30, "prefer nb for Norwegian Bokmål"; not a PKP commit: pkp-lib's `ComposerScript::weblateFilesDownload()` downloads `languages.csv` from that repo's `main` at every `composer install`) | Norwegian Bokmål (`nb_NO`) is no longer a valid language: "Install Locale" drops it; on a site that has it, `/<journal>/nb_NO` answers 404, Norwegian is not offered for a new submission, and a submission written in it answers 500 for its author and its editor; every page behind the sign-in answers 500 too (`DomainException: Invalid locale "nb_NO"`) for at most an hour; a language saved meanwhile drops `nb_NO` from the settings for good | OJS OMP OPS · stable-3_5_0 too (all walked 2026-12-22) | `checks/sync/weblate-nb/norwegian.js` on a dataset fleet (`DATA=old STEP=install`, then `DATA=new STEP=read`); fixed when `DATA=new` offers Norwegian Bokmål in "Install Locale" and its `read` matches `DATA=old`'s (settings 200, `/nb_NO` 200) | 2026-10-13 (thread, @beaug) | Report: [pkp-e2e#1143](https://github.com/pkp/e2e/issues/1143) ([docs/issues/2026-10-13-pkp-lib-weblate-nb.md](../issues/2026-10-13-pkp-lib-weblate-nb.md)); U57 A14. High. Fix tried (`fix.diff`: the download pinned to language-data tag 2026.10). The released 3.5.0-5 package (2026-06-30) predates it; 3.5.0-6, 3.5.0-7 and every `composer install` since 2026-09-30 carry it. Found as a lead of the housekeeping U56 claim check. |
| pkp/pkp-lib `151e6e9d69` (2026-10-07, issue pkp/pkp-lib#13438, direct commit; 3.5 twin `32fcca27bb`) | Held out of this repo until the maintainer says where it goes: the write-up is in the session's thread of 2026-10-08 | OJS OMP OPS · stable-3_5_0 too (OJS, OMP, OPS) | two check scripts kept with the write-up, outside this repo (one on a dataset fleet, the write-up's steps; one on the campaign fleet), run from this clone with `node bin/probe.js`; each header says when it reads fixed | 2026-10-08 (thread, @beaug; @jarda.kotesovec for the placement) | Low. Reader rr13438, three reproductions with one cause; before/after on `main` (OMP's lagging pointer, OJS) and on 3.5 OJS (lib/pkp `08de256986`, `32fcca27bb`). No register entry until the call. Still reproduces 2026-10-09 on OJS, OMP and OPS at the tips (lib/pkp `1ee037aee5`, `03b9a78d8f`), the dataset script on freshly loaded fleets (`.reports/sync-ds/s1009-13438/`), and on OMP and OPS 3.5, whose pointers took the twin with `8094f06bf5` (`.reports/sync-3_5-ds/s1009-13438/`). Again 2026-10-29 on all three apps at the `main` tips (lib/pkp `df42984b46`) and the 3.5 tips (lib/pkp `a6ed3df00a`), twice each, from a U53 incidentals row (housekeeping claim check cc29c, kept script `shared/playwright/checks/U53/H29/h29.js`): `rvaca` and `dbarnes` on the `admin` row's "Edit" get the "Error" dialog and "No Items". |
| pkp/pkp-lib#12016 (`cb32f21f94`, 2026-01-06, for issue pkp/pkp-lib#11583) | A configuration file with no `strict` line (every 3.3-era file kept through an upgrade) now runs in strict mode (`PKPContainer`: `Config::getVar('general', 'strict', true)`; 3.5 and 3.4 read it as Off): the global `ASSOC_TYPE_*` aliases are gone, so the dashboard's "Search submissions" answers 500 "Undefined constant \"PKP\\submission\\ASSOC_TYPE_PUBLICATION\"" and lists "Search Results (0)" | OJS OMP OPS (`main` only; stable-3_5_0 does not, walked on OJS) | `checks/sync/pkp-lib-12016/no-strict-line.js` on a dataset fleet (`MODE=noline`, control `MODE=off`); fixed when `search.heading` reads "Search Results (1)" with `MODE=noline` | 2026-10-05 (thread, @beaug) | Report: [pkp-e2e#1142](https://github.com/pkp/e2e/issues/1142) ([docs/issues/2026-10-05-pkp-lib-12016.md](../issues/2026-10-05-pkp-lib-12016.md)); no register entry (configuration and upgrade are out of scope); U23 A17 and U39 A5 (pkp-e2e#698) are the bare-constant half. Medium. Fix tried (`fix.diff`: default `false`). |
| pkp/pkp-lib#13288 (merge `f38c4a4a10`, 2026-09-27, for issue pkp/pkp-lib#13286) | Upload wizard "Cancel" after a revision: (1) a second pick on step 1, then "Cancel", leaves the abandoned first pick as the file (`status:true`); (2) the same file revised in two tabs by one person: the second "Cancel" answers `status:false`, the window stays open, the file keeps the upload cancelled in the other tab | OJS OMP OPS (shared lib/pkp; (2) driven on OJS) | `checks/sync/pkp-lib-13288/cancel-picks.js` MODE=s1 / s1g / s2; fixed when `result-s1-<app>.json` `afterCancel` reads the original `article.pdf` and `result-s2-ojs.json` `cancelA` answers `status:true` | 2026-09-27 (thread + DMs to @beaug, @jarda.kotesovec) | Report: [pkp-e2e#1161](https://github.com/pkp/e2e/issues/1161) ([docs/issues/2026-09-27-pkp-lib-13288.md](../issues/2026-09-27-pkp-lib-13288.md)) (U36 A23, the second pick), [pkp-e2e#1162](https://github.com/pkp/e2e/issues/1162) ([docs/issues/2026-09-27-pkp-lib-13288-two-windows-cancel-fails.md](../issues/2026-09-27-pkp-lib-13288-two-windows-cancel-fails.md)) (U36 A24, two tabs). Regression: at lib/pkp `1ad4a14bb2` both restored `article.pdf` (`.reports/sync/s27before-13286/`). Cause: one session key per file, overwritten by every upload and removed by the first cancel; the restore ignores the posted `originalFile`. Minor. The #13286 fix itself holds (renamed file restored, the old row deleted). Still reproduces 2026-09-30 at ojs `7ce98ec09e` / lib/pkp `3dc90c81a6` (`.reports/sync/s30-13288/`: `afterCancel` "rev-one.pdf" on OJS and OMP; `s30-13288s2/`: `cancelA` `status:false`); again 2026-12-11 at lib/pkp `6d030f98dd` (pkp-lib#14005 moved the cancel's restore; OJS, `.reports/sync/u1211/`: `afterCancel` "rev-one.pdf", `cancelA` `status:false`). |
| pkp/pkp-lib#12798 (pkp-lib#12959 `8240fbe6cc` + #13398 `1ad4a14bb2`, 2026-09-25) | The decision page "Move to Review" opens is headed "Move to Submission" on every submission, after a review round too (`record.tpl` calls `getLabel()` without the submission); the decisions API labels a recorded decision from the current rounds | OJS OMP | `checks/U32/K4/k4.js` (records the h1, breadcrumb and title); `checks/sync/pkp-lib-12798/decisions-label.js`; fixed when the h1 reads "Move to Review" after a round | 2026-09-26 (thread + DMs to @beaug, @jarda.kotesovec) | Report: [pkp-e2e#1158](https://github.com/pkp/e2e/issues/1158) ([docs/issues/2026-09-26-pkp-lib-12798.md](../issues/2026-09-26-pkp-lib-12798.md)); U32 A13. Minor. U32 S7/S9 were red on CI from 2026-09-26 00:31 until the maintainer's call the same day: the tests accept either heading and read the destination from the breadcrumb ("Move to Review"), `openDecision` (OJS `CopyeditingStagePages.js`) and `startMoveToReview` (OMP); restore the exact heading when the fix lands. Still reproduces 2026-09-27 at ojs `72b85f4ba0` / pkp-lib `26ae6431b5` (`.reports/sync/s27-12798/s1-ojs.json`: the recorded "Move to Review" relabelled "Move to Submission" once the round is cancelled). Still reproduces 2026-09-29 at ojs `9d9f116f38` / pkp-lib `fab29cfeca` and 2026-09-30 at ojs `7ce98ec09e` / pkp-lib `3dc90c81a6` (`.reports/sync/s30-12798/s1-ojs.json`: the recorded decision relabelled "Move to Submission"). Upstream issue closed 2026-11-04 with no fix; still reproduces 2026-11-05 at ojs `2db1d0b008` / pkp-lib `25fdc98a3e` and omp `828150a8f` / pkp-lib `1ae711024a` (`checks/sync/pkp-lib-12798/heading.js`, `.reports/sync/hd1105/`: h1 "Move to Submission" under the breadcrumb "Move to Review"; API relabel in `.reports/sync/rr1105b/`). |
| pkp/pkp-lib#13181 (`pkp/pkp-lib#13341`, commits `4d9ec3cbd0`, `aeac6f75cf`, 2026-09-16; on 3.5 `pkp/pkp-lib#13264`, `ac6b031624`, from 3.5.0-6) | Email-change links, (2) of the report (its (1), the site-level landing, risk accepted 2026-09-25 as U03 A18): a pending request's "reject" link in the shape mailed before the change (`{journal}/invitation/decline`), one-language journal on a two-language site: "Confirm Decline Invitation" ends in a blank GET 500, request still pending | OJS OMP OPS · stable-3_5_0 too | `checks/sync/pkp-lib-13181/emailchange-links.js`; fixed when `s4.chain` ends on the Contact tab with `s4.stillPending` 0 (the `s3` landings are (1), accepted) | 2026-09-17 (thread + DMs to @beaug, @jarda.kotesovec) | Report: [pkp-e2e#1155](https://github.com/pkp/e2e/issues/1155) ([docs/issues/2026-09-17-pkp-lib-13181.md](../issues/2026-09-17-pkp-lib-13181.md)) (finding (2) only). Cause: the email-change invitation is created without a journal (`BaseProfileForm::execute()`), so the new `Invitation::getContextPath()` answers `index` for it; the decline form's address takes the site path while its language segment follows the served journal. Weight minor (1) and low, transitional (2). Register entry in U03 for (1): A18, risk accepted by @jarda.kotesovec 2026-09-25 after @asmecher closed #13181 as "OK with the current behaviour" (2026-09-18); the row now tracks (2) alone. Reproduced three times 2026-09-17 on OJS `c0ca4b3caf` / pkp-lib `efbba94ae7`, twice on a freshly reset database (`.reports/sync/s17-13181/`, `s17-13181b/`). **2026-09-18**: OMP (`c6a132892`) and OPS (`4bb66b1469`) received the change with lib/pkp `1bcd4dd55f` and show both findings as OJS (`7c8d69af3e`) does, kept script on databases reset that morning (`.reports/sync/s18-13181-{ojs,omp,ops}/`); U03 A18 now covers the three apps, A3 and A1 retired (the same change fixed them, `checks/sync/pkp-lib-13181/a1-a3-redrive.js`). **3.5 shows it too**, at ojs `63c7e555cc` / lib/pkp `9ce915e07e` (twins `ac6b031624`, `78d439c8b8`; the kept script on the line's fresh OJS fleet, `.reports/sync-3_5/s18-13181-ojs/`: both landings `index/en/user/profile#contact`, `s4.chain` ending in GET 500, `stillPending` 1); the report carries the update. Still reproduces 2026-09-21 on `main` at ojs `cc81df882a` / pkp-lib `63945bbd82` (`.reports/sync/s21-13181/`: both landings `index/en/user/profile#contact`, `s4.chain` ending in GET 500, `stillPending` 1) and on the line at ojs `769450f2d4` / lib/pkp `6acb1be2eb` (`.reports/sync-3_5/s21-13181-ojs/`, the same three reads). Still reproduces 2026-09-22 on `main` at ojs `38781720df` / pkp-lib `f8bacd7658` (`.reports/sync/s22-13181/`: both landings `index/en/user/profile#contact`, `s4.chain` ending in GET 500, `stillPending` 1); the line's tips unchanged since 2026-09-21, not re-run there. Still reproduces 2026-09-23 at ojs `802202cb3e` / pkp-lib `5af3b39336` (`.reports/sync/s23-13181/`: the same three reads); the line unchanged, not re-run. Still reproduces 2026-09-24 at ojs `71bb244152` / pkp-lib `25182919bf` (`.reports/sync/s24-13181/`: both landings `index/en/user/profile#contact`, `s4.chain` ending in GET 500, `stillPending` 1; issue #13181 closed upstream, the behaviour unchanged); the line's new tip carries no #13181 change, not re-run. Still reproduces 2026-09-27 at ojs `72b85f4ba0` / pkp-lib `26ae6431b5` (`.reports/sync/s27-13181/`: `s4.chain` ending in GET 500, `stillPending` 1); the line unchanged, not re-run. Still reproduces 2026-09-29 at ojs `9d9f116f38` / pkp-lib `fab29cfeca` (`.reports/sync/s29-13181/`: `s4.chain` ending in GET 500, `stillPending` 1); the line's new tip carries no change to the email-change path, not re-run there. |
| pkp/ui-library#1006 for pkp/pkp-lib#12647 (`b44825b06f`, blesildaramirez, merged 2026-10-27) | Every "More Actions" menu: Tab inside the open menu does nothing, the menu stays open (reka-ui 2.8.0; Escape closes it) | OJS OMP OPS | `checks/sync/ui-library-1006/menu.js`, its `tab` leg; fixed when Tab closes the menu | 2026-12-04, [pkp-e2e#1171](https://github.com/pkp/e2e/issues/1171) ([docs/issues/2026-10-27-pkp-lib-12647.md](../issues/2026-10-27-pkp-lib-12647.md)), unassigned, not posted | Low. Found by the PR review of 2026-10-27 and merged with it; the team's follow-up is pkp/pkp-lib#13634 (open): upgrade reka-ui to 2.10.1 or later. |

## Flake watch — known non-deterministic failure classes

Not regressions. The response is a targeted rerun and a dated tally on
the line (a line keeps its last three, and a class that is fixed and unseen for three weeks is deleted); a real investigation starts when the class's watch condition
trips.

- **OJS U28 S8 the unanswered radio group's "This field is required." out of view** (OJS). `toBeInViewport()` on the group's mark timed out at "viewport ratio 0". Flaky in push runs [50627253431](https://github.com/pkp/e2e/actions/runs/50627253431), [50630522194](https://github.com/pkp/e2e/actions/runs/50630522194), [50741763124](https://github.com/pkp/e2e/actions/runs/50741763124); red at both tries in [50745766623](https://github.com/pkp/e2e/actions/runs/50745766623) and [50789635543](https://github.com/pkp-e2e-bot/e2e/actions/runs/50789635543) (2026-12-20 and 21). **Diagnosed and fixed 2026-12-22** (housekeeping, `.reports/flake-1222/u28s8/`): 300 ms after "OK" the legacy confirmation's teardown puts the focus back on "Submit Review", which undid the test's scroll up to the group. `ReviewWizardPage.answerSubmitConfirm()` waits the teardown out, for every caller (U28 on OJS and OMP, OJS U05): 12 of 12 red under the lever before, 0 of 12 after. The `ore` copy of the page object is unchanged, its S8 not holding the step. **Watch condition**: any new sighting.

- **OMP U15 S1 "no email arrived from the searches" receives another test's mail** (OMP serial). Red at both tries in push run [50730117731](https://github.com/pkp/e2e/actions/runs/50730117731) and dispatch [50874135105](https://github.com/pkp-e2e-bot/e2e/actions/runs/50874135105) (2026-12-21). **Diagnosed and fixed 2026-12-22** (housekeeping, `.reports/flake-1222/u15s1/`): U04 S8 runs beside S1 on another serial worker and records its accepts, whose mail the app sends inside the accept request, in S1's window, and S1 counted any recipient's mail. S1 now reads, after its control mail, its own press's addresses and the messages naming the press or a searched word, as its OJS and OPS twins do: 5 of 5 red under the lever before, 5 of 5 green after; the U15 file green five times over on each app. **Watch condition**: any new sighting.

- **U26 S12 a "Notifications" panel heading after the author reads the review** (OMP, 3.5 line, CI only). `lines/stable-3_5_0/apps/omp/playwright/tests/U26-review-stage-and-rounds.spec.js:1120` polls the review panel's headings for 30 s after "Read Review" and expects them unchanged (`["Round 1 Status", "Reviewers", "Revisions Uploaded"]`); CI received "Notifications" between the first two, at both tries. Solo on the VM green at the `stable-3_5_0` tip and twice at pkp-lib#14071's head (fresh `reset:omp`), so not the change under test. Watch: a second sighting, or one on `main`'s U26 S12, starts a read of what adds the panel (a decision letter the seed's timing lets land before the read). Seen 2026-12-18 (run 50396681720 attempt 2, the PR review of pkp-lib#13421).

- **GitHub fetches time out at checkout or the submodule step** (any app, any shard, the run's first minutes): `fatal: unable to access 'https://github.com/pkp/<repo>/': Connection timed out after 300… milliseconds`, then "Fetched in submodule path … but it did not contain <sha>", the job red before any test. GitHub's side; `gh run rerun --failed` clears it. Seen 2026-12-18 (runs 50396681052, 50396681720: seven and one jobs, ui-library, pkp-lib, citationStyleLanguage, makeSubmission).

- **Weblate's `languages.csv` refused with HTTP 429 at `composer install`** (any app, a whole shard). pkp-lib's `ComposerScript::weblateFilesDownload()` (`post-install-cmd`) logs "The Weblate file 'languages.csv' cannot be downloaded! Curl error: The requested URL returned error: 429" and exits 0, so the step stays green; with no `lib/pkp/lib/weblateLanguages/languages.json` every PHP entry point dies with "Failed to load Weblate locales" (`Locale.php:471`), the bootstrap's `installTest.php` and the reset before the serial pass fail, and every test of the shard is red in under a second (the job then sat 90 minutes on the database wait). Sighted once: pkp/ops `main` hook run [47269030239](https://github.com/pkp/ops/actions/runs/47269030239) (2026-12-04, `b8ba38ceb1`, the merge of ops#1510, shard 3/3; shards 1 and 2 green), the same commit green on a pkp-e2e dispatch. **Watch condition**: a second sighting; then make `run-app.yml` check for `languages.json` after `composer install` and rerun `composer run-script weblateFilesDownload` with a back-off, failing the step if it is still missing.

- **U10 S4 the Installed Plugins grid shows no Custom Block Manager
  row** (OJS `ore`, once). `PluginsTab.goto()`
  (`lines/ore/shared/playwright/pages/CustomContentPages.js:507`, from
  `U10-appearance-and-theming.spec.js:678`, "S4: the sidebar: blocks
  placed, ordered, switched off and removed") waited for
  `tr.gridRow[id$="-row-customblockmanagerplugin"]` and found none;
  green on the retry: dispatch
  [50148506117](https://github.com/pkp-e2e-bot/e2e/actions/runs/50148506117)
  (2026-12-17, `rev-2026-12-17-b`, the U42 revision, which touches
  nothing of U10). Watch condition: a second sighting; then read the
  trace (whether the grid had loaded at all).

- **U15 S1 the search label measured below the box's top** (OJS, serial). `SearchPage.expectLabelAboveBox()` (`apps/ojs/playwright/pages/SearchPages.js:129`) read the label's bottom at 426.9 against the box's top + 1 at 409.9, green on retry (9.2 s): a layout read before the page settled. Sighted once: pkp-e2e dispatch [43469962200](https://github.com/pkp/e2e/actions/runs/43469962200) (2026-11-13, the PR review of pkp/pkp-lib#13552, which touches only the users grid's role filter), ojs 3/3. Watch: a second sighting → wait for the label and box to hold still (two equal reads) before comparing. **Second sighting 2026-11-30** (tripped, red on both tries): pkp-e2e push run [46367831140](https://github.com/pkp/e2e/actions/runs/46367831140) (`main` at the housekeeping session's commits), OJS shard 1/3, `SearchPages.js:129` from `serial/U15-search.spec.js:151`: label bottom 444.9 against 427.9, the retry another pair (expected ≤ 339.97); green in the next push run [46402992052](https://github.com/pkp/e2e/actions/runs/46402992052). No change in the day's range touches the search page. **Diagnosed 2026-12-01** (housekeeping, `.reports/flake-1201/u15s1/`): a race in the test's own flow. The header link's click does not wait for the theme's `css?name=stylesheet`, and unstyled, the label and box share one line (the label's bottom 18 px below the box's top, every position pushed down by the unstyled header). The 2026-11-30 retry's trace has the label read before the sheet arrived (444.875) and the box after (338.97). Lever `PLAYWRIGHT_HOLD_URL='css\?name=stylesheet' PLAYWRIGHT_HOLD_MS=1500`: red 10/10 before, green 10/10 after. Fix: `expectLabelAboveBox()` calls `stylesApplied()` first (patterns.md parallel lesson 16, now also naming plain-function readers and polls); 13 other reader-page layout and style readers gained the same wait (`AppearancePages.js` `PublicLook`, `ReaderCommentsPages.js`, `CustomContentPages.js`, `SubscriptionsPages.js`, `SearchEngineMetadataPages.js`, OMP `CatalogPages.js`). U15 at `--repeat-each 5`, 8 workers: 50/50; the callers' files green once on OJS, OMP, OPS (U60 S8 left to CI). **Watch condition**: a U15 S1 red after the fix.

- **U01 S7 the Users list's search shows no row for "Bea"** (OPS, once). `apps/ops/playwright/tests/U01-login-and-sessions.spec.js:678`: after `searchUsers('admin')` then `searchUsers('Bea')`, the Current Users row of `author.bea@mail.test` was not there within 10 s; green on retry. Sighted once: dispatch [49312551876](https://github.com/pkp-e2e-bot/e2e/actions/runs/49312551876) (2026-12-14, the UI dependency update's branches: vue 3.5.47, dompurify 3.5.1), ops 1/3; none in the 40 runs before it on either repo. Not the update's: on this slot's OPS, 10/10 green on `main` and 30/30 with the update applied (`bin/try-fix.js`). Not diagnosed: perhaps the "admin" search's answer landing after "Bea"'s. **Watch condition**: a second sighting; then a diagnostician on the order of the two searches' requests.

- **U11 S4 "highlights in a second language" reads another highlight's title** (OJS). The assertion on the French titles (`apps/ojs/playwright/tests/U11-highlights.spec.js:542`) expected `["Call for papers", "Appel à contributions"]` and received `["Call for papers", "Second call"]`; green on retry. Sighted once: pkp/ojs `main` hook run 41257374494 (2026-11-01, `bc4a83e9db`, shard 2/3). Not diagnosed. **Watch condition**: a second sighting on CI; then a diagnostician (a list read before the second language's save landed, or another test's highlight in the same journal).

- **U56 S2's "notifyAllAuthors" radio never reads checked** (OJS
  `ore`, once). `WorkflowEmailsSettingsPage.choose()`
  (`lines/ore/shared/playwright/pages/EmailsPages.js:213`, from
  `U56-emails-management.spec.js:326`, "S2: save the "Emails" tab, and
  the rows its choices take off the list"): `check()` on the
  `notifyAllAuthors` "false" radio of `#emails` clicked ("click action
  done") and then waited until the 180 s test timeout, green on the
  retry: dispatch [46871914041](https://github.com/pkp/e2e/actions/runs/46871914041) (2026-12-02,
  `--line ore`, OJS `ore` `bd4bcae3d0`, shard 2/3). Not read; no
  sighting on `main`'s twin. **Watch condition**: a second sighting on
  either line; then read the trace for whether the click reached the
  radio or the form redrew under it.

- **OJS U11 S2's highlight save answer not seen in 30 s** (OJS, once).
  `HighlightPanel.save()` (`apps/ojs/playwright/pages/HighlightsPages.js:447`,
  from `addHighlight` `:174`, `U11-highlights.spec.js:382`, "S2: reorder
  the highlights") waited 30 s for the `POST …/api/v1/highlights` answer,
  green on the retry (23.4 s): the configurations run [46784471775](https://github.com/pkp/e2e/actions/runs/46784471775)
  (2026-12-02, PHP 8.3 MySQL, OJS shard 1/3). Not read. **Watch
  condition**: a second sighting; then read the trace for whether the
  POST left the page or the server answered late.

- **U06 S1 "Enter details" text between two sends** (OJS). S1 compares the invitation wizard's "Enter details" step text on a second send to the same address with the first (`expect(second.detailsText).toBe(first.detailsText)`); run 41104707295 (2026-10-30, the PR review of pkp/pkp-lib#13659, which touches no role list) listed "Journal editor" at another place in the role list on the second send, green on retry. Watch: a second sighting → compare the role list as a set and the rest as text. **Tripped 2026-11-02**: run 41404043658 (branch `hk1102`, the French-race harness fix, which touches no invitation code), ojs 2/3, "Journal editor" last in the second send's role list, green on retry (five more sightings on 2026-11-02, all OJS, the same move: runs 41404043658, 41445429220, 41449420785, 41477171269, 41493964988). **Hardened 2026-11-03** (housekeeping): `readDetailsStep()` in the OJS and OPS `UserInvitationPages.js` writes the role drop-down's options in sorted order, the rest of the step still compared as text; S1 green twice on OJS and OPS, the U06 files green once (12 OJS, 13 OPS). Watch: one more sighting of a different difference → read that diff before widening the set.

- **Payment plugin groups in disk order** (U52 S1, OJS; OMP's U52 already asserted a set, T-omp-1). With payments switched on, Settings › Distribution › Payments draws "Manual Fee Payment" and "Paypal Fee Payment" in the order `PluginRegistry::loadCategory('paymethod')` reads the plugin folders, which a fresh CI install does not fix: run 40511504733 (2026-10-27, the PR review of pkp/pkp-lib#12874) drew Paypal first, red at both tries, green on the job's re-run. OJS S1 now asserts the groups as a set with "Setup" first (green locally on a fresh reset, 2 passed). Again 2026-10-28 (run 40667951466, the PR review of pkp/pkp-lib#13636, OJS shard 1, both tries): the "Payment Plugins" select's options, still asserted in order, drew "Paypal Fee Payment" first; OJS S1 now reads them as a set too, as OMP's S1 does. Watch condition: any other test that asserts the order of a plugin category's entries reds the same way.

- **Decision-wizard timing under load.** U26 S5/S7/S8, U49 S11 and U21 S10
  exceed their waits during full-suite runs and pass in isolation or on
  retry. The mechanism is app-changes row 9: the post-save publication
  refresh remounts workflow components mid-interaction, and under load the
  window widens. The harness mitigates with outcome-keyed retries and
  content-verified saves (U40 S4 on OJS and OPS, U49 S11 on OJS since
  2026-09-01); the fix is upstream. Reported to the team 2026-08-29.
  U26 S6 on OJS joined the list 2026-09-15 (the maintainer's second local
  8-worker run at the merged tips, `.reports/flake-local/run2.log`: the
  new-round wizard's composer mask still up after 30 s), green alone 2 of 2.
  **Watch condition**: a
  hardened test reds again with retries exhausted.
  **U40 S4 on OMP, mechanism found 2026-09-15** (a retained trace,
  `docs/reports/2026-09-15-flake-investigation.md`): `WorkflowPublicationForm`
  is one component instance for every Publication page, and on a page
  change it re-fetches the form without clearing the one on screen, so
  the previous page's form stays editable until the fetch lands and then
  resets. The test's fill and blur ran on the stale Title & Abstract form
  18 ms before the re-fetch landed; the PUT carried the seeded abstract.
  Patch: `docs/reports/2026-09-15-ui-library-publication-form-key.patch`
  (a fresh component per Publication section; the earlier
  `...-publication-form-clear.patch` kept the instance and cleared the
  form instead); the A/Bs are in the report.
  **Merged upstream 2026-09-15** (ui-library `70b0892042`): a section
  switch mounts a fresh form. Once the sync baselines carry it, the U40
  `blur()` before Save and app-changes row 9 (c) can be revisited.
  The U40 OMP file keeps traces on failure since 2026-09-15.
  **Baselines carry `70b0892042` since 2026-09-16** (sync); the U40 OMP
  `blur()` stays (a harmless commit), app-changes row 9 (c) is closed on
  the tips, (a) and (b) stay open. Again 2026-09-28 (U72 harness step, Mac, used OMP database): OMP U40 S6 red in the U40 regression run, green alone (`.reports/U72/harness/harness-log.md`). Again 2026-09-28 (U69 session, Mac, reset database, auto workers): OMP U40 S6 red in the OMP final, green alone (`.reports/U69/final-run-omp.log`, `alone-reds.log`). Again 2026-09-29 (U74 session, Mac, reset databases, auto workers): OMP U40 S6 red in the OMP final ("This field is required." not shown in 10 s), green alone (`.reports/U74/final-run-omp.log`, `alone-omp-reds.log`).
  **OMP U40 S6 diagnosed 2026-09-30** (housekeeping,
  `.reports/flake-0930/u40s6/`; CI 36529998661 and about ten local reds
  since 2026-09-20): not this class's remount. The second panel open waited
  for the form only, so French was picked before the publication fetch
  landed (A15's stale prefill), and the clear ran on a Title editor not yet
  initialized; under load its style sheets queue behind that fetch on the
  one-request `php -S`, the keys are lost and Confirm sends the English
  title. The OMP test now gates each open on the subtitle and waits for the
  editor (OJS and OPS already did): red 5 of 5 under a fetch-and-CSS hold
  before, 5 of 5 green after; the OMP U40 file 50 of 50 at eight workers.
  **Watch condition**: a U40 S6 red behind the new gates.

- **U01 S8 hangs on a used database** (OJS and once OPS, local only so far). After a
  day's probes, checks and suite runs on one database, "S8: editor
  impersonates a participant from the Participants panel" hit its 4-minute
  timeout twice in a row (the editor's dashboard showed 129 assigned
  submissions); it passed in 8 s right after `reset:ojs` and the final
  run was green. Seen 2026-09-05 (U29 session, `.reports/U29/pw-out-u01s8`
  in git-ignored scratch). A milder OPS sighting 2026-09-13 (U03
  revision, first local final at workers auto, a database reset that
  morning and used by three author runs): the impersonated author's
  workflow window opened but its "Submission {tag}" title was not found in
  10 s, green alone in 11 s (`.reports/U03/final-run-ops-run1-red.log`).
  CI runs on a fresh database, so no CI incident yet. **Watch
  condition**: S8 reds in CI, or a local run on a fresh database reds;
  then bisect the participant panel against submission volume.
- **Reviewer-indicator popover under load** (U23 S9, OJS). The row with
  two reviewers opens the wrong reviewer's popover (Paul instead of Julia)
  during a full-suite run and passes in isolation; the hover target is
  settled before both indicators have rendered. Seen once, 2026-09-04
  (U05 final run, `.reports/U05/final-run-ojs.log`), green alone and on
  the OJS re-run the same day; seen a second time 2026-09-13 (U04 final
  run, `.reports/U04/final-run-ojs-run1-red.log`), green alone in 14.7 s.
  Watch condition tripped 2026-09-13; **hardened 2026-09-14**: the two
  awaiting indicators share one accessible name ("Awaiting Response from
  the reviewer", the reviewer's name lives only inside the opened
  popover) and the submission's review assignments come back in no
  fixed order (`reviewAssignment/Collector.php` has no `ORDER BY`), so
  the class is "unordered same-status indicators", not a render race;
  `EditorialDashboardPage.openActivityPopoverFor()` now waits for the
  row's expected indicator count, opens the candidates in turn and
  returns the popover naming the reviewer (OJS S9's two Julia legs;
  the OMP S9 already tolerated either order). Green alone on OJS and OMP
  (14 s each). Seen 2026-09-15 in the maintainer's first local 8-worker run
  at the merged tips (`.reports/flake-local/run1.log`) at an earlier point:
  the search for the tagged row after the reviewer's accept found nothing
  in 30 s (the hardened opener was not reached); green alone 2 of 2.
  **Watch condition**: a red with the hardened opener.
- **The Notify window's template body never landing in the editor under
  load** (U41 S3, OJS, once). `PublicationScreen.notifyParticipant()`
  (`apps/ojs/playwright/pages/PublicationMetadataPages.js`, U40's helper,
  U41 S3's positive mail control) selects "Discussion (Submission)", waits
  for the template fetch, then waits 30 s for a TinyMCE editor inside
  `form#notifyForm` that is initialized and non-empty; in the U41 revision
  session's second OJS final at four workers on a reset database
  2026-09-16 (`.reports/U41/final-run-ojs.log`, the one red of 235, the
  13 serial tests skipped behind it) the window was open with the template
  selected and the fetch answered, but the editor's iframe held one empty
  paragraph for the whole wait (the error context). Green alone in 10 s
  right after (`.reports/U41/rerun-ojs-s3.log`), green in the day's first
  OJS final and in every author run. Second sighting 2026-09-16, the U43
  revision's first OJS final at four workers on a reset database (the one
  red of 236, `.reports/U43/final-run-ojs-attempt1.log`, the same
  `waitForFunction` timeout at the same line); third sighting the same
  session's second OJS final on a reset database, from U41 S1's mail
  control through the same helper (`.reports/U43/final-run-ojs.log`, the
  one red of 236, both times green alone right after,
  `rerun-ojs-s3.log` and `rerun-ojs-s1.log`). **Watch condition met, hardened
  2026-09-16** (sync session): `notifyParticipant()` waits 15 s for the
  template in the box and, when that runs out, fires the template
  select's change handler again, awaits its fetch and waits 30 s more (a
  content-verified bounded retry, the pattern above); U41 S1 and S3 green
  alone with it (`.reports/sync/s16-alone-ojs.log`, 11.0 s and 7.9 s).
  **Watch condition**: the hardened helper reds again with its retry
  exhausted.
- **Contributor reorder under load** (U41 S2, OPS; the OJS twin shares the
  code shape). The Cancel leg's "Increase position" press, issued right
  after "Order" while the list re-rendered into ordering mode, left the
  order unchanged for its 10 s wait: locally at four workers 2026-09-09
  (`.reports/sync/final-run-ops.log`) and on CI 2026-09-10 with the retry
  exhausted (pkp-e2e `main` run 34466942823, a docs-only push; the nightly
  34558837065 on the same tree and the newer OPS tip green). Watch
  condition tripped; hardened 2026-09-11: the leg is a content-verified
  bounded retry like the Save leg (re-enter ordering if dropped, wait for
  the row's own arrow, press, pass only when the list shows the move), on
  OPS and OJS. The OMP twin, left without it, red the same way in the
  sync session's OMP final at four workers 2026-09-14
  (`.reports/sync/final-run-omp.log`, the one red of 214; green alone in
  7.7 s) → hardened the same day with the same bounded retry (green
  alone twice). **Watch condition**: a hardened leg reds again with its
  retry exhausted.
- **Review wizard step not advancing on "Accept" under load** (U28 S10,
  OJS; the shared `ReviewerPages.accept()` serves OMP and OPS too). The
  one-click-access leg's accept press left step "2." disabled for its 30 s
  wait during local full runs at four workers: 2026-09-09 (sync session)
  and again 2026-09-11 (sync session, `.reports/sync/final-run-ojs.log`,
  the same `aria-disabled="true"` tab for 63 polls); green in 17 s alone
  both times (2026-09-12 rerun `.reports/sync/u28s10-rerun-0912.log`) and
  on CI at the same tips (run 34354844582). Watch condition tripped;
  hardened 2026-09-12: `accept()` is a content-verified bounded retry
  (press, wait up to 10 s for step 2 to become current, press again while
  the accept button is still offered, at most three presses). **Watch
  condition**: the hardened leg reds again with its retry exhausted.
  **Tripped again 2026-09-15** (sync session, the first OJS final at four workers on a reset database with the perf round-2 harness and `persistent = On`, `.reports/sync/final-run-ojs.log`: the same `aria-disabled="true"` tab for 63 polls after the hardened accept, one of three reds in 216; green alone in 45.9 s, `.reports/sync/s15-ojs-reds-alone.log`). Red again in the second OJS final the same day (`.reports/sync/final-run-ojs-attempt2.log`, one of two reds) and then **red alone** on that used database (`.reports/sync/s15-ojs-reds-alone2.log`, 1.2 min: the reminder-link leg's accept, the `2. Guidelines` tab disabled for 63 polls), the class's first alone red; green in the traced third final on a reset database (229 passed, 17.1 min) so still no trace, and green first try on CI the same day (pkp-e2e run 34952057769, ojs run 34956195225). Next step unchanged: a retained trace of the accept POST from a red run.
  **Sighted again on CI 2026-09-19** (pkp-e2e push run 35436736454 at
  `55bc9d0`, the U32 push: OJS red on U28 S10 on both attempts, 1.7 min
  each, 254 passed and the 15 serial tests behind it did not run; OMP and
  OPS green). Read by the U33 session before its own push run 35474559640.
  Again 2026-09-28 (U65 session, VM, reset databases, auto workers): OJS U28 S10 red in the OJS final, the only red of 600 (the serial and solo passes green), green alone in 45 s (`.reports/U65/final-run-ojs.log`, `alone-reds.log`).
  **Mechanism found and fixed 2026-09-29** (housekeeping,
  `.reports/flake-2026-09-29/u28s10/diagnosis.md`, from three CI traces of
  failed first attempts: ojs 36316939718, pkp-e2e 36381740615 and
  36418555304): the test's own race in the shared page object. The
  wizard's steps are jQuery UI tabs with remote panels, selected when the
  fetch starts; `accept()` counted the privacy box while step 1 was still
  empty, read 0, never ticked it, and every press was refused in the page
  ("This field is required.", no request), so the press-again retry could
  never help; one trace showed the other shape, "Continue to Step #3"
  pressed on the old step-2 form during its re-fetch. `expectStep()` now
  waits for the tab's loading and busy marks to clear and the form to
  attach; `accept()` presses once after step 1 is shown. With step 1 held
  3 s, or step 2's re-fetch and save held: red 10 of 10 before, 0 of 10
  after, each; OJS U28 `--repeat-each 5` at eight workers 80 of 80, every
  other wizard caller on OJS and OMP green once. Rule in patterns.md "UI
  realities". **Watch condition**: a U28 S10 red after the fix.
- **CI worker server refusing connections during the login smoke** (OJS
  job, once). The U06 push's run 34773613958 (2026-09-13, `main`) failed
  its OJS job on the shared login smoke alone: `socket hang up` on the
  scenario API and `net::ERR_CONNECTION_REFUSED` at `127.0.0.1:8000`
  on the retry too, so the worker server had died or never answered;
  the OMP and OPS jobs of the same run passed, and the U04 push's run
  34768503126 an hour earlier was green on all three. No local
  counterpart. **Watch condition**: a second CI job lost to a refused
  worker port; then read the job's server log step.
  **Diagnosed as a class 2026-09-29**
  (housekeeping, `.reports/flake-2026-09-29/u01s4/diagnosis.md`): U01 S4
  "recover a forgotten password" on all three apps (ojs 36322492229,
  36459832328; pkp-e2e 36414422622 OPS, 36428321161 OMP), each a page
  load with no answer (`ERR_EMPTY_RESPONSE`, a Chrome error page, a load
  timeout) in the first test its server served, green on retry; U01 S1,
  S5, S7 and U03 S1, S11 show the same on CI 2026-09-22..28. A worker
  `php -S` dying, not the test: the known OPcache fault (app-changes row
  18) on other classes, or the JIT CI's setup-php turns on
  (`opcache.jit=1235`; off on the VM; CI PHP 8.3.35 against 8.3.33); 0 red
  in 109 first-test runs here. An induced death gave CI's exact red 8 of 8.
  Now the server logs are appended across a shard's passes with a dated
  `[harness] php -S start`/`died (exit N)` line (`php-server.js`, rotated
  over 20 MB), and a failed test whose server died meanwhile carries a
  `server-crash` annotation, a stderr line and the log excerpt
  (`support/server-crash.js`, the auto fixture `serverCrashWatch`); nothing
  is retried. U01 plus shared `--repeat-each 5` at eight workers 51 of 51
  per app. **Watch condition**: a `server-crash` annotation on CI; read its
  exit code and the request it names. Open for the maintainer: CI without
  the JIT as an experiment. First read with the new logs the same day: push run
  36534260026 (`a110480`, OMP shard 3/3, the run's only red): worker 8103
  died four times in 35 s (exit 139, a segfault, each on a request still
  unanswered), and U20 S8's retry and U21 S8 were refused 0.6 s after the
  last death, inside the restart loop's one-second gap; U21 S8 green on
  its retry. None carried the annotation, since each started after the
  death line was written; the watch now reads back 5 s before a test's
  start (`LOOKBACK_MS`), checked on that log. First annotated sighting the
  same day: push run 36554899964 (`6aaa2e2`, OJS shard 3/3, the run's only
  red): worker 8000 segfaulted (exit 139) at 10:31:02 under U01 S7's
  sign-out (`ERR_EMPTY_RESPONSE`), and the retry, 0.6 s into the restart
  gap, was refused at the Login page, so S7 failed; the `server-crash`
  annotation named both. `php -S` logs a request's path only once it is
  answered, so the crashing request shows as a bare `Accepted` line: the
  path comes from the test's own step in the error context.
  Again 2026-10-01 (CI first attempts, green on retry, all exit 139): OMP
  U03 S6 (pkp-e2e 36919446668, :8100), OMP U03 S10 (36872303797), OPS U12
  S6 @solo (36853975923, 9 s into the solo pass); two deaths went
  unannotated, the test failing on `socket hang up` in the death's own
  second (OJS U03 S6 ojs 36672771134, OJS U12 S4 serial 36872303797): the
  watch read the log before the death line was written.
- **Enroll-reviewer form's "This field is required." not shown under
  load** (U27 S4, OJS, once). In the same 2026-09-13 second OJS final
  (`.reports/U05/final-run-ojs-attempt2.log`, U05 revision session, four
  workers, a used database) the "Add Reviewer" press on the empty
  "Enroll Existing User" form showed no "This field is required." for
  30 s; green alone in 14 s on the same database
  (`.reports/U05/u27s4-rerun-0913.log`). **Watch condition**: a second
  sighting; then retain a trace to see whether the press reached the
  server or the form re-rendered.
- **A page load hanging under desktop load** (U04 S6, OMP, once). `page.goto`
  to the scratch press's `/orcid/about` ran to the 60 s test timeout in the
  second U06 revision local final 2026-09-13 (load 15–19 on the Mac from
  the desktop, `.reports/U06/final-run-omp-run2-red.log`); green alone in
  5.4 s. **Watch condition tripped 2026-09-13** (U22 revision session,
  the first OJS final at four workers on the VM,
  `.reports/U22/final-run-ojs-attempt1.log`: U05 S6's `page.goto` of the
  emailed unsubscribe link on worker 8002 ran to the 240 s test timeout,
  the one red of 212; green in the next full run, red the same way in
  the third and the fourth, `.reports/U22/final-run-ojs-attempt{3,4}.log`,
  three of four). The worker
  server's log settles where it hangs: the second `goto` of the link,
  right after the same browser's other tab signed in and was closed,
  never reaches the server (the journal's last request is the closed
  tab's dashboard poll, six seconds earlier), so it is the browser, not
  the app; the OMP incident above was not traced. Two of three OJS
  finals on the VM: the leg wants the closed tab's requests settled (or a
  fresh page) before the `goto`, U05's session to decide. **Seen again
  2026-09-16** (the U41 revision session's first OJS final at four
  workers on a reset database, `.reports/U41/final-run-ojs-attempt1.log`:
  U05 S6 to the 240 s timeout the same way, the one red of 235, the 13
  serial tests skipped behind it; the serial project green alone in
  32.2 s, `.reports/U41/rerun-ojs-serial.log`). **Seen again 2026-09-29** (U66 feature session, the second OJS
  final on a reset database at the new lib/pkp `fab29cfeca`,
  `.reports/U66/final-run-ojs-attempt2.log`: U05 S6 to the 240 s timeout
  the same way, the one red of 612; green alone in the next minute,
  `.reports/U66/alone-ojs-U05S6.log`, then red the same way in the third
  final, `.reports/U66/final-run-ojs.log`, two of two at 8 workers: the
  closed-tab settle is still owed).
  **Diagnosed 2026-09-30** (housekeeping, `.reports/flake-0930/u05s6/`;
  OJS U05 S6 red 2 of 2 in a U66 final 2026-09-29 and on CI ojs
  35922632937): not the `goto` but `otherTab.close()` before it: the tab
  is closed right after the sign-in's commit, the renderer has not taken
  the page in, Chromium loses the close and skips its forced close under
  the debugger, so `close()` waits out the 240 s timeout. Harness fix:
  `closeTab(page)` (`support/tabs.js`, DOMContentLoaded first, a named
  failure at 30 s), used in U05 S6 and the four popups closed right after
  their commit (U08 on all three apps, OMP U73): red 7 of 8 under a 20×
  CPU throttle on the closed tab before, 0 of 24 after; U05+U08 and
  U04+U08+U73 245 of 245 at eight workers. Not this mechanism, unproven:
  CI ojs 35978377116's Profile-heading read and OMP U04 S6's plain `goto`.
  Rule in patterns.md "Auth-style redirects". **Watch condition**: a hung
  `close()` behind `closeTab`, or a second red of either unexplained read.
- **Submission wizard "Continue" not advancing under load** (U04 S10,
  OMP, once). The wizard's rail stayed on "2 Details" for the 20 s wait
  of `SubmissionWizardPages.continueTo()` after the Continue press in the
  first OMP final of the U22 revision session (2026-09-13, four workers
  on the VM, `.reports/U22/final-run-omp-attempt1.log`, the one red of
  210); green in the next full run (`.reports/U22/final-run-omp.log`).
  The same shape as the review wizard's accept leg above, on the
  submission wizard's own rail. **Watch condition**: a second incident;
  then `continueTo()` gets the same content-verified bounded retry.
  **Tripped 2026-09-13** (U24 revision session, the second OMP final at
  four workers, `.reports/U24/final-run-omp-attempt2.log`: U04 S10's rail
  on "2 Details" for the 20 s wait again, the one red of 214; the first
  OMP final of the same session had U21 S6 red on the same rail wait,
  `.reports/U24/final-run-omp-attempt1.log`, dated under the wizard-press
  entry above). **Hardened 2026-09-14**: OMP's `SubmissionWizardPages`
  gained a module-level `pressUntil()` in the OJS shape (an 8 s window
  per press, pressed again while the button is still offered, at most
  three times, then the 30 s wait) behind `continueTo()`, `openReview()`
  and `confirmSubmit()`; OPS's partial 5 s × 3 loop was replaced by the
  same helper on the same three methods. Green alone: OMP U04 S10
  (10.7 s), OMP U21 S6 (20.8 s), OPS U21 S6 (27 s). **Watch condition**:
  a hardened press reds again with its retry exhausted at four workers.
- **Author's save of a new version answered 401 on a used database**
  (U40 S3, OMP, local). After a day of repeats on one database, the
  author's Prefix save on the manager's fresh version got
  `user.authorization.accessibleWorkflowStage` ("You don't currently have
  access to that stage of the workflow") and the test's response wait ran
  out: 9 of 9 red across two bundles (stock and the keyed publication-form
  patch) on 2026-09-15, 6 of 6 green on both right after `reset:omp`, so
  database state, not the build. Not seen on CI (fresh database). **Watch
  condition**: a red on CI or on a reset database; then read which stage
  assignment the author's permission tick lands on.
- **Review Details window's star-rating radio not registering the click
  under load** (U27 S9, OMP, once). `ReviewerAssignmentPages.rateReview()`
  (`apps/omp/playwright/pages/ReviewerAssignmentPages.js:352`) `check()`s
  the "5 out of 5 stars" radio in the "Review Details:" window and the
  readback found it unchanged, "Clicking the checkbox did not change its
  state" (2026-09-16, the U49 revision session's first OMP final at four
  workers on a reset database, `.reports/U49/final-run-omp-attempt1.log`,
  the one red of 221 with every U49 test green; error context
  `pw-out-final-omp/U27-reviewer-assignment-Re-ee493-…/error-context.md`);
  green alone in 33 s (`.reports/U49/rerun-omp-u27s9.log`). The same
  symptom as the U27 S6 checkbox entry above, on a legacy window control.
  **Tripped 2026-09-16** (sync session, the OMP final at four workers on a
  reset database at the day's tips, `.reports/sync/final-run-omp.log`:
  the same "Clicking the checkbox did not change its state" on the "5 out
  of 5 stars" radio, the one red of 221); **hardened the same day**:
  `rateReview()` waits for the window's jQuery to go idle, then presses
  and re-checks the radio's state in a bounded retry (at most three
  presses) and asserts it checked before the save is awaited; green alone
  twice (`.reports/sync/s16-rerun-omp-u27s9-{1,2}.log`, 48.8 s and
  47.7 s). **Watch condition**: the hardened press reds again with its
  retry exhausted.
- **New reviewer missing from the Reviewers list under load** (U01 S6,
  OMP, once). After "Create New Reviewer" in the Add Reviewer window, the
  review stage's Reviewers panel did not list the throwaway reviewer's
  name for the 30 s wait (2026-09-15, the U25 revision session's third
  OMP final at four workers on a reset database,
  `.reports/U25/final-run-omp-attempt3.log`, the one red of 216; error
  context `pw-out-final-omp-attempt3/U01-login-and-sessions-…/error-context.md`);
  green alone in 9.1 s on the same used database
  (`.reports/U25/rerun-omp-u01s6.log`). Same family as the reviewer
  dashboard and Add Reviewer classes above: a list fetched again after
  the window closes. **Watch condition**: a second incident; then read
  whether the panel's reload after the window's save is awaited.
  (The 2026-09-17 incident, the "Workflow:" heading not visible in 20 s
  on a reset database, was the roster rehash that signed shared-persona
  sessions out at the start of a run, fixed 2026-09-23 in `UserSeeder`.)
- **Author's Title & Abstract section empty after the manager's publish**
  (U40 S3, OJS, once, local). After the manager published, the author's
  reload fetched the submission and the publication (both 200 in worker
  4's server log, `.reports/flake-local/server-logs-run3/server-8004.log`)
  but the section under "Publication: Title & Abstract" showed neither
  the "This version has been published and can not be edited." notice nor
  the form for 30 s, and no `_components/titleAbstract` request followed
  in 37 s (2026-09-15, `.reports/flake-local/run3.log`,
  `results-run3/U40-*/error-context.md`). The section's items are empty
  while `selectedPublication` is null (`useWorkflowConfigOJS._getItems`);
  green alone 3 of 3 and in the other three runs. The OJS U40 file now
  keeps traces on failure (`test.use({trace: 'retain-on-failure'})`, like
  the OMP one). **Watch condition**: a red with the trace; then read
  whether the publication fetch was aborted by a second `selectPublicationId`.
- **Dashboard heading "(0)" after a reload under load** (U23 S7, OJS,
  once). After `page.reload()` of the sorted address on a scratch journal
  holding 31 submissions the heading read "Active submissions (0)" for the
  whole 30 s wait (2026-09-15, the maintainer's first local 8-worker run
  at the merged tips, `.reports/flake-local/run1.log`; no artefacts kept,
  the next run wiped test-results); green alone 3 of 3. **Watch
  condition**: a second sighting with test-results kept; then read the
  list request the reload issued.
- **OPS U40 S1's undo read red on the Mac only** ("edit the title and
  abstract", `@smoke`; deterministic on the Mac, 2026-09-16/17). After
  `ControlOrMeta+z` in the Title editor the TinyMCE body reads "" instead
  of the restored title (spec line 263): red 3 of 3 for the U11 harness
  agent with and without its change (`.reports/U11/harness/pw-ops-u40-s1-unpatched/`),
  and in both U11 OPS finals on reset databases (`.reports/U11/final-run-ops-attempt1.log`,
  `final-run-ops.log`); the OJS and OMP S1 counterparts green on the Mac,
  and OPS green on CI (35017665886) and on the VM's final at the same tips
  (2026-09-16). A Mac-only class, so an OPS full run on the Mac reads
  146 of 147 by design until it is read; unverified hunch: Meta+z under
  headless Chromium on darwin against the keyed `WorkflowPublicationForm`
  (sync 2026-09-16). **Watch condition**: a red
  of this read on CI or the VM; until then the OPS full green on a Mac
  push is CI's. Again 2026-09-28 (U73 session, Mac, reset database, auto workers): red in the OPS final and red alone; serial and solo green in the final (`.reports/U73/final-run-ops.log`, `alone-reds.log`). Again 2026-09-28 (U69 session, Mac, reset database, auto workers): red in the OPS final; serial and solo green in the final (`.reports/U69/final-run-ops.log`). Again 2026-09-29 (U74 session, Mac, reset databases, auto workers): red in the OPS final and red alone (`.reports/U74/final-run-ops.log`, `alone-ops-reds.log`); serial and solo green in the final.
- **OPS U09 S4's Custom Block Manager row missing from the plugins grid**
  (OPS, once, 2026-09-27). In the U64 session's OPS final (reset
  database, auto workers) `tr.gridRow[id$="-row-customblockmanagerplugin"]`
  was not found within 30 s (`CustomContentPages.js:450`); green alone
  (`.reports/U64/final-run-ops.log`, `alone-ops-reds.log`). **Watch
  condition**: a second red at the same row wait.
- **OJS U18 S4 and S6 waits on the plugins grid** (OJS, once,
  2026-09-28). In the U72 session's OJS final (Mac, reset database, auto
  workers) S4's `pressOk()` saw no `manage` POST answer in 30 s
  (`WebFeedPages.js:586`) and S6's `tr.gridRow[id$="-row-webfeedplugin"]`
  was not found (`WebFeedPages.js:421`); both green alone
  (`.reports/U72/final-run-ojs.log`, `alone-reds.log`). Kin of the OPS
  U09 S4 plugins-grid row wait above. **Watch condition**: a second red
  at either wait.
- **OJS U20 S8's Google Analytics "Settings" window answering "Error"**
  (OJS, once on CI, 2026-09-28). On push run 36371844559 at `f8e211f`
  (OJS shard 3/3) the plugin's "Settings" opened the "An unexpected error
  has occurred." window on both attempts, so `#gaSettingsForm`'s
  `googleAnalyticsSiteId` box never came (`GoogleAnalyticsWindow`,
  `SearchEngineMetadataPages.js:522`); the job log carries no PHP error. App
  commits identical to the green run 36369222355; green locally at
  `f8e211f`, green on the shard's rerun (attempt 2), and the scheduled run
  36374699873 on the same commit green on every job
  (`.reports/U72/ci-36371844559/`). **Watch condition**: a second red at
  the same window; then capture the server log of that request.
- **U18 feed download named `rss.xmp` on the Mac** (U18 S1, S3, S7, S8,
  all three apps; deterministic on the Mac, 2026-09-26). The RDF feed's
  download comes out as `rss.xmp` where `WebFeedPages.js` expects
  `W.downloadName` `rss.rdf` (OJS spec line 276, and the same read in S3,
  S7, S8): red in all three U55 finals on reset databases at auto workers
  and red alone right after, 4 of 16 on each app
  (`.reports/U55/final-run-{ojs,omp,ops}.log`, `alone-<app>-reds.log`).
  U18 shipped from the VM with its finals green, and its CI push run
  36211491859 was red only on U32, so a Mac-only class like OPS U40 S1.
  Unverified hunch: headless Chromium on darwin picks the extension for
  the feed's RDF content type from the OS type table, where the VM and CI
  keep the server's name. Watch condition: a red on CI or the VM; until
  then a Mac full run reads four reds per app and skips the serial and
  solo projects, which need their own `--no-deps` run. Not driven by the
  U55 feature session that logged it; the fix (the expectation or the
  download read) is the next daily session's. Again 2026-09-28 (U69 harness regression, Mac, used databases): S1, S3, S7, S8 red alone on each app, `rss.xmp` (`.reports/U69/harness/pw-{ojs,omp,ops}-U18.log`). Again 2026-09-28 (U69 session, Mac, reset databases, auto workers): S1, S3, S7, S8 red in all three finals; serial and solo green in all three (`.reports/U69/final-run-{ojs,omp,ops}.log`). Again 2026-09-29 (U74 session, Mac, reset databases, auto workers): S1, S3, S7, S8 red in all three finals; serial and solo green in all three (`.reports/U74/final-run-{ojs,omp,ops}.log`).
- **Profile save response not seen in 30 s** (U03 S5, "cancel, and
  reject, an email change", OPS, once: 2026-09-23, the U36 session's OPS
  final on a reset database on the Mac at auto workers,
  `.reports/U36/final-run-ops.log`). `ProfilePage.waitForSave()`
  (`page.waitForResponse` on the tab's save POST) timed out at 30 s;
  green alone (`.reports/U36/alone-ops-U03S5.log`). Watch condition: a
  second sighting; then the error context says whether the save was
  never sent or answered before the wait was armed.
  **Diagnosed 2026-09-30** (housekeeping, `.reports/flake-0930/u03s5/`):
  the CI red (ojs 36429431746) is the `php -S` worker segfault class
  hitting the "Cancel" save in a pass's first minute, not a press race (0
  of 30 red under press-side levers); `waitForResponse` ignores a failed
  request, hence the bare timeout. `ProfilePage.waitForAnswer()` now fails
  at once with the URL and `net::ERR_…` and says on timeout whether the
  request left (6 methods, every ProfilePage caller). Moved under the
  segfault class; the 2026-09-23 local OPS sighting stays unexplained.
  **Watch condition**: a ProfilePage timeout whose request was answered.
  Again 2026-10-01 (CI), not this condition: OJS U03 S4
  (`ProfilePage.js:265`, pkp-e2e 36842671866) and OMP U03 S10 (`:243`,
  36872303797) are form waits whose tab fetch went unanswered (exit 139);
  `open()`/`expectOpen()` still give a bare 30 s timeout there.
  Again 2026-12-09, not this condition: OMP U03 S2 in the configurations
  run [48296559911](https://github.com/pkp/e2e/actions/runs/48296559911) (PHP 8.2 MariaDB, omp 1/3, green on the
  retry), `ProfilePage.js:179`: "No profile save POST was sent in 30000
  ms after the wait was armed" (the save never left the browser).
  Again 2026-12-14, the same: OJS U03 S2 in the PR review run of
  pkp/pkp-lib#13902 [49342670133](https://github.com/pkp-e2e-bot/e2e/actions/runs/49342670133)
  (ojs 2/3, green on the retry; the PR changes the comments store only).
- **A `php -S` worker segfault** (once, OJS run 33106002377, 2026-08-27,
  in-flight request most likely `GET /api/v1/_submissions/viewsCount`).
  The cascade it used to cause is fixed by the server restart loop
  (harness.md "Runtime model"), so a recurrence now costs one test. It was
  never pinned; if it recurs, add core-dump capture to CI before
  diagnosing.
  Pinned on OMP 2026-09-25 (app-changes row 18, deleted 2026-10-07): PHP 8.3's OPcache
  inheritance-cache bug php-src GH-20469 (fixed in 8.4.23+), the first
  category page in a process that loaded `APP\publication\Publication`
  first; this OJS case may be the same bug, unproven.
  **Diagnosed 2026-09-30** (housekeeping, `.reports/flake-0930/segv/`;
  its report, deleted 2026-10-07 once acted on by pkp/pkp-lib#12915): GH-20469 is
  confirmed for two class families on all three apps
  (`APP\submission\Submission`, `APP\publication\Publication`): a process
  dies on the first request that reaches the PKP parent first once an
  earlier request came in through the APP class (`getDAO(): DAO` typed
  returns); OPcache off removes it, JIT does not matter. It explains the
  11–13 OMP crashes the U16/U65 suites absorb in every 8.3.35 run (none on
  the PHP 8.4.26 branch run 36692593423) and one of the ten annotated CI
  deaths (36554816184 OMP :8103, U65 S4); the other nine show no
  parent-first request in 4,254 traced requests and did not reproduce
  (open: consistent with a CI-only fault, unproven). Proposed pkp-lib
  workaround (two `class_exists()` preloads in `lib/pkp/includes/bootstrap.php`,
  the 14a478bc53 precedent) proven through `auto_prepend_file`: class
  pairs 15 of 6,090 crashing to 0, OMP category and statistics pages 5 of
  5 to 0. Harness proposals not applied (diagnosis §6): a request-start
  log line, core dumps with a gdb backtrace on CI, the runner's CPU in the
  log, a no-JIT arm. **Watch condition**: an annotated death not in the
  two families; then take the proposals.
  **Tripped 2026-10-01** (housekeeping 2026-10-02,
  `.reports/hk02/flake-watch.md`): ten annotated or logged exit-139
  deaths on CI 09-30..10-01, none in the two families as far as the logs
  show (OJS U01 S4/S7, U03 S4/S6, U12 S4; OPS U12 S6 @solo; OMP U03
  S6/S10, U01 S4, U61 S5), each 9-63 s after its process started (174-439
  requests), where the in-family U65 deaths came after 10-12 min; the
  proposals are taken, the no-JIT arm first (diagnosis
  `.reports/flake-1002/segv/`).
  **Proposals taken 2026-10-02** (`.reports/flake-1002/segv/diagnosis.md`):
  every suite server writes a request-start line (`request-begin.php`), so
  a death names its request, pid and process age; CI keeps core dumps
  with gdb backtraces, the runner's CPU and PHP settings in the log, a
  deaths step and a `server-deaths-<app>-<n>` artifact (`bin/ci-cores.js`,
  `bin/server-deaths.js`); `run-app.yml` takes `php_ini_values`
  (`node bin/ci.js dispatch --php-ini-values …`, empty by default). The
  crash watch waits up to 5 s for the death line after a dropped
  connection (red 3 of 3 unannotated before, annotated 3 of 3 after,
  under an induced death) and drops a previous run's death; ProfilePage's
  tab waits fail at once on a dropped request (5 of 5 bare 30 s timeouts
  before, about 4 s after). One out-of-family death reproduced locally at
  CI's ini (1 in about 40 fresh-server runs with the tracing JIT, 0 in 10
  without): OPS U12 S6 @solo, 12 s into the process, the core in
  `zend_objects_store_del` called from JIT-compiled code at
  `PKPRouter::getRequestedContextPath`. CI arms, two runs each: JIT on 12
  deaths, JIT off 14, every one GH-20469 by its backtrace (U16 category
  pages, U65 statistics), none of the new kind, so the arms do not tell
  the JIT apart yet. **JIT off on CI 2026-10-02** (maintainer's call: as
  PHP ships and as the VM runs; `run-app.yml` writes
  `opcache.jit=disable` before `php_ini_values`, so a dispatch with
  `--php-ini-values opcache.jit=1235` still runs with it). The GH-20469
  deaths stay until the pkp-lib workaround lands. **Watch condition**: a
  death whose backtrace is not GH-20469; then read it.
  **2026-10-07** (housekeeping): the GH-20469 deaths' cause is fixed
  upstream by pkp-lib `d1c90fe604` (pkp/pkp-lib#12915, merged
  2026-10-05: the two `class_exists()` preloads in
  `lib/pkp/includes/bootstrap.php`, carried by the three apps' `main`; the
  stable lines do not carry it), and the suites' workarounds were removed
  today (OMP U16's category-page re-opens in `CategoriesPages.js`, OMP
  U65's `crashReplay()`), so a dropped answer now fails its test. A
  GH-20469 death on `main` from now on is a regression, not this flake.
  The watch condition stands for deaths of another kind.
- **Manage Emails template window gone before its "Saved" read** (U34 S7,
  OJS and OMP, CI). The nightly pkp-e2e run 35558115088 (2026-09-21, `main`
  at `735bb76`, the same tree and the same app tips as the green push run
  35534810553 seven hours earlier) red on U34 S7 on both attempts on OJS
  and on OMP: `ManageEmailsPage.save()` awaited the `POST …/emailTemplates`
  200 and then waited 30 s for a `[role="status"]` reading "Saved" inside
  the "Add Email Template" window, and the error context shows the window
  gone and the mailable's "Templates" list already holding the new
  template. Mechanism: `ManageEmailsPage.vue` `templateSaved()` runs
  `setTimeout(() => closeSideModal(EditTemplateModal), 1000)`, so the
  status lives one second after the save; the "Edit" of the default
  template through the same helper passed each time (the read landed
  inside the second), the "Add Template" one did not. Green alone on the
  VM at the same tips before any change (`.reports/sync/s21-u34s7-ojs-alone1.log`,
  15.4 s). **Hardened 2026-09-21** (sync session): `save()` in both
  `DecisionSettingsPages.js` no longer reads the status; it waits up to
  5 s for the window to close on its own and presses "Close" only when it
  is still open, and `addTemplate()` asserts the new template in the
  mailable's list; S7 green alone on OJS (20.1 s) and OMP (22.3 s),
  `.reports/sync/s21-u34s7-{ojs-alone2,omp-alone1}.log`. **Watch
  condition**: the hardened save reds again.
- **"Add Reviewer" search never rendered** (U28 S11, OJS, once). In
  the U42 session's OJS final on a reset database at auto workers on the
  Mac (2026-09-24, `.reports/U42/final-run-ojs.log`), "read an earlier
  round's review" waited 30 s in `addReviewer()` for the "Add Reviewer"
  window's `.listPanel--selectReviewer` search box, which never appeared;
  green alone right after (`.reports/U42/alone-ojs-U28S11.log`). First
  sighting. **Watch condition**: a second sighting; then read the
  window's list fetch in the trace (`pw-out-final-ojs/…U28…/trace.zip`).
- **A success toast read only after the action's own waits** (U35 S2,
  OJS, CI, once). The nightly pkp-e2e run 35683638739 (2026-09-22, `main`
  at `66021a2`) red on OJS U35 S2 on the first attempt (37.3 s): after
  the "Assign Participant" window's `okAndClose()` (the save response,
  jQuery idle, the window hidden) the 30 s wait for the "User added as a
  stage participant." toast found nothing; green on the retry (55.3 s),
  so the job passed and no artifact was kept. Mechanism: a toast lives
  5 s (`Page.vue` `expire: Date.now() + 5000`), so when the action's
  waits outlive it under load the read starts after the toast is gone;
  the same test's S8 already armed its toast waits before the action.
  **Hardened 2026-09-22** (sync session): `expectToastDuring(page, text,
  action)` in the shared `NotificationsPages.js` arms the toast wait
  before running the action; the twelve read-after-action sites in the
  OJS and OMP U35 suites (the Edit Assignment "OK", the Assign "OK", the
  Notify send) use it; both suites green alone after the change
  (`.reports/sync/s22-u35-{ojs,omp}-alone.log`). The 2026-09-23 U35
  transplant (`ac20788`) replaced those suites with the trial build's,
  whose S2 is another scenario and which read their toasts their own way;
  the class stands, `expectToastDuring` stays in `NotificationsPages.js`
  for the next site that reads a toast after the action. **Watch
  condition**: a U35 toast read reds on CI; then arm it with
  `expectToastDuring` (or the toast never rose: read the save response's
  notification payload).
- **Three first sightings in one Mac final set** (U46 session, 2026-09-24,
  reset databases at auto workers, each green alone right after). OJS
  U27 S11 "unassign before, cancel after, reinstate": the reviewer's row
  (`<name> More Actions`) not visible in 10 s, with a 500 on
  `GET …/_submissions/reviewerAssignments?active=true` in the worker log
  a minute before (`.reports/U46/final-run-ojs.log`, `alone-ojs-reds.log`).
  OMP U35 S7 "a role's options": the "Assign Participant" window's
  `filterUserGroupId` select not visible in 30 s
  (`final-run-omp.log`, `alone-omp-reds.log`). OJS U12 S6 "the site's
  announcements" in the `ojs-serial` project run alone after the final:
  the "Announcement type added." notice not found
  (`alone-ojs-serial-solo.log`, `alone-ojs-U12S6.log`). **Watch
  condition**: a second sighting of any; then read its trace. The U12 S6 sightings in the `<app>-serial` projects run alone after the finals (U10, U47, U50, U51, U53 sessions) were the solo project running beside the serial one under a combined `--no-deps` command, now refused by the config (2026-09-26). First sighting the same day of OMP U39 S2 "the Publisher Library on the Settings tab": the 180 s test timeout waiting on a "Press Library" row in the OMP final, green alone (`.reports/U47/final-run-omp.log`, `alone-omp-reds.log`). Again 2026-09-25 (U50 session, Mac): U12 S6 red in the `<app>-serial` project run alone after the finals on all three apps ("Announcement type added." not found), green alone right after on all three (`.reports/U50/alone-{ojs,omp,ops}-serial-solo.log`, `alone2-{ojs,omp,ops}-U12S6.log`). Again 2026-09-25 (U51 session, Mac): OPS U12 S6 red in `ops-serial` run alone after the OPS final ("Announcement type removed." not found), green alone right after (`.reports/U51/alone-ops-serial-solo.log`, `alone2-ops-U12S6.log`). Again 2026-09-26 (U53 session, Mac, reset databases, auto workers): OJS U12 S6 red in `ojs-serial` run alone after the OJS final ("Announcement type added." not found), green alone right after (`.reports/U53/alone-ojs-serial-solo.log`, `alone2-ojs-U12S6.log`).
- **Two contexts adding French at the same moment: one save answers 500**
  (found 2026-09-26 by the C fixer, 5 of 42 concurrent French
  scratch-context seedings on OJS and OPS, `.reports/flake-s26/fixC/diagnosis.md`
  block fixC-1): `Locale::installLocale()` →
  `installEmailTemplateLocaleData()` deletes and re-inserts the site-wide
  default email data with no transaction, so two concurrent installs of
  one locale meet a unique violation on `email_templates_default_data`.
  An app race that a person meets only when two managers add the same
  language at once; for the suite, a flake source whenever parallel tests
  seed French contexts. The spec holds it as U57 *Languages & locales*
  A6 ([U57](../specs/U57-languages-and-locales.md#a6)). Maintainer's call 2026-09-26: not a realistic problem for
  a journal; handle it on the test side, and take it upstream only if it
  keeps firing with no reasonable test-side fix. **Watch condition**: a
  French-context seed or save red with that 500 on CI. Sighted locally 2026-09-27 in
  the U57 OPS test author's run (S5 and S7 ticking French in one second,
  S7 500); U57's S5 and S7 run in one serial group in each app since.
  **Tripped 2026-11-02** (pkp-e2e nightly 41269163150, OPS U16 S1 and S7
  seeding 0.1 s apart, key 19 of 27, `SUBMISSION_NEEDS_EDITOR`); the
  bootstrap install the condition named would not help, since every
  install deletes and re-inserts the rows already there (U57 f-a6).
  **Fixed in the harness 2026-11-02** (`.reports/flake-2026-11-02/french-context-race/diagnosis.md`):
  `shared/playwright/support/locale-install.js` `withLocaleInstall()`,
  one language install at a time per test database, held by
  `createContext()` when a seed adds a second form language and by
  `LanguagesPages.js`'s grid ticks and "Install Locale" save. Under a
  lever (a third session holding the `fr_CA` rows 2.5 s): three seeds
  10/10 red per app before, 0/10 after; a tick against a seed 8/8 → 0/8
  (OPS); U16 S1+S7 `--repeat-each 5` 8/10 → 0/10. U16 and U57 50/50 per
  app without the lever; the French-seeding files and U57/U59 serial and
  solo green on OJS, OMP, OPS. **Watch condition**: that 500 on CI behind
  the lock (then a path that installs a language without it).

- **Order asserted on lists the app does not order** (settled
  2026-09-26 as one class: OPS U13 S1/S10 keywords, OMP U10 S5 masthead,
  OMP U08 S4 "renamed item last", OJS U35 S2 role list, U05 S7's Tasks
  pair, OJS U18 S5, U29 S9 and the unsighted sites of
  `.reports/flake-s26/fixlist-B.md`). PostgreSQL returns unordered or tied
  rows in storage order, which parallel writes change; a non-HOT update
  moving one row flips each sighted read deterministically (red 4 of 4,
  green 4 of 4 after, `.reports/flake-s26/fixB/diagnosis.md`). The tests
  compare sets (`shared/playwright/support/order.js`); eleven specs that
  claimed an order the query does not give were corrected (U08, U09,
  U12, U13, U18, U28, U29, U35, U42, U54, U55; new U13 A11 🐞: keywords
  lose the typed order on every save); galley seeds carry `seq`.
  **Watch condition**: a position read on a list whose query has no
  unique ORDER BY. Again 2026-09-27 (U71 session's OMP and OPS finals, VM slot s1, reset databases, auto workers): U54 S3 on both, "Data editor" the first row, green alone on both (`.reports/U71/final-run-omp.log`, `final-run-ops.log`, `alone-omp-U54S3-U14S5.log`, `alone-ops-U54S3-U14S5.log`). Again 2026-09-28 (U59 session's OPS final, VM, reset databases, auto workers): red, green alone (`.reports/U59/alone-reds.log`). **Diagnosed 2026-09-29** (housekeeping, `.reports/flake-2026-09-29/u54s3/diagnosis.md`): an app defect, U54 A1 set off by A13. The grid keys each page's rows 0…n−1 and adds no "Edit"/"Remove" to row id 0, and PostgreSQL stores a new role wherever its free space map offers room, often before the context's own roles on a used database; CI's six OJS S3 first-attempt reds of 2026-09-28 were all shard 1/3. U54 S3–S6 now run through `replayWhenFirstRow()` (a fresh scratch context only when the role opened is the list's first row, at most three attempts, an `app-defect` annotation), app-changes row 22. With a storage lever: red 10 of 10 before, 0 of 10 after; the three U54 files `--repeat-each 5` at eight workers green (35 + 40 + 35). **Watch condition**: a U54 red naming `FirstRowError` with its three attempts spent. Sighted and fixed 2026-09-29 (housekeeping, `.reports/flake-2026-09-29/u65s7/diagnosis.md`): OJS U65 S7 "downloading the reports", red on the first attempt of five CI runs on 2026-09-28 (pkp-e2e 36461456234, 36483369298, 36489553910, 36462286731; ojs 36475766741), compared the second "Review Report" download with the first line for line; the report orders by submission title only, so "Marsh survey"'s two reviewer lines swapped between requests (spec Rule 21: "in no set order"). The test now compares the headers, the title sequence and the lines as a sorted set: under a row-rewrite lever red 10 of 10 before, 0 of 10 after; the OJS U65 file `--repeat-each 5` at eight workers 40 of 40.

- **OMP U27 S9 and S16** (first sightings, the Escape sweep's runs
  2026-09-26, `.reports/flake-s26/esc/diagnosis.md`): S9 red 2 of 8 at
  HEAD under an animation-frame hold, lead: `openRowMenu()` returns
  `getByRole('menu').last()`, which can be the first row's menu still
  closing; S16 once in 95, the Review Details window showing "-" for both
  reviewer comments. **Watch condition**: a sighting in a final or on CI. First final sighting 2026-09-29 (U74 session, Mac, reset databases, auto workers): S9 red in the OMP final ("Modify Review" in the Review Details window not enabled in 20 s), green alone right after (`.reports/U74/final-run-omp.log`, `alone-omp-reds.log`); the watch condition is tripped, the trace read is the daily session's.
  **Diagnosed 2026-09-29** (housekeeping, `.reports/flake-2026-09-29/u27s9/diagnosis.md`).
  S16 fixed, the test's own race: the reviewer's step-3 comment boxes were
  typed before TinyMCE was `initialized`, and the editors' late content
  style sheets put the empty start value back, so the review went in with
  no comments ("-" for both). OMP `completeReview()`/`openModifyReview()`
  and the same-shape OMP `completeReviewAsReviewer`, OMP U23
  `submitAcceptedReview` and OJS `performReview` now wait for the editor.
  With the two style sheets held 4 s: red 11 of 12 before, 0 of 12 after;
  OMP U27 `--repeat-each 5` at eight workers 95 of 95 twice, OJS U27 90 of
  90, OMP U23 75 of 75, every other caller green once. S9's "Modify Review
  not enabled" did not reproduce in 45 runs under four levers (the
  `openRowMenu().last()` lead ruled out); `openReadReview()` now records
  the Review Details window's two loads, so the next red names the pending
  or failed one. **Watch condition**: an S9 red at "Modify Review"; read
  the recorded loads, `error-context.md` and the worker's server log.

- **OJS U34 S2 "the composer": the template search's "searching" state
  never seen** (`page.waitForSelector('.composer__templates__searching')`,
  `U34-editorial-decision-recording.spec.js:540`, 30 s after the CC field
  is cleared and "Sent to Review" typed into the template search). Lead:
  the state is transient, so a search that answers before the wait
  attaches leaves nothing to see. Sighted 2026-09-27 (U71 session's OJS
  final, VM slot s1, reset database, auto workers), the only red of 574,
  green alone (`.reports/U71/final-run-ojs.log`, `alone-ojs-U34S2.log`).
  **Watch condition**: a second sighting; then key the wait to the
  search's response instead of the transient class.


- **Eight first sightings in one Mac final set** (U74 session, 2026-09-29,
  reset databases at auto workers, each green alone right after,
  `.reports/U74/final-run-{omp,ojs}.log`, `alone-{omp,ojs}-reds.log`).
  OMP U28 S14 "left behind when the submission moves on": a
  `page.waitForResponse` not answered in 30 s. OMP U34 S8 "decline in
  French": the composer's `.composer__loadingTemplateMask` still there
  after 30 s. OMP U37 S4 "a task: begun, started, closed, overdue": the
  "Check the proofs" window's "Saved" status not visible in 30 s. OMP U37
  S11 "reviewers and the Author on a review stage": the "Review Tasks &
  Discussions" list still "Loading" after 30 s. OMP U38 S3 "file lines and
  "Download"": the side panel's history table not visible in 30 s. OJS
  U20 S5 ""Description" and "Custom Tags"": the search-indexing
  form's saved status not visible in 30 s. OJS U31 S2 (with S4, the
  error-dialog entry): "Reviewers Suggested by Author" not visible in
  10 s. OJS U47 S3 "edit and delete media files": a `page.waitForResponse`
  not answered in 30 s, then the page closed under it. All are waits on
  a server answer under eight workers after a long session on the Mac.
  **Watch condition**: a second sighting of any, or one on CI or the VM;
  then read its trace.

- **First sightings in CI runs of 2026-09-30** (U06 revision branch run
  36664968208 and the housekeeping branch, each green on its retry). OMP U03 S4 "change
  the email address by confirming the emailed link"
  (`U03-user-profile.spec.js:601`): after the link, `ProfilePage.expectOpen`
  found the heading but no `form#contactForm` in 30 s. The attempt carries `server-crash.txt` (exit 139): the segfault class (U03 S5 diagnosis 2026-09-30). OPS U60 S11 "Site
  style sheet" @solo (`serial/U60-site-settings.spec.js:797`): the site
  page's stylesheet list held the theme's sheets but not the uploaded
  site sheet. And OJS U12 S6 "the site's announcements" @solo in the
  housekeeping branch run 36698118029 (`AnnouncementsPages.js:783`, the
  save's POST not seen in 30 s; unlike the entry above, a CI run with the
  solo project alone). **Watch condition**: a second sighting of any;
  then read its error context and the worker's server log.
  Second sightings 2026-10-01: OJS U03 S4 (pkp-e2e 36842671866) and OPS
  U12 S6 @solo (36853975923), both exit-139 deaths, as were the 09-30 OMP
  U03 S4 and OJS U12 S6 (36698118029 `server-crash.txt`): both move under
  the segfault class. OPS U60 S11 stays open on its own condition.

- **The OPS wizard's galley "Add File" never offered** (U40 S11, OPS,
  CI once): the push run 36984010083 (2026-10-02,
  `main` at `c3edce8`, shard 2) timed out at 180 s in `addGalleyFile`
  (`SubmissionWizardPages.js:264`) still waiting for the author's
  "Add File" link on the Upload Files step; green on retry in 12.4 s. No
  server death in the job (`[server-deaths] total 0`). The error context
  is the manager's Distribution page (the test's first page), so it does
  not show the author's wizard. Read in the housekeeping session
  2026-10-05 (`.reports/hk05/u40s11/`). **Watch condition**: a second
  sighting; then read the retry's trace for the Files step's galley grid.

- **Uncaught "reading 'serialize'" after a "Selected Reviewer" window**
  (U31 S2/S4, OJS, CPU ×6, one sighting 2026-09-30 in the flake
  diagnosis `.reports/flake-0930/u31s2s4/diagnosis.md` T-ojs-1): a page
  error "Cannot read properties of undefined (reading 'serialize')" after
  a reviewer window was closed with text typed in its message and another
  opened and sent. Not reproduced by the housekeeping claim check of
  2026-10-05 (U27 I05: 100 suggestion-row and 48 Reviewers-panel
  sequences on OJS and OMP `main` at CPU ×6, every add "Request Sent", no
  page error; `.reports/U27/cc-I05.md` I05-5). **Watch condition**: a
  second sighting; then read the error's stack from that run.

- **OMP U36 S6's "Notes" tab press not taking** (OMP, once, pkp/omp
  hook run 37283929268 on `main` 8c807c919, 2026-10-05, green on its
  retry). `InformationCenter.selectTab('Notes')`
  (`U36-submission-files.spec.js:611`): the "Information Center:
  article.pdf" window was open and its tabs built (`ui-tabs-tab`), the
  "Notes" tab took the hover (`ui-state-hover`) but stayed
  `aria-selected="false"` for 30 s, so the press was lost, not slow
  (`SubmissionFilesPages.js:771`). **Watch condition**: a second
  sighting at a `selectTab` read; then read its trace for what the
  press met.
  Second sighting in pkp-e2e push run
  [49280813319](https://github.com/pkp/e2e/actions/runs/49280813319)
  (`main` `e98b6f60`, 2026-12-14, omp 2/3, green on the retry): the
  same "Notes" tab `aria-selected="false"` for 30 s
  (`SubmissionFilesPages.js:839`, from `U36-submission-files.spec.js:644`):
  **watch condition tripped** (upstream session, 2026-12-14). Both
  sightings were the Copyeditor's `ceInfo.selectTab('Notes')` (the
  spec's lines 683 and 754 at those commits); the failed tries kept no
  trace. **Diagnosed 2026-12-15** (housekeeping, slot s1;
  `.reports/flake-1215/u36s6/diagnosis.md` there): a race in the test's
  own flow. The press lands while the window is still loading, and for
  an assistant role the app refuses the History grid with two `alert()`s
  (U36 A3, A27); Chromium drops a button event that arrives while an
  alert is open, and Playwright closes it late under load, so the tab
  keeps the hover and is never selected. Lever (the press's down and up
  400 ms apart, the grid's request held to the hover, alerts closed
  600 ms late): red 10/10; alerts closed at once, 0/6. Fix: the shared
  `InformationCenter` (`shared/playwright/pages/SubmissionFilesPages.js`)
  waits for the new `legacyLoadsSettled()` (`support/legacy.js`) before
  and after a tab press and before "Close"; red 0/10 under the lever,
  OJS and OMP U36 at `--repeat-each 5`, eight workers, 55/55 each, the
  22 other callers green once (patterns.md "A legacy window is returned
  settled"). **Watch condition**: a U36 `selectTab` red after the fix.

- **OMP U55 S3's settings-wizard first tab press not taking after a
  reload** (OMP, once, pkp-e2e push run 37639539599 on `main` 3fbc42be,
  2026-10-07, shard 3/3, green on its retry). `RestrictBulkEmailsTab.open()`
  after `reload()` (`NotifyUsersPages.js:364`, from
  `U55-notify-users.spec.js:110`): the wizard's first tab was visible with
  its label and took the click, and the side tab "Restrict Bulk Emails"
  never showed in 30 s, so the press landed before the reloaded page's
  tabs were bound; found by the CI tally, no earlier sighting on any app.
  **Watch condition**: a second sighting at that line; then gate the
  first-tab press on the tab's own panel being shown, as `selectTab`
  reads do.

- **OPS U42 S5's metadata settings save not answered in 30 s** (OPS,
  once, pkp-e2e push run 37763083478 on the branch `11718-main` at
  `7c3d8a63`, 2026-10-08, shard 1/3, green on its retry).
  `saveMetadataSettings` (`U42-citations-and-references.spec.js:188`,
  from `:729`, "S5: metadata lookup switched on"): the
  `page.waitForResponse` for the `POST …/api/v1/contexts/…` of the
  Metadata form's "Save" saw no successful answer in 30 s; the log
  carries no more, the trace was not read. No earlier sighting at that
  line on any app. **Watch condition**: a second sighting; then read the
  trace for whether the press reached the form or the save was refused.

- **OMP U28 S15's "submit this review?" dialog not shown in 30 s** (OMP,
  once, pkp-e2e dispatch run 37915669207 from `main` at `12e6e1d0` with
  pkp-lib pinned at pkp/pkp-lib#13479's head `50fb7ad3b2`, 2026-10-09,
  shard 3/3, green on its retry). "S15: two stages, no recommendation"
  (`U28-reviewers-review.spec.js:1491`): the confirmation dialog "Are you
  sure you want to submit this review?" never appeared after the press;
  the error context is in the run's `playwright-artifacts-omp-3`, the
  trace was not read. The PR touches `PKP\pid` and the lookup's first
  job only, nothing the review wizard runs. Likely a relative of the
  "Review wizard step not advancing" class above (U28 S10). **Watch
  condition**: a second sighting; then read the trace. **Second
  sighting 2026-10-16**: pkp-e2e dispatch run 38932643155 (the PR review
  of pkp/pkp-lib#13543, OMP at its tip `9f4393633e` with the pkp-lib and
  ui-library PR heads, which touch nothing the review wizard runs),
  shard 2/3, the same dialog locator at line 650, green on its retry.
  **Third sighting 2026-11-13** (pkp/omp hook run 43473074974, branch
  `a11y-issue-12585`, shard 2/3, green on its retry). **Diagnosed and
  hardened 2026-11-16** (housekeeping): a race in the test's own flow.
  The "Review Guidelines" window's legacy teardown runs on a 300 ms
  timer whose `focus()` scrolls the page back; landing between the
  "Submit Review" press's button-down and button-up, it loses the click
  (patterns.md pitfall 4g). `ReviewWizardPage.closeDialog()`
  (`shared/playwright/pages/ReviewerPages.js`) now returns after
  `pastLegacyModalCleanup()` (`support/legacy.js`); under an
  order-keeping lever 10/10 red before, 0/10 after; OMP and OJS U28
  ×5 at eight workers green (160/160). Watch: a sighting after the fix
  lands → read that attempt's `error-context.md`.
- **OJS U30 S3's "Submit Response" still disabled after the answer is
  typed** (OJS, once, pkp-e2e push run 37723842236 on `main` 0a3ac1a3,
  2026-10-08, shard 2/3, green on its retry; found by the CI tally of
  2026-10-09). `authorSubmitResponse`
  (`U30-author-response-to-reviews.spec.js:270`, from `:498`, "S3: the
  editor edits, deletes, and the author answers again"): after the body
  was typed (`pressSequentially`) and the author's box ticked, the
  window's "Submit Response" stayed disabled for the 10 s of
  `toBeEnabled`. Not the Escape class above (no menu is open at that
  line); the trace was not read. No earlier sighting at that line on any
  app. **Watch condition**: a second sighting; then read the trace for
  whether the typed text reached the box before the tick.
  **Second sighting 2026-12-02** (tripped): the configurations run
  [46784471775](https://github.com/pkp/e2e/actions/runs/46784471775) (PHP 8.3 MySQL, OJS shard 2/3,
  green on the retry), OJS U30 S8 "a past round's response beside an
  empty new round" (`:1033`, from `:1083`), the same
  `authorSubmitResponse` line (`:269`): "Submit Response" disabled
  for the 10 s. Its `error-context.md` is in the run's artifact
  `playwright-artifacts-ojs-2-php8.3-mysql`. **Diagnosed 2026-12-03**
  (housekeeping, `.reports/flake-1203/u30-submit-response/`): a race in
  the test's own flow. The window's title and buttons render before its
  TinyMCE editor starts, and its body is already typable; text typed in
  that gap never reaches the form (it hears only the editor's change
  events), and the editor's start empties the box, so "Submit Response"
  stays disabled. A `--trace on` run under the lever shows the text in
  the body before the editor started and gone at the failure. Lever
  `PLAYWRIGHT_HOLD_URL` on the editor's `content.css` for 4 s: S8 red 5/5
  and the file 10/14 red (S2, S3, S4, S6, S8) before, 14/14 and 5/5
  green after. Fix: `AuthorResponseWindow` (`apps/ojs/playwright/pages/AuthorResponsePages.js`)
  gains `bodyReady()` (`waitForEditorReady`, `support/richtext.js`) and
  `typeBody()`, `fillBody()` waits too, and every typing site of the
  file goes through them; the file ×5 at eight workers 35/35. The same
  shape elsewhere (a TinyMCE body typed with no wait for its editor) was
  swept the same morning (the diagnosis's table). **Watch condition**:
  a U30 "Submit Response" red after the fix; then the failed attempt's
  `body` read (CI traces only the retry).

- **OJS U30 S3's row still "Last modified by" after "Mark as Complete"**
  (OJS, once, configurations run
  [48572695842](https://github.com/pkp/e2e/actions/runs/48572695842),
  2026-12-10, PHP 8.3 MySQL, ojs 1/3; green on the retry).
  `AuthorResponseTable.expectStatus()` (`AuthorResponsePages.js:222`,
  from the spec's line 766) read "Response submitted on 2026-12-10 Last
  modified by Maya Manager" for 30 s after the confirmation `PUT`
  answered 200. The worker log shows the view's own `GET
  authorResponse/1` and no reload of the submission after the view
  closed (the retry reloaded it 0.2 s after). The view's `onClose`
  reloads only a modal marked changed, and `useFetch` marks it only
  when it handles the `PUT`'s answer (ui-library `useFetch.js:151-155`,
  `modalStore.js` `closeSideModal`, #853), so a close in that gap leaves
  the table stale; an editor closing the window while "Mark as
  Complete" is still saving would see the same until a reload. Not the
  "Submit Response" class above. Not confirmed (CI traces only the
  retry). **Watch condition**: a second sighting, or a lever holding
  the confirmation `PUT` with "Cancel" pressed during the hold: a stale
  row there is an app fault for U30's register.

- **OMP U53 S1's first row read "Press editor" for the Site
  Administrator** (OMP, once, pkp-e2e push run 38735135797 on `main` at
  1a13854, 2026-10-15, shard 2/3, green on its retry; found by the CI
  tally of 2026-10-16). "S1: find a user in the "Users" list"
  (`U53-users-management.spec.js:572`): `rolesCell(adminRow)` on the
  scratch press's first row ("admin admin") expected "Press manager" and
  read "Press editor" for the 10 s; the name cell before it passed. No
  earlier sighting at that line on any app. Lead, not read: the cell
  names one of the administrator's roles on the scratch press, and which
  one may follow the query's row order (the class "Order asserted on lists
  the app does not order" above). **Watch condition**: a second
  sighting; then read the error context and the query behind the cell.
  **Second sighting** 2026-10-21, OJS (pkp/ojs run 39647753315 on `ore`
  at 10ca11dfaa, shard 2/3, job 119387718491, green on its retry; named in
  the housekeeping flake brief of 2026-10-22): the same line in OJS's
  twin (`U53-users-management.spec.js:567`, from `:518`), `rolesCell(adminRow)`
  on the first row ("admin admin", its name cell passed) expected
  "Journal manager" and read "Production editor" for the 10 s
  (`expect(locator).toHaveText(expected) failed`). The condition is met;
  not read further.

- **Docker Hub pull limit: a job dead at "Initialize containers".** Not a
  test red. The job ends in its first 30 seconds, its failed steps
  "Initialize containers" and "php -S deaths", its log `docker pull
  postgres:16` answered "toomanyrequests: You have reached your
  unauthenticated pull rate limit" three times; no test ran. The response
  is `gh run rerun <id> --failed` on pkp-e2e once the whole run has
  ended (on the pkp app repos the team re-runs), never an investigation.
  First seen 2026-10-09 from about 20:50 UTC: six of nine jobs of
  37989905679 and all seven of its re-run, all nine of `main`'s push run
  37992544935, and one job each of pkp/ojs 37989599624, pkp/omp
  37989611913 and pkp/ops 37989616213. Watch condition: a second day, or
  a whole run lost again, makes the friction line of 2026-10-09 (service
  images from a registry without the limit) a harness change.

- **OMP U03 S12's contributor window not closing after "Close"** (first
  sighting, pkp-e2e push run 38889807760 at b4be0ff0, 2026-10-16, shard
  2/3, green on its retry): `closeContributorEdit()`
  (`apps/omp/playwright/pages/SubmissionWizardPages.js`) pressed the
  window's "Close" and the `active-modal` holding the contributor's
  "Given Name" box was still there after 30 s; trace not read. Found by
  the housekeeping flake tally of 2026-10-20 (20 runs per repo).
  Second sighting: pkp-e2e push run 39365299288 at d4ad831, 2026-10-20,
  the second close (`U03-user-profile.spec.js:1497`). **Diagnosed and
  fixed 2026-10-22** (housekeeping,
  `.reports/flake-2026-10-22/omp-u03s12-contributor-close/diagnosis.md`):
  the test's own `browser.newContext()` (`freshLogin()`) ran without the
  fixtures' disable-motion sheet, so "Close" was pressed during the side
  window's 450 ms slide-in and the button-up landed on the moved header;
  red 5/28 under a stepped-animation lever, 0/38 after the fix, which
  arms every context a test opens (`support/base-test.js` `browser`
  fixture; 137 `newContext()` callers covered, none edited). Watch
  condition: a sighting with the fix in; then keep the attempt's trace.

- **OJS U51 S6's renewed row read a day early** (OJS, once, pkp-e2e push
  run 39517151988 at 24dfcf75, 2026-10-20, shard 1/3, job 118951937654,
  green on its retry; named in the housekeeping flake brief of
  2026-10-22). "S6: an individual subscription by hand: refused, saved,
  renewed and deleted" (`U51-subscriptions.spec.js:748`): after "Renew"
  answered "OK", `expect.poll(… rowCells(tab, 'Reed') …).toEqual(['Active',
  TODAY(), months(24)])` read `"2026-10-20"`, `"2028-10-20"` against
  `"2026-10-21"`, `"2028-10-21"` for the 10 s (`expect(received).toEqual(expected)
  // deep equality`). The attempt ran across midnight UTC (its ✘ at
  2026-10-21T00:00:12Z after 29.4 s). Lead, not read: the renewal's date
  and the test's `TODAY()` taken on two sides of midnight. No earlier
  sighting at that line on any app. **Watch condition**: a second
  sighting away from midnight UTC (then read where `TODAY()` and the
  renewal's date come from), or another midnight-spanning red of a test
  that compares a date with `TODAY()`.

- **pkp/omp's own Cypress: a proof file other than the newest assigned to
  the publication format** (pkp/omp `omp-stable-3_5_0` and `omp-main`,
  every DB job in turn, since at least 2026-09-24; investigated
  2026-10-23, asked by @jarda.kotesovec). Two signatures:
  `60-content/CallanSubmission.cy.js:168` waits for `epilogue.pdf` in the
  publication format grid and the next test ("Book is not available when
  unpublished", "Allan") follows it red;
  `integration/Z_MonographViewDCMetadata.cy.js:501` waits for
  `chapter3.pdf` in a before-all hook. Between them, 8 of the 10 red
  `omp-stable-3_5_0` runs since 2026-10-14 (e.g. 39895462899, 39656904989);
  `omp-main` shows both too (38982777309, 38279968910). Cause: both specs
  tick `selectedFiles[]:first` in "Select Files" expecting the newest
  upload, and the rows come from `Repo::submissionFile()->getCollector()`,
  sorted by `sf.created_at` alone (one-second precision; unchanged since
  2024). The data tests upload one file about every second (PKP's 3.5 OMP
  dataset: Callan's six files exactly one second apart, 25 same-second
  groups in the dump), so two files sometimes share a second and the
  database picks their order; the failure screenshots show `chapter4.pdf`
  and `chapter2.pdf` assigned instead. **Fixed upstream 2026-10-23** by
  @asmecher (Alec Smecher, `asmecher` on GitHub): pkp-lib `800863b5dc` (`main`) and `0f3c36bc2f`
  (`stable-3_5_0`), "Make sort order for submission files stable", a
  `submission_file_id` tiebreaker, newest first; OJS and OMP point at them
  on both lines (omp `186107aafe`, `8cc73c71a5`), OPS left to take it with
  its next pointer update. Kept check
  `shared/playwright/checks/sync/omp-proof-file-order/order.php` (the
  Collector's order with chapter4/epilogue or all six files tied, in a
  rolled-back transaction, default dataset, PostgreSQL): `chapter4.pdf`
  and `chapter3.pdf` first before the fix on both lines, `epilogue.pdf`
  first at the merged tips on both lines. OMP's Cypress specs not run here.
  The same runs' other reds are infrastructure: `pkp.sfu.ca/omp/xml/omp-version.xml`
  503 in the upgrade step (39604355752), nodejs.org's version index reset
  (39480881665), `setup-mariadb` (39810024130), Cypress's 120 s page load
  (2026-10-09, 10-14). **Watch condition**: pkp/omp's first runs at the
  fix (`omp-stable-3_5_0` 40031724936, `omp-main` 40031753818, queued at
  22:09 UTC); a sighting of either signature from then on is a new cause.
  `stable-3_4_0` (2026-11-17, read for the pkp-lib#10570 review): the fix
  was never backported (its `lib/pkp` `f4719f2805` still sorts
  `sf.created_at` alone), so both signatures go on redding 3.4 PR runs on
  any database: pkp/omp 41440540902 (11758-3_4_0, pgsql), 43033603534
  (13779-3_4_0, pgsql), 41880956856 and 43939994228 (10570-3_4_0; the
  latter's 8.2 mysql job red on all three attempts, 2026-11-16/17,
  `ubuntu-24.04` runner). Noise for a 3.4 PR; a 3.4 backport of
  `0f3c36bc2f` would end it.

- **pkp/ojs, omp, ops `stable-3_3_0` Cypress (5.6): timing races in the
  data suite** (every `<app>-stable-3_3_0` push run; investigated
  2026-10-24, re-read 2026-10-27, both asked by @jarda.kotesovec). Before
  2026-10-21 every job died at login on the runners' Chrome 144+; pkp/pkp-github-actions
  `0bdd4bfe68` (Alec Smecher) moved `run-data-integration-tests.sh` to
  Cypress's bundled Electron 85, and two causes showed behind it (runs
  40044754020 ojs, 40044777999 omp, 40044832976 ops; 39787266156 ojs).
  (1) Fixed upstream 2026-10-24: `run-pkp-lib-and-plugin-integration-tests.sh`
  still passed `--browser chrome` (Chrome 155), so `Filenames.spec.js:113`
  and `Multilingual.spec.js:107` landed on the dashboard after the sign-in
  on every job that reached the step. pkp-github-actions `62823dc65d`
  (Alec Smecher) is the same switch to Electron this entry proposed; in the
  first runs after it (ojs 40421695180 and 40424833415, ops 40425488414,
  2026-10-27, pushes of pkp-lib#13623's copyright escaping) every job that
  reached the step passed both specs on Electron 85 (ojs 2, ops 8). OMP
  has had no `stable-3_3_0` run since the fix (latest 40044777999,
  2026-10-24 00:23 UTC, before it).
  (2) Flaky, test-side, all of the 2026-10-27 reds (ojs 18 of 20 test jobs,
  ops 2 of 10, close to 2026-10-24's 17 of 20 and 4 of 10): the data specs
  act before the page settles. OJS `CcorinoSubmission` (14 jobs),
  `AmwandengaSubmission` and OPS `CkwantesSubmission` type into
  `#metadata-keywords-control-en_US` right after clicking the Metadata tab:
  "Professional Development" / "Social Transformation" never appear, or
  "cy.type() failed because it targeted a disabled element"; OJS
  `VkarbasizaedSubmission` (3 jobs) clicks `button:contains("OK")` while
  the previous confirm is still in the DOM (2 elements); OPS
  `RbaiyewuSubmission` (new 2026-10-27, one job) clicks step 3's "Save and
  continue" and no `saveStep/3` request follows, so `submitStep4Form`
  never appears; OMP `CompetingInterests.spec.js` (app integration, seen
  once in 40057377979) visits `/login` while still signed in. A pinned
  Chrome 143 (`chrome143-check.yml`, run
  [40058677404](https://github.com/pkp/e2e/actions/runs/40058677404))
  lowered the rate (4 of 5 green) without removing it; the cure is in the
  specs. **Spec fix drafted 2026-10-27** (asked by @jarda.kotesovec), kept
  as `0001-ojs-spec-waits.patch` and `0001-ops-spec-waits.patch` in
  `shared/playwright/checks/sync/ci33-cypress-browser/` (the bot cannot
  push to pkp; both apply on ojs `c6590e2012`, ops `8b6f5c77e2`): the
  keyword steps wait for the workflow page's delayed grid load
  (`#contributors-grid .pkp_controllers_grid`, a second after mount), for
  the field to be visible and enabled, and for the suggestion
  (`#metadata .autosuggest__results-item`) instead of `cy.wait(500)`;
  Ccorino clicks both suggestions (`cy.get('li').contains()` held the
  list items from before the suggestions arrived, and under Cypress the
  arrow keys stay on the first item, so its `{downarrow}{downarrow}` path
  could not be made deterministic) and keeps `force: true` on its typing
  (the existing keywords' badges cover the input); Vkarbasizaed waits for
  the "Unpublish Issue" confirmation to leave, since its `#future`/`#back`
  visits only change the hash and do not reload. Tried with
  `spec-waits-check.yml` (pkp-github-actions@v1 plus one `git apply` step,
  full pkp matrix, throwaway branch since deleted): the final patch, run
  40531000868, OJS 9 of 10 green and the data suite green on all 10 (base:
  pkp's 40421695180 and 40424833415, 1 of 10 each); OPS's patch, unchanged
  since run 40523904611, 10 of 10 there and 10 of 10 in 40527747804 (base
  40425488414, 8 of 10). Two causes left, not in the patch: (a) the
  shared `cy.assignParticipant` (lib/pkp `cypress/support/commands.js`)
  clicks the user radio while the user-select grid refetches its rows
  (`fetch-rows` with the search filters, the infinite-scrolling feature)
  and the radio is detached (OJS `FpaglieriSubmission` 40523904611,
  `AmwandengaSubmission` 40424833415); (b) newly visible now that jobs
  reach the app integration step, OJS `Discussions.spec.js` #8097 (3 of
  30 patched OJS jobs: 40527747804 twice, 40531000868): after the declined
  close, "OK" sends no `update-query` request, so the new discussion never
  appears; the workflow page's delayed grid loads land between typing the
  subject and setting the TinyMCE comment in each, and both
  `cy.on('window:confirm')` handlers register at the start of the test,
  not in sequence; and `Crossref.spec.js` twice (40527747804, and pkp/ojs
  41859399429, the 8.1/mysql job of pkp/ojs#6021's check, 2026-11-05,
  its eleven other jobs green;
  `The handler "$.pkp.controllers.TabHandler" has already been bound`,
  in "Check Issue DOI Configuration"). Kept:
  `electron-check.yml`, `chrome143-check.yml`, `spec-waits-check.yml`.
  **Watch condition**: OMP's first `stable-3_3_0` run should pass the
  pkp-lib step; a `Filenames`/`Multilingual` red on 3.3 is now a new
  cause. Until the patches land, the data suite's reds are this flake
  class; once they land, a keyword or two-"OK" red in those four specs is
  a new cause, and the reds left are (a) and (b).
  **OMP `CompetingInterests.spec.js` is now the common OMP red**
  (2026-12-21, asked in the thread about pkp/omp#2678, the 3.3 npm
  update's check, red on 5 of 12 test jobs, all this test): on the
  base's push runs since 2026-12-03 it reds 0 to 4 of 11 jobs per run
  (50100080313: 3, 50025589791: 2, 48198406211: 4, 47444623199: 2,
  47407186569: 1, 47396516606: 0, 47250973401: 2). Cause, read from the
  failure screenshots and the `http-access.log` artifacts of pkp/omp
  runs 50334626584 (pgsql 8.3) and 50100080313 (pgsql 7.4), identical
  in both: the "disabled" test ends signed in as `dbarnes` (its last
  step, `findSubmissionAsEditor`, then "Read Review", whose
  `editor-review-attachments-grid/fetch-grid` is the last request), and
  the "enabled" test's first `cy.login('dbarnes')` gets
  `302 GET /index.php/publicknowledge/login` to the dashboard, so
  `input[id=username]` never appears; Cypress 5.6's cookie clearing
  between tests loses the race with that last request. Test-side, no
  app code involved. Cure: a `cy.logout()` at the end of the "disabled"
  test (or first in "enabled"). Added to pkp/omp#2678 at the
  maintainer's word (`7000bc8`, 2026-12-21); once it merges, a red of this
  test on OMP 3.3 is a new cause.

- **OJS U13 S2's JATS galley body text not shown in 30 s** (OJS, once,
  pkp-e2e run 40632510803, the U05 revision branch, 2026-10-28, shard
  2/3; green on the retry). `getByText('The body text of the JATS
  fixture, one paragraph.')` found no element within 30 s on the
  galley's view; the U05 change touches nothing on that page. The tally
  of the last 40 runs per repo also counts one U13 S2 red each on OJS
  and OPS on 2026-10-25 (the f1813 branches' mass red, not this
  class). **Watch condition**: a second sighting on CI.

- **A serial file's seeding deadlocks on MySQL and MariaDB** (the
  configurations run). `POST …/_test/scenarios/context` answered 500
  with `SQLSTATE[40001] … 1213 Deadlock found when trying to get lock`
  in the first try of a serial file's seed, green on the retry: OJS U04
  S8, OMP U04 S11 and OPS U12 S4 (PHP 8.2 MariaDB, first sighted
  2026-11-13, run 43340246182; again on 2026-11-19 and 2026-11-20, runs
  44432262811 and 44649028265, with OJS U64 S11 and U65 S1 outside a
  serial file and on MySQL: the same 1213 deadlock, all green on the
  retry); the last three sightings: in the configurations run
  [49632028452](https://github.com/pkp/e2e/actions/runs/49632028452) (2026-12-15, PHP 8.2 MariaDB, green
  on the retry): OJS U04 S8 (ojs 3/3, serial, `DELETE FROM journal_settings`), OMP U04 S12 (omp 2/3,
  serial, `DELETE FROM press_settings`), OPS U04 S11 (ops 1/3, serial, `DELETE FROM server_settings`)
  and OJS U45 S4 outside a serial file (ojs 3/3, `UPDATE journals SET seq`); again in the configurations run
  [49993011313](https://github.com/pkp/e2e/actions/runs/49993011313) (2026-12-17, PHP 8.2 MariaDB, all serial,
  green on the retry): OJS U04 S8 (ojs 3/3, `DELETE FROM journal_settings`), OMP U04 S11 (omp 2/3,
  `DELETE FROM press_settings`), OPS U04 S11 (ops 1/3, `DELETE FROM server_settings`); again in the configurations run
  [50995625785](https://github.com/pkp/e2e/actions/runs/50995625785) (2026-12-22, PHP 8.2 MariaDB, all serial,
  green on the retry): OJS U04 S11 (ojs 3/3, `DELETE FROM journal_settings`), OMP U04 S12 (omp 2/3,
  `DELETE FROM press_settings`), OPS U04 S11 (ops 1/3, `DELETE FROM server_settings`). The run's "Database log" step holds both sides of each
  deadlock. **Watch condition**: a red on both tries, or a sighting on
  the usual configuration.

- **OPS U12 S6's site "Settings" side tab not selected after "must be enabled"** (OPS, solo,
  PHP 8.3 MySQL, configurations run
  [49993011313](https://github.com/pkp/e2e/actions/runs/49993011313),
  2026-12-17, ops 3/3; green on the retry). After the site's
  announcements notice link (`site.mustEnableLink().click()`), the side
  tab `#announcement-settings-button` kept `aria-selected="false"` for
  10 s (`apps/ops/playwright/tests/serial/U12-announcements.spec.js:417`,
  "S6: the site's announcements @solo"). Second sighting 2026-12-22, the
  same line and message on PostgreSQL (PHP 8.3), ops 3/3 of
  [51053708855](https://github.com/pkp-e2e-bot/e2e/actions/runs/51053708855)
  (the PR review of pkp/pkp-lib#14083, translation files only; green on
  the retry, no server death). **The watch condition is met: diagnosis
  owed** to the next housekeeping session.

- **OPS U07 S8's "Author" row not shown on the Roles tab in 30 s** (OPS,
  PHP 8.3 MySQL, configurations run
  [44649028265](https://github.com/pkp/e2e/actions/runs/44649028265),
  2026-11-20, ops 3/3; green on the retry). `getByRole('row', { name:
  /^Settings Author\b/ })` never appeared after the tab click
  (`shared/playwright/pages/ContextIdentityPages.js:620`, from
  `apps/ops/playwright/tests/U07-journal-identity-and-about-pages.spec.js`
  S8). Not diagnosed. **Watch condition**: a second sighting.

- **OMP U42 S1's discussion "tasks" POST not seen in 30 s** (OMP, PHP 8.2
  MariaDB, configurations run
  [44649028265](https://github.com/pkp/e2e/actions/runs/44649028265),
  2026-11-20, omp 3/3; green on the retry). `addDiscussion()`'s
  `waitForResponse` for `POST …/submissions/{id}/tasks` timed out
  (`apps/omp/playwright/tests/U42-citations-and-references.spec.js:365`,
  from `expectNoMailToSubmitter`, line 570). Not diagnosed. **Watch
  condition**: a second sighting.

- **OPS U12 S4 reads another announcement's mail** (OPS, serial, PHP 8.2
  MySQL, run 43340246182, 2026-11-13; green on the retry). The
  manager's mail subject expected "Call for papers", received
  "Cancelled meeting" (`apps/ops/playwright/tests/serial/U12-announcements.spec.js:252`).
  Second sighting 2026-11-25 (OPS 1/3, PHP 8.3 PostgreSQL, run
  [45672464499](https://github.com/pkp/e2e/actions/runs/45672464499),
  the PR review of pkp-lib#10128 at pkp-lib `pull/13248/merge`), red on
  the first try and the retry. The retry's trace: "Board meeting",
  "Call for papers" and "Cancelled meeting" posted as announcements 4, 5
  and 6, then `DELETE announcements/6` answered 200, all before
  `runJobs()`; the manager's newest mail with the tag was still "Cancelled
  meeting" (the mail itself is not in the trace). The PR does not touch
  the delete or the job's "announcement was removed" guard, and the test
  ran green three times alone on the VM at the same merge. Not diagnosed.
  Third sighting 2026-11-25 (OPS 1/3 serial, PHP 8.3 PostgreSQL, run
  [45680689981](https://github.com/pkp/e2e/actions/runs/45680689981),
  the PR review of pkp-lib#13805 round 3, a PDF-header change in the
  Body Text editor that touches no announcement or mail code): the same
  "Call for papers" / "Cancelled meeting" at line 252, green on the
  retry; the failed try's trace is in the run's artifact
  `playwright-artifacts-ops-1`. The watch condition is met: the
  diagnosis below is the housekeeping session's.
  Fourth sighting 2026-11-28 (OPS 1/3 serial, run
  [46174759524](https://github.com/pkp/e2e/actions/runs/46174759524),
  the PR review of pkp-lib#13805 round 4, nothing announcement- or
  mail-related in it): green on the retry.
  Fifth sighting 2026-11-28 (pkp/ops hook run 46187353700, `main`
  `6358403396`, serial 1/3, green on the retry). **Diagnosed 2026-11-30**
  (housekeeping, `.reports/flake-1130/u12s4/diagnosis.md`): interference
  through the shared job queue. "Cancelled meeting" is added with the
  email ticked and deleted before S4's own drain; in the 0.3–2 s between,
  another `ops-serial` worker's drain runs its two jobs, so it is mailed
  and is the newest message for the tag. The OJS and OMP copies of S4
  were already `@solo`; the OPS copy was not. Lever (a drain injected
  before the DELETE, or the DELETE held until another drain takes the
  jobs): red 3/3 before; with S4 `@solo` green 3/3, and the file
  `--repeat-each 5` at eight workers 10/10. Fix: OPS S4 tagged `@solo`
  (timings key moved), patterns.md "Parallel-load lessons" 7 widened.
  Not an app defect. **Watch condition**: a sighting after the fix.

- **OPS U35 S6 "Notify" message read before the template fills it**
  (OPS, PHP 8.3 MySQL, run 43340246182, 2026-11-13; green on the
  retry). After choosing the "Discussion" template the message read ""
  instead of "Please enter your message."
  (`apps/ops/playwright/tests/U35-stage-participants.spec.js:613`).
  **Watch condition**: a second sighting. Second sighting, red on both
  tries: configurations run
  [48047904193](https://github.com/pkp/e2e/actions/runs/48047904193)
  (2026-12-08, PHP 8.2 MySQL, ops 3/3): the first try at the spec's
  line 612 (`chooseTemplate`'s 30 s poll for the box to leave "" never
  passed after "Discussion (Production)" was chosen), the retry at line
  634 ("Please answer the author's query." read ""). Every
  `fetch-template-body` of both tries answered 200 (`server-8202.log`);
  in the passing step at line 598 the editor's content stylesheets
  (`content.min.css`, `content.css`, `mailables/style.css`) arrived
  about 100 ms before the template request, the editor-start race
  `chooseTemplate`'s comment names. Not an app fault on MySQL (the
  same answers, intermittent at different steps). **Watch condition
  tripped** (upstream session, 2026-12-09). **Diagnosed 2026-12-09**
  (housekeeping, `.reports/flake-1209/ops-u35s6/diagnosis.md`): a race in
  the test's flow over an app defect. The app puts the template in with
  `setContent()` while TinyMCE is still starting, and the editor's late
  start loads the empty textarea over it (the CI retry's trace has
  `style.css` landing with `fetch-template-body`). Both sightings predate
  `9f00edd8` (2026-12-08), which made `chooseTemplate()` wait for the
  editor; the 2026-12-09 matrix run is green on all nine OPS legs. Lever
  (holding the editor's stylesheets until the template answers): OPS U35
  S6 red 4/4 before, green 4/4 after; OMP U32 S3 and U33 S3, OJS U32 S3
  the same. Three more choosers got the wait (OJS `notifyParticipant()`,
  whose 15 s re-fire retry went; OJS and OMP `ReviewStagePages.js`), the
  app's half is `app-changes.md` row 28 and U35 A20, the rule is
  patterns.md "A choice that fills a TinyMCE box". **Watch condition**: a
  template box read empty after the fix.

- **OMP U35 S6's empty-"Message" warning not shown after "Notify"** (OMP,
  once, configurations run
  [49314210948](https://github.com/pkp/e2e/actions/runs/49314210948),
  2026-12-14, PHP 8.2 MariaDB, omp 1/3; green on the retry). With
  "Message" left empty, `win.notifyButton().click()` brought no "Please
  ensure that you have filled out the message field…" notice in 10 s
  (`apps/omp/playwright/tests/U35-stage-participants.spec.js:896`); the
  window's `view-notify` answered 200 at 15:21:57 and nothing for the
  press followed but `viewsCount`, as the warning needs no request. Not
  diagnosed: perhaps the click landed before the legacy form's validator
  was bound. **Watch condition**: a second sighting.

- **OPS U41 S7 contributor "Save" answer not seen in 30 s** (OPS, PHP 8.2
  MariaDB, run 43340246182, 2026-11-13; green on the retry).
  `ContributorsScreen.saveForm`'s `waitForResponse` for the POST to
  `/contributors` timed out (`apps/ops/playwright/pages/ContributorPages.js:425`,
  from the spec's line 1327). **Watch condition**: a second sighting.

- **OMP U41 S6's contributor list "Order" button not found** (OMP, PHP 8.2
  MariaDB, configurations run
  [45731670607](https://github.com/pkp/e2e/actions/runs/45731670607),
  2026-11-26, omp 2/3; green on the retry). `locator.click` on
  `.contributorsListPanel` › button "Order" timed out at 2 s on every
  pass of the 120 s `toPass` (`U41-contributors-and-affiliations.spec.js:1532`,
  "S6: readers see the contributors", the helper at its line 232). Not
  diagnosed; the "Contributor reorder under load" class above is S2's
  arrow press, not the button's absence. Second sighting: configurations
  run [47242676851](https://github.com/pkp/e2e/actions/runs/47242676851)
  (2026-12-04, PHP 8.2 MariaDB, omp 3/3, green on the retry), a
  different step of the same test: `savePanel()`'s
  `waitForResponse` for the contributor `POST …/contributors` timed out
  at 30 s (`apps/omp/playwright/pages/ContributorPages.js:487`). **Watch
  condition tripped** (2026-12-04, upstream session): a diagnosis is
  owed to the housekeeping session, reading both error contexts for
  what the panel shows and whether the POST left the browser.
  Third sighting, OJS: configurations run [47457341977](https://github.com/pkp/e2e/actions/runs/47457341977)
  (2026-12-05, PHP 8.2 MariaDB, ojs 3/3, green on the retry), U41 S5
  ("manage the journal's contributor roles"): `ContributorsPanel.savePanel()`'s
  `waitForResponse` timed out at 30 s
  (`apps/ojs/playwright/pages/ContributorPages.js:231`, from the spec's
  line 1201), the same step as the second; the diagnosis owed covers it.
  The configurations run [48047904193](https://github.com/pkp/e2e/actions/runs/48047904193) (2026-12-08, PHP 8.2
  MariaDB, all green on the retry) shows the cause the timeouts hid:
  OMP U41 S6 (`ContributorPages.js:500`) and OJS U41 S7 ("keep a
  contributor out of publication lists", `ContributorPages.js:244`) got
  the contributor save's answer, 500 `SQLSTATE[40001] … 1213 Deadlock
  found when trying to get lock`, and OPS U41 S12's program edit
  (`PUT`, the spec's line 1844) a 500 too (body not read). A deadlock in
  the app's own save, not the seeding's: the diagnosis owed reads the
  run's "Database log" for the other side and says whether a user's
  save can meet it.
  **Diagnosed 2026-12-08** (housekeeping, slot s2;
  `.reports/flake-1208/omp-u41s6/diagnosis.md` there): both POSTs left the
  browser and answered 500. Red 1's `saveOrder` was MariaDB's 1213 deadlock
  on `delete from credit_contributor_roles … not in (…)` (the "Error" dialog
  then hid the list, so "Order" was never found); red 2's error text was
  lost (no app log in the artifacts). A deadlock between S6's contributor
  write and another worker's, the partner not identified (U41 S3's
  contributor delete 175 ms earlier the one candidate; no scenario build
  writes CRediT rows); 0 of 23 local S6 runs red on the `mariadb` line under
  four levers. Not fixed: the save waits (`savePanel()` in OJS and OMP, OPS's
  `saveForm()`, S6's `pinOrder()`) now match the request whatever its status
  and fail at once with the status and body, so the next red names the
  answer; the OPS U41 S7 entry above is very likely the same class.
  Since the fix: configurations run [48296559911](https://github.com/pkp/e2e/actions/runs/48296559911) (2026-12-09,
  PHP 8.2 MariaDB, omp 1/3, green on the retry), OMP U41 S7 (the spec's
  line 1781): the contributor save answered 500, MariaDB's 1213 deadlock
  on `delete from credit_contributor_roles where contributor_…`, the
  same statement as red 1.
  The configurations run [48572695842](https://github.com/pkp/e2e/actions/runs/48572695842) (2026-12-10, PHP 8.2
  MariaDB, green on the retry): OMP U41 S6 (omp 3/3, `ContributorPages.js:500`, the spec's line 1613), the
  contributor save answered 500 with MariaDB's 1213 deadlock on `delete from credit_contributor_roles where
  contributor_…` (`contributor_id` 186); and OJS U49 S7 (ojs 1/3), whose new version's `POST …/version`
  answered 500 with the same deadlock (`contributor_id` 235), hidden as a 30 s timeout by
  `confirmVersionDialog()`'s ok-only wait (`PublishSchedulePages.js:84`). That job's "Database log" (it ran
  because U19 S5 was red in the same job) holds both sides: the delete scans `credit_role_id_foreign` (every
  CRediT row in the install) and meets another transaction inserting a contributor's CRediT row and then its
  contributor role (`author/DAO::insert()`), so two contributor writes on different journals can deadlock.
  **Watch condition met** (upstream session, 2026-12-11): the deadlock report is in; the diagnosis owed to
  the housekeeping session reads it, confirms the app's fault on the `mariadb` line, and looks at the OJS
  U48 S6, OMP U69 S6 and OMP U49 S3 version-create timeouts below (the same ok-only wait). The "Database
  log" step runs only `if: failure()`, so a flaky job keeps none.
  **Diagnosed 2026-12-14** (housekeeping, slot s1;
  `.reports/flake-1214/u41-deadlock/diagnosis.md` there): the harness, not
  the app. A submission build adds its submitter-author inside its one
  transaction, and the author save's CRediT-role delete, served from
  `credit_role_id_foreign` while the install holds at most one CRediT row,
  locks that row (someone else's) until the build commits, as MariaDB does
  at READ COMMITTED; the test's own contributor write (a save, "Save
  Order", a new version copying its authors) waits on it, the build's next
  insert closes the cycle, and InnoDB rolls the request back (500, 1213).
  It falls between a shard's first CRediT save and its second, where every
  sighting sits; run 48572695842's dump matches both sides. Two editors
  saving at once do not deadlock (0 in 90 simultaneous saves). Lever (a
  build parked at its contributor-role insert): OMP U41 S6 3/3 red and OJS
  U49 S7 3/3 red before, 3/3 green each after. Fixed in
  `shared/php/classes/testing/PKPSubmissionScenarioBuilder.php`: every
  author write of a build (the submitter-author's `add()` and ORCID
  `edit()`, each `contributors[]` entry) runs through
  `SeedTransaction::outside()`; on the `mariadb` line U41 at eight workers
  `--repeat-each 5` green (OMP 65/65, OJS 60/60) and the other callers
  green once. The three version-create timeouts below (OJS U48 S6, OMP
  U69 S6, OMP U49 S3) are this deadlock: each a 500 on the version POST
  with builds in flight, read as a timeout by the ok-only waits. Whether a
  Native XML import (one transaction) beside a person's contributor save
  meets the same cycle is undetermined (SQL only; incidentals row U41).
  **Watch condition**: a 1213 on a contributor or version write after the
  fix.

- **OMP U53 S6's Site Administrator row reads "Production editor"** (OMP,
  once, pkp-e2e branch `rev-2026-11-19` run
  [44479869721](https://github.com/pkp/e2e/actions/runs/44479869721),
  2026-11-19, omp 3/3; green on the retry). In the "Merge user" window of
  S6's own scratch press, `rolesCell('admin@mail.test')` expected
  "Press manager" and received "Production editor"
  (`apps/omp/playwright/tests/U53-users-management.spec.js`, S6); the
  branch's change (U24's suites) seeds nothing in that press. **Watch
  condition**: a second sighting; then a diagnostician (which of the
  administrator's groups in a new press the cell shows, and in what order).
  **Second sighting 2026-12-08** (tripped, now on OJS): dispatch run
  [48163555265](https://github.com/pkp/e2e/actions/runs/48163555265)
  at the heads of the PR review of pkp/pkp-lib#13945 (an upload-limit
  constant, nothing near roles), ojs 3/3, green on the retry: the cell
  expected "Journal manager" and received "Production editor". **Diagnosed
  2026-12-09** (housekeeping, `.reports/flake-1209/u53s6/diagnosis.md`):
  an app bug, the test reads it right. Creating a journal or press enrols
  the creating administrator in "the" default manager group through a
  query with no ORDER BY (`PKPContextService::add()`, `firstOrFail()`);
  OJS and OMP have three default manager-level groups (OPS one), and
  PostgreSQL returns them in disk order, which moves once the table has
  free space lower down. Lever (free space arranged on scratch rows, then
  `VACUUM`): red 5/6 OJS, 5/5 OMP; off, 0/5 each. Plan switches change
  nothing. Six other assertions read the same pick (OJS and OMP U53 S6
  and its twin, OJS and OMP serial U59) and red the same way; no test
  workaround. The finding is U59's register. **Watch condition**: a
  third sighting before a fix, then an `app-changes.md` row for the six
  assertions.

- **OJS U40 S2's term suggestions still open after the typed text is
  cleared** (OJS, once, pkp-e2e push run
  [44697518662](https://github.com/pkp/e2e/actions/runs/44697518662)
  on the branch `rev-2026-11-20b` at the main tips, 2026-11-20, shard
  2/3, green on its retry). `clearTypedTerm()`
  (`apps/ojs/playwright/pages/PublicationMetadataPages.js:428`, from
  `U40-publication-metadata.spec.js:382`, "S2: the Metadata page follows
  the journal's metadata setup"): the field read empty, and one
  suggestion stayed in the listbox for 30 s (expected 0, received 1). The
  branch changes only U24's OPS suite and the harness doc. The helper's
  comment names the fear (a late answer to an earlier lookup refilling
  the list); the error context was not read. No earlier sighting at that
  line. **Watch condition**: a second sighting; then read its error
  context for which term the option holds and the lookup requests'
  order. **Second sighting 2026-11-25** (tripped): dispatch run
  [45587854592](https://github.com/pkp/e2e/actions/runs/45587854592)
  (`main`, the PR review of pkp/pkp-lib#13766, whose PRs touch only the
  Crossref XML and the recommendation labels), OJS shard 2/3, the same
  "expected 0, received 1" at the same line, green on its retry; its
  error context is not read yet. **Third sighting 2026-11-25**: dispatch run
  [45616461927](https://github.com/pkp/e2e/actions/runs/45616461927)
  (`main`, round 2 of the PR review of pkp/pkp-lib#13877, a contributor
  API change only), OJS shard 2/3, "Expected: 0" at the same line, green
  on its retry. **Diagnosed 2026-11-27** (housekeeping,
  `.reports/flake-1127/u40s2/`): an app defect, worked around
  (app-changes row 25). The three error contexts show one "tidal mixing"
  suggestion and one lookup per page, so no late answer to an earlier
  lookup: `FieldControlledVocab.vue` applies the answer 250 ms late, and
  the test emptied the field inside that window. Lever (hold the answer
  until the field is emptied): 8/8 red before, 0/8 after. Fixed in the
  page objects of the three apps (`termSuggestionsApplied()`); the
  finding is U40 A23. Watch: a sighting after the fix.

- **OMP U72 S3's chapter save answered 500 by a deadlock** (OMP, MySQL
  and MariaDB, the configurations run). `ChapterWindow.save()`
  (`apps/omp/playwright/pages/ChapterPages.js:659`, from
  `U72-chapters-work-type.spec.js:537`, "S3: The Author builds the
  chapter list while submitting"): "update-chapter answered 500", green
  on the retry. The job's "Database log" shows the app's own request
  deadlocking, not the seeding: `delete from submission_file_settings
  where setting_name = 'chapterId' and setting_value = 20` waiting on
  record locks of other submissions' `name` rows (no index on
  `setting_value`, so the delete locks what it scans while another
  worker writes file settings). Sightings: configurations run
  [45919172681](https://github.com/pkp/e2e/actions/runs/45919172681)
  (2026-11-27, PHP 8.2 MariaDB, logged then without a line here, its cause not read) and
  [46331719007](https://github.com/pkp/e2e/actions/runs/46331719007)
  (2026-11-30, PHP 8.2 MySQL 8.0, omp 3/3) and
  [46551074846](https://github.com/pkp/e2e/actions/runs/46551074846)
  (2026-12-01, PHP 8.2 MariaDB, omp 3/3: S1, "A chapter list built on the
  Chapters page", `U72-chapters-work-type.spec.js:196`, the same
  `update-chapter answered 500` at `ChapterPages.js:659`; the "Database
  log" shows the `submission_file_settings` `chapterId` delete in a
  deadlock at 01:23:17, the first try's end, green on the retry).
  **Diagnosed 2026-12-02** (housekeeping,
  `.reports/flake-1202/u72-deadlock/`): the harness. A scenario build
  with `files[]` and `chapters[]` (U72 S5's shape) holds its new
  `submission_file_settings` rows uncommitted up to its chapter step;
  the test's `update-chapter` runs `DAO::updateChapterFiles`, whose
  chapterId delete no index serves, so on MySQL and MariaDB it scans
  and locks the whole table, stops on the build's row, the build's own
  chapter save then waits on the request's rows, and InnoDB rolls back
  the request (the CI dumps: the deleting side had inserted the
  `article.pdf` row it held). Lever (a build parked at its chapter step
  until the test's delete waits): red 6/6 before, green 6/6 after. Fix:
  `SeedTransaction::outside()` runs the builder's chapter save outside
  the build's transaction (OMP `SubmissionScenarioBuilder`; harness.md
  "Other databases and PHP versions"); U72 `--repeat-each 5` at 8
  workers on the `mysql` line 55/55, the other chapter-seeding files
  (U10, U20, U45, U69, U73) green on `mysql` and PostgreSQL. Two
  editors saving chapters at once by hand: 0 errors in 30 (U72's ❓ on
  the unindexed delete). **Watch condition**: a U72 chapter save red
  on a configuration after the fix.

- **OJS U42 S9's reviewer "submission details" window not shown in 30 s**
  (OJS, PHP 8.2 PostgreSQL, configurations run
  [46331719007](https://github.com/pkp/e2e/actions/runs/46331719007),
  2026-11-30, ojs 3/3; green on the retry).
  `ReviewWizardPage.openSubmissionDetails()`
  (`shared/playwright/pages/ReviewerPages.js:447`, from
  `U42-citations-and-references.spec.js:1229`, "S9: what a Reviewer
  sees"): `getByRole('dialog').last()` never appeared. Not diagnosed.
  **Watch condition**: a second sighting.

- **U40 S2 "Word Count: 0/50" for a four-word abstract** (OJS, local
  only). `wordLimitLine()` (`apps/ojs/playwright/pages/PublicationMetadataPages.js`,
  from the spec's S2 at about line 614) read "Word Count: 0/50" for 30 s:
  3 of 5 runs of the U40 file at eight workers and 4 of 8 at 4× CPU
  throttling, in the 2026-11-27 flake diagnosis above
  (`.reports/flake-1127/u40s2/diagnosis.md`, "Not this class"). Lead,
  read not driven: `FieldRichTextarea.vue` counts once, 1 s after the
  form mounts, and an editor that loads its content later stays at 0
  until the text changes. No CI sighting yet. **Watch condition**: a CI
  sighting; then a diagnostician (the count's timing against TinyMCE's
  load, and whether a person on a slow page sees 0 too).

- **A worker server truncates `js/build.js`** (OJS, local only). In the
  2026-11-27 U28 revision's first OJS run (`.reports/U28/test-ojs-run1-output/`),
  S6 found no tab: the trace shows `js/build.js` (7.6 MB) answered with
  `net::ERR_CONTENT_LENGTH_MISMATCH` by the worker's `php -S`, then "Cannot
  read properties of undefined (reading 'init')", so the page's app never
  started; green on the rerun. The VM was under load (4 cores, a load
  average above 20 that morning). No CI sighting. **Watch condition**: a
  CI sighting, or a second local one; then a diagnostician (the PHP
  built-in server's handling of a large static file under load).

- **OJS U48 S10's other window keeps its "unsaved" badge** (OJS, once).
  `expect(otherBody.unsavedBadge()).toBeHidden()`
  (`U48-jats-and-body-text.spec.js:1037`, "S10: export the Body Text")
  read `.sciflow-body-text__unsaved` still visible at 10 s, green on the
  retry: push run
  [47345108760](https://github.com/pkp/e2e/actions/runs/47345108760)
  (2026-12-04, `main` `9263e3de`, ojs 2/3). Not diagnosed. **Watch
  condition**: a second sighting, or one with S11's (above) in the same
  run; then read both traces for a slow Body Text save.
  Second sighting: branch run
  [48549199520](https://github.com/pkp/e2e/actions/runs/48549199520)
  (2026-12-10, `rev-2026-12-10`, U30 and U76 only, ojs 2/3; green on the
  retry), the same badge still visible at 10 s: **watch condition
  tripped** (upstream session, 2026-12-10), a diagnosis owed to the
  housekeeping session. Third sighting, found in the artifacts: push run
  [48554696519](https://github.com/pkp/e2e/actions/runs/48554696519)
  (2026-12-10, `main`, ojs 2/3, green on the retry). **Diagnosed
  2026-12-14** (housekeeping, slot s1;
  `.reports/flake-1214/u48s10/diagnosis.md` there): a race in the shared
  page object, not an app fault. `BodyTextPage.figures()` counted every
  `img`, and the blurred editor's `img.ProseMirror-separator` (no `src`)
  satisfied the count before the figure was in, so "Save" sometimes went
  out first and the figure landed after it (the worker logs of 14
  artifact sets: "Save" before the figure's image in all 3 reds, after it
  in all 41 greens). Lever (the upload's answer handed to the page late):
  4/4 red before, 0/4 after, S2 the same. Fixed in
  `shared/playwright/pages/JatsBodyTextPages.js` (`figures()` counts
  `figure img[src]`; `insertFigure()` returns once the editor shows the
  answer's image); the U48 file 50/50 green at eight workers; patterns.md
  "An editor's upload is inserted after its answer". The `ore` line's
  copy (`lines/ore/shared/playwright/pages/JatsBodyTextPages.js`) has the
  same two methods, left for the ore carry-over. **Watch condition**: a
  sighting after the fix.

- **OJS U48 S11's second citation not inserted** (OJS, once). After
  `body.focusEnd()`, "Cite" on the first reference
  (`U48-jats-and-body-text.spec.js:1192`) left the editor with one
  `cite`, `["[1]"]` against `["[1]", "[2]"]` at 10 s (`:1193`, "S11:
  citation style and custom citation text"), green on the retry: push run
  [47337314832](https://github.com/pkp/e2e/actions/runs/47337314832)
  (2026-12-04, `main` `d40ca9dc`, ojs 1/3). Not diagnosed: a click that
  landed before the caret moved, or one the editor dropped. **Watch
  condition**: a second sighting; then read the trace for where the
  caret was when "Cite" was pressed. **Second sighting** 2026-12-07,
  the same `["[1]"]` at `:1193`, green on the retry: dispatch
  [47849358282](https://github.com/pkp/e2e/actions/runs/47849358282)
  (pkp-lib#9906's `main` heads, which do not touch Body Text; ojs 1/3).
  The trace read is owed to the next daily session. **Third sighting**
  2026-12-08, flaky (green on the retry): branch `rev-2026-12-08`
  [47986793326](https://github.com/pkp/e2e/actions/runs/47986793326)
  (the housekeeping revisions of U01, U30, U62, which do not touch Body
  Text; ojs 1/3).
  **Fourth sighting** 2026-12-08, the same `["[1]"]` at `:1193`, green
  on the retry: dispatch
  [47981854006](https://github.com/pkp/e2e/actions/runs/47981854006)
  (pkp-lib#9358's `main` heads, which move the Body Text editor's
  headings but not its insert path; ojs 1/3).
  **Diagnosed 2026-12-08** (housekeeping, slot s2;
  `.reports/flake-1208/ojs-u48s11/diagnosis.md` there): the test's Ctrl+Home
  lands inside ProseMirror's 200 ms focus guard (a key moving the caret to
  the start within 200 ms of focus is undone as a browser reset), so the
  first "Cite" goes to the end; the second then meets an app fault, "Cite"
  with the caret after a trailing citation nesting the new one inside it
  and the label correction deleting it (U48's register). Fixed in the test:
  `BodyTextPage.moveCaret()` presses again until the editor's own selection
  holds the caret; 7/8 red before and 0/16 after under a lever that forces
  the window. **Watch condition**: a red at `:1193` after the fix lands.

- **OJS U48 S6's "Confirm" of a new version not answered in 30 s** (OJS,
  PHP 8.2 MariaDB, the configurations run). `PublishScreen.confirmVersionDialog()`
  (`apps/ojs/playwright/pages/PublishSchedulePages.js:83`, from
  `U48-jats-and-body-text.spec.js:846`, "S6: a new version keeps the JATS
  file") waited for the `POST …/version` answer and got
  `TimeoutError: page.waitForResponse: Timeout 30000ms exceeded` (the try
  ran 38.6 s), green on the retry (29.8 s). The log shows no deadlock
  near it. Sighted once: configurations run
  [46551074846](https://github.com/pkp/e2e/actions/runs/46551074846)
  (2026-12-01, ojs 3/3). Not diagnosed. **Watch condition**: a second
  sighting on CI; then a diagnostician (whether the "Confirm" press
  landed, or the version POST was slow or never sent).
  **Diagnosed 2026-12-14**: the scenario build's deadlock of "OMP U41 S6's
  contributor list 'Order' button not found" above, fixed there.

- **OMP U32 S6's upload wizard "3. Confirm" tab still shown after
  "Complete"** (OMP, PHP 8.3 MySQL, the configurations run).
  `uploadInSelectWindow()` (`apps/omp/playwright/pages/CopyeditingStagePages.js:421`,
  from `U32-copyediting-stage.spec.js:490`, "S6: Send To Production")
  expected the wizard's `3. Confirm` tab hidden within 20 s of the "Complete"
  press and received it visible (selected, 43 polls), green on the retry
  (22.6 s). Sighted once: configurations run
  [46551074846](https://github.com/pkp/e2e/actions/runs/46551074846)
  (2026-12-01, omp 2/3). Not diagnosed. **Watch condition**: a second
  sighting on CI; then a diagnostician (whether the press landed, or the
  wizard's last request was slow to answer).
  Second sighting, OPS: pkp-e2e push run
  [48071707158](https://github.com/pkp/e2e/actions/runs/48071707158)
  (2026-12-08, `main` `417d4774`, ops 3/3, green on the retry), U21 S2:
  `addGalleyFile()` (`apps/ops/playwright/pages/SubmissionWizardPages.js:397`,
  from `U21-submission-wizard.spec.js:584`) waited 30 s for the
  `fileUploadWizard` dialog to go after "Complete" and it stayed (63
  polls). **Watch condition tripped** (upstream session, 2026-12-08).
  **Diagnosed 2026-12-09** (housekeeping,
  `.reports/flake-1209/upload-wizard/diagnosis.md`): a race in the test's
  own flow. The helpers pressed "Continue"/"Complete" once the step's tab
  read selected, while its panel was still loading; the arriving panel
  pushes the footer about 96 px down, so a press whose button-up lands
  after it never clicks and the wizard stays on "3. Confirm" offering
  "Complete" (the last request answered in about 100 ms; no disabled or
  vetoed button). Lever (holding step 3's panel until the next mousedown):
  8/16 red before, 0/16 after, on OPS U21 S2 and OMP U32 S6. Fixed: the
  new `legacyTabLoaded(scope, name)` (`shared/playwright/support/legacy.js`)
  waits for the panel before every footer press in `UploadWizard` and the
  twelve other callers (OJS, OMP, OPS page objects); patterns.md "A legacy
  jQuery UI tab is selected before its panel is on screen". **Watch
  condition**: a sighting after the fix reaches `main` reopens it.

- **U29 S4's reviewer wizard without the guidance S4 set** (OJS step 1's "Competing Interests" block, OMP step 2's guidelines; first
  pkp-e2e push run
  [46819106718](https://github.com/pkp/e2e/actions/runs/46819106718),
  2026-12-02, branch `hk1202b`, ojs 1/3; green on the retry).
  `expect(step1).toContainText('Competing Interests')`
  (`apps/ojs/playwright/tests/U29-review-setup-and-review-forms.spec.js:439`) read
  `#reviewStep1Form` with the request text and the submission's details but no "Competing Interests"
  heading. Nothing on the branch touches the review wizard. Not diagnosed. **Watch condition**: a
  second sighting. **Second sighting 2026-12-03** (tripped; diagnosis owed to the housekeeping
  session): the nightly [47028604721](https://github.com/pkp/e2e/actions/runs/47028604721)
  (`main` `ea375bf9`), OMP shard 3/3, green on the retry: the same S4 ("guidance reaches the reviewer",
  `apps/omp/playwright/tests/U29-review-setup-and-review-forms.spec.js:450`), this time step 2:
  `#reviewStep2Form` read "This publisher has not set any reviewer guidelines." where the press's
  guidelines were expected. Both reads: the reviewer's wizard rendered without the guidance S4 set up
  just before it (whether the settings save landed before the reviewer's page loaded is the first question). **Diagnosed 2026-12-08** (housekeeping, `.reports/flake-1208/u29s4/`): a race in the shared page object. `ReviewerGuidanceForm.typeInto()` (`shared/playwright/pages/ReviewSettingsPages.js`) typed as soon as a guidance box's frame showed; when that box's TinyMCE editor was still initializing, its init put the empty value back and the save sent that box empty (OJS lost the second box typed, OMP the first; the save itself landed before the reviewer's page in both reds). Lever `PLAYWRIGHT_IFRAME_HOLD` on one box's editor frame, 8 s: red 20/20 before, 0/20 after. Fix: `typeInto()` waits for the editor (`waitForEditorReady`, patterns.md "UI realities") through a new `richFrame(setting)`; OJS and OMP U29 at `--repeat-each 5`, eight workers: S4 5/5 each (two S6 reds were Chromium page crashes with the VM out of memory, S6 green 5/5 alone), OJS U27 S21 green once. **Watch condition**: a U29 S4 red after the fix.

- **OMP U03 S13's refused password save without its "Errors occurred processing this form" notice in 10 s** (OMP,
  solo project, once, pkp-e2e push run
  [46847202897](https://github.com/pkp/e2e/actions/runs/46847202897),
  2026-12-02, branch `rev1202`, omp 2/3; green on the retry).
  `expect(profile.passwordErrorNotice()).toContainText(ERRORS_HEADING)`
  (`apps/omp/playwright/tests/serial/U03-user-profile.spec.js:94`, S13 "a leaked password refused on the
  Password tab") found no `.pkp_notification` in `form#changePasswordForm`. Nothing on the branch touches the
  profile. Not diagnosed.
  **Watch condition**: a second sighting.
- **OMP U06 S12's page closed under a click** (OMP, once, dispatch run
  [46887590680](https://github.com/pkp/e2e/actions/runs/46887590680),
  2026-12-02, companion `citations` at the PR heads of pkp/pkp-lib#13840, omp 3/3; green on the retry).
  `locator.click: Target page, context or browser has been closed`
  (`apps/omp/playwright/tests/U06-user-invitations.spec.js:1237`, S12 "the invitation greets the newcomer by
  the name in the press's language"). Nothing in the run's changes touches invitations. Not diagnosed.
  **Watch condition**: a second sighting.

- **OJS U20 S8's "has been enabled" notice not attached in 10 s** (OJS, once, configurations run
  [47009035500](https://github.com/pkp/e2e/actions/runs/47009035500), 2026-12-03, PHP 8.2
  MariaDB, ojs 3/3; green on the retry). After the Google Analytics settings window's "OK" answered 200,
  `expect(analytics.notice(X.enabledNotice(X.plugins.googleAnalytics))).toBeAttached()`
  (`apps/ojs/playwright/tests/U20-search-engine-metadata-and-analytics.spec.js:785`) found no
  `.pkpNotification` "The plugin "Google Analytics Plugin" has been enabled." Not the "Error" window class
  above (the window opened and saved). Not diagnosed. **Watch condition**: a second sighting.
- **OMP U69 S6's new version's POST not answered in 30 s** (OMP, once, configurations run
  [47009035500](https://github.com/pkp/e2e/actions/runs/47009035500), 2026-12-03, PHP 8.2
  MariaDB, omp 2/3; green on the retry). `createNewVersion()`
  (`apps/omp/playwright/pages/PublicationPages.js:100`, from `U69-monograph-landing-page.spec.js:856`, S6
  "An older version beside the current one"): the "Create New Version" dialog and its "Publication Stage"
  showed, and no successful `POST …/publications/{id}/version` came within 30 s. Not diagnosed. **Watch
  condition**: a second sighting.
  **Diagnosed 2026-12-14**: the scenario build's deadlock of "OMP U41 S6's
  contributor list 'Order' button not found" above, fixed there.
  Second sighting: configurations run [49117703258](https://github.com/pkp/e2e/actions/runs/49117703258)
  (2026-12-13, PHP 8.2 MariaDB, omp 1/3, green on the retry), `createNewVersion()`'s `waitForResponse`
  timed out at 30 s (`PublicationPages.js:105`, from `U69-monograph-landing-page.spec.js:865`). The run
  predates the 2026-12-14 fix, so it is not a sighting against that fix's watch condition (a 1213 on a
  contributor or version write after the fix), and the diagnosis above covers it.

- **OMP U49 S3's "Create New Version" answer not seen in 30 s** (OMP,
  PHP 8.2 MariaDB, configurations run
  [47457341977](https://github.com/pkp/e2e/actions/runs/47457341977),
  2026-12-05, omp 1/3; green on the retry). `confirmCreateVersion()`'s
  `page.waitForResponse` timed out at 30 s
  (`U49-publish-schedule-and-versions.spec.js:298`, from its line 702,
  "S3: unpublish takes the book down, clears the author notice, and an
  earlier version unpublishes alone"). Not diagnosed. **Watch
  condition**: a second sighting.
  **Diagnosed 2026-12-14**: the scenario build's deadlock of "OMP U41 S6's
  contributor list 'Order' button not found" above, fixed there.

- **OJS U76 S6 and S4: an Eidos page answering 500 while another worker saves a theme** (OJS; S6 seven
  first-attempt reds 2026-12-03, S4 three to 2026-12-04, all green on the retry; the CI tally of 2026-12-04).
  Diagnosed 2026-12-04 (housekeeping, slot s1; `.reports/flake-1204/u76-eidos/diagnosis.md` there). Three
  mechanisms: (1) an app fault, five of S6's reds and, under load, S4's: saving a journal's "Theme" tab (U76 S5,
  every Eidos seed) clears `cache/t_compile` for the whole install, which also holds Eidos's compiled Blade
  views, so an Eidos page drawn in that moment answers 500 with an empty body (worker log
  `FileNotFoundException … cache/t_compile/<hash>.blade.php` in the same second as the theme `POST`); U76's
  register carries it; (2) S6's comments link pressed before `api/v1/comments/public` answered; (3) S4's
  account menu pressed before the header's Vue app mounted, and reka's open-on-hover closing it on a late
  click. (2) and (3) fixed in the test and `EidosSite.openMenuTrigger()` (patterns.md "An Eidos page's
  interactive parts are raw markup until its script mounts them"); (1) left to the app, no workaround (a
  separate Blade compile folder for the test installs would hide it in every suite). **Watch condition**: a
  U76 first-attempt red whose worker log lacks the `t_compile` `FileNotFoundException`, or any red at both tries. The watch condition's "lacks the `t_compile` `FileNotFoundException`" reads "lacks a missing `t_compile` file (`FileNotFoundException`, `Failed opening required` or, from 2026-12-22, `View [<hash>] not found`)" from 2026-12-11. Tripped once (upstream session, 2026-12-08: two S4 reds in the configurations run [48047904193](https://github.com/pkp/e2e/actions/runs/48047904193) with no missing `t_compile` file, the article's "Download" list without "JATS XML"), a diagnosis owed to the housekeeping session. The last three sightings since the fixes: S6 (PHP 8.2 PostgreSQL, ojs 2/3; the article tabs not found, `…/article/view/247` 500 with the `t_compile` `FileNotFoundException` at 20:08:12, server-8001.log) and S13 (PHP 8.2 PostgreSQL, ojs 3/3; `h1.article-title` not found, `…/article/view/232` 500 with the `t_compile` `FileNotFoundException` at 20:06:50, server-8001.log), both in the configurations run [49632028452](https://github.com/pkp/e2e/actions/runs/49632028452) (2026-12-15, green on the retry); S13 once in [49797636560](https://github.com/pkp-e2e-bot/e2e/actions/runs/49797636560) (2026-12-16, ui-library#1094's review at the head, ojs 3/3, green on the retry; `h1.article-title` not found, `…/article/view/232` 500 with the `t_compile` `FileNotFoundException` at 12:52:35, server-8003.log), so (1) each. Tripped again 2026-12-17: S4 in [50063959204](https://github.com/pkp-e2e-bot/e2e/actions/runs/50063959204) (pkp-lib#14052's review at the heads, a Crossref-plugin-only change; ojs 1/3, green on the retry), "the authors on one line" (`U76-the-eidos-theme.spec.js:662`) with the two author items on two rows, and no missing `t_compile` file in the job's server logs: a layout read, neither (1) nor (3). **Diagnosed 2026-12-18** (housekeeping, slot s2, `.reports/flake-1218/u76-eidos/diagnosis.md` there): both S4 sightings without a missing `t_compile` file were the test's own race. The 2026-12-17 one read the authors' positions with a raw `evaluateAll` before Eidos's stylesheet applied (held sheet: 5/5 red, 0/5 with the fix), now through `EidosSite.tops()`, which waits for it (patterns.md parallel lesson 16 says a test reads no geometry itself); the 2026-12-08 "Download" list was the server-drawn list taken for the open one, already fixed by `ac465da4b` (2026-12-14; 4/4 red with the old method, 0/4 now). The five CI-tally flakes of 2026-12-17 (S6 ×4, S4, S13) are each (1). Unlevered, the U76 file at `--repeat-each 5` read 39/45 green, all six reds (1). Watch condition unchanged. Two more, each (1), in the configurations run [50995625785](https://github.com/pkp/e2e/actions/runs/50995625785) (2026-12-22, green on the retry): S6 (PHP 8.2 PostgreSQL, ojs 2/3; `…/article/view/275` 500 with the `t_compile` `FileNotFoundException` at 07:20:27, server-8003.log) and S4 (PHP 8.2 MySQL, ojs 2/3; `.article-tabs-popover-trigger` not found, `…/article/view/271` 500 with `InvalidArgumentException: View [64d15013…] not found` at 07:15:30, server-8003.log, while S5 ran beside it). One more, (1), the same day in [51068221644](https://github.com/pkp-e2e-bot/e2e/actions/runs/51068221644) (pkp/pkp-lib#14083's review at the heads, translation files only, ojs 2/3, green on the retry): S6, the "Comments" tab not found, `…/article/view/273` 500 with the `t_compile` `FileNotFoundException` at 13:44:41, server-8002.log.

- **OMP U29 S3's "Saved" not shown after the Setup tab's save** (OMP, once, configurations run
  [48816922969](https://github.com/pkp/e2e/actions/runs/48816922969), 2026-12-11, PHP 8.2 MySQL, omp 2/3;
  green on the retry). `SetupForm.save()` (`shared/playwright/pages/ReviewSettingsPages.js:219`, from
  `U29-review-setup-and-review-forms.spec.js:446`, S3 "unsaved edits survive a tab switch, not a reload",
  the control's save) waited for the footer's "Saved" past its own 30 s until the test's 180 s timeout.
  The worker log (`server-8100.log`) has the save's `POST …/api/v1/contexts/80` answered 200 within a
  second (16:49:36) and no further request from the page for three minutes, and the error context's page
  snapshot timed out (3 s): the page stopped answering, not the server. Not the U29 S4 class above. Not
  diagnosed. **Watch condition**: a second sighting.

- **OJS U46 S1's remote galley menu without "Change File"** (OJS, once,
  pkp-e2e push run
  [49280813319](https://github.com/pkp/e2e/actions/runs/49280813319),
  `main` `e98b6f60`, 2026-12-14, ojs 1/3; green on the retry). After the
  wizard's "Cancel" with the "Remote" galley listed,
  `galleys.menuOffers('Remote')` read `['Edit', 'Delete']` where
  `['Edit', 'Change File', 'Delete']` was expected
  (`U46-galleys.spec.js:273`, "S1: build a galley and its file"). Not
  diagnosed; the run's change (U45 only) touches no galley code.
  **Watch condition**: a second sighting.

- **OJS U04 S9's "Send Review To ORCID" dialog not shown in 10 s** (OJS, once, configurations run
  [50995625785](https://github.com/pkp/e2e/actions/runs/50995625785), 2026-12-22, PHP 8.2 MySQL, ojs 3/3;
  green on the retry). After the click on the reviewer row's menu item, no dialog "Send this review to the
  reviewer's ORCID?" (`U04-orcid-integration.spec.js:714`), and the page snapshot shows the Workflow page
  without it. Not diagnosed. **Watch condition**: a second sighting; then read whether the row's menu was
  redrawn under the click.

## Companion branches — pkp-e2e branches waiting on app PRs

One row per branch prepared for a developer's open OJS, OMP or OPS pull
request (MAINTENANCE "A developer's PR fails the suite"), named exactly
like the developer's branch. State: `investigating` (reproducing, no
verdict yet) · `ready` (pushed, green at the PR ref, developer told) ·
`merged` (only while the sync line is written; then the row is deleted).

| App PR | Branch | State | Since | Note (one line) |
|--------|--------|-------|-------|-----------------|
| pkp/jatsTemplate#133 + pkp/ojs#6291 (`main`, branch `i14019-main`), with the 3.5 set jatsTemplate#132 + ojs#6275 (branch `i14019-350`) (issue pkp/pkp-lib#14019, an HTML galley's JATS body as one paragraph with the tags as text) | `i14019-main` | ready | 2026-12-17 | PR review asked in the thread, round 3 (VM s0; rounds 1 and 2 s2, s0). Heads jatsTemplate `2079fa45c6` / ojs `11e6210fbd` (`main`), `acdeb6072f` / `459a49e4d8` (3.5) (ewhanson). Nothing outstanding (items 1 to 5 fixed). Review file `docs/reports/pr-review/2026-12-17-jatsTemplate-133.md`. CI at the heads 50169543019 (`main`, 3/3), 50169634085 (3.5, 3/3). Companion `18f254160`: U48 A7 retired, Rule 2a, Rule 23, scenarios 1 and 10 unmarked, note j, d40, the guard Planned (Rule 2a), PROGRESS 15🐞; spec only (the test file's header note); CI 50170352871 3/3. No 3.5 companion (`lines/stable-3_5_0` has no U48). **At the merge**: plugin PRs before the pointer bumps; `git range-diff` against the heads; rebase the companion onto `main`, CI, fast-forward; walk.js (steps and nb) on `main` and 3.5 at the merged tips, then delete `docs/issues/U48-A7-jats-body-html-markup-as-text.md` with `checks/issues/jats-body-html-markup-as-text/` and close pkp-e2e#564 naming both merges (its `assignments.md` row too), update the pkp-lib-triage row #14019; write the Planned Rule 2a guard; advance the baselines; delete the review file, this row and the remote branch. |
| pkp/pkp-lib#14056 + pkp/ojs#6290 (`main`, branch `i14055-main`; OMP and OPS by their next pointer update) (issue pkp/pkp-lib#14055, a category with no name in the reader's language heads every category list on MySQL and MariaDB) | `i14055-main` | ready | 2026-12-17 | PR review asked in the thread, round 1 (VM s3). Heads `ae728e233a`, `b4ac8e3198` (taslangraham). Nothing outstanding. Review file `docs/reports/pr-review/2026-12-17-pkp-lib-14055.md`. CI at the heads 50108131197 (pgsql 9/9 green), 50108167107 (MySQL) and 50108205223 (MariaDB) red only in OJS U50 S5 (C-U50-1), U16 S7 green (C-U16-1 fixed at the head). Companion `7c873125`: U16 A26 retired, Rule 2 (unnamed categories last on every database, in the order they were made), note i, S7 (OJS, OPS) gains "Topology" (English only, made before "Mathematics") and reads both in that order in French; CI 50110451607 (pgsql, OJS and OPS 6/6 green), 50110491142 (MySQL, only U50 S5). **At the merge**: `git range-diff` against these heads; rebase the companion onto `main`, CI, fast-forward; walk.js on the `mysql` line at `main` (steps and nb), then delete `docs/issues/U16-A26-category-without-translation-listed-first-mysql.md` with `checks/issues/category-without-translation-listed-first-mysql/` and close pkp-e2e#1098 naming pkp-lib#14056 and ojs#6290 ("A report's life"; its `assignments.md` row too); the companion's OPS U16 S7 needs the fix in OPS's `lib/pkp` (at the base PostgreSQL gives the two unnamed categories no set order), so fast-forward only once OPS's pointer carries #14056's merge, or run OPS U16 S7 at OPS's tip first; delete ci-triage C-U16-1 once the configurations run shows U16 S7 green on OJS and OPS; delete the review file, this row and the remote branch. |
| pkp/ui-library#991 + pkp/pkp-lib#13374 + pkp/ojs#5852 (`main`; issue pkp/pkp-lib#9355, the rich-text toolbar as one Tab stop and, since round 4, the editors named after their labels; OMP and OPS PRs not opened yet, review item 3) | `i9355` | ready | 2026-12-15 | PR review asked in the thread, round 4 (VM s2). Heads `fa41b29343`, `870a625d05`, `7ba7e1dadf` (jardakotesovec), still on the round-1 bases. Two items outstanding (3, 5; both low) and question 9 (the iframe's title "Rich Text Area"). Carries U40 (the always-shown "Formatting" button) and U77 "The rich-text editor" (verified; round 4 adds Rule 7's names and the label's click, note q, S1 and S9 assertions). CI 49538467766 (companion, 9/9 green; OMP and OPS pinned to `a97675df4` / `ee7b1ef39e`: OMP and OPS `main` since pkp-lib#13870's npm workspace fail `npm ci` with #991's older ui-library until #991 is rebased onto `3319602b88`). At the merge: rebase `i9355` onto `main`, run CI at the merged app heads, push to `main`, delete the branch; U34's decision letter then points to U77 Rule 19 and A8 ("Insert Content" puts a value in as plain text, and a placeholder typed by hand turns into its value at the closing "}", the cursor jumping to the start; `.reports/U77/cc-K3.md` K3-2, K3-3, slot s1). |
| pkp/ui-library#1086 (`main`) + #1087 (into `ore`) + #1088 (3.5) (issue pkp/pkp-lib#13808, assigned sub-editors get no publishing controls) | `i13808` | ready | 2026-12-10 | PR review asked in the thread, round 1 (VM s1). Heads `ba29aafc63`, `cff25132b6`, `6f0d6baee9` (jardakotesovec); no app PR. One item outstanding (1, medium: an OJS editor without the edit permission is offered a publish button that fails), question 2 (assistants, U49 A19). Review file `docs/reports/pr-review/2026-12-10-pkp-lib-13808.md`. Companion `548ebba2b`: U24 Rules 9, 17, notes j, l, S10 (OPS), S13 (OJS, OMP) and the same in `lines/ore`; CI 48624852949 (`main`, 9/9 green), 48625057617 (`ore`, 3/3 green); 3.5 needs none (its suite has no such test). **2026-12-22, new heads by the maintainer's decision of 2026-12-21 (assistants never, editors only with the edit permission; page and server): `3681ecfe`, `b3d6a593`, `59ed7e70`, plus pkp/pkp-lib#14102, #14103, #14104; the dead-end stage button is now hidden too. The companion covers only part: also red are U24 S12 (OJS, OMP), U25 S10 (OJS), U33 S1, S3 (OJS, OMP), S8 (OPS), U34 S9 (OPS), U49 S8 (OJS, OMP), and on `ore` U24 S12, U25 S10, U33 S1, S3, U49 S8 (runs 50926843928, 50926914745; 3.5 green 50925985452).** **At the merge**: `git range-diff` against these heads (item 1's fix re-runs walk.js MODE nb and guest, and `issue-form-3_5.js` on 3.5); rebase the companion onto `main`, CI, fast-forward; U49 A2 retired (or narrowed to the journal case if item 1 merges unanswered) with pkp-e2e#1209 and its walk, U49's Planned guard written; delete the review file, this row and the remote branch. |
| pkp/crossref-ojs#117 + pkp/crossref-ops#74 + pkp/ojs#5977 + pkp/ops#1481 (`main`; #118, #75, #5978, #1482 on `stable-3_5_0`; issue pkp/pkp-lib#13591, U45 A18 / pkp-e2e#210, a DOI deposit that gets no answer from Crossref or DataCite stays "Submitted") | `pkp-lib-13591-main` | ready | 2026-11-05 | PR review asked in the thread. Heads `8a2335c21b`, `3535d54844`, `49f80fec9a`, `85500f3837` (3.5: `19a762a154`, `dc7447efcc`, `8928179c53`, `45f6e59ce1`), MarkusMachel. Walked base vs head on fresh datasets, main, 3.5 and `ore` (diffs applied): base "Submitted" (also with no failed job for a transfer error without a response, `cURL error 5`), head "Error" with "View Error" and the cURL message, "Has Error" lists it, the undeposited control unchanged. CI: OPS green; OJS reds all from the PR head lagging the tip (its `lib/pkp` and OJS `e421a8840c`), pkp/ojs merge-commit check 42055632645 green; the PRs' PHP test jobs still queued. Merge step: plugin PRs before the app pointer bumps; then U45 A18 retires (q53), pkp-e2e#210 closes once the fix shows on `main`; `ore` needs the DataCite port and a crossref pointer bump. 2026-11-06 (daily session): crossref-ojs#117 merged as `6d1e9c3641`, crossref-ops#74 as `133e1d47d2`, ojs#5977 as `2db1d0b008` (its diff = the reviewed head `49f80fec9a`'s by patch-id; OJS `main` points crossref at `8a2335c21b`), crossref-ojs#118 `13ed423c45`, crossref-ops#75 `5dd2881274`, ojs#5978 `62e09f86cb` (diff = `8928179c53`'s; OJS 3.5 points crossref at `19a762a154`), all 2026-11-05 18:02; ops#1481 and ops#1482 (the OPS pointer bumps) still open, so the companion waits. 2026-11-06: pkp-e2e#210 closed at the plugin merges; ops#1481 closed unmerged for pkp/ops#1494 (open, the OPS `main` crossref bump), #1482 still open, so the companion waits on #1494 (upstream-sync Leads). 2026-11-09 round 2 (kaitlinnewson): crossref-ojs#120 `14e6c5f16f`, crossref-ops#77 `937286a8ac`, ojs#6047 `acc4948fa2` (DOAJ), ops#1494 `cbfe5ed95e` (`main`); crossref-ojs#119, crossref-ops#76, ojs#6046, ops#1493 (3.4); ojs#6045 (`ore`); zenodo#13 already merged. Walked base vs head on fresh datasets, `main`, 3.4 and `ore`: OPS deposit, DOAJ ("Failed", listed under "Error"), the reference task (completes instead of an uncaught exception) and 3.4 Crossref/DataCite all fixed at the heads; the status lookup has no reachable route (500 at base and head). Merge step: plugin PRs before the pointer bumps; then U45 A18 retires once OPS `main` points past #74 (#1494), U63 OJS9 once #6047 merges (pkp-e2e#277 closes then). CI 42627169056 (merge commits) 6/6 green. 2026-11-20 (daily session, VM s1): OPS `main` points crossref at `0bcf460` (pkp/ops#1518, the #13807 merge), which carries #74, so U45 A18 retired on `main` from today's walks at both tips; the companion's U45 half (Rule 33, q53) is superseded by `main`'s fold (its rebase takes `main`'s U45), and it now waits on its U63 half alone: ojs#6047 (OJS9), crossref-ojs#120 and crossref-ops#77 still open. 2026-11-25 round 3: none merged; bozana approved the plugin PRs and #6045/#6046; crossref-ojs#120 gained `ba793a5668` (credentials out of the lookup URL), walked; every app pointer PR stale (would roll its pointer back: re-point after the plugin merges), ops#1482 obsolete (OPS 3.5 already past #75); companion rebased (U45 from `main`, U63 footnote `z1`). |
| pkp/ojs#5867 (`main`; issue pkp/pkp-lib#9170, every translation of titles, subjects and descriptions in the DataCite file, with `xml:lang`) | `f9170` | ready | 2026-12-21 | PR review asked in the thread; round 2 (VM s1; round 1 2026-11-03, s0). Head `6ac605f11b` (ajnyga `f9170`, one commit on OJS `main` `66a863333d`, one "Submodule update" behind the tip `33063d7523`), with a two-locale issue test in `DataciteXmlFilterTest.php` (2/2). Walked with `checks/sync/pkp-lib-9170/xml-lang.php` (PKP's dataset `a0dabffc`, kernel-4 from a local copy; `lib/pkp` at `main`'s `5e06408cbf`), base `33063d7523` vs head: round 1's items 2 (alternative title's language) and 3 (TOC language) fixed; item 1 fixed but for an abstract holding only `<p>&nbsp;</p>` (sent as U+00A0: `trim()` keeps it; fix tried, `fix-ojs.diff`, all eight records valid). Review file `docs/reports/pr-review/2026-11-03-ojs-5867.md` (item 1, low). CI at the head from `main` `95e0aa0a8` [50795302451](https://github.com/pkp-e2e-bot/e2e/actions/runs/50795302451): OJS 2/3 green, 3/3 red on U48 S11 alone, `main`'s own until `cf344be38` fast-forwarded the pkp-lib#13924 companion (the same red in nightly 50784293692 and push 50791553602). U48 S11 green solo on the VM at the head with `main` `cf344be38`. The PR's own check [50682955059](https://github.com/pkp/ojs/actions/runs/50682955059) ran on the round-1 companion, 1680 behind `main`: its reds are the companion's age. Asked again 2026-12-22 (VM s2): attempt 3 re-ran job 1/3 alone, green on the rebuilt companion (attempt 1: 29 failed); the red 2/3 and 3/3 it shows are attempt 1's of 2026-12-20, carried over, U45 S12 and S16 among attempt 1's reds on the "Registration" select's "None" before any export. Left: "Re-run failed jobs" by the team. Companion rebuilt on `cf344be38` as `685f1a420` (U45 Rule 29c, note q59; lint zero; no test edits). Security: none routed. **At the merge**: `git range-diff` against `6ac605f11b`; rerun `xml-lang.php` at the merged tip on a fresh dataset; delete the pr-review report (if item 1 is still open and unanswered, take it to sync loop step 5); rebase, CI, fast-forward; delete this row and the remote branch. |
| pkp/ojs#5715 + pkp/pkp-lib#13119 + pkp/crossref-ojs#112, pkp/omp#2422, pkp/ops#1363 (pointer bumps) (`main`; issue pkp/pkp-lib#13062, DataCite peer-review DOIs) | `i13062-main` | ready | 2026-10-28 | PR review asked by @jarda.kotesovec. Round 3 (2026-10-28) at ojs `71b20e76b8`, pkp-lib `b9bc59e211`, crossref unchanged: findings 1, 4, 5 fixed (round 2), 2 closed as intended (team ruling), 3 open only for non-English-primary journals and Crossref's empty title (English fallback in `getReviewTitle()` tried, fixes both); omp#2422 and ops#1363 still pin round 1's `6fe60a84ef`. CI 40774841013 at the round-3 heads 9/9 green. Round 1: Heads: ojs `2909063166` on the tip `7705b2aeb8`, pkp-lib `6fe60a84ef` on `2a55911889` (carries `631be03740`, pkp/pkp-lib#13636, reviewed the same day in its own PR review), crossref `84e1cde` on `7908654951`. Report `docs/reports/pr-review/2026-10-28-pkp-lib-13062.md` (medium, small; five findings in the new DataCite path: test mode never sends reviews, a versioned work's older review relates to the current version, a non-English title crashes the review job, `&amp;` in the registered URL, "Updated" date inverted); fix tried (`checks/sync/pkp-lib-13119/fix-ojs.diff`, `fix-pkp-lib.diff`), reads fixed. Nothing that worked before broke; security: nothing found. Companion: U45 S16 and Rule 35 list "Peer Review" among DataCite's kinds (S16 red on pkp-e2e `main` once #5715 merges, so fast-forward at the merge). CI 40713715024 (OMP, OPS green) and 40720212248 (OJS green, after a rebase on `main` for U52's disk-order fix): 9/9 at the PR refs. The merge session: merge crossref-ojs#112 before ojs#5715 and repoint the OJS crossref pointer if it is squashed; range-diff each head; rebase, CI, fast-forward. |
| pkp/ojs#6262 + pkp/ops#1591 + pkp/omp#2673 + pkp/pkp-lib#14049 + pkp/crossref-ojs#130 + pkp/crossref-ops#87 + pkp/medra#75 (`main`), with the 3.5 set pkp/pkp-lib#14040, crossref-ojs#129, crossref-ops#86, medra#74, ojs#6261, ops#1590, omp#2664 and the 3.4 set pkp/pkp-lib#14048, crossref-ojs#131, crossref-ops#88, medra#79, ojs#6279, ops#1599, omp#2672 (issue pkp/pkp-lib#14039, DOI export and deposit ignore schema validation errors) | `14039` | ready | 2026-12-17 | PR review asked in the thread, round 3 (VM s3; round 1 VM s2, round 2 the merged dialog part). Heads in the review file `docs/reports/pr-review/2026-12-16-pkp-lib-14039.md` (bozana). Nothing outstanding. CI at the heads: 3.5 50144174042 9/9 green; `main` 50144116531 8/9, red only OJS U30 S3 (pkp-lib#14044's outdated test, its companion merged as `ccb0fc022` after), OJS re-run from that `main` 50150345797 3/3 green. 3.4 has no suite (driven: link-walk.js, run.js). Companion `a7a619c36` (on `22f387e65`, a merge of `main`, since the branch cannot be force-pushed): U45 Rules 24, 29 (the "Download Invalid XML" link), 33, OJS15 retired (ojs#6262's commit for pkp-lib#12509), OJS16, q59 (round 1's, renumbered from q57), q60, PROGRESS 32🐞; spec only. No 3.5 or 3.4 companion (`lines/stable-3_5_0` has no U45; 3.4 has no line folder). **At the merge**: `git range-diff` against the heads; bring the companion onto `main` (rebase, or merge `main` again) and fast-forward; close pkp-e2e#1218 naming the 3.5 merge, update the pkp-lib-triage rows #13415 and #10316, delete its report; advance the baselines; delete the review file, this row, the `14039-ore` row once both are merged, and the remote branch. |
| pkp/ojs#6263 + pkp/pkp-lib#14050 (into `ore`; crossref-ojs `e4920c3..b7b6361`; issue pkp/pkp-lib#14039) | `14039-ore` | ready | 2026-12-17 | PR review asked in the thread, round 3 (VM s3), with `main`'s, 3.5's and 3.4's sets (row `14039`). Heads `cbba2c8923`, `d33e33d48a` (bozana). Nothing outstanding. CI 50144240786 (`--line ore`) 2/3, red only OJS U30 S3 (pkp-lib#14044, ui-library#1101 in `ore`'s pointer; companion merged as `ccb0fc022`), re-run from that `main` 50150422523 3/3 green. Companion `8bdd9f54b` (on `58b75c9fc`, a merge of `main`): `lines/ore` U45 Rules 29 and 33, the "Download Invalid XML" link, q50, q51; spec only. **At the merge**: `git range-diff` against the heads; bring the companion onto `main` and fast-forward; advance the `ore` baselines (ojs, lib/pkp, crossref-ojs); delete this row and the remote branch. |
| pkp/pkp-lib#14094 + pkp/googleScholar#45 + pkp/ojs#6309 (`main`; OMP and OPS by their next pointer update) (issue pkp/pkp-lib#13995, the public JATS XML address in the sitemap and as `citation_xml_url`) | `13995` | ready | 2026-12-21 | PR review asked in the thread, round 1 (VM s1). Heads `f5bf224b13`, `02edef6513`, `ae3804faa9` (bozana). Nothing outstanding. Review file `docs/reports/pr-review/2026-12-21-pkp-lib-13995.md`. CI at the heads 50854993177 9/9 green. Companion `2708a6aa1`: U20 sitemap and Google Scholar rows, notes e, h, q30; U48 Rule 10, note e, d40, S4 (the tag and the sitemap entry, gone after unticking); CI 50859294459 3/3 green. **At the merge**: pkp-lib, then ojs; `git range-diff` against the heads; rebase the companion onto `main`, CI, fast-forward; advance the baselines; delete the review file, this row and the remote branch. |
| pkp/ojs#6310 + pkp/pkp-lib#14095 (into `ore`; googleScholar `f92570ef41..02edef6513`; issue pkp/pkp-lib#13995) | `13995-ore` | ready | 2026-12-21 | PR review asked in the thread, round 1 (VM s1), with `main`'s set (row `13995`). Heads `104e9cbfac`, `80f9558a0b` (bozana). Nothing outstanding. CI 50854998280 (`--line ore`) 3/3 green. Companion `87ae297ad`: `lines/ore` U20 and U48, the `main` companion's edits; CI 50859473325 3/3 green. **At the merge**: `git range-diff` against the heads; bring the companion onto `main` and fast-forward; advance the `ore` baselines (ojs, lib/pkp, googleScholar); delete this row and the remote branch. |
