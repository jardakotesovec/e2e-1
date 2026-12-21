# Section and guest editors, series editors and moderators assigned to a submission get no "Publish", "Unpublish" or "Create New Version"

- **Severity** medium
- **Effort** small (a few lines in two ui-library files; no server change)
- **Kind** regression
- **Affects**
  - main: OJS, OMP, OPS
  - ore (the `ore` branches the ORE project runs OJS from until 3.6): OJS (code; same code as main)
  - 3.5: OJS, OMP, OPS
  - 3.4: none (code)
  - 3.3: none (code)
- **Introduced** `pkp/ui-library#418` for `pkp/pkp-lib#7495` · [619f90a9](https://github.com/pkp/ui-library/commit/619f90a9a38cf0e88aab74bd0b081ea4b7ed9f70) · 2024-10-03 · Jarda Kotěšovec (jardakotesovec)
- **Upstream** pkp/pkp-lib#13808 (open), this report's origin; no pull request names it
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13808`; spec U49 [A2](https://github.com/pkp/e2e/blob/main/docs/specs/U49-publish-schedule-and-versions.md#a2)
- **Checked** 2026-12-09, each branch's tip (the commits in Evidence)
- **Model** claude-mythos-5-2

Update 2026-12-09: a journal's Guest Editor added. They meet the same
fault (walked on `main` and 3.5). Unlike a section editor's, a guest
editor's assignment does not allow changes to the publication by
default, and a journal's first publish saves the version's stage and
issue as such a change, so the fix now has a journal-only second part
(Proposed fix).

## Summary

A section editor or guest editor assigned to a submission (on a press a
series editor, on a preprint server a moderator) opens its
"Publication" pages and finds no button to publish, none to unpublish
and no "Create New Version". Nothing on screen says why. A user with a
manager's role (journal manager or editor, press manager or editor,
preprint server manager) sees the controls and has to act in the
editor's place.

On 3.4 these editors had all three, unless their assignment limited
them to recommending, and the server still lets them publish, unpublish
and start a version: only the page stopped showing the controls. The
workflow stage's "Schedule For Publication" button (on a preprint
server "Post the preprint"; a press has none) still leads them to that
page.

It needs no setting: every assigned section editor, guest editor,
series editor and moderator meets it on every submission. An editor
assigned "recommend only" is rightly without all the controls. A guest
editor (journals only) is rightly without one of them for a while:
their assignment does not allow changes to the publication by default,
and a version's first publish on a journal saves its stage and issue,
which is such a change. So with the fix a guest editor gets "Unpublish"
and "Create New Version", and "Schedule For Publication" once someone
allowed to edit the publication has saved those details.

## Impact

- **Lost**: no data; publishing waits for a manager.
- **Who**: installs that leave publishing to section editors, guest
  editors, series editors or moderators, from the upgrade to 3.5 on. On
  a preprint server posting is the moderator's main task.
- **Way round**: none the editor can take alone. The manager can give
  the editor a manager's role instead of publishing for them, but that
  role also gives access to the settings and to every submission.

Medium: the role cannot do a core task, but every install has a manager
who can do it on the same page, so the task gets done and nothing is
published wrongly. With no way round it would be high.

## Steps to reproduce

Preconditions: PKP's default test dataset for `main` (OJS, OMP or OPS).
It already holds what the steps need: `dbuskins` (Section editor on the
journal, Series editor on the press, Moderator on the preprint server)
is assigned to the submissions below, and not as "recommend only". The
steps run unchanged on the `stable-3_5_0` dataset; the one difference
on screen is in the bracket under Expected. Step 7 needs the
invitation email, so the install's mail goes to a catcher such as
Mailpit.

Section editor (series editor, moderator):

1. Sign in as `dbuskins` (password `dbuskinsdbuskins`).
2. Open submission 5, "Genetic transformation of forest trees", which
   is in Production:
   `/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=5`.
   [OMP: book 1, "The ABCs of Human Survival: A Paradigm for Global
   Citizenship", in Copyediting. OPS: preprint 1, "The influence of
   lactation on the quantity and quality of cashmere production".]
3. In the side menu press "Production", then the button "Schedule For
   Publication". [OPS: "Post the preprint". OMP: skip this step, the
   book is not in Production.]
4. The page is now "Publication: Title & Abstract" [OPS: "Preprint:
   Title & Abstract"; OMP: press "Title & Abstract" under "Publication"
   in the side menu]. Look at its top right, across from "Status:
   Unscheduled" [OPS: "Status: Unposted"], and in the side menu under
   "Publication" [OPS: "Preprint"], below the last page of the version
   listed there.
5. Open submission 17, "Antimicrobial, heavy metal resistance and
   plasmid profile of coliforms isolated from nosocomial infections in
   a hospital in Isfahan, Iran", which is published
   (`…?workflowSubmissionId=17`), press "Title & Abstract" and look at
   the same two places. [OPS: preprint 2, "The Facets Of Job
   Satisfaction: A Nine-Nation Comparative Study Of Construct
   Equivalence". OMP: skip, no published book of the dataset has a
   series editor assigned.]

Guest Editor (OJS only; the dataset holds no Guest editor, so one is
invited first):

6. As `dbarnes`, open "Settings" › "Users & Roles" and press "Invite to
   a role". Search `u49hre@example.com`, type Given Name "Gwen" and
   Family Name "Guest-u49hre", pick the role "Guest editor" with today
   as its start, press "Save And Continue", then "Invite user to the
   role". "Logout".
7. In Mailpit, open the email "You are invited to new roles"
   and its accept link. Choose the username `u49hre` and a password,
   tick the privacy box, "Save and continue"; pick a country, "Save and
   continue"; press "Accept And Continue to …".
8. Sign in as `dbarnes`, open submission 5 and press "Production".
   Under "Participants" press "Assign", pick "Guest editor", search
   "Guest-u49hre" and choose Gwen Guest-u49hre. Both boxes of the
   window arrive unticked: "This participant is only allowed to
   recommend…" and "Allow this person to make changes to the
   publication…". Leave them so and press "OK". Do the same on
   submission 17, under its "Production". "Logout".
9. Sign in as `u49hre` and take steps 2 to 5.

**Expected**: at step 4 the top right offers "Preview" and "Schedule
For Publication" [OMP: "Preview", "Publish"; OPS: "Preview", "Post"],
and in the side menu "Create New Version" follows the version's pages
as the last entry under "Publication". At step 5 the top right offers
"Unpublish" [OPS: "Unpost"], and "Create New Version" is in the same
place in the menu. [3.5: the menu never holds "Create New Version"; it
is a button beside "Unpublish" at step 5.]

[Guest Editor: at step 5 the same, "Unpublish" and "Create New
Version". At step 4 "Preview" and "Create New Version", and rightly no
"Schedule For Publication": the version's stage and issue are not saved
yet, and saving them is a change to the publication this assignment
does not allow.]

**Observed**: at both steps the top right of the page is empty and
there is no "Create New Version". The rest of the page is as it should
be: at step 4 the form, "Current Submission Language: English" with
"Change", and "Status: Unscheduled" [OPS: "Status: Unposted"]; at
step 5 the form and "Status: Published" [OPS: "Status: Posted"].
Step 3's button opens this page and nothing else. No message is shown
and no request is refused. The Guest Editor sees the same, except that
"Current Submission Language: English" has no "Change", since their
assignment does not allow publication edits.

For comparison, `dbarnes` (Journal editor; Press editor; on the
preprint server a manager) sees every one of these controls on the same
pages.

## Cause

Since 3.5 the workflow page decides in the browser who gets the
publishing controls. `useWorkflowPermissions()` in ui-library
(`src/pages/workflow/composables/useWorkflowPermissions.js`) sets
`canPublish` only for a manager or site administrator on the Production
stage. The test sits inside the one that gives an editorial role on the
active stage access to the publication:

```js
if (hasIntersection(activeStage.currentUserAssignedRoles, [...EditorialRoles])) {
	canAccessPublication = true;
	…
	if (
		!productionStage.currentUserCanRecommendOnly &&
		hasIntersection(productionStage.currentUserAssignedRoles, [
			pkp.const.ROLE_ID_SITE_ADMIN,
			pkp.const.ROLE_ID_MANAGER,
		])
	) {
		canPublish = true;
	}
}
```

An assigned section editor, guest editor, series editor or moderator
arrives with `ROLE_ID_SUB_EDITOR` on the Production stage, so
`canPublish` stays false. Every publishing control hangs on that flag:
`getPrimaryControlsRight()` in `workflowConfigEditorialOJS.js`,
`workflowConfigEditorialOMP.js` and `workflowConfigEditorialOPS.js`
returns no buttons without it. "Create New Version" needs it too: on
`main` it is a menu entry added in `useWorkflowNavigationConfigOJS.js`,
`useWorkflowNavigationConfigOMP.js` and
`useWorkflowNavigationConfigOPS.js`; on 3.5 it is one of the
`getPrimaryControlsRight()` buttons.

The workflow stage's "Schedule For Publication" button
(`action: 'navigateToMenu'`) does not read the flag, so it is offered
and leads to a page with nothing to press. It sits in three
`getActionItems()` (checked in the code):

- `workflowConfigEditorialOJS.js`, the Production stage's, pushed
  without a condition (the one step 3 presses);
- `workflowConfigEditorialOJS.js`, the Submission stage's, also without
  a condition, on `main` only (3.5 has just the Production one), so a
  journal offers the dead end on a submission in Submission too;
- `workflowConfigEditorialOPS.js`, shown while the preprint's active
  stage is Production (step 3 on a preprint server).

`workflowConfigEditorialOMP.js` has none.

The server is less strict than the page: it lets an assigned sub-editor
publish. `PKPSubmissionController::authorize()` admits `publishPublication`,
`unpublishPublication` and `versionPublication` for
`$productionStageAccessRoles` (manager, sub-editor, assistant) through
`new StageRolePolicy(…, WORKFLOW_STAGE_ID_PRODUCTION, false)`: a role
on the Production stage whose assignment is not "recommend only".

3.4 drew the buttons by that same rule. `PKPWorkflowHandler` set
`$canPublish` for any editorial stage assignment on Production that was
not "recommend only" (from `pkp/pkp-lib#5234`), and the templates
showed the buttons on it. In `pkp/pkp-lib#6875` the team put it in
words: "Subeditors (section editors, series editors, moderators) should
be allowed to publish as long as their user group is assigned to the
production stage (yes by default)."

The managers-only list came with the first version of the new workflow
page. A later change to the same function, titled "Permission logic
improvements to be consistent with 3.4" (`pkp/pkp-lib#10769`), left the
list as it was.

Reach:

- Publish and schedule, unpublish, and "Create New Version" all follow
  the flag (checked on screen); so does "Unschedule" (checked in the
  code).
- `canChangeSubmissionLanguage` is `canPublish || canEditPublication`.
  An assigned editor still gets the language "Change", because their
  assignment allows publication edits by default (checked on screen).
- A journal's Guest Editor holds the same role (`roleId="0x00000011"` in
  OJS's `registry/userGroups.xml`), so it meets the same (checked on
  screen, `main` and 3.5). Unlike the Section Editor's group, the Guest
  Editor's has no `permitMetadataEdit`, so their assignment arrives
  without "Allow this person to make changes to the publication…" and
  without the language "Change" (checked on screen). So the refusal
  described under Proposed fix meets a guest editor as installed, not
  only a section editor whose box a manager has unticked. The press and
  the preprint server have no such role.
