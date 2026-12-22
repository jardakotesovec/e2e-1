# What every feature meets on 3.5

Differences from `main` that more than one feature runs into, so that a
build-out does not find them again. Leads for a session's work, never
evidence: a spec's claim rests on its own drive. A build adds a line
when a second feature would meet the same thing (`VERSIONS.md` step 3).

## Handled in the library

- **Publishing.** 3.5 publishes a submission only from Copyediting or
  Production, and an article only in an issue. A seed with
  `published: true` and no `decisions` or `reviewRounds` therefore skips
  review first, and an article with no `issue` goes into the journal's
  current issue; a journal without one gets a published
  "Vol. 1 No. 1 ({this year})". A test that lists a journal's issues or
  a submission's decisions sees them.
- **Reviewer recommendations** (OJS) are a fixed list, stored as
  `recommendation`; `main`'s are records a journal edits.
- **The workflow side menu** lists the publication pages once, straight
  under "Publication", with no node per version, and a page's address
  carries `publication_{page}` without a publication id.
  `WorkflowPage.js` hides both.
- **The public menus' toggles** are links, not buttons.
- **A plugin's templates** are named after the journal, press or server
  of the request, so seeding code that opens a plugin's window registers
  them first (OMP's `SubmissionScenarioBuilder.php`).

## Met in each feature's own tests

- **The submission wizard's steps** are Details, Upload Files,
  Contributors, For the Editors, Review; `main` starts with Upload
  Files. A test that submits through the wizard asserts `main`'s order.
- **Tasks & discussions** is another screen on 3.5 (U37).
- **An editor reads a review** in the "Read Review" window ("Review:
  {submission title}", confirmed with "Confirm"); `main`'s "Review
  Details" window with "Mark as Complete" is not on 3.5. Use
  `openReadReview` and `confirmReview`; `openReviewDetails`,
  `closeReviewDetails` and `markReviewComplete` are left out of the 3.5
  page object.
- **A publication page's address written out in a test** carries
  `main`'s publication id and opens another page on 3.5. Go through
  `WorkflowPage`, or write `publication_{page}`.
- **The article page's issue step** in the workflow is headed "Issue"
  where `main` has "Publication Settings".
- **Seed keys with nothing behind them on 3.5** answer 400 or 500:
  `enablePublicComments`, `contributors` (contributor types),
  `articleNumber` and `enableArticleNumber`, `metadata.dataCitations`,
  a JATS file's visibility, media variants, typed editorial tasks,
  `plugins.eidostheme` (3.5 ships the default theme alone) and
  `plugins.doajplugin` (3.5's DOAJ is an import/export plugin). Check
  whether the scenario is for something 3.5 does not have before
  touching the seeding code.
