# Editors see another answer than the reviewer chose on a radio or checkbox review-form question that had an option deleted

- **Severity** high
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OMP
  - 3.5: OJS, OMP (in the XML and PDF downloads; every release from 3.5.0-0)
  - 3.4: none (code; all code that reads an answer takes it as a position)
  - 3.3: none (code; all code that reads an answer takes it as a position)
- **Introduced** the downloads: `pkp/pkp-lib#10226` for `pkp/pkp-lib#9873` · [d5d08a789a](https://github.com/pkp/pkp-lib/commit/d5d08a789a7d2a1b0defe13e643c500b828409b8) · 2024-11-14 · RobA (MrRob100); the editor's windows ("Review Details", "Modify Review", the Activity Log's "View changes"), on `main` only: `pkp/pkp-lib#13176` for `pkp/pkp-lib#13117` · [b5c86a8cb7](https://github.com/pkp/pkp-lib/commit/b5c86a8cb74d5f3c3a910f58e9e1e62cd659181f) · 2026-08-18 · Taslan Graham (taslangraham)
- **Upstream** pkp/pkp-lib#13606 (open), this report's origin; no pull request names it. pkp/pkp-lib#2477 (open), covering the cause: radio and checkbox answers stored as the option's position
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13606`; spec U29 [A22](https://github.com/pkp/e2e/blob/main/docs/specs/U29-review-setup-and-review-forms.md#a22)
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-mythos-5-2, parts on claude-opus-5-5

Update 2026-12-21: "Modify Review" and the Activity Log on `main`,
read only in the code before, were walked (Steps 12 to 17); they show
the same wrong answers, and an editor's save there reaches authors one
option off.

## Summary

An editor who opens a review made on a review form is shown other
answers than the reviewer gave, on a "Radio buttons" or "Checkboxes"
question that lost one of its response options. On a question with the
options A, B, C and D whose B was deleted, a reviewer who chose D is
shown as having chosen C, one who chose C as having chosen nothing, and
one who ticked C and D as having ticked only C; only an answer on A
reads right. Every review made on such a form is exposed, because an
option can be deleted only before the form's first review request, or
on a copy of the form before any review.

The answers the reviewers gave are stored intact; they are misread
when shown. On `main`, "Review Details", its "Modify Review", the
Activity Log's "View changes" and the review's XML download misread
them, and nothing tells the editor. In "Modify Review" the save is
refused while a ticked box sits on C, and an editor who picks C and
saves stores an answer that the reviewer's own review and the decision
email to the author read as D. On 3.5 the editor's review window is
right, and the XML and PDF downloads are wrong.

The deletion is the red "×" on an option in the review form's item
window, offered with no warning. A "Drop-down box" question that lost
an option reads right.

## Impact

- **Lost**: no stored answer is lost, but the editor reads wrong ones,
  and on `main` an editor's correction in "Modify Review" is either
  refused or saved one option off.
- **Who**: journal or press managers, editors, section or series
  editors and assistants, who read, correct and download reviews.
  Authors read the reviewer's answers right in their "Read Review" and
  in a decision email, unless an editor saved the review in "Modify
  Review" on `main`. Downloads an editor forwards carry the wrong
  answers, and so, on OJS `main`, do the published peer reviews (read
  in the code).
- **Way round**: on `main`, none in the editor's screens for a review
  already submitted. Drafting a decision email shows the right answers to the questions
  "Included in message to author". For later reviews a manager can
  "Copy" the form, delete the question in the copy, create it again
  with the options wanted and make the copy the active form.

High: a core task, reading a review, gives a wrong result on `main`
with nothing to tell it apart, after an ordinary edit of the form. That
`main` is not released does not lower it; 3.5 alone, where only the
downloads are wrong, would be medium.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` or for 3.5: OJS or OMP, the
  context `publicknowledge`. The two hold the submissions, users and
  review assignments below with the same ids.
- On OJS, submission 7, "Developing efficacy beliefs in the
  classroom": Aisla McCrae (`amccrae`) and Adela Gallego (`agallego`)
  have unanswered review requests, and Paul Hudson's review (no form)
  is completed. On OMP, submission 16, "A Designer's Log: Case Studies
  in Instructional Design": Al Zacharia (`alzacharia`) and Gonzalo
  Favio (`gfavio`) have unanswered requests, and Adela Gallego's review
  (no form) is completed.
- On a freshly loaded dataset an XML entry of "Download Review Form"
  works only after a first review PDF has been downloaded (spec U27
  [A49](https://github.com/pkp/e2e/blob/main/docs/specs/U27-reviewer-assignment-and-management.md#a49)),
  so step 8 downloads one.

Steps (OJS; OMP in brackets).

Setting up:

1. Sign in as `dbarnes` (password `dbarnesdbarnes`). Open Settings ›
   Workflow › "Review" › "Review Forms", press "Create Review Form",
   type the Title "lv9d review form" and press "Save".
2. On the form's row press "Edit", open the "Form Items" tab and press
   "Create New Item". Type the Item "lv9d radio", choose the Item type
   "Radio buttons (you can only choose one)", add the response options
   "lv9d Alpha", "lv9d Beta", "lv9d Gamma" and "lv9d Delta" with "Add
   Item", and press "Save". Create a second item the same way: "lv9d
   checkboxes", type "Checkboxes (you can choose one or more)",
   options "lv9d Red", "lv9d Yellow", "lv9d Green" and "lv9d Blue".
3. On the item "lv9d radio" press "Edit", press the red "×" at the end
   of the "lv9d Beta" row under "Response Options", and press "Save".
   Do the same on "lv9d checkboxes" with the "lv9d Yellow" row. Close
   the window.
4. Tick the form's "Active" box and press "OK".
5. Open the submission's workflow
   (`/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=7`,
   16 on OMP). On Aisla McCrae's [Al Zacharia's] row choose "Edit",
   choose "lv9d review form" under "Review Form" and press "OK". Do the
   same on Adela Gallego's [Gonzalo Favio's] row.
6. Sign in as `amccrae` [`alzacharia`] and open the review
   (`/index.php/publicknowledge/en/reviewer/submission/7`, 16 on OMP).
   Press "Accept Review, Continue to Step #2" (tick the privacy box
   when it shows), then "Continue to Step #3". Choose "lv9d Delta"
   under "lv9d radio", and tick "lv9d Green" and "lv9d Blue" under
   "lv9d checkboxes". On OJS, choose "Accept Submission" under
   "Recommendation" [OMP: the step has no "Recommendation"]. Press
   "Submit Review", then "OK".
7. Sign in as `agallego` [`gfavio`] and do the same, choosing "lv9d
   Gamma" under "lv9d radio" and ticking only "lv9d Blue".
8. Sign in as `dbarnes` and open the workflow of step 5. Press "Read
   Review" on Paul Hudson's [Adela Gallego's] row, then "Download
   Review Form" › "Editor Form Shows All Review Sections (PDF)", and
   close the window.

Reading:

9. Press "Read Review" on Aisla McCrae's [Al Zacharia's] row. The
   "Review Details" window opens [3.5: it is headed "Review:" and the
   submission's title, and shows the reviewer's form read-only].