- Assistants assigned on Production (Layout Editor, Proofreader): 3.4's
  rule gave them the buttons too and the three endpoints admit them
  (checked in the code); on `main` they see none (checked on screen for
  a Layout Editor). The fix below leaves them as they are.

## Proposed fix

A proposal in two parts. First, in `useWorkflowPermissions()`, let
`ROLE_ID_SUB_EDITOR` on the Production stage set `canPublish` as well, still never for a
"recommend only" assignment
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/section-editor-not-offered-publish/fix.diff)):

```diff
-			if (
-				!productionStage.currentUserCanRecommendOnly &&
-				hasIntersection(productionStage.currentUserAssignedRoles, [
-					pkp.const.ROLE_ID_SITE_ADMIN,
-					pkp.const.ROLE_ID_MANAGER,
-				])
-			) {
-				canPublish = true;
+			if (!productionStage.currentUserCanRecommendOnly) {
+				isManagerOnProduction = hasIntersection(
+					productionStage.currentUserAssignedRoles,
+					[pkp.const.ROLE_ID_SITE_ADMIN, pkp.const.ROLE_ID_MANAGER],
+				);
+				canPublish =
+					isManagerOnProduction ||
+					productionStage.currentUserAssignedRoles.includes(
+						pkp.const.ROLE_ID_SUB_EDITOR,
+					);
 			}
…
-		if (canPublish || canEditPublication) {
+		if (isManagerOnProduction || canEditPublication) {
 			canChangeSubmissionLanguage = true;
 		}
```

