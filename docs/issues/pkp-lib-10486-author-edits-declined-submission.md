# The author of a declined submission can still change its title and contributors, and delete a preprint's galleys

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OPS; OJS, OMP (if authors may edit metadata)
  - 3.5: OPS; OJS, OMP (if authors may edit metadata)
  - 3.4: OPS; OJS, OMP (if authors may edit metadata) (code)
  - 3.3: none (code; fixed in 3.3.0-23)
- **Introduced** `pkp/pkp-lib#4753` for `pkp/pkp-lib#3758` · [8484a16aff](https://github.com/pkp/pkp-lib/commit/8484a16affc13b7d0d0830c73522d53f31c542d4) · 2018-10-30 · Dimitris Efstathiou (defstat)
- **Upstream** pkp/pkp-lib#10486 (open), this report's origin; fix in PR pkp/pkp-lib#13159, not yet in main, which stops the metadata edits and the galley deletion but conflicts with today's main; pkp/pkp-lib#13158 (open) does both on 3.5; pkp/pkp-lib#13157 (open) stops the metadata edits on 3.4, and the galley deletion with pkp/ops#1369 (open), with pkp/omp#2429 (open) for a book's chapters; pkp/pkp-lib#10693 (open) is the first attempt for 3.3, where pkp/pkp-lib#12638 was merged instead
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#10486`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

On a preprint server, the author of a declined preprint can go on
changing it as if it were still being considered. They can save a new
title and abstract, remove the contributors, and delete the galley with
its file.

The moderators then find a declined preprint that no longer shows what
they declined, and a deleted galley file cannot be brought back. No
email tells them. To prevent it, a manager has to take the edit
permission away from each author by hand.

Preprint servers meet this with their default settings. A journal or
press meets it only after permitting its authors to edit metadata, and
there the author cannot touch the galleys.

## Impact

- **Lost**: the record of what was declined: its title and abstract, who
  its contributors were, and on a preprint server the submitted file.
  The Activity Log names a deleted file and says "Submission metadata
  updated", but not what changed, and a removed contributor leaves no
  line there.
- **Who**: moderators and managers who go back to a declined preprint.
  On a journal or press, only where authors hold the same permission:
  "Permit submission metadata edit." on the Author role, which sets the
  "Permissions" box of every author's assignment, existing ones
  included, or that box ticked for one author.
- **Way round**: a manager can untick "Permissions" in the author's
  "Edit Assignment" window after each decline, which makes the pages
  read-only for the author.

Medium: declined work can be emptied without anyone being told, but only
by its own author, nothing published is touched, and a manager can
prevent it for each submission.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, OPS. Preprint 4, "Genetic
  transformation of forest trees", is already declined in it; its author
  is `ddiouf`.

Steps:

1. Sign in as `ddiouf` and open preprint 4 from "My Submissions"
   (`/index.php/publicknowledge/en/dashboard/mySubmissions?workflowSubmissionId=4`).
   Under its title it reads "Declined".
2. On "Title & Abstract", type " ulc1" at the end of the title and press
   "Save".
3. In the side menu press "Contributors". In the "Diaga Diouf" row press
   "Delete", then "Delete Contributor".
4. In the side menu press "Galleys". In the "PDF" row open "More
   Actions", press "Delete", then "OK".
5. Sign out, sign in as the moderator `dbuskins` and open preprint 4
   (`/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=4`).
   Look at its title, "Contributors", "Galleys" and "Activity Log".

On OJS and OMP, first sign in as `rvaca`, open Settings › Users & Roles ›
"Roles", and in the "Author" row's "Edit" tick "Permit submission
metadata edit." and press "OK". Then:

- OJS: take steps 1 to 3 as `vwilliamson` on submission 18,
  "Self-Organization in Multi-Level Institutions in Networked
  Environments", already declined.
- OMP: no submission is declined in the dataset, so as `dbarnes` open
  submission 3, "The Political Economy of Workplace Injury in Canada",
  and record "Decline Submission". Then take steps 1 to 3 as
  `bbarnetson`.

**Expected**: the declined preprint is read-only for its author, as a
posted one is. "Save" is disabled on "Title & Abstract", "Contributors"
has no "Add Contributor", "Edit" or "Delete", and the galley's "More
Actions" offers only "View".

**Observed**: every change is accepted. "Save" answers "Saved". The
contributor is removed after this question:

```
Are you sure you want to remove Diaga Diouf as a contributor? This action can not be undone.
```

"Contributors" then reads "No items found." and "Galleys" reads "No
Items". "Add Contributor" and "Add galley" are offered too, and "Save"
is enabled on "Metadata".

The moderator sees the title "Genetic transformation of forest trees
ulc1", still marked "Declined", with no contributors and no galleys. The
Activity Log has two new lines, both from Diaga Diouf:

```
A file "Genetic transformation of forest trees.pdf" was deleted for submission 4 by ddiouf.
Submission metadata updated
```

## Cause

`lib/pkp/classes/submission/Repository.php` `canEditPublication()`
decides whether a user may change a version, and it never looks at
whether the submission was declined. It locks an author out only when
the version itself is published or scheduled. After that, any assignment
with `canChangeMetadata` is enough. Declining a submission changes the
submission's status to `STATUS_DECLINED` and leaves both the version and
the author's assignment as they were, so the answer stays "yes".

The rule has been this way since authors were first allowed to edit
after submitting. `pkp/pkp-lib#3758` replaced "only editors and
assistants may edit a submitted item" with "anyone whose assignment
permits it", without an exception for a declined submission.

OPS meets it by default because its `registry/userGroups.xml` gives the
Author role `permitMetadataEdit="true"`, which each author's assignment
takes over as `canChangeMetadata`. OJS and OMP leave it off.

Every page and request that asks this method therefore lets the author
through (all read in the code; the pages also walked):

- the author's workflow pages, through `canCurrentUserChangeMetadata` on
  the version, and `PKPAuthorDashboardHandler`;
- the requests that change a version, its contributors, references and
  funders, through `PublicationCanBeEditedPolicy` and the checks in
  `PKPSubmissionController`;
- a contributor's ORCID requests, through `OrcidController`;
- galleys and their files, through OPS's
  `PreprintGalleyGridHandler::canEdit()` and the repository's
  `canEditRepresentations()`;
- a book's chapters, through OMP's `ChapterGridHandler`.

## Proposed fix

Add the missing check to `canEditPublication()`, beside the one for
published versions. Pages and requests then both follow, with no change
in any caller.

This is the check in `pkp/pkp-lib#13159`. That change does not apply to
today's `main` as it stands, because the method was rewritten on
2026-09-01 and no longer loads the submission. The diff below is the
same check written for today's method
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/author-edits-declined-submission/fix.diff)):