10. Press "Download Review Form", pick "Editor Form Shows All Review
    Sections (XML)" and open the file.
11. [3.5 only: press "Download Review Form", pick "Editor Form Shows
    All Review Sections (PDF)" and open the file. On `main` this entry
    opens an "Error" window on any review made on a form, a separate
    fault:
    [U27 A55](https://github.com/pkp/e2e/blob/main/docs/issues/U27-A55-review-form-pdf-download-error-window.md).]

Modifying [`main` only: 3.5 has no "Modify Review", so a 3.5 reader
stops at step 11]:

12. In the window of step 9 press "Modify Review", then "Modify Review"
    in the "Modify this review?" dialog.
13. Press "Save Changes" without changing anything.
14. Close the windows. Press "Read Review" on Adela Gallego's [Gonzalo
    Favio's] row, then "Modify Review" and "Modify Review" again.
    Choose "lv9d Gamma" under "lv9d radio", the reviewer's own answer,
    and press "Save Changes".
15. Close the windows and press "Activity Log". On the line "The
    following was modified in this review: Review Form. Select "View
    changes" to see a detailed summary of all modifications." press the
    arrow, then "View changes".
16. Sign in as `agallego` [`gfavio`], open the review of step 7 and
    its "3. Download & Review" tab.
17. Sign in as `dbarnes`, open the workflow and press "Decline
    Submission". Read the email to the author, then press "Cancel" and
    "Cancel Decision".

**Expected**: in step 9 the window shows "lv9d Delta" under "lv9d
radio" and "lv9d Green" and "lv9d Blue" under "lv9d checkboxes". The
XML file of step 10 reads

```xml
<custom-meta><meta-name>lv9d radio</meta-name><meta-value>lv9d Delta</meta-value></custom-meta>
<custom-meta><meta-name>lv9d checkboxes</meta-name><meta-value>lv9d Green, lv9d Blue</meta-value></custom-meta>
```

and the PDF of step 11 marks the same three options. "Modify Review"
in step 12 has the same options chosen, and step 13 saves. In step 14
Review Details and "Modify Review" show "lv9d Gamma" and "lv9d Blue",
so the save changes nothing and step 15 finds no such line in the
Activity Log. Step 16 shows "lv9d Gamma" and "lv9d Blue", and the
email of step 17 quotes "lv9d Delta", "lv9d Green", "lv9d Blue" for
Aisla McCrae and "lv9d Gamma", "lv9d Blue" for Adela Gallego.

**Observed**:

- Step 9: Review Details shows "lv9d Gamma" under "lv9d radio" and
  only "lv9d Green" under "lv9d checkboxes" [3.5: the read-only form
  shows "lv9d Delta" chosen and "lv9d Green" and "lv9d Blue" ticked,
  as the reviewer left them].
- Step 10: the file, `submission_review_7-11.xml` [OMP:
  `submission_review_16-22.xml`], reads, on `main` and on 3.5:

  ```xml
  <custom-meta><meta-name>lv9d radio</meta-name><meta-value>lv9d Gamma</meta-value></custom-meta>
  <custom-meta><meta-name>lv9d checkboxes</meta-name><meta-value>lv9d Green</meta-value></custom-meta>
  ```

- Step 11 (3.5): `submission_review_7-11.pdf` [OMP:
  `submission_review_16-22.pdf`] marks "lv9d Gamma" under "lv9d radio"
  and only "lv9d Green" under "lv9d checkboxes".
- Step 12: "Modify Review" has "lv9d Gamma" chosen and only "lv9d
  Green" ticked.
- Step 13: the save is refused. The page shows "The form was not saved
  because 1 error(s) were encountered. Please correct these errors and
  try again.", the window's foot "Please correct one error." with
  "Jump to next error", nothing is marked beside any question, and
  "Save Changes" stays disabled. The request and its answer [OMP:
  assignment 22, no `reviewerRecommendationId`]:

  ```
  POST /index.php/publicknowledge/api/v1/submissions/7/reviewAssignments/11/review
  {"reviewerRecommendationId":1,"reviewFormResponses":{"1":2,"2":[1,2]}}
  422 {"reviewFormResponses":["The response submitted for the review question with element ID 2 is not valid."]}
  ```

- Step 14: Review Details shows nothing under "lv9d radio" and "lv9d
  Green" under "lv9d checkboxes"; "Modify Review" has no radio button
  chosen and "lv9d Green" ticked. With "lv9d Gamma" chosen, "Save
  Changes" answers "Your changes have been saved."
- Step 15: the line is there, by Daniel Barnes. "View changes" shows
  "lv9d Gamma" and "lv9d Green" under "UPDATED FORM RESPONSES", and
  nothing and "lv9d Green" under "PREVIOUS FORM RESPONSES". The
  reviewers' own submissions logged only "The round 1 review assigned
  to … has been completed.", with no answers to view.
- Step 16: the reviewer's own form has "lv9d Delta" chosen and "lv9d
  Blue" ticked.
- Step 17: the email quotes Adela Gallego [Gonzalo Favio] as "lv9d
  radio lv9d Delta lv9d checkboxes lv9d Blue", and Aisla McCrae [Al
  Zacharia] as "lv9d radio lv9d Delta lv9d checkboxes lv9d Green lv9d
  Blue".

Control: the same steps without the deletions of step 3 show and
download "lv9d Delta" and "lv9d Green, lv9d Blue", and step 13 saves;
a "Drop-down box" question that lost its second option shows and
downloads the option the reviewer chose.

## Cause

The reviewer's form stores a radio or checkbox answer as the option's
position in the list. In
`templates/reviewer/review/reviewFormResponse.tpl` (lib/pkp, lines 38
to 60) each box and button takes
`value=$smarty.foreach.responses.index`, as it has since 2014. A
drop-down on the same form posts the option's key (line 64).

Position and key part ways once an option is deleted.
`ReviewFormElementForm::deleteEntry()`
(`controllers/grid/settings/reviewForms/form/ReviewFormElementForm.php`,
line 192) unsets the option's key, and nothing renumbers the rest.
After step 3 the radio question is stored as
`{"0":"lv9d Alpha","2":"lv9d Gamma","3":"lv9d Delta"}`; step 6 stores
"lv9d Delta" as `2` and the two ticks as `[1,2]`, and step 7 stores
"lv9d Gamma" as `1` and "lv9d Blue" as `[2]`.

The item window offers that deletion, with no confirmation, for as long
as the form can be edited: `ReviewFormGridRow` gives a form its "Edit"
action only while its complete and incomplete counts are 0, and
`ReviewFormDAO` counts every review assignment on the form that was
not declined. A form is locked from the moment it is first given to a
reviewer, and "Copy" makes an unlocked form with the same items.

The code that reads a stored answer, here "the readers", took it as
a position until 3.5, and that code still does. The template itself does, for the reviewer's and the author's
read-only copy, and on 3.5 for the editor's review window too.
`ReviewerComments::getReviewFormComments()`
(`classes/mail/traits/ReviewerComments.php`, lines 125 to 126; the
reviews quoted into decision emails) and the Review Report plugin
first renumber the list with `ksort()` and `array_values()`, the fix
of `pkp/pkp-lib#2437` in 2017.

The review download that 3.5 added looks the answer up as a key
instead. `PKPReviewController::generateXML()`
(`api/v1/reviews/PKPReviewController.php`, lines 687 to 697) reads
`getLocalizedPossibleResponses()[$index]`, and
`templates/controllers/grid/users/reviewer/reviewDownload.tpl` (lines
75 to 90) compares the answer with each option's `$key`. In the radio
list key 2 is "lv9d Gamma", so the answer `2` prints as "lv9d Gamma".
In the checkbox list key 2 is "lv9d Green" and key 1 does not exist,
so the tick on "lv9d Blue" (position 2) prints as "lv9d Green" and the
tick on "lv9d Green" (position 1) is dropped.

On `main`, `pkp/pkp-lib#13176` built the editor's windows on the same
reading. `ReviewResource::getReviewFormElementPossibleResponses()`
(`api/v1/submissions/reviewAssignments/resources/ReviewResource.php`,
lines 170 to 185) gives each option its key as `value`. Review Details
prints, and "Modify Review" marks, the option whose value equals the
stored answer. Here the stored `1` (Gamma's position) has no key, as
key 1 was deleted, so it marks nothing. On 3.5 the
window drew the reviewer's own template, which is why it reads right
there.

"Modify Review" starts each question from the stored answer and posts
it back. `EditReview::isValidReviewFormFieldResponse()`
(`api/v1/submissions/reviewAssignments/formRequests/EditReview.php`,
lines 207 to 243) accepts an answer only when `array_key_exists()`
finds it among the keys, so a stored `1` is refused with 422. On a
checkbox question that `1` stays in the field's value and in every
post, since no box has the value `1` for the editor to untick, so that
review cannot be saved. An answer the editor picks is stored as the option's key, which the
template and `ReviewerComments` read as a position: "lv9d Gamma" (key
2) reads as "lv9d Delta" (position 2).

The Activity Log entry of that save is written by
`ReviewAssignmentController::editReview()` through
`Repository::formatReviewFormElementResponseForLogEntry()`
(`classes/submission/reviewAssignment/Repository.php`, lines 477 to
511), for the answers before and after. It stores the keyed options
with the raw answers, and
`SubmissionReviewEventLogGridHandler::formatReviewFormOptions()` marks
an option when its key is among them, so "View changes" shows the
answers as the editor's windows do. A reviewer's own submission writes
no such entry.

Reach, beyond what the Steps walk:

- "Author-Only Sections Displayed (XML)" runs the same lines as the
  editor's XML entry, and the author's "Read Review" includes the
  reviewer's template (read in the code).
- The public peer reviews on `main` (read in the code):
  `SubmissionPeerReviewResource::getReviewFormQuestions()`, behind
  `api/v1/peerReviews` and OJS's article page.
- Stored data: the reviewers' answers are right as positions; an
  editor's "Modify Review" save on `main` stores a key. A question keeps
  its gap for good, and "Copy" carries it into the new form
  (`ReviewFormGridHandler::copyReviewForm()` inserts each item whole;
  read in the code).
- A question whose stored keys start at 1, as the listing in
  `pkp/pkp-lib#2477` shows from an install of 2017, has every answer
  read one option early by the same lines, and the fix renumbers it
  from 0 too (read in the code; none could be made on screen).

## Proposed fix

A proposal: return the list of a radio or checkbox question keyed by
position from the one accessor every reader uses,
`ReviewFormElement::getLocalizedPossibleResponses()`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/review-form-deleted-option-wrong-answer/fix.diff)):