The full diff also declares `isManagerOnProduction`. The changed test
stays inside the active-stage test quoted under Cause, so
`isManagerOnProduction` holds exactly when `canPublish` did before, and
the second hunk keeps the language "Change" where it is today: without
it, an editor whose assignment does not allow publication edits would
newly be offered "Change", which the server refuses them. The function
names `ROLE_ID_SUB_EDITOR` in a `hasIntersection()` list for
`canAccessEditorialHistory`; `hasIntersection(…, [pkp.const.ROLE_ID_SUB_EDITOR])`
in place of `.includes()` is the same test, if the team prefers that
style.

Tried on `main`, on the three apps. With the fix, `dbuskins` got the
controls of Expected at steps 4 and 5, and they work: the publish
button published, "Create New Version" made version 1.1, and
"Unpublish" ("Unpost") unpublished, with no request refused. An editor
assigned "recommend only", an assigned Layout Editor and the
submission's author still get no publishing control, and a journal
manager keeps them all, with the fix in as without it.

Second, on a journal only
([fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/section-editor-not-offered-publish/fix-ojs.diff),
`fix.diff` with this part added). There a version's first publish opens
"Review Publishing Details", and its "Confirm" saves the version's stage
and issue with `PUT /api/v1/submissions/{id}/publications/{id}`, which
`PublicationWritePolicy` refuses to an editor whose assignment does not
allow publication edits. With `fix.diff` alone, the Guest Editor of
steps 6 to 9 is offered "Schedule For Publication", and "Confirm" opens
an "Error" window reading "You are not allowed to edit this
publication." (tried); so does a section editor whose box a manager has
unticked (tried). So in `getPrimaryControlsRight()` of
`workflowConfigEditorialOJS.js`, the publish button goes to a user
without `permissions.canEditPublication` only when the panel will not
open. That is the OJS branch of the test
`workflowAssignToIssueAndScheduleForPublication()` already makes:

