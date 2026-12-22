# Assistant still reads "Response submitted" after an editor marks the author's response to reviews complete

- **Severity** low
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS (OMP and OPS have no "Author Response" table)
  - 3.5: none (the author response is not in 3.5)
  - 3.4: none (code; the same)
  - 3.3: none (code; the same)
- **Introduced** `pkp/pkp-lib#13620` for `pkp/pkp-lib#13593` · [2f2c07fea7](https://github.com/pkp/pkp-lib/commit/2f2c07fea755814bf5cc869eeef3100cfcc4b742) · 2026-11-17 · Taslan A. Graham (taslangraham); visible on screen since `pkp/ui-library#1023` for `pkp/pkp-lib#13523` (with `pkp/pkp-lib#13524` and `pkp/pkp-lib#13525`) · [964319d1](https://github.com/pkp/ui-library/commit/964319d1ba8810056cb2069ad2dfb1887422f894) · 2026-12-09 · Blesilda Biazon (blesildaramirez)
- **Upstream** pkp/pkp-lib#14098 (open), this report's origin, also asking for an API permission that this fix leaves out ("What goes with it")
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14098`; spec U30 [A17](https://github.com/pkp/e2e/blob/main/docs/specs/U30-author-response-to-reviews.md#a17)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An editor marks an author's response to the reviews as complete. An
assistant assigned to the review stage, such as a Funding coordinator,
still reads "Response submitted on {date}" in the "Author Response"
table, where the editors read "Response completed by {name}". The window
that "View Response" opens gives the assistant no status at all.

The assistant reads the response as the editor last saved it, but not
that an editor changed the text or has dealt with the response. Nothing
is lost; an assistant who needs to know has to ask an editor.

## Impact

- **Lost**: nothing. The status is stored correctly and only shown wrong.
- **Who**: assistants assigned to the review stage of a journal
  submission, for every response marked complete. On a default install
  the Funding coordinator is the only assistant role with that stage.
- **Way round**: none on their own screens. The "Activity Log" records
  the completion, but assistants do not have it.

Low: a wrong label on a screen the assistant only reads, and no task of
theirs depends on it.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- Submission 13, "Hydrologic Connectivity in the Edwards Aquifer between
  San Marcos Springs and Barton Springs during 2009 Drought Conditions":
  Review, round 1, revisions requested, so its author can respond at
  once.
- The dataset has no Funding coordinator; step 1 makes one.

1. Sign in as `admin`. Administration › "Hosted Journals" › the journal's
   "Settings wizard" › "Users": Sarah Vogt (`svogt`) › "Edit User", tick
   "Funding coordinator", "OK". (This gives the role at once; the
   journal's own "Users & Roles" sends an invitation to accept first.)
2. Sign in as `lkumiega`. Open submission 13, "Review Round 1". On the
   "Author Response" card press "Submit Response", type a response, tick
   Lise Kumiega under "Authors", and press "Submit Response".
3. Sign in as `dbarnes`. Open submission 13, "Review Round 1". Under
   "Participants" press "Assign": role "Funding coordinator", "Search",
   Sarah Vogt, "OK".
4. In the "Author Response" table press "View Response", then "Modify
   Response" › "Modify Author Response". Add a sentence and press "Save
   Changes".
5. Back in the view press "Mark as Complete", then "Mark as Complete" in
   the question. Press "Cancel" to close the view.
6. Sign in as `svogt`. Open submission 13, "Review Round 1", and read the
   "Author Response" table.
7. Press "View Response".

**Expected**: the assistant sees the status the editors see, without
their buttons. The table reads "Response completed by Daniel Barnes" with
"Last modified by Daniel Barnes", and the view shows "Last modified by
Daniel Barnes" and "Completed on:" with the date and time.

**Observed**: at step 6 the table reads "Response submitted on
2026-12-22", with no "Last modified by". At step 7 the view shows the
edited text and the author's name under "Authors", with no "Last modified
by" and no date. (`pkp/pkp-lib#14098` says this view reads "Submitted
on"; it shows neither date.)

Control: after step 5 `dbarnes` reads "Response completed by Daniel
Barnes" and "Last modified by Daniel Barnes" in the table, and "Completed
on: 2026-12-22 02:56 AM" in the view.

## Cause

The server leaves the completion out of what it sends to an assistant.
`ReviewRoundAuthorResponseResource::toArray()`
(`lib/pkp/api/v1/reviews/resources/ReviewRoundAuthorResponseResource.php:42`)
adds `confirmationChangedByUser`, `lastModifiedByUser` and `dateReverted`
only when `canUserAccessAuthorResponses()` passes for
`ROLE_ID_SUB_EDITOR`, which also lets managers and administrators
through. `dateConfirmed` goes to those and to the assigned author. An
assistant on the same stage gets the response without any of the four
fields.

The table takes the missing date for "not complete":
`AuthorResponseRequestManagerCellStatus.vue` shows "Response completed
by" when `dateConfirmed` is set and "Response submitted on" otherwise.

The view has a check of its own. `useAuthorResponseForm.js` (`:122` and
`:164`) adds the box with the submitter's name and the date
(`AuthorResponseInfo.vue`) only when the user is an editor (`isEditor`).
Sending the fields would therefore correct the table and the "Last
modified by" lines, but not bring "Completed on:" to the view.

Reach, read in the code. The resource is used in three places:

- The submission's data (`maps/Schema.php`, `getPropertyReviewRounds()`),
  which feeds the table and the view.
- The answers of the author response endpoints
  (`PKPReviewController.php`).
- The open peer review record (`SubmissionPeerReviewResource.php:136`),
  which the article page and the JATS plugin read. It holds a response
  only once that is public and complete, and neither reader uses the
  fields in question, so nothing goes wrong there.

The line "An author response was submitted by {name}." in the round's
status box and on the dashboard is for editors only by design
(`canManageAuthorResponse()`), so assistants see no stale copy of it.

## Proposed fix

Send the fields to assistants assigned to the stage, and let the view
show them the status box without the editors' instruction:

```diff
--- a/lib/pkp/api/v1/reviews/resources/ReviewRoundAuthorResponseResource.php
-        $canAccessEditorialData = $loggedInUser && $reviewRound->canUserAccessAuthorResponses($loggedInUser, [Role::ROLE_ID_SUB_EDITOR], $context);
+        $canAccessEditorialData = $loggedInUser && $reviewRound->canUserAccessAuthorResponses($loggedInUser, [Role::ROLE_ID_SUB_EDITOR, Role::ROLE_ID_ASSISTANT], $context);
--- a/lib/ui-library/src/managers/ReviewRoundResponseManager/useAuthorResponseForm.js
+	// Assistants read the status that editors set, and cannot change it
+	const canViewStatus = computed(
+		() =>
+			isEditor.value ||
+			hasCurrentUserAtLeastOneAssignedRoleInStage(submission, stageId, [
+				pkp.const.ROLE_ID_ASSISTANT,
+			]),
+	);
…
-				componentProps: {authorResponse, inDisplayMode},
+				componentProps: {
+					authorResponse,
+					inDisplayMode,
+					canManage: isEditor.value,
+				},
…
-	if (reviewRound.authorResponse && isEditor.value) {
+	if (reviewRound.authorResponse && canViewStatus.value) {
…
-		if (isEditor.value) {
+		if (canViewStatus.value) {
```

`AuthorResponseInfo.vue` gets the `canManage` property, `false` by
default, and shows "Once you have read this response, press "Mark as
Complete"." only when it is set, because assistants have no such button.
The whole change is
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/assistant-completed-author-response-reads-submitted/fix.diff).

