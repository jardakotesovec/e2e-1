# "Modify Review" is offered on a declined request and to a Funding coordinator, then refused after the review is typed

- **Severity** low
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS, OMP (OPS has no review)
  - 3.5: none (the review window has no "Modify Review")
  - 3.4: none (code; no "Modify Review")
  - 3.3: none (code; no "Modify Review")
- **Introduced** `pkp/ui-library#960` for `pkp/pkp-lib#13156` · [30beb5e3](https://github.com/pkp/ui-library/commit/30beb5e3ed17f98407654d5850e9b682a4005755) · 2026-08-27 · Blesilda Biazon (blesildaramirez)
- **Upstream** none found (2026-12-18)
- **Tracked in** spec U27 [A30](https://github.com/pkp/e2e/blob/main/docs/specs/U27-reviewer-assignment-and-management.md#a30), [A31](https://github.com/pkp/e2e/blob/main/docs/specs/U27-reviewer-assignment-and-management.md#a31)
- **Checked** 2026-12-18, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

The "Review Details" window offers an active "Modify Review" button in
two cases where saving is not allowed. The confirmation and the "Modify
Review" window open as usual, the person types the review, and only
"Save Changes" refuses it. Nothing is saved, and the typed text is lost
when the window is left. The fault is in no release: it came with the
reworked review window of August 2026, on `main` only.

On a "Request Declined" row, an editor who wants to record the
reviewer's review gets "Please correct one error. Go to error: This
review not editable because it was declined." There is nothing in the
form to correct. The save goes through only after "Resend Review
Request", which emails the reviewer a new request unless "Do not send
email to Reviewer." is ticked. The refusal does not mention that way
round.

A Funding coordinator assigned to a submission gets an "Error" dialog
reading "The current role does not have access to this operation." on
each submitted review there. They may not change the review itself, so
the refusal is right and the offer is the fault. In the same window
their "Upload" under "Reviewer Files" does go through.

The fix is more than a condition on the button. The page does not know
whom the server lets save, so the server has to send a flag for it. And
the reviewer's files, which a Funding coordinator and an editor on a
declined request may still manage, have to move from the "Modify
Review" window into the "Review Details" window.

## Impact

- **Lost**: the review text typed into the window; nothing stored
  changes.
- **Who**: an editor recording, on a declined request, a review that the
  reviewer sent in some other way, which is rare. A Funding coordinator
  assigned to a submission, on each submitted review of it, in both
  apps. Every new journal and press has the Funding coordinator role,
  with access to the review stage (on a press, to both Internal and
  External Review), but a manager must give it to someone and assign
  them to each submission; the test dataset has no such user.
- **Way round**: on a declined request, "Resend Review Request" with
  "Do not send email to Reviewer." ticked, then the same save. A Funding
  coordinator asks an editor to make the change, which is the intended
  path.

Low: only unsaved typing is lost, the refusal is shown, and there is a
way round. However common assigned Funding coordinators are, they lose
no more than that. It would be medium if the declined-request path had
no way round that spares the reviewer an email.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`: OJS (the journal
  `publicknowledge`) or OMP (the press `publicknowledge`).
- On a press, no editor is assigned to submissions 16 and 17, so
  `dbarnes` finds them under "Active submissions", not "Assigned to
  me".

A declined request (A30):

1. Sign in as the reviewer `jjanssen` (password `jjanssenjjanssen`).
2. Open the review request of submission 12, "Sodium butyrate improves
   growth performance of weaned piglets during the first period after
   weaning" (`/index.php/publicknowledge/en/reviewer/submission/12`). On
   a press, use submission 17, "Open Development: Networked Innovations
   in International Development".
3. Press "Decline Review Request", then "Decline Review Request" in the
   window.
4. Sign out and sign in as the editor `dbarnes` (`dbarnesdbarnes`).
5. Open the same submission. In "Reviewers", the row "Julie Janssen"
   reads "Request Declined".
6. Press the row's "More Actions" and choose "Review Details".
7. Press "Modify Review", then "Modify Review" in "Modify this review?".
8. In "For author and editor" type
   `u27n16i review recorded for the reviewer`. On a journal, also
   choose "Accept Submission" under "Recommendation".
9. Press "Save Changes".

**Expected**: on a declined request, "Modify Review" is disabled, and
the line above the buttons says why, as it does for the disabled "Mark
as Complete" beside it: the request was declined ("The reviewer
declined this review request.", the tooltip of the row's "Request
Declined" status). "Resend Review Request" in the row's menu reopens
the request. The window's "Reviewer Files" still offers "Upload", as
the 3.5 window does on a declined request.

**Observed**: "Modify Review" is enabled. "Mark as Complete" beside it
is disabled under "This review is incomplete and cannot be marked as
complete yet.". The dialog and the window open, and the window takes
the entries. "Save Changes" shows the notice "The form was not saved
because 1 error(s) were encountered. Please correct these errors and
try again." The window stays open with "Please correct one error. Go
to error: This review not editable because it was declined."
The save is answered:

```
PUT /index.php/publicknowledge/api/v1/submissions/12/reviewAssignments/17/review

422 {"error":"This review not editable because it was declined."}
```

"Cancel" then asks "The data on this form has changed. Do you wish to
continue without saving?". The row still reads "Request Declined", and
nothing was stored.

An assistant (A31):

1. Sign in as `admin` (`admin`). Open Administration, "Hosted Journals"
   ("Hosted Presses" on a press), and the context's "Settings wizard".
2. On the "Users" tab search `svogt`, choose "Edit User" on Sarah Vogt,
   tick "Funding coordinator" and press "OK".
3. Sign out and sign in as `dbarnes`. Open submission 7, "Developing
   efficacy beliefs in the classroom". On a press, use submission 16,
   "A Designer's Log: Case Studies in Instructional Design".
4. Under "Participants" press "Assign", choose "Funding coordinator",
   press "Search", pick Sarah Vogt and press "OK".
5. Sign out and sign in as `svogt` (`svogtsvogt`). Open the same
   submission.
6. In "Reviewers", press "Read Review" on the row "Paul Hudson" ("Adela
   Gallego" on a press), which reads "Review Submitted".
7. Press "Modify Review", then "Modify Review" in "Modify this review?".
8. In "For author and editor" type `u27n16i assistant edit`.
9. Press "Save Changes", then "OK".
10. Under "Reviewer Files" press "Upload". Choose a file
    (`u27ir1218c-assistant.txt`), press "Continue", "Continue" again on
    "2. Review Details", and "Complete" on "3. Confirm".
11. Press "Cancel", then "Yes".
12. Reload the page and press "Read Review" on the same row.

**Expected**: no "Modify Review" for a Funding coordinator. The
"Review Details" window's own "Reviewer Files" offers "Upload" instead,
as the 3.5 review window offers "Upload File", and the upload completes
there. The rating stars and "Mark as Complete" stay.

**Observed**: "Modify Review" and "Mark as Complete" are both enabled.
The dialog and the window open, and the window takes the entries. "Save
Changes" opens a dialog "Error" with "The current role does not have
access to this operation." and "OK". The save is answered:

```
PUT /index.php/publicknowledge/api/v1/submissions/7/reviewAssignments/10/review

401 {"error":"user.authorization.roleBasedAccessDenied","errorMessage":"The current role does not have access to this operation."}
```

"Upload" in the same window takes the file through its three steps,
and "Reviewer Files" lists `u27ir1218c-assistant.txt`. "Cancel" asks
"The data on this form has changed. Do you wish to continue without
saving?" for the typed text. After "Yes", and again after the reload,
the "Review Details" window lists the file under "Reviewer Files",
with no "Upload"; the review text is unchanged.

## Cause

The window's "Modify Review" button checks nothing the server checks.
In ui-library, `ReviewDetailsModal.vue` (`src/managers/ReviewerManager/`)
renders it as
`<PkpButton :is-disabled="isLoadingReview" @click="editReview">`, so
it is enabled for everyone who can open the window, on every request,
as soon as the review has loaded.
`useReviewDetails.js`, which builds the window's state, has no rule for
it either.

The save goes to `PUT submissions/{id}/reviewAssignments/{id}/review`
(`ReviewAssignmentController::editReview()` in
`lib/pkp/api/v1/submissions/reviewAssignments/`), which refuses in three
places, in this order:

- The route's role list (`getGroupRoutes()`) admits only users whose
  roles in the context include manager, section editor or site
  administrator; the controller's other routes (reading the assignment
  and its review, the rating, "Mark as Complete") also admit
  `ROLE_ID_ASSISTANT`. An assistant is answered 401 here.
- `EditReview::prepareForValidation()` (the form request) answers 422
  for a cancelled or a declined assignment
  (`api.submissions.reviews.422.reviewNotEditable.*`). The window shows
  that answer as an error of the form.
- The controller's own `canAccessReviewAssignment()` call answers 403
  (`api.403.unauthorized`). It lets every manager and site
  administrator through, assigned or not, and a section editor only
  when they are assigned to the assignment's stage in a section-editor
  group, so an unassigned section editor is refused here.

The declined and cancelled states reach the window: the assignment it
loads carries `declined` and `cancelled`. The role rule does not reach
it. No field the page loads says whether the server will let this user
save, and the role data the page has cannot rebuild the rule exactly:

- `stages[].currentUserAssignedRoles` on the submission lists the roles
  of the user's assignments in each stage, and falls back to the
  context's manager and administrator roles only for a user assigned in
  no role and not reviewing the submission.
- `pkp.currentUser.roles` lists the user's roles in every context they
  belong to, not only this one.

The window's "Reviewer Files" upload is a separate save with its own
rule. It goes through the file-upload wizard (`FileUploadWizardHandler`),
whose `ReviewAssignmentFileWritePolicy` admits a manager or administrator
not assigned to the submission, and managers, section editors and
assistants assigned to the review stage, whatever the request's state.
ui-library's rule for the same files (`REVIEWER_ATTACHMENT_FILES` in
`src/managers/FileManager/useFileManagerConfig.js`) names the same roles.

The "Review Details" window shows those files read-only
(`readOnly: inDisplayMode` in `useReviewDetailsForm.js`), so "Modify
Review" is the only way to that upload, for an assistant too. In 3.3 to
3.5, the "Read Review" window's "Reviewer Files" grid
(`EditorReviewAttachmentsGridHandler`, open to managers, section editors
and assistants) offered "Upload File" itself, on a declined request too.
That assistants are meant to manage reviewer files rests on that policy
class and that grid; no issue or comment says so, so the team should
confirm it for the new window.

Reach:

- The same window opens from the submissions dashboard's review
  indicators ("View details", "View recommendation", "View unread
  recommendation"). It is the same component with the same fault.
- A cancelled request is refused the same way on the server. The
  Reviewers table offers no "Review Details" on a cancelled row
  (`getItemActions()` in `useReviewerManagerConfig.js`), so it is not
  reached from there (code).
- Assistants: the rating, "Mark as Complete" and "Upload" succeed for
  them (on screen as the Funding coordinator).
- The Add Reviewer window's search, filters and further pages are also
  offered to a Funding coordinator and refused, a separate fault with
  its own report,
  [U27-A51-assistant-add-reviewer-search-refused.md](https://github.com/pkp/e2e/blob/main/docs/issues/U27-A51-assistant-add-reviewer-search-refused.md).

## Proposed fix

Let the server say whether the current user may modify reviews, in a
flag beside `canLoginAs` and `canGossip` on the submission's review
assignments, and let the window follow that flag and the assignment's
state. As `canGossip` comes from
`Repo::user()->canCurrentUserGossip()`, the rule goes into a repository
method, so the controller can share it:

- pkp-lib: a `canEditReview()` method on the review assignment
  repository holds the route's rule: a manager of the context or a site
  administrator, or a user with a section editor role in the context who
  is assigned to the submission in a section-editor group that covers
  the assignment's stage. `ReviewAssignmentController::editReview()`
  uses it in place of its `canAccessReviewAssignment()` call. The
  submission's `reviewAssignments` gain a `canEditReview` flag from it
  (map and `schemas/submission.json`, described as "Whether the current
  user may modify reviews in this assignment's stage. A declined or
  cancelled assignment is still refused."). The window reads the flag
  from the assignment it is opened with, which every opener today takes
  from `submission.reviewAssignments`; the single assignment
  (`GET …/reviewAssignments/{id}`) does not carry it, so an opener that
  passed that object would hide the button.
- ui-library: `useReviewDetails.js` exposes the flag as
  `canModifyReview`, and `ReviewDetailsModal.vue` shows "Modify Review"
  only when it is set (`v-if`). A new `requestClosedMessage` holds the status tooltip the
  Reviewers table already uses on a declined or cancelled row ("The
  reviewer declined this review request." / "The editor cancelled this
  review request."). It disables "Modify Review", and `confirmBlockedMessage`
  returns it first, so the one line above the buttons explains both
  disabled buttons. Without that, a declined request would show the
  declined line and "This review is incomplete and cannot be marked as
  complete yet." one above the other.
- ui-library: `useReviewDetailsForm.js` takes a
  `canEditFilesInDisplayMode` option. `useReviewDetails.js` sets it when
  the flag is not set, or when the request is declined or cancelled
  (`statusId` of the assignment the window is opened with, known when
  the window is built). "Reviewer Files" in the "Review Details" window
  is then not read-only, as in the 3.5 window, so whoever cannot use
  "Modify Review" keeps the upload the file wizard allows them: a
  Funding coordinator, and an editor on a declined request. The file
  manager's own role rule still decides who gets "Upload" there.
- The Storybook mock of a review assignment
  (`src/mockFactories/reviewAssignmentsMock.js`) gains
  `canEditReview: true`, so the Review Details stories keep the button.

The diff is
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/modify-review-offered-then-refused/fix.diff)
(pkp-lib and ui-library, 76 lines added and 5 removed). An excerpt; the
file has every line:

```diff
--- a/lib/pkp/classes/submission/reviewAssignment/Repository.php
+++ b/lib/pkp/classes/submission/reviewAssignment/Repository.php
+    public function canEditReview(ReviewAssignment $reviewAssignment, int $userId, array $contextRoleIds): bool
+    {
+        if (array_intersect([Role::ROLE_ID_MANAGER, Role::ROLE_ID_SITE_ADMIN], $contextRoleIds)) {
+            return true;
+        }
+
+        return in_array(Role::ROLE_ID_SUB_EDITOR, $contextRoleIds)
+            && StageAssignment::withSubmissionIds([$reviewAssignment->getSubmissionId()])
+                ->withStageIds([$reviewAssignment->getStageId()])
+                ->withRoleIds([Role::ROLE_ID_SUB_EDITOR])
+                ->withUserId($userId)
+                ->exists();
+    }
--- a/lib/pkp/api/v1/submissions/reviewAssignments/ReviewAssignmentController.php
+++ b/lib/pkp/api/v1/submissions/reviewAssignments/ReviewAssignmentController.php
-        if (!$this->canAccessReviewAssignment($submission, $reviewAssignment, [Role::ROLE_ID_SUB_EDITOR])) {
+        $userRoles = (array) $this->getAuthorizedContextObject(Application::ASSOC_TYPE_USER_ROLES);
+        if (!Repo::reviewAssignment()->canEditReview($reviewAssignment, $user->getId(), $userRoles)) {
--- a/lib/pkp/classes/submission/maps/Schema.php
+++ b/lib/pkp/classes/submission/maps/Schema.php
+                'canEditReview' => Repo::reviewAssignment()->canEditReview($reviewAssignment, $currentUser->getId(), $this->userRoles),
--- a/lib/ui-library/src/managers/ReviewerManager/useReviewDetails.js
+++ b/lib/ui-library/src/managers/ReviewerManager/useReviewDetails.js
+	const canModifyReview = computed(() => !!reviewAssignment.canEditReview);
+
+	// A declined or cancelled request cannot be modified until it is sent again, but its reviewer's
+	// files can still be managed, as the file wizard allows
+	const isRequestClosed = [
+		pkp.const.REVIEW_ASSIGNMENT_STATUS_DECLINED,
+		pkp.const.REVIEW_ASSIGNMENT_STATUS_CANCELLED,
+	].includes(reviewAssignment.statusId);
…
-		{inDisplayMode: true},
+		{
+			inDisplayMode: true,
+			// Without Modify Review, the reviewer's files are managed here
+			canEditFilesInDisplayMode: !canModifyReview.value || isRequestClosed,
+		},
 	);
 
+	// A declined or cancelled request can be neither modified (EditReview) nor completed until it is sent again
+	const requestClosedMessage = computed(() => {
+		if (reviewAssignmentRef.value?.declined) {
+			return t('editor.review.requestDeclined.tooltip');
+		}
+
+		return reviewAssignmentRef.value?.cancelled
+			? t('editor.review.requestCancelled.tooltip')
+			: null;
+	});
+
 	// Validate if the review is complete enough to be confirmed, and if not, show a message explaining why
 	const confirmBlockedMessage = computed(() => {
 		if (isLoadingReview.value || isConfirmed.value) {
 			return null;
 		}
 
+		if (requestClosedMessage.value) {
+			return requestClosedMessage.value;
+		}
+
--- a/lib/ui-library/src/managers/ReviewerManager/useReviewDetailsForm.js
+++ b/lib/ui-library/src/managers/ReviewerManager/useReviewDetailsForm.js
-	{inDisplayMode = false} = {},
+	{inDisplayMode = false, canEditFilesInDisplayMode = false} = {},
…
-			readOnly: inDisplayMode,
+			readOnly: inDisplayMode && !canEditFilesInDisplayMode,
--- a/lib/ui-library/src/managers/ReviewerManager/ReviewDetailsModal.vue
+++ b/lib/ui-library/src/managers/ReviewerManager/ReviewDetailsModal.vue
-					<PkpButton :is-disabled="isLoadingReview" @click="editReview">
+					<PkpButton
+						v-if="canModifyReview"
+						:is-disabled="isLoadingReview || !!requestClosedMessage"
+						@click="editReview"
+					>
```

Tried on `main`, OJS and OMP:

- With the fix, the declined row's "Modify Review" and "Mark as
  Complete" sit disabled under the one line "The reviewer declined this
  review request.". The window's "Reviewer Files" offers "Upload" to
  `dbarnes`; the upload completed, and the file was listed after a
  reload while the row still read "Request Declined". The Funding coordinator's window has no "Modify
  Review" and keeps "Mark as Complete", whether it is opened from the
  workflow or from the dashboard's "View recommendation". Its "Reviewer
  Files" offers "Upload": the upload completed there, and the file was
  listed after a reload.
- With the fix and without it, `dbarnes` gets "Modify Review" enabled
  from the workflow and from the dashboard, and so does the assigned
  Section editor `dbuskins` on the journal. Their "Review Details"
  window offers no "Upload", and their "Modify Review" window does.
  After "Resend Review Request" the declined request's save goes
  through (200, the row "Review Submitted").

**Alternatives**

- The same check in ui-library alone
  ([fix-client-side.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/modify-review-offered-then-refused/fix-client-side.diff),
  tried on `main` on 2026-10-03, OJS and OMP). It disabled "Modify
  Review" on the declined row, removed it for the Funding coordinator
  and kept it for the editor and an assigned Section editor. Written
  before the upload was known, it also removes the Funding
  coordinator's upload. It reads `stages[].currentUserAssignedRoles`
  for the assignment's stage, as the author response window does
  (`canManageAuthorResponse()` in `useAuthorResponse.js`,
  `pkp/ui-library#1023`), so it hides the button from people the server
  lets save:
  - a Production editor assigned to the submission (a manager-level
    group whose default stages are copyediting and production);
  - any manager or administrator assigned to the submission only in
    groups that do not cover the review stage;
  - a manager or administrator who is also an active reviewer of the
    submission.
- A client-side check on `pkp.currentUser.roles` (manager or
  administrator by role, section editor by stage assignment), as
  `canCurrentUserEditParticipant()` does: that list spans every context
  the user belongs to, so a manager of another journal would be shown
  the button and refused.
- Keeping "Modify Review" for an assistant and opening its window with
  only "Reviewer Files" editable and no "Save Changes". That needs a
  second mode of the edit window, while the "Review Details" window can
  hold the upload with one option.
- Leaving the reviewer's files read-only in "Review Details" on a
  declined or cancelled request: simpler, but an editor would then
  upload a reviewer's file there only after "Resend Review Request",
  which today's window and 3.5's do not ask.
- A message that also names the way forward ("…Resend the request to
  modify the review."): clearer, at the cost of a new locale key.
- Letting the save through on a declined request, as on an unanswered
  one (`pkp/pkp-lib#13337`): a product decision; `EditReview` refuses
  declined requests on purpose.

**What goes with it**

- The REST API: `reviewAssignments` items in a submission gain one
  read-only boolean; nothing existing changes. `editReview()` refuses
  the same people as before.
- Cost: for a section editor, one `exists()` query per review
  assignment when a submission is mapped (managers and administrators
  return before the query), so a dashboard page of many submissions runs
  many. As an option, the map can answer it in memory: it already holds
  the submission's stage assignments, and
  `$stages[$stageId]['currentUserAssignedRoles']` lists `ROLE_ID_SUB_EDITOR` exactly when
  the user is assigned in a section-editor group covering that stage.
  Those roles also honour the dates of the user's group membership,
  which `canEditReview()`'s query does not. The cost is a second copy of
  the rule.
- Plugins that call the window's composable get two more returned
  values. No data repair.
- Guard: `tests/classes/submission/maps/SchemaTest.php` already tests
  the map's role rule per role and stage without a database
  (`canSeeAllReviewAssignments()`), so it is the home for the flag's
  cases if the map answers them in memory: an unassigned manager, a
  Production editor, a section editor assigned in and out of the review
  stage, an assistant. Kept as a repository query, `canEditReview()`
  needs a `DatabaseTestCase` with stage-assignment fixtures, which pkp-lib
  has no home for yet. In e2e, a **Planned** scenario in spec U27: the
  Funding coordinator's window without "Modify Review" and with "Upload"
  under "Reviewer Files", the declined row's disabled button, its line
  and its "Upload", and the editor's enabled button.

Medium: two repositories, an additive API field, and a test the diff
does not include.

## Evidence

- The script
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/modify-review-offered-then-refused/walk.js)
  (helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/modify-review-offered-then-refused/lib.js))
  is the Playwright walk the Steps were checked with, on OJS and OMP,
  each run on an install freshly loaded from the default dataset. It
  also takes the editor's and Section editor's windows and the re-sent
  declined request, with the fix in and out, and the editor's upload on
  a declined request with the fix in. The fix's closed-request
  condition was added after the first trial and walked on its own; it
  changes the window only on a declined or cancelled request.
- Database: PostgreSQL. Datasets: pkp/datasets 4442b7e2 (2026-12-08).
- Branch tips (2026-12-18). `main`: OJS 4c408499cf, OMP c0cae0ae94;
  pkp-lib 1053851c56 and ui-library e54cd430 in both, so every file the
  fix touches is the same in the two apps. 3.5: OJS e674e90135, OMP
  1cd9cfbb7e; pkp-lib 9d0bd86381 and ui-library 71c96fb7 in both. 3.4:
  OJS 56a16de500, OMP a8de4e90f7, pkp-lib c0bff44f51. 3.3: OJS
  470a578c08, OMP d63a389821, pkp-lib 1b0700cb7f.
- The upload on `main`: the wizard's `start-wizard`,
  `display-file-upload-form`, `upload-file`, `edit-metadata` and
  `finish-file-submission` calls answered 200 (file stage 5 on the
  assignment), and the file was stored (`submission_files`, file stage 5
  on the assignment, one row). The `readOnly: inDisplayMode` line in
  `useReviewDetailsForm.js` blames to 30beb5e3, the same commit as the
  button.
- 3.5, walked on OJS and OMP. Both groups of steps were taken. "Review
  Details" on the declined row and "Read Review" for the Funding
  coordinator open the older window ("Review Details: …" or "Review:
  …") with "Cancel" and "Confirm" and no "Modify Review". Its "Reviewer
  Files" grid offers "Upload File", and the Funding coordinator's upload
  completed there and listed the file, in both apps. On 3.5 the reload
  read (step 12) and the dashboard were not walked. In the code, 3.5's ui-library has no `ReviewDetailsModal.vue` (its review
  window is `ReviewerManagerReadReviewModal.vue`), its pkp-lib has no
  `reviewAssignments` API and no `editor.review.modifyReview` string,
  and `readReview.tpl` loads `EditorReviewAttachmentsGridHandler`
  (add, edit and delete; managers, administrators, section editors and
  assistants).
- 3.4 and 3.3 (code): the reviewer grid's "Read Review"
  (`PKPReviewerGridHandler::readReview`, `ReviewerGridRow`) offers no
  way to modify the review, and neither branch's locale has
  `editor.review.modifyReview`. Their "editReview" operation is the row's
  "Edit" (due dates, review method and files, `EditReviewForm`). Their
  `readReview.tpl` loads `EditorReviewAttachmentsGridHandler` with the
  same capabilities and roles as 3.5 (3.3 without administrators).
- `pkp/pkp-lib#13653` (`pkp/ui-library#1036`, `pkp/pkp-lib#13664`)
  disabled "Mark as Complete" on a request without a submitted review
  (`confirmBlockedMessage`'s first check, and a 422 on the server); it
  left "Modify Review" as it was.
- Introduced: 30beb5e3 created `ReviewDetailsModal.vue`. The server's
  refusals came earlier with the API the window was built on,
  [b5c86a8cb7](https://github.com/pkp/pkp-lib/commit/b5c86a8cb74d5f3c3a910f58e9e1e62cd659181f)
  (`pkp/pkp-lib#13176` for `pkp/pkp-lib#13117`, 2026-08-18).
- Resending a declined request: `ResendRequestReviewerForm::execute()`
  clears `declined`, sets the new due dates and logs it;
  `PKPReviewerGridHandler::updateResendRequestReviewer()` then sends
  `ReviewerResendRequest` unless "Do not send email to Reviewer." is
  ticked (code; the walk resent with the email).
- Upstream (searched 2026-12-18, pkp/pkp-lib and pkp/ui-library, by
  "Modify Review", assistant, `canEditReview`, the declined message and
  reviewer files): `pkp/pkp-lib#13110` (the editable-reviews epic, now
  closed) and `pkp/pkp-lib#13156` describe the feature as the editor's;
  neither mentions declined requests or assistants.
- Funding coordinator groups in the dataset (`user_group_stage`): OJS
  stages 1 and 3, OMP 1, 2 and 3; every other default assistant group
  covers no review stage. On a press only External Review was walked.
- Not walked: a cancelled request (the dashboard's indicators on one
  included), a Guest editor, a manager who is also a reviewer of the
  submission, an assigned Production editor (the script's step for
  one opens no Reviewers table for them, with the fix in and out), a
  Funding coordinator on a declined row (assistants see
  declined rows again since `pkp/pkp-lib#14025`), an editor's upload on
  a declined request without the fix (the "Modify Review" window's
  "Upload" was counted, not used), a cancelled request with the fix,
  and the fix on 3.5 (3.5 has no such window).