```js
const needsPublishingDetails =
	!selectedPublication.versionStage ||
	![
		pkp.const.publication.STATUS_READY_TO_PUBLISH,
		pkp.const.publication.STATUS_READY_TO_SCHEDULE,
	].includes(selectedPublication.status);
if (permissions.canEditPublication || !needsPublishingDetails) {
	// push the "Schedule For Publication" ("Publish") button, as today
}
```

Tried on `main`, on the journal. With `fix-ojs.diff`, the Guest Editor
got the Guest Editor's Expected at steps 4 and 5, and "Create New
Version" made version 1.1 with no request refused. The section editor
with the box unticked got "Preview" alone. `dbuskins` still got every
control of Expected and used each one, and the roles above read as
without the fix.

Hiding the button is recommended over letting the server accept the
stage and issue from any editor on the Production stage. The box
"Allow this person to make changes to the publication…" is how a
manager keeps an editor from changing the publication, and the version
stage and issue are publication data, so the server is right to refuse.
Once someone allowed to edit has saved them (OJS's "Publication
Settings" saves the issue and sets the status to ready to publish or
ready to schedule), the button opens the publish window directly. That
window's `PublishHandler` gives `publish` to sub-editors, managers,
administrators and assistants with only `SubmissionAccessPolicy` and
`PublicationAccessPolicy`, and the publish endpoint asks for a
Production stage role, so neither needs the edit permission (read in
the code, not driven).

The press and the preprint server need no second part: their publish
button opens the publish window without the panel, and there the editor
without the edit permission published (tried).

**Alternatives**

- `[...EditorialRoles]` in place of the list, which restores 3.4 fully,
  assistants included. Not recommended here: whether a Layout Editor
  should publish is a product decision the issue does not ask for.
- A flag computed by the server (as `canCurrentUserChangeMetadata` is),
  so the screen keeps no copy of the rule. The better end state, but a
  schema property, its map and three configs instead of one condition.
- For the journal's second part, letting the server accept the version
  stage and issue from an editor on the Production stage (the panel's
  save through `PublicationWritePolicy`, or the fields sent with the
  publish request). It would let the Guest Editor publish an unprepared
  version alone, but it overrides the manager's "Allow this person to
  make changes to the publication…" for publication data, and it is a
  server change in pkp-lib and OJS instead of one condition.
- Keeping publishing to managers and hiding the Production stage's
  "Schedule For Publication" from everyone else. It would end the dead
  end, but takes the moderator's and section editor's task away for
  good.

**What goes with it**

- No data repair. `fix.diff` applies as written to 3.5's and `ore`'s
  ui-library (`patch` places it with an offset on 3.5).