```diff
+        $userIsOnlyAuthor = !$assignments->contains(fn (StageAssignment $sa) => $sa->userGroup && $sa->userGroup->roleId != Role::ROLE_ID_AUTHOR);
+
         // Don't allow authors to change metadata of published publications
-        if ($lockedPublication && !$assignments->contains(fn (StageAssignment $sa) => $sa->userGroup && $sa->userGroup->roleId != Role::ROLE_ID_AUTHOR)) {
+        if ($lockedPublication && $userIsOnlyAuthor) {
             return false;
         }
 
-        if ($assignments->contains(fn ($sa) => $sa->canChangeMetadata)) {
-            return true;
+        if (!$assignments->contains(fn ($sa) => $sa->canChangeMetadata)) {
+            return false;
         }
-        // Else deny access
-        return false;
+
+        // Don't allow authors to change a submission that has been declined
+        return !$userIsOnlyAuthor || $this->get($submissionId)?->getData('status') != Submission::STATUS_DECLINED;
```

The check needs the submission's status, so it loads the submission
again. It stands last, so that only an author who could otherwise edit
pays for it: one more lookup for each unpublished version in that
author's submission list.

Tried on `main` on OPS, OJS and OMP: the steps show the Expected result,
and the editor finds the submission as it was declined. Three
neighbouring cases still save, as they do without the fix: the author of
a submission still in the workflow, the editor of the declined one, and
its author after "Revert Decline".

Like the lock on published versions, the new check binds only a user
whose every assignment on the submission is as an author; a manager
passes before either. The rule merged on 3.3, and the one in
`pkp/pkp-lib#13157` for 3.4, looks at every role the user has in the
journal instead, so a moderator who wrote the declined submission can
still edit it there and could not with this fix: which rule the branches
should share is the team's choice.

**Alternatives**

- Untick the permission on the author's assignment when the submission
  is declined. "Revert Decline" would have to restore it, and an
  editor's own choice on that assignment would be lost.