```diff
     public function getLocalizedPossibleResponses()
     {
-        return $this->getLocalizedData('possibleResponses');
+        $possibleResponses = $this->getLocalizedData('possibleResponses');
+        if (is_array($possibleResponses) && in_array($this->getElementType(), [self::REVIEW_FORM_ELEMENT_TYPE_CHECKBOXES, self::REVIEW_FORM_ELEMENT_TYPE_RADIO_BUTTONS])) {
+            return array_values($possibleResponses);
+        }
+        return $possibleResponses;
     }
```

It is the `array_values()` that `ReviewerComments::getReviewFormComments()`
and the Review Report plugin each apply for themselves, moved to the
class that knows the question's type. Their `ksort()` is left out
because the reviewer's template counts positions in the stored order
of the same localized list, so `array_values()` alone gives the
positions it wrote. A question whose languages hold different key sets
(`updateEntry()` can add a key at the end of one language's list) can
still read differently between a reviewer and an editor working in
different languages, before and after the fix; that is left out here
(read in the code).

Every reader named in the Cause calls this accessor, so each reads
what the reviewer's form wrote, with no change of its own: on `main`,
`ReviewResource` gives the options the values 0, 1, 2…, `EditReview`
accepts the same values back, and an editor's save stores a position,
as the reviewer's form does. A drop-down's list keeps its keys,
because its answers are keys. The item window and its "Response
Options" list read `getPossibleResponses(null)`, so they keep the
stored keys they need for their rows.

Tried on `main`, on OJS and OMP, over all seventeen steps. With the
fix, Review Details shows "lv9d Delta" and "lv9d Green", "lv9d Blue"
at step 9, the XML of step 10 reads as Expected, "Modify Review" marks
the reviewer's answers and step 13 saves. At step 14 the windows show
"lv9d Gamma" and "lv9d Blue", the save leaves the stored answers as
they were and logs no change, and the reviewer's own review and the
decline email read "lv9d Gamma", "lv9d Blue". The control cases read
the same with the fix in and out: two questions that never lost an
option and a drop-down that lost its second one show, download and save
through "Modify Review" the options the reviewer chose. The diff
applies as written to 3.5, where it was tried on OJS on 2026-12-09 and
gave the XML and the PDF of step 11 as Expected; the code it reaches
there has not changed since, and 3.5 has none of the editor's windows
the update walked.

**Alternatives**

- Store the option's key for radio buttons and checkboxes, as the
  drop-down does, which is what `pkp/pkp-lib#2477` asks for: change
  the reviewer's template, take the renumbering out of
  `ReviewerComments` and the plugin, and convert the stored answers.
  The readers added since 3.5 would then be right as they are. It
  needs a migration of `review_form_responses` and a plugin release,
  so it is not a change for 3.5; the accessor change does not stand
  in its way.
- Renumber the options when an item is saved (`array_values()` in
  `ReviewFormElementForm::execute()`), with a migration for the items
  already stored, the issue's second option. It stops new gaps, but
  the items already stored need the migration, which the accessor
  change does without.
- Renumber in each reader, the issue's first option. That is six
  places on `main` (the two downloads, `ReviewResource`, `EditReview`,
  the log's formatter and the public peer reviews) beside the email's
  own copy, and the next reader misses it again, as the download did.

**What goes with it**

- No data repair: the reviewers' answers are positions and stay valid.
  An answer an editor saved through "Modify Review" on such a question
  holds a key one option off, but only on `main`, which no release
  carries; an install running `main` would correct such a review by
  hand.
- The activity log draws each entry from the snapshot of options and
  answers it stored when it was written
  (`SubmissionReviewEventLogGridHandler::formatReviewFormOptions()`).
  Entries written after the fix hold positions; entries already
  written keep their keyed snapshot and show what they showed before.
- The copies of the renumbering in `ReviewerComments` and the Review
  Report plugin become no-ops and can go later.
- The test to add: a unit test of
  `ReviewFormElement::getLocalizedPossibleResponses()` with the lists
  `[0 => 'a', 2 => 'c', 3 => 'd']` and `[1 => 'a', 2 => 'b', 3 => 'c']`
  for each of the three types (lib/pkp has no test for review forms
  yet), and an end-to-end scenario that downloads and modifies a review
  answered on a question that lost an option.

Small: one method in lib/pkp and a unit test, with no data repair for
any release.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/review-form-deleted-option-wrong-answer/walk.js)
  (helpers in `lib.js` beside it) takes Steps 1 to 17 on OJS and OMP.
  On 3.5 it records that Review Details offers no "Modify Review" and
  skips steps 12 to 15; it still opens the pages of steps 16 and 17 as
  a control, and they read both reviewers' answers right there
  ("lv9d Gamma", "lv9d Blue" for Adela Gallego [Gonzalo Favio]), since
  nothing changed them. It keeps each download, and a PDF's first page as a picture,
  because which options a PDF marks is drawn and not text. `MODE=nb`
  walks the control cases alone, which the fix trial uses as its
  neighbour check (what the fix must leave as it is): no option deleted
  from the two questions, and a third question, "lv9d drop-down" ("lv9d
  One" to "lv9d Four"), with "lv9d Two" deleted; the reviewer also
  chooses "lv9d Four", and on `main` the editor opens "Modify Review"
  and presses "Save Changes". Run on a dataset install:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/review-form-deleted-option-wrong-answer/walk.js`,
  with `PKP_E2E_LINE=stable-3_5_0` in front for 3.5.
- Where the walk differed from the Steps: on `main` it pressed the PDF
  entry of step 11 as well, which answered 500 with
  `Class "ReviewFormElement" not found` (U27 A55), the only server
  errors of the walks; no page script failed. It downloaded the PDF of
  step 8 first, as the precondition on a first review PDF (U27 A49)
  says, and did not try an XML entry without it. After step 17 it read
  the stored options and answers from the database: Adela Gallego's
  radio answer went from `1` to `2` with the editor's save of step 14
  (OMP: Gonzalo Favio's, the same). Step 17's email was read in the
  composer and the decision cancelled; no decision was recorded.
- The Preconditions' ids: submissions 7 (OJS) and 16 (OMP), their
  titles, and the review assignments 10, 11 and 12 (`phudson`,
  `amccrae`, `agallego`) and 21, 22 and 23 (`agallego`, `alzacharia`,
  `gfavio`) are the same in the `main` and the `stable-3_5_0` datasets
  (both loaded from pkp/datasets 80d7524e, 2026-12-20, and read in the
  database). 3.5 releases: d5d08a789a is in lib/pkp's tags
  `3_5_0rc2` and `3_5_0-0` to `3_5_0-7`, every 3.5.0 release.
- The fix trial: `fix.diff` applied to the app root (OJS, then OMP, each
  under its own lock), the walk (`PROBE_RUN=fix`), the walk with
  `MODE=nb` (`nb-in`), the diff reverted, then `MODE=nb` again
  (`nb-out`), the dataset reloaded before each. With the fix the only server
  errors were step 11's PDF entry (U27 A55). On 3.5 the diff was tried
  on 2026-12-09, on OJS alone and the walk once; OMP's 3.5 and the
  neighbour on 3.5 were not tried.
- Tips walked (PostgreSQL, PHP 8.3, the dataset reloaded before each
  walk): `main` OJS 66a863333d with pkp-lib 9ad78fb9db and ui-library
  ca5a92e5, OMP 085e01ca7 with pkp-lib 9c2fa5dd11 and ui-library
  f8f56a67; `stable-3_5_0` OJS e674e90135, OMP 1cd9cfbb7, pkp-lib
  9d0bd86381, ui-library 71c96fb7. The fault does not depend on the
  database.
- 3.5 code: `generateXML()` lines 604 to 614, `reviewDownload.tpl`
  lines 75 to 90; lib/pkp has no `api/v1/submissions/reviewAssignments`
  (no `ReviewResource`, no `EditReview`) and ui-library no "Modify
  Review".
- `main` code behind Impact and the item window: `authorReadReview.tpl`
  (the author's "Read Review") includes `reviewFormResponse.tpl`; the
  decision emails' `{$allReviewerComments}` comes from
  `getReviewFormComments()` and holds only items "Included in message
  to author"; the export routes of `PKPReviewController` admit only
  the site admin, managers, section editors and assistants;
  `ReviewFormGridRow::initialize()` and `ReviewFormDAO`'s counts lock a
  form once it has a review assignment not declined (the same on 3.4);
  the listbuilder's delete (`ListbuilderHandler.js`,
  `deleteItemHandler_`) asks for no confirmation, and the walk's
  deletions met none. `ReviewAssignmentController::editReview()` logs
  the form only when a field changed.
- 3.4 and 3.3 (lib/pkp `origin/stable-3_4_0` c0bff44f51 and
  `origin/stable-3_3_0` 1b0700cb7f; OJS `upstream/` 56a16de500 and
  470a578c08, OMP 9518b946a and 50f5608ac): d5d08a789a is on neither
  branch, nor are `pkp/pkp-lib#13176` and `#13197`. The only readers of
  a radio or checkbox answer are `reviewFormResponse.tpl`, by position,
  and the import of reviews into an email (`ReviewerComments` on 3.4,
  `PKPEditorDecisionHandler` on 3.3), which renumbers the list first.
  The Review Report plugin was read at the commit `main` pins
  (c791ddd) only.
- Introduced: `git blame` on the lookups of `generateXML()` and of
  `reviewDownload.tpl` names d5d08a789a ("download review label
  added", authored 2024-07-01, committed 2024-11-14), which the GitHub
  API's `commits/<sha>/pulls` gives to `pkp/pkp-lib#10226` ("Download
  reviews from modal", merged 2024-11-14, for `pkp/pkp-lib#9873`).
  Blame on `ReviewResource::getReviewFormElementPossibleResponses()`,
  on `EditReview::isValidReviewFormFieldResponse()` and on
  `Repository::formatReviewFormElementResponseForLogEntry()` names
  b5c86a8cb7 (`pkp/pkp-lib#13176`, merged 2026-08-18; re-read on
  2026-12-21). The log's display,
  `SubmissionReviewEventLogGridHandler::formatReviewFormOptions()`,
  came with 30a2572a7a (`pkp/pkp-lib#13197` for `pkp/pkp-lib#13192`,
  2026-08-20) and marks what the entry stored. The public peer reviews'
  lookup came with 222d16a881 (`pkp/pkp-lib#11922`, 2025-10-15). The
  reviewer's template has posted positions since fb94512f88
  (2014-04-09), and 8ec91ecd0b (`pkp/pkp-lib#2437`, 2017-04-26) made
  the email import read them so.
- Upstream search (2026-12-09, again 2026-12-21 with "Modify Review",
  `EditReview`, `getLocalizedPossibleResponses` and the 422's text;
  pkp/pkp-lib, pkp/ojs, pkp/omp and pkp/ui-library): `pkp/pkp-lib#13606`
  and `pkp/pkp-lib#2477` are this fault, and `#13606` has had no
  comment or pull request since. `pkp/pkp-lib#2437` (closed in 2017) is
  the same mismatch in the email import, fixed there; `pkp/pkp-lib#13156`, `#13117` and `#13192` (closed) are the
  features that added the editor's windows and the log.
- Unverified: the way round for
  later reviews follows from the Cause and was not walked. A checkbox
  answer on the option right after the deleted one is still posted
  after the editor ticks the boxes afresh in a new "Modify Review"
  window: read in the code (the field starts from the stored answer
  and no box carries that value), not taken in this walk; the U29
  check of 2026-12-18,
  [i1218.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/U29/I1218/i1218.js)
  part `mr2`, saw it refused so. The author's "Read Review" was not
  walked here; that check walked it and saw the reviewer's answers
  right. The unit test was not written.
- The issue says its authors did not check whether deleting an option
  in the 3.5 item window still leaves the gap: step 3 does, on `main`
  and on 3.5 (stored keys 0, 2, 3).