- On 3.5 the journal's publish button opens an issue form, not the
  panel, when the version has no issue
  (`selectedPublication.issueId === null` in
  `workflowAssignToIssueAndScheduleForPublication()`), and that form
  also saves through `PUT …/publications/{id}`. So 3.5's second part
  tests the issue, and wraps only the publish button of the unpublished
  branch, since 3.5's "Create New Version" is a button of the published
  branch of the same function
  ([fix-ojs-3_5.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/section-editor-not-offered-publish/fix-ojs-3_5.diff)):

  ```js
  if (permissions.canEditPublication || selectedPublication.issueId !== null) {
  	// push the "Schedule For Publication" ("Publish") button, as today
  }
  ```

  Tried on 3.5's journal with `fix-ojs-3_5.diff`, in part. The Guest
  Editor got "Preview" alone at step 4, and "Unpublish" and "Create New
  Version" at step 5; "Unpublish" worked (200), after which the
  unpublished version, which keeps its issue, offered "Schedule For
  Publication". The section editor with the box unticked got "Preview"
  alone, and the editor assigned "recommend only", the Layout Editor,
  the author and the manager read as on `main`. Not tried on 3.5:
  `dbuskins` publishing through the issue form, "Create New Version"
  pressed, and those roles without the fix.
- The workflow stage's "Schedule For Publication" buttons (Cause) are a
  separate gap, left out of the fix. After it they lead only an editor
  without the edit permission, on a version whose stage and issue are
  unsaved, to a page with "Preview" alone (seen for the Guest Editor).
  Giving them `permissions.canPublish` and, on a journal, the second
  part's test would end it: a few lines in `getActionItems()`, not
  tried.
- The test to add: a unit test for `useWorkflowPermissions()` with a
  sub-editor, a "recommend only" sub-editor and an assistant on the
  Production stage. `src/pages/workflow` has no test yet. The function
  reads the global `pkp.const` and calls `useSubmission()`, so the test
  sets `global.pkp` with the role and stage constants (as
  `useUrl.test.js` sets its own) and passes a `ref` to a submission
  whose `stages[]` carry `currentUserAssignedRoles` and
  `currentUserCanRecommendOnly`. And an end-to-end scenario in which an
  assigned section editor publishes.

Small: two conditions in two ui-library files, and a unit test.

## Alternative proposed fix

A second design for the same fault, made without seeing the proposal above, so that the maintainer can compare the two.
Full diff, tests included: [alternative-fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/section-editor-not-offered-publish/alternative-fix.diff).

**Decided since, on `pkp/pkp-lib#13808` (2026-12-21):** section editors may publish and assistants may not; and nobody may publish without the permission to edit the publication. Both designs follow the first point. **Neither follows the second**: both still let an editor without that permission publish on OMP and OPS, and on OJS once the version has its stage and issue. The open `pkp/ui-library#1086`, `#1087` and `#1088` do too, and have a test that expects it.

**What differs:** the rule changes in the same place, and the same editors get the publish buttons. This one also:

- hides the Submission and Production pages' "Schedule For Publication" ("Post the preprint" on OPS) from people who may not publish; today it leads them to a page with nothing to press;
- lets the language "Change" follow the permission to edit the publication alone, where the first keeps a second rule for managers;
- shares one function for "does this version still need its stage or issue?", which the first writes out twice.

**Tried** on `main` (OJS, OMP, OPS): an assigned section editor, series editor and moderator could publish or post, unpublish, and create a new version. An editor who may only recommend, an Author and an assistant got none of these buttons, and the manager kept all of them. An editor without the permission to edit the publication could publish on OMP and OPS. On OJS a Guest Editor without it got "Unpublish" and "Create New Version" on a published article, and no publish button while the version still needed its stage and issue.

**Still there with both versions:** in that last case the Production page keeps offering the Guest Editor "Schedule For Publication", which leads to a page without a publish button.

The unit tests of the rule pass; the buttons have none.

An editor assigned on the Production stage may publish, unless the assignment is limited to recommending. In the browser `useWorkflowPermissions` owns that rule and its list of roles left out `ROLE_ID_SUB_EDITOR`, the role of section editors, guest editors, series editors and moderators. The role joins the list, and the buttons that lead to the publication from the Submission and Production stages now ask `canPublish` too.

<details>
<summary>The change, 232 lines without the tests</summary>