- Check the status in each handler. The method has callers in pkp-lib,
  OJS, OMP and OPS, and the next one would miss it.

**What goes with it**

- Data: nothing to repair. Contributors and files already removed cannot
  be restored.
- 3.5: `pkp/pkp-lib#13158` puts the same check in the same method, so it
  covers the metadata and the galleys. It applies to today's branch; it
  was not tried there.
- 3.4: the method is written differently there. `pkp/pkp-lib#13157`
  makes it take the submission instead of its id, and `pkp/ops#1369`
  (galleys) and `pkp/omp#2429` (chapters) change the apps' calls, so the
  three go in together. Today's 3.4 has one more caller, added after
  these were opened: `canEditRepresentations()` still passes the id and
  would fail with a type error. `pkp/pkp-lib#13157` needs a rebase that
  changes that call too.
- Test: a database-backed test of `canEditPublication()` for an author's
  assignment on a declined, a queued and a published submission. None
  covers the method today; lib/pkp's `UserUserGroupTest`, on
  `DatabaseTestCase`, shows the pattern.

Small, counting that test: it needs a few rows in the database and the
request's context, and has a test to copy from.

## Evidence

- Kept script: `shared/playwright/checks/issues/author-edits-declined-submission/walk.js`
  (helpers in `lib.js`), on a freshly loaded default dataset:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <ops|ojs|omp> shared/playwright/checks/issues/author-edits-declined-submission/walk.js`.
  With `PKP_E2E_LINE=stable-3_5_0` in front it walks 3.5. `MODE=nb` walks
  the neighbouring cases and `MODE=way` (OPS) the way round.
- Fix trial: `node bin/try-fix.js apply shared/playwright/checks/issues/author-edits-declined-submission/fix.diff <app>`,
  the script in its default mode and with `MODE=nb`, then `revert` and
  `MODE=nb` again.
- Walked on `main` and 3.5 on all three apps, on PHP 8.3 and PostgreSQL.
  Nothing in the cause depends on the database; MySQL not checked. No
  request failed on the server.
- "No email": the test mailbox held no message to `dbuskins` from the
  OPS walk, and the Activity Log lists none.
- In the way round, a manager (`rvaca`) unticks "Permissions": a
  moderator's "OK" in that window saves nothing (spec U35
  [A1](https://github.com/pkp/e2e/blob/main/docs/specs/U35-stage-participants.md#a1)).
- Tips, `main`: ojs `a148707ff7`, omp `60341b482`, ops `a2828b7816`,
  lib/pkp `5b605986df`. 3.5: ojs `b5ffc64600`, omp `380ac8326`, ops
  `c85fa48fe3`, lib/pkp `9d0bd86381`. 3.4: ojs `38dbdf9abd`, omp
  `de71279ab`, ops `3ca6a8edee`, lib/pkp `c0bff44f51`. 3.3: ojs
  `53743f1254`, omp `d998c0f26`, ops `000e79e230`, lib/pkp `1b0700cb7f`.
- 3.5 code: `canEditPublication()` never reads the submission's declined
  status.
- 3.4 code: `canEditPublication()` never reads the declined status; the
  author dashboard, `PublicationCanBeEditedPolicy` and
  OPS's `PreprintGalleyGridHandler::canEdit()` rest on it. The Author
  role is permitted by default on OPS, not on OJS and OMP.
- 3.3 code: `PKPSubmissionService::canEditPublication()` refuses an
  author of a declined submission since lib/pkp `eb7120893f`, which each
  app's 3.3.0-23 tag carries.
- Introduced: `canEditPublication()` goes back through lib/pkp
  `1f48f6e414` (moved, 2021), `81d9eb9247` (renamed, 2019) and
  `718ad72e59` (`canUserEditMetadata()`, 2019) to
  `getUserAllowEditMetadata()` in `8484a16aff`, merged 2019-05-21. OPS's
  Author role was permitted by ops `1cf208637a` (2019-11-17).
- Searched pkp/pkp-lib, ojs, omp, ops and ui-library on 2026-12-22 for
  the symptom, `canEditPublication` and `STATUS_DECLINED`: no second
  issue about this fault.
- Not driven: a changed abstract (the same form and "Save" as the title);
  "Add Contributor", "Add galley", and saves on "Metadata",
  "References" and "Funding" (their buttons are enabled for the author);
  OMP's chapters; the declined submission's author who is also an
  assigned editor or a moderator (read in the code).
