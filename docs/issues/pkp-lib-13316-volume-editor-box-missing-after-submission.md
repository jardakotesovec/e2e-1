# After submission, nobody can tick an Edited Volume's volume-editor box, so its book page credits every contributor

- **Severity** medium
- **Effort** medium
- **Kind** regression
- **Affects**
  - main: none (the box gave way to the "Volume editor" contributor role, [omp 20e8a26c9](https://github.com/pkp/omp/commit/20e8a26c91bf2e372ec130b0b2723799d351828c); the fix is for 3.5 only)
  - 3.5: OMP (every release from 3.5.0-0)
  - 3.4: none (code)
  - 3.3: none (code)
- **Introduced** `pkp/pkp-lib#10454` for `pkp/pkp-lib#7495` · [be3be14eff](https://github.com/pkp/pkp-lib/commit/be3be14eff471d613a2c5509d5d605196fd83817) · 2024-09-19 · Jarda Kotěšovec (jardakotesovec); seen from `pkp/pkp-lib#11111` for `pkp/pkp-lib#10766` · [0daad598b6](https://github.com/pkp/pkp-lib/commit/0daad598b67301f295d7cde10f29c416d38634cd) · 2025-03-18 · Alec Smecher (asmecher)
- **Upstream** pkp/pkp-lib#13316 (open), this report's origin; pkp/pkp-lib#13548 (open), the same fault seen on the book page, which this fix covers
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), rows `pkp/pkp-lib#13316` and `pkp/pkp-lib#13548`
- **Checked** 2026-12-09, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

On a press running 3.5, the workflow's contributor "Edit" window has
no "Volume Editor" box ("Identify this contributor as the editor of
this volume."), although the submission wizard offers it for an
Edited Volume. Once a book is submitted, no editor, manager or author
can tick or untick it.

The book page names a volume's editors only when at least one
contributor has that box ticked. Otherwise, as for an Edited Volume
whose author left the box unticked in the wizard, or a Monograph
switched to Edited Volume later, the page lists every contributor,
chapter authors included, under "Authors".

`main` does not show this: there the box was replaced by the "Volume
editor" contributor role, which the workflow's form offers.

## Impact

- **Lost**: the book page's credit line, the authorship record of an
  Edited Volume: its editors appear as plain authors beside the
  chapter authors. No message says the box is missing.
- **Who**: editors, managers and authors who edit an Edited Volume's
  contributors after submission; every reader of that book's page.
- **Way round**: none on screen after submission. Off screen, a REST
  API contributor edit that sends `"isVolumeEditor": true` stores it,
  since the API accepts the field.

Medium: the public credit line of an Edited Volume is wrong and stays
wrong, while the book's content, chapters and chapter authors are
right. It would be high if most of a press's books were Edited
Volumes and their authors rarely ticked the box at submission.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for OMP `stable-3_5_0`, loaded from
  pkp/datasets. Its submission 2, "The West and Beyond: New
  Perspectives on an Imagined Region", is an Edited Volume in external
  review with eight contributors: Alvin Finkel ("Author"), Sarah Carter
  and Peter Fortna ("Volume editor"), and five chapter authors. None has
  the volume-editor box ticked.

Steps:

1. Sign in as `dbarnes`.
2. Open submission 2, "The West and Beyond"
   (`/index.php/publicknowledge/dashboard/editorial?workflowSubmissionId=2`).
3. Press "Accept Submission", then "Skip this email" and "Record
   Decision". The book moves to Copyediting, where an editor can
   preview its page.
4. Under "Publication", open "Contributors".
5. Press "Edit" beside "Sarah Carter".
6. Look through the form below "Contributor's role" for "Volume
   Editor".
7. Tick "Identify this contributor as the editor of this volume." and
   press "Save".
8. Open the book page's preview
   (`/index.php/publicknowledge/catalog/book/2`).

**Expected**: step 6 shows the "Volume Editor" box, as the wizard's
"Add Contributor" window does for an Edited Volume. After step 7 the
book page lists only Sarah Carter, as "Sarah Carter (ed)".

**Observed**: the form ends at "Publication Lists"; it has no "Volume
Editor" box, so step 7 cannot be taken. The book page lists every
contributor under "Authors":

```
Authors
Alvin Finkel, ; Sarah Carter; Peter Fortna; Gerald Friesen; Lyle Dick; Winona Wheeler; Matt Dyce; James Opp
```

Control: as `dbarnes`, "New Submission" with "Edited Volume" chosen,
step "Contributors", "Add Contributor": the window ends with "Volume
Editor" and the box "Identify this contributor as the editor of this
volume.".

On `main` the window has no such box either, by design: the "Volume
editor" contributor role took its place, and the book page lists
"Sarah Carter (ed)" and "Peter Fortna (ed)".

## Cause

OMP adds the box in its own contributor form,
`APP\components\forms\publication\ContributorForm::__construct()`
(`classes/components/forms/publication/ContributorForm.php`, line 28):
the field `isVolumeEditor` is added when the submission's `workType`
is `WORK_TYPE_EDITED_VOLUME`. The wizard builds that form through
OMP's `ContributorsListPanel` (`pages/submission/SubmissionHandler.php`
`getContributorsListPanel()`), so it offers the box.

The 3.5 workflow does not. Its contributor form is built once per
dashboard page, before any submission is known:
`PKPDashboardHandler::index()` (pkp-lib
`pages/dashboard/PKPDashboardHandler.php`, line 137) calls
`new ContributorForm('emit', [], null, $context)` on pkp-lib's base
class, and sends it to the page as `componentForms.contributorForm`.
ui-library's `contributorManagerStore.js` (line 21) gives that one form
to every submission's "Contributors" page. OMP's class is never used
there, and it could not be: it requires a `Submission`, and the
dashboard has none to give.

What should hold: the workflow edits a contributor with the form the
app builds for that submission, as 3.4's workflow did. OMP 3.5 still
has the overrides that did so,
`WorkflowHandler::getContributorsListPanel()` and
`AuthorDashboardHandler::getContributorsListPanel()`, but no page
reaches them any more: every op of `PKPWorkflowHandler` and
`PKPAuthorDashboardHandler::submission()` redirects to the dashboard.

The stored value still works. The REST API's contributor schema
(`schemas/author.json`) takes `isVolumeEditor`, the wizard stores it,
and `CatalogBookHandler::book()` (lines 241–245) passes the
contributors who have it to `authors.tpl`, which shows only them, as
"(ed)", on an Edited Volume. With none, `authors.tpl` falls back to
every contributor (line 23), which is what `pkp/pkp-lib#13548`
reports.

Reach:

- Every way into the 3.5 workflow (the editorial dashboard, an
  author's "My Submissions") takes its form from the same
  `componentForms`, so authors lose the box after submission too
  (read in the code; the editor's path walked).
- A Monograph switched to "Edited Volume" from the workflow's header
  gets no box either (walked: Monograph 1, "The ABCs of Human
  Survival").
- No stored data is wrong: values set in the wizard, or carried over
  from an upgrade, are kept, since the workflow's form neither shows
  nor sends the field (read in the code).
- OJS and OPS: no work types. OPS's `ContributorForm` adds nothing; OJS
  has none (read in the code).

## Proposed fix

Proposed, for `stable-3_5_0` only: let OMP supply the dashboard's
contributor form, box included, and have the workflow drop the box for
a submission that is not an Edited Volume
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/volume-editor-box-missing-after-submission/fix.diff),
against the OMP app root):

- pkp-lib `PKPDashboardHandler`: build the form in a new
  `protected function getContributorForm(Context $context): ContributorForm`,
  as the same class already leaves `getSubmissionFiltersForm()` to the
  app.
- OMP `pages/dashboard/DashboardHandler.php`: override it to return
  OMP's `ContributorForm`.
- OMP `ContributorForm::__construct()`: take `?Submission`, as its
  parent does, and add the box when there is no submission or the
  submission is an Edited Volume. The wizard passes its submission and
  is unchanged.
- ui-library `contributorManagerStore.js`, the one place that knows
  which submission the form is for:

```js
const submissionForm = computed(() => {
	const hasVolumeEditorBox = form.value.fields.some(
		(field) => field.name === 'isVolumeEditor',
	);
	if (
		!hasVolumeEditorBox ||
		props.submission.workType === pkp.const.WORK_TYPE_EDITED_VOLUME
	) {
		return form.value;
	}
	return {
		...form.value,
		fields: form.value.fields.filter((field) => field.name !== 'isVolumeEditor'),
	};
});
```

The test for the field comes first on purpose. OJS and OPS send
neither `workType` nor `WORK_TYPE_EDITED_VOLUME`, so the work-type test
alone would read `undefined === undefined` there and pass by accident;
with the field test, the store leaves any form without the box alone.
The copy is shallow because the form object is shared by every
submission the page opens (`useForm()` wraps it in a `ref()`), and
`ContributorsListPanel` deep-copies it again before editing.

Tried on 3.5: with the fix, step 6 shows "Volume Editor" with the box,
step 7's save answers 200 with `"isVolumeEditor": true`, and the book
page lists only "Sarah Carter (ed)". A Monograph switched to "Edited
Volume" in the header gets the box at once (without the fix it gets
none). A book that is not an Edited Volume, Monograph 1, shows no box
with the fix or without it, and the wizard still offers the box for a
new Edited Volume.

- **Alternatives**: always showing the box in the workflow (the
  simplest change, suggested on pkp/pkp-lib#13316) offers on a
  Monograph a box that does nothing there. Fetching a per-submission
  form from the API, as the workflow's publication forms do
  (`_components/<form>`), follows a pattern the 3.5 workflow has, but
  needs a new endpoint and a rewrite of the store for one field.
  Bringing `main`'s "Volume editor" role to 3.5 means a schema change
  and a migration, too much for an LTS branch.
- **What goes with it**: no data repair and no API change. No plugin
  hook changes; a plugin that subclasses `PKPDashboardHandler` gains a
  method it may override. OMP's two unreachable
  `getContributorsListPanel()` overrides can stay; the fix does not use
  them. The guard: an e2e scenario on the 3.5 line, "an editor ticks
  an Edited Volume's volume-editor box after submission and the book
  page credits only that contributor". Nothing to do on `main`, 3.4 or
  3.3.

Medium: a few lines each, but in three repositories (pkp-lib, OMP and
ui-library) that must land together, with a JavaScript build.

## Alternative proposed fix

A second design for the same fault, made without seeing the proposal above, so that the maintainer can compare the two.
Full diff, tests included: [alternative-fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/volume-editor-box-missing-after-submission/alternative-fix-ojs.diff), [alternative-fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/volume-editor-box-missing-after-submission/alternative-fix-omp.diff), [alternative-fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/volume-editor-box-missing-after-submission/alternative-fix-ops.diff).

**What differs:** the two put the rule in different places.

- **The first** keeps one contributor form for the whole dashboard page. OMP adds the box to it, and the browser takes the box out again for books that are not Edited Volumes. It is the smaller change.
- **This one** asks the server for the form of the submission on screen, as 3.5 already does for the metadata form. The rule then lives only in OMP's `ContributorForm`, which the submission wizard uses too. It needs a new API route and touches all three apps; the first considered this way and turned it down as too much for one field.

**Tried** on 3.5. OMP: on an Edited Volume "Edit" offered the "Volume Editor" box, ticking it was saved, and the book page then credited that person alone. A Monograph showed no box, and got it without a reload once it was switched to Edited Volume with "Contributors" open. The wizard still offered the box. OJS, OMP and OPS: a contributor could be added and edited in the workflow. The unit test passes on OMP; the code style checks were not run.

Let the workflow ask the server for the contributor form of the submission it shows, the way it already gets the metadata form: a `_components/…` route in pkp-lib and one method an app overrides, like `getMetadataForm()`. OMP's own `ContributorForm` then decides about the "Volume Editor" box in the workflow as it does in the wizard. The copy built once per dashboard page, before any submission is known, goes away.

<details>
<summary>The change, 189 lines without the tests</summary>

```diff
--- a/api/v1/submissions/SubmissionController.php
+++ b/api/v1/submissions/SubmissionController.php
@@ -18,6 +18,7 @@
 namespace APP\API\v1\submissions;
 
 use APP\components\forms\publication\CatalogEntryForm;
+use APP\components\forms\publication\ContributorForm;
 use APP\components\forms\publication\MetadataForm;
 use APP\components\forms\publication\PublicationLicenseForm;
 use APP\components\forms\submission\AudienceForm;
@@ -170,5 +171,14 @@
         $submissionLocale = $submission->getData('locale');
 
         return response()->json($this->getLocalizedForm($publicationLicenseForm, $submissionLocale, $locales), Response::HTTP_OK);
+    }
+
+    /**
+     * Get the form for adding or editing a contributor, using the
+     * press-specific form that offers the volume editor box for edited volumes.
+     */
+    protected function getContributorForm(string $url, array $locales, Submission $submission, Context $context): ContributorForm
+    {
+        return new ContributorForm($url, $locales, $submission, $context);
     }
 }
--- a/lib/pkp/api/v1/submissions/PKPSubmissionController.php
+++ b/lib/pkp/api/v1/submissions/PKPSubmissionController.php
@@ -35,6 +35,7 @@
 use Illuminate\Support\LazyCollection;
 use PKP\affiliation\Affiliation;
 use PKP\components\forms\FormComponent;
+use PKP\components\forms\publication\ContributorForm;
 use PKP\components\forms\publication\PKPCitationsForm;
 use PKP\components\forms\publication\PKPMetadataForm;
 use PKP\components\forms\publication\PKPPublicationIdentifiersForm;
@@ -117,6 +118,7 @@
         'getPublicationIdentifierForm',
         'getPublicationLicenseForm',
         'getPublicationTitleAbstractForm',
+        'getPublicationContributorForm',
         'getChangeLanguageMetadata'
     ];
 
@@ -320,6 +322,7 @@
                 Route::get('metadata', $this->getPublicationMetadataForm(...))->name('submission.publication._components.metadata');
                 Route::get('reference', $this->getPublicationReferenceForm(...))->name('submission.publication._components.reference');
                 Route::get('titleAbstract', $this->getPublicationTitleAbstractForm(...))->name('submission.publication._components.titleAbstract');
+                Route::get('contributor', $this->getPublicationContributorForm(...))->name('submission.publication._components.contributor');
                 Route::get('changeLanguageMetadata', $this->getChangeLanguageMetadata(...))->name('submission.publication._components.changeLanguageMetadata');
             })->whereNumber(['submissionId', 'publicationId']);
         });
@@ -405,6 +408,7 @@
                 'getPublicationIdentifierForm',
                 'getPublicationLicenseForm',
                 'getPublicationTitleAbstractForm',
+                'getPublicationContributorForm',
                 'getChangeLanguageMetadata'
             ]
         )) {
@@ -2145,6 +2149,34 @@
         $titleAbstract = new TitleAbstractForm($data['publicationApiUrl'], $locales, $data['publication']);
 
         return response()->json($this->getLocalizedForm($titleAbstract, $submissionLocale, $locales), Response::HTTP_OK);
+    }
+
+    /**
+     * Get the form to add or edit a contributor of the publication
+     */
+    protected function getPublicationContributorForm(Request $illuminateRequest): JsonResponse
+    {
+        $data = $this->getSubmissionAndPublicationData($illuminateRequest);
+
+        if (isset($data['error'])) {
+            return response()->json(['error' => $data['error']], $data['status']);
+        }
+
+        $submission = $data['submission']; /** @var Submission $submission */
+        $context = $data['context']; /** @var Context $context */
+        $locales = $this->getPublicationFormLocales($context, $submission);
+        $contributorForm = $this->getContributorForm($data['publicationApiUrl'] . '/contributors', $locales, $submission, $context);
+
+        return response()->json($this->getLocalizedForm($contributorForm, $submission->getData('locale'), $locales), Response::HTTP_OK);
+    }
+
+    /**
+     * Get the form for adding or editing a contributor. Applications may
+     * override this to supply their own form.
+     */
+    protected function getContributorForm(string $url, array $locales, Submission $submission, Context $context): ContributorForm
+    {
+        return new ContributorForm($url, $locales, $submission, $context);
     }
 
     /**
--- a/lib/pkp/pages/dashboard/PKPDashboardHandler.php
+++ b/lib/pkp/pages/dashboard/PKPDashboardHandler.php
@@ -22,7 +22,6 @@
 use APP\handler\Handler;
 use APP\template\TemplateManager;
 use PKP\components\forms\decision\LogReviewerResponseForm;
-use PKP\components\forms\publication\ContributorForm;
 use PKP\controllers\grid\users\reviewer\PKPReviewerGridHandler;
 use PKP\core\JSONMessage;
 use PKP\core\PKPApplication;
@@ -133,14 +132,6 @@
 
         $filtersForm = $this->getSubmissionFiltersForm($userRoles, $context);
 
-        // ContributorsForm
-        $contributorForm = new ContributorForm(
-            'emit',
-            [],
-            null,
-            $context
-        );
-
         $selectRevisionDecisionForm = new \PKP\components\forms\decision\SelectRevisionDecisionForm();
         $selectRevisionRecommendationForm = new \PKP\components\forms\decision\SelectRevisionRecommendationForm();
 
@@ -170,7 +161,6 @@
                     'isReviewerSuggestionEnabled' => (bool)$context->getData('reviewerSuggestionEnabled'),
                 ],
                 'componentForms' => [
-                    'contributorForm' => $contributorForm->getConfig(),
                     'logResponseForm' => $logResponseForm->getConfig(),
                 ]
             ]
--- a/lib/ui-library/src/managers/ContributorManager/contributorManagerStore.js
+++ b/lib/ui-library/src/managers/ContributorManager/contributorManagerStore.js
@@ -1,11 +1,10 @@
 import {defineComponentStore} from '@/utils/defineComponentStore';
 
-import {computed} from 'vue';
+import {computed, watch} from 'vue';
 import {useUrl} from '@/composables/useUrl';
 import {useLocalize} from '@/composables/useLocalize';
-import {useForm} from '@/composables/useForm';
+import {useFetch} from '@/composables/useFetch';
 import {useDataChanged} from '@/composables/useDataChanged';
-import {useDashboardPageStore} from '@/pages/dashboard/dashboardPageStore.js';
 
 export const useContributorManagerStore = defineComponentStore(
 	'contributorManager',
@@ -16,20 +15,37 @@
 			`submissions/${props.submission.id}/publications/__publicationId__`,
 		);
 
-		const dashboardStore = useDashboardPageStore();
+		// The form depends on the submission, e.g. on the work type in OMP
+		const {apiUrl: contributorFormUrl} = useUrl(
+			computed(
+				() =>
+					`submissions/${props.submission.id}/publications/${props.publication.id}/_components/contributor`,
+			),
+		);
+		const {data: contributorForm, fetch: fetchContributorForm} =
+			useFetch(contributorFormUrl);
 
-		const {form, setLocalesForSubmission} = useForm(
-			dashboardStore.componentForms.contributorForm,
+		watch(
+			[
+				contributorFormUrl,
+				() => props.submission.workType,
+				() => props.canEdit,
+			],
+			() => {
+				if (props.canEdit) {
+					fetchContributorForm();
+				}
+			},
+			{immediate: true},
 		);
 
-		setLocalesForSubmission(props.submission);
-
 		const {triggerDataChange} = useDataChanged();
 
 		const contributorsListPanelProps = computed(() => {
 			return {
-				canEditPublication: props.canEdit,
-				form: form.value,
+				// Contributors can be edited once their form has arrived
+				canEditPublication: props.canEdit && !!contributorForm.value,
+				form: contributorForm.value ?? {},
 				id: 'contributors',
 				items: props.publication.authors,
 				title: t('publication.contributors'),
```

</details>

The full diffs also drop that form from three Storybook mocks. OMP's adds `tests/classes/submission/ContributorFormTest.php`: the submissions API's form has the box for an Edited Volume and not for a Monograph. OJS's names the new component in the API description. OPS takes the lib parts alone.

Always sending the box from OMP's dashboard and hiding it on screen by work type was turned down: it would be a second copy of the rule.

What changes for others: the list shows at once, but "Add Contributor" and "Edit" appear when the form has arrived. A plugin that changes the form through `Form::config::before` now meets it in the API request, not in the dashboard page's.

Look at a Monograph switched to Edited Volume with "Contributors" open: the box should come without a reload. Books whose page credits every contributor stay so until someone ticks the box.

This is for 3.5 only; on `main` a contributor role replaced the box.

Effort: medium, a new API route and the workflow's contributor list in all three apps.

## Evidence

- Kept script:
  [shared/playwright/checks/issues/volume-editor-box-missing-after-submission/walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/volume-editor-box-missing-after-submission/walk.js)
  with its `lib.js`; its header gives the commands. It runs on an
  install loaded from PKP's default dataset (pkp/datasets 4442b7e2,
  2026-12-08), OMP only, PHP 8.3, PostgreSQL. No server error and no
  page error in any run.
- 3.5 (omp 9728fe15e; lib/pkp ce61febf00; ui-library da8eeb50): steps
  1–8 walked as written, and the wizard control. Step 3 is there
  because `Repository::canPreview()` lets nobody preview a book before
  Copyediting. Releases: `git tag --contains` puts be3be14eff,
  0daad598b6 and ui-library 006c9316 in every tag from `3_5_0rc2` and
  `3_5_0-0` on; `3_5_0-0`'s `PKPDashboardHandler.php` holds the same
  line 137.
- main (omp fd3bb1bfe; lib/pkp ec9b4fe8c2; ui-library 33d2f897): steps
  1–8 walked. Code: omp 20e8a26c9 (`pkp/omp#2164`, jyhein, merged
  2025-11-20) removed OMP's `ContributorForm` and `isVolumeEditor`,
  migrated the stored values to the `EDITOR` contributor role
  (`I857_ContributorRolesTypes`), and `CatalogBookHandler::book()`
  reads `Author::getIsEditor()`. `PKPDashboardHandler::index()` still
  builds the base form without a submission (line 148), and nothing in
  it depends on the submission any more.
- 3.4, code only (omp `upstream/stable-3_4_0` a8de4e90f; lib/pkp
  `origin/stable-3_4_0` c0bff44f51): the workflow and the author
  dashboard build OMP's `ContributorsListPanel` with the submission
  (`pages/workflow/WorkflowHandler.php`,
  `pages/authorDashboard/AuthorDashboardHandler.php`), and so OMP's
  `ContributorForm`, the same as 3.5's, box included.
- 3.3, code only (omp `upstream/stable-3_3_0` d63a38982; lib/pkp
  `origin/stable-3_3_0` 1b0700cb7f): `AuthorForm` reads and saves
  `isVolumeEditor`, and `authorForm.tpl` shows the checkbox for an
  Edited Volume.
- Introduced: `git blame` on 3.5's `PKPDashboardHandler.php` lines
  136–142 names be3be14eff (then `DashboardHandlerNext.php`, "Expose
  ContributorForm via dashboard"); ui-library 006c9316 ("Expose
  componentForms from dashboardStore", same author, 2024-10-23) made
  the store use it. Users meet the fault from 0daad598b6, which removed
  the old workflow that used OMP's form; a bisect lands there.
- Upstream: no other issue or pull request on pkp/pkp-lib, pkp/omp or
  pkp/ui-library about this fault (searched 2026-12-09).
  `pkp/pkp-lib#6197` and `pkp/pkp-lib#2426` (closed, 3.2 and earlier)
  are other faults of the same credit line.
- Fix trial, on 3.5 only:
  `PKP_E2E_LINE=stable-3_5_0 node bin/try-fix.js apply shared/playwright/checks/issues/volume-editor-box-missing-after-submission/fix.diff omp`
  (ui-library rebuilt), then the script's `steps`, `neighbour`,
  `worktype` and `wizard` modes with the fix, and `neighbour` and
  `worktype` again after the revert, each on a freshly reset install.
- The way round through the REST API: not sent by hand. With the fix,
  step 7's save is that request (`PUT …/contributors/<id>` with
  `"isVolumeEditor": true`), answered 200 with the value stored; the
  fix leaves the API's handler and schema as they are.
- Not walked: an author's own "My Submissions" view, where
  `useWorkflowConfigOMP.js` merges OJS's author config, which mounts the
  same `ContributorManager`; a value ticked in the wizard and carried
  through to submission (the wizard saves through the same API and
  schema as step 7).
- Seen and not followed: the book page's contributor line reads
  "Alvin Finkel, ; Sarah Carter; …", the dangling comma of
  [a report of its own](https://github.com/pkp/e2e/issues/758).