```diff
--- a/lib/ui-library/src/pages/workflow/composables/useWorkflowActions.js
+++ b/lib/ui-library/src/pages/workflow/composables/useWorkflowActions.js
@@ -30,6 +30,26 @@
 	WORKFLOW_CHANGE_WORKTYPE: 'workflowChangeWorktype',
 };
 
+/**
+ * Whether the version's stage, and on a journal its issue, still have to be
+ * saved to the publication before it can be published
+ */
+export function requiresPublicationStage(publication) {
+	const {isOJS} = useApp();
+
+	if (!publication.versionStage) {
+		return true;
+	}
+
+	return (
+		isOJS() &&
+		![
+			pkp.const.publication.STATUS_READY_TO_PUBLISH,
+			pkp.const.publication.STATUS_READY_TO_SCHEDULE,
+		].includes(publication.status)
+	);
+}
+
 export function useWorkflowActions() {
 	const {t} = useLocalize();
 
@@ -110,21 +130,7 @@
 		{pageInitConfig, selectedPublication, submission},
 		finishedCallback,
 	) {
-		const {isOJS} = useApp();
-
-		// if version is unassigned
-		// or OJS specific the publication status not to
-		// STATUS_READY_TO_PUBLISH or STATUS_READY_TO_SCHEDULE,
-		// we need to assign the publication stage and status (for issue or issueless context)
-		const requirePublicationStage = isOJS()
-			? !selectedPublication.versionStage ||
-				![
-					pkp.const.publication.STATUS_READY_TO_PUBLISH,
-					pkp.const.publication.STATUS_READY_TO_SCHEDULE,
-				].includes(selectedPublication.status)
-			: !selectedPublication.versionStage;
-
-		if (requirePublicationStage) {
+		if (requiresPublicationStage(selectedPublication)) {
 			return workflowAssignPublicationStage(
 				{selectedPublication, submission, pageInitConfig},
 				(publicationData) =>
--- a/lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/workflowConfigEditorialOJS.js
+++ b/lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/workflowConfigEditorialOJS.js
@@ -2,7 +2,10 @@
 import {useSubmission} from '@/composables/useSubmission';
 import {useCurrentUser} from '@/composables/useCurrentUser';
 
-import {Actions as WorkflowActions} from '../useWorkflowActions';
+import {
+	Actions as WorkflowActions,
+	requiresPublicationStage,
+} from '../useWorkflowActions';
 import {Actions as DecisionActions} from '../useWorkflowDecisions';
 import {addItemIf} from './workflowConfigHelpers';
 const {
@@ -234,19 +237,28 @@
 			return items;
 		},
 
-		getActionItems: ({submission, selectedStageId, selectedReviewRound}) => {
+		getActionItems: ({
+			submission,
+			selectedStageId,
+			selectedReviewRound,
+			permissions,
+		}) => {
 			let items = [];
 
 			const publicationId = getLatestPublication(submission)?.id;
-			items.push({
-				component: 'WorkflowActionButton',
-				props: {
-					label: t('editor.submission.schedulePublication'),
-					isPrimary: true,
-					action: 'navigateToMenu',
-					actionArgs: `publication_${publicationId}_titleAbstract`,
+			addItemIf(
+				items,
+				{
+					component: 'WorkflowActionButton',
+					props: {
+						label: t('editor.submission.schedulePublication'),
+						isPrimary: true,
+						action: 'navigateToMenu',
+						actionArgs: `publication_${publicationId}_titleAbstract`,
+					},
 				},
-			});
+				permissions.canPublish,
+			);
 			addItemIf(
 				items,
 				{
@@ -707,19 +719,28 @@
 			return items;
 		},
 
-		getActionItems: ({submission, selectedStageId, selectedReviewRound}) => {
+		getActionItems: ({
+			submission,
+			selectedStageId,
+			selectedReviewRound,
+			permissions,
+		}) => {
 			const items = [];
 			const publicationId = getLatestPublication(submission)?.id;
 
-			items.push({
-				component: 'WorkflowActionButton',
-				props: {
-					label: t('editor.submission.schedulePublication'),
-					isPrimary: true,
-					action: 'navigateToMenu',
-					actionArgs: `publication_${publicationId}_titleAbstract`,
+			addItemIf(
+				items,
+				{
+					component: 'WorkflowActionButton',
+					props: {
+						label: t('editor.submission.schedulePublication'),
+						isPrimary: true,
+						action: 'navigateToMenu',
+						actionArgs: `publication_${publicationId}_titleAbstract`,
+					},
 				},
-			});
+				permissions.canPublish,
+			);
 
 			addItemIf(
 				items,
@@ -827,20 +848,26 @@
 					});
 				}
 
-				items.push({
-					component: 'WorkflowActionButton',
-					props: {
-						// 	{{ submission.status === getConstant('STATUS_PUBLISHED') ? publishLabel : schedulePublicationLabel }}
+				// Saving the stage and issue needs permission to edit the publication
+				addItemIf(
+					items,
+					{
+						component: 'WorkflowActionButton',
+						props: {
+							// 	{{ submission.status === getConstant('STATUS_PUBLISHED') ? publishLabel : schedulePublicationLabel }}
 
-						label:
-							submission.status === pkp.const.submission.STATUS_PUBLISHED
-								? t('publication.publish')
-								: t('editor.submission.schedulePublication'),
-						isSecondary: true,
-						action:
-							WorkflowActions.WORKFLOW_ASSIGN_TO_ISSUE_AND_SCHEDULE_FOR_PUBLICATION,
+							label:
+								submission.status === pkp.const.submission.STATUS_PUBLISHED
+									? t('publication.publish')
+									: t('editor.submission.schedulePublication'),
+							isSecondary: true,
+							action:
+								WorkflowActions.WORKFLOW_ASSIGN_TO_ISSUE_AND_SCHEDULE_FOR_PUBLICATION,
+						},
 					},
-				});
+					permissions.canEditPublication ||
+						!requiresPublicationStage(selectedPublication),
+				);
 			} else if (
 				selectedPublication.status === pkp.const.publication.STATUS_SCHEDULED
 			) {
--- a/lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/workflowConfigEditorialOPS.js
+++ b/lib/ui-library/src/pages/workflow/composables/useWorkflowConfig/workflowConfigEditorialOPS.js
@@ -114,7 +114,12 @@
 			return items;
 		},
 
-		getActionItems: ({submission, selectedStageId, selectedReviewRound}) => {
+		getActionItems: ({
+			submission,
+			selectedStageId,
+			selectedReviewRound,
+			permissions,
+		}) => {
 			const items = [];
 			const publicationId = getLatestPublication(submission)?.id;
 
@@ -129,8 +134,9 @@
 						actionArgs: `publication_${publicationId}_titleAbstract`,
 					},
 				},
-				getActiveStage(submission).id ===
-					pkp.const.WORKFLOW_STAGE_ID_PRODUCTION,
+				permissions.canPublish &&
+					getActiveStage(submission).id ===
+						pkp.const.WORKFLOW_STAGE_ID_PRODUCTION,
 			);
 
 			addItemIf(
--- a/lib/ui-library/src/pages/workflow/composables/useWorkflowPermissions.js
+++ b/lib/ui-library/src/pages/workflow/composables/useWorkflowPermissions.js
@@ -68,6 +68,7 @@
 				hasIntersection(productionStage.currentUserAssignedRoles, [
 					pkp.const.ROLE_ID_SITE_ADMIN,
 					pkp.const.ROLE_ID_MANAGER,
+					pkp.const.ROLE_ID_SUB_EDITOR,
 				])
 			) {
 				canPublish = true;
@@ -84,9 +85,8 @@
 			canAccessEditorialHistory = true;
 		}
 
-		if (canPublish || canEditPublication) {
-			canChangeSubmissionLanguage = true;
-		}
+		// The language is saved with the publication's metadata
+		canChangeSubmissionLanguage = canEditPublication;
 
 		return {
 			canAccessPublication,
```