The role list is the place for the rule: `canUserAccessAuthorResponses()`
takes the roles from each caller and checks the assignment to the
round's stage, so the calls that guard the editors' actions stay as they
are. `canSeeAllReviewAssignments()` in `maps/Schema.php` already treats
assistants of the review stage like its editors in the same way.

What an assistant of the stage is sent in addition:

- `dateConfirmed`, and `dateReverted` from the same block, which nothing
  in ui-library reads.
- The user ID and full name of the editor who last changed the status and
  of the one who last modified the text (`getUserInfo()`), and nothing
  else about them. The "Participants" panel already names the assigned
  editors. A manager who is not assigned is not listed there, so that
  name can be new to the assistant; it is the name the table is meant to
  show.
- The same fields in the open peer review record, when the assistant
  opens the article page signed in. Signed-out readers get none of them,
  as today.

Tried on OJS `main`: the assistant reads the table and the view as
Expected. Their "…" menu still holds "View" alone, and "Request
Response", "Modify Response" and "Mark as Complete" stay absent. The
author's card, view and data are the same as without the fix, and the fix
gives nothing new to a Copyeditor, whose role has no review stage.

**Alternatives**

- The server line alone: it corrects the table and adds "Last modified
  by" to the view, but the view still does not say that the response is
  complete, which `pkp/pkp-lib#14098` asks for.