</details>

On a journal, publishing first saves the version's stage and issue, which needs permission to edit the publication. Until that is done, the button is hidden from a user who may not edit. `requiresPublicationStage()` is the existing check, now shared with the button.

The full diff adds `useWorkflowPermissions.test.js`, on which roles may publish and who may change the language. The buttons have no unit test.

**3.5** gets the same change of `useWorkflowPermissions` and of the Production-stage buttons. It has no such button on the Submission stage.

**To look at:**

- Assistants on Production (Layout Editor, Proofreader) keep getting no publishing buttons, as decided. The server still accepts a publish request from them.
- Assistants and recommend-only editors no longer see the stage's "Schedule For Publication" ("Post the preprint" on OPS), which led them to a page with nothing to press.
- "Change" beside the submission's language now follows the permission to edit the publication alone; managers always have it.
- Someone assigned twice, once to decide and once only to recommend, still counts as recommend-only.

Effort: small, because one role joins the rule and the rest is buttons asking it.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/section-editor-not-offered-publish/walk.js)
  (helpers in `lib.js` beside it) reads `dbarnes`'s pages first, then
  takes steps 1–5 as `dbuskins` on the three apps, pressing through
  whatever is offered. `MODE=nb` reads the roles the fix must not
  change: `minoue`
  assigned "recommend only" (OJS 2, OMP 6; on OPS `dbarnes` first ticks
  the box on Stephanie Berardo's assignment on preprint 1, since the
  dataset's server has no such assignment), `gcox` as Layout Editor
  (OJS 5, OMP 4), the author (`ddiouf` OJS 5, `aclark` OMP 1, `ccorino`
  OPS 1), `rvaca` as manager, and an editor whose edit permission
  `dbarnes` unticks first (`sberardo` OJS 6, `dbuskins` OMP 1 and OPS
  1). `MODE=guest` (OJS) takes steps 6 to 9: the invitation, its
  acceptance through the email's link, both assignments with the
  window's boxes read and left as they arrive, then steps 2 to 5 as the
  Guest Editor (it presses "Create New Version" at step 5, so the
  offered "Unpublish" is not pressed). Run on a dataset install:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/section-editor-not-offered-publish/walk.js`,
  with `PKP_E2E_LINE=stable-3_5_0` in front for 3.5, and `MODE=guest`
  with `ojs` in place of `all`. On `main` each fix was tried with the
  walks above and `MODE=nb` with it in and out; on 3.5
  `fix-ojs-3_5.diff` with `MODE=guest` and `MODE=nb`, in only; the
  dataset reloaded before each walk.
- The workflow stage's "Schedule For Publication" buttons were read in
  the code; on screen only the Production one was pressed (OJS, OPS).
- Tips walked (PostgreSQL, PHP 8.3, the dataset of pkp/datasets
  4442b7e2, 2026-12-08, reloaded before each walk): `main` OJS
  a57f39a5c9, OMP fd3bb1bfe, OPS 309f8eef78, pkp-lib ec9b4fe8c2,
  ui-library 33d2f897; `stable-3_5_0` OJS
  de74352074, OMP 9728fe15e, OPS d32fe2c0b1, pkp-lib ce61febf00,
  ui-library da8eeb50. On 3.5 the walk read the same as on `main` on
  the three apps, the Guest Editor's included (its group has the same
  registry line there); its ui-library holds the same managers-only
  list and its pkp-lib the same `authorize()` lines. The fault does not depend
  on the database.
- 3.4 and 3.3 (lib/pkp `origin/stable-3_4_0` c0bff44f51 and
  `origin/stable-3_3_0` 1b0700cb7f; apps `upstream/` OJS 792fe5d38b and
  51f4b53f37, OMP a8de4e90f and 3dac4736c, OPS 145015da42 and
  d9d32f946c): `PKPWorkflowHandler` sets `$canPublish` for a stage
  assignment on Production in any editorial user group (manager,
  sub-editor, assistant) unless it is "recommend only". OJS's and OPS's
  `templates/workflow/workflow.tpl` draw the buttons on `$canPublish`;
  OMP's draws them on `$canAccessProduction`, which a series editor
  assigned on Production also has.
- ore (pkp/ojs `ore` 785159b026, ui-library 8b799900, read only):
  the same managers-only list in `useWorkflowPermissions.js`.
- Introduced: `git blame` on the list names 80daa02d (2024-10-16),
  which moved the function into its own file; `git log -S` finds the
  list first in 619f90a9, "I7495 new workflow page (#418)". The commit is in ui-library's tag `3_5_0-0`. The later
  commit titled "Permission logic improvements to be consistent with
  3.4" is 4a065766 (2025-02-03); in this function it removed the author
  role from two other lists.
- Upstream search (2026-12-08 and 2026-12-09; pkp/pkp-lib,
  pkp/ui-library, pkp/ojs, pkp/omp, pkp/ops, issues and pull requests,
  open and closed): only `pkp/pkp-lib#13808` is this fault, and no pull
  request names it. `pkp/pkp-lib#6875` and
  `pkp/pkp-lib#6324` (both closed in 2023) are an older fault on 3.2
  and 3.3: a user holding a manager's role and assigned as section
  editor or moderator could not publish.
- The refusal met with `fix.diff` alone: the panel's save,
  `PUT /api/v1/submissions/6/publications/7` (the section editor with
  the box unticked) and `PUT /api/v1/submissions/5/publications/6` (the
  Guest Editor), answered 401, through `PublicationWritePolicy` and
  `PublicationCanBeEditedPolicy`.
- Not driven: "Unschedule" (no scheduled version in the Steps); an
  assistant's publish request (the screens never offer it); a journal
  editor without the edit permission (the Guest Editor included)
  publishing a version whose issue and stage are already saved; the
  Guest Editor on 3.4 (read in the code: `PKPWorkflowHandler` gives
  `$canPublish` to their stage assignment as to a section editor's).
- The issue's one comment, by a team member, defers it to a 3.5 patch
  release.