- A neutral label in the table when the date is missing: the assistant
  would no longer read a wrong status, but would still not learn that the
  response is complete.

**What goes with it**

- `pkp/pkp-lib#14098` also asks that the API let assistants fetch a single
  response. Recommended as a separate change: no assistant screen makes
  that request, so this fault does not need it. Until it is done,
  `pkp/pkp-lib#14098` stays open. To close it in the same change, add
  `ROLE_ID_ASSISTANT` to two role lists in `PKPReviewController.php`: the
  `GET` route's `roleAuthorizer()` and the one in `getAuthorResponse()`.
  This was not tried.
- The `ore` branch has the fault too (read in the code), and the diff
  applies to its pkp-lib and ui-library as it stands.
- A unit test of the resource, for an editor, an assistant of the stage,
  an assistant without it and the author. pkp-lib has no test of an API
  resource to copy, and its test run covers `tests/classes` but no `api`
  folder, so a place for it is `tests/classes/submission/reviewRound/`.
  `SchemaTest` in `tests/classes/submission/maps/` shows the cases per
  role, `mockRequest()` in `PKPTestCase` signs a user in, and
  `UserUserGroupTest` shows a test that writes its own rows; this one
  needs a review round, a response and stage assignments.

Medium: the fix is a few lines in pkp-lib and in ui-library, and most of
the work is the new test, which has no model to copy.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/assistant-completed-author-response-reads-submitted/walk.js);
  its header gives the commands. `MODE=prep` (the editor accepts the
  submission and assigns a Copyeditor) and then `MODE=nb` run the fix's
  neighbour check; `bin/try-fix.js` applies and reverts the fix.
- 3.5, walked with the same steps on OJS: the round shows the author no
  "Author Response" card and the editor and the assistant no table, so
  steps 2 and 4 to 7 cannot be taken.
- Tips: `main` OJS dee1cf2291 (lib/pkp 5e06408cbf, ui-library
  2d8999b932); 3.5 OJS 779e32b9e9 (lib/pkp 9d0bd86381, ui-library
  0f33b2fc); 3.4 OJS 1f58386677 (lib/pkp c0bff44f51, ui-library
  a82664be); 3.3 OJS a75ac8122d (lib/pkp 1b0700cb7f, ui-library
  7f29ba6b).
- Read in the code: 3.4 and 3.3 hold no author response in lib/pkp or
  ui-library (a search for its names finds nothing).
- Introduced: `git blame` gives line 42 to `04cdcf19ae`
  (`pkp/pkp-lib#13905`), which only reshaped the condition and added
  `lastModifiedByUser` under it; the role list came with `2f2c07fea7`.
  Until `964319d1` the table read "A response was submitted by {name}"
  for everyone, so the difference showed nowhere.
- OMP and OPS were not walked: `workflowConfigEditorialOMP.js` does not
  include the table, and OPS has no review stage. `ore` was read
  (lib/pkp f09af4d2f5, ui-library fb3d9fdf), not walked.
- PHP 8.3, PostgreSQL. MySQL not checked; nothing in the path depends on
  the database.
