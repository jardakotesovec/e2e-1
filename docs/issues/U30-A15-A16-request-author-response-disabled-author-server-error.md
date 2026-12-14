# A disabled assigned author makes "Request Response" open a blank page or end in a mail error

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS, OMP (by the page's address only; OPS has no review stage)
  - 3.5: none (the author response is not in 3.5)
  - 3.4: none (code; the same)
  - 3.3: none (code; the same)
- **Introduced** `pkp/pkp-lib#12207` for `pkp/pkp-lib#12048` · [3dff6a7b6e](https://github.com/pkp/pkp-lib/commit/3dff6a7b6e1a51e40849562ee24a5a16b3824be4) · 2026-01-23 · Taslan A. Graham (taslangraham)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U30 [A15](https://github.com/pkp/e2e/blob/main/docs/specs/U30-author-response-to-reviews.md#a15), [A16](https://github.com/pkp/e2e/blob/main/docs/specs/U30-author-response-to-reviews.md#a16)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

The app fails on the server when an editor presses "Request Response",
which asks the authors for a formal response to the reviews, while one of
two assigned authors has a disabled account: the button stays enabled
but opens a blank white page instead of "Request Author Response". The
editor expects the page addressed to the author who can still receive
it.

If a manager disables the only assigned author while the editor has the
request page open, "Submit Request" ends in the dialog "Error" / "An
email must have a "To", "Cc", or "Bcc" header." and nothing is sent.
Opening the page again then gives the blank page. The editor expects a
refusal that says no author can receive the request.

The author response is new on `main` and in no release yet, so this
would ship with it. It needs an assigned author whose account is
disabled, a rare state. A press's workflow has no "Request Response"
button at all (reported apart), so there only the page's address leads
to it.

## Impact

- **Lost**: the formal request, until a manager steps in. A message in a
  discussion is no substitute: it does not record the round as asked
  ("Response Requested" in the editor's table), does not give the
  authors the "Author Response" card with "Submit Response", and does
  not send the request email with the reviews and its "Submit Author
  Response" button. The authors' answer then never becomes the round's
  response that editors read and mark complete.
- **Who**: every editorial role on a journal's review round, whenever one
  of the submission's assigned authors has a disabled account.
- **Way round**: a manager enables the disabled account, the editor sends
  the request, and the manager disables the account again. The request
  then also reaches the re-enabled author.

Medium: the formal request fails with a server error that names no
cause, and only a manager can get round it, but only in a rarely met
state. More journals disabling co-authors' accounts would raise it.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- Submission 13, "Hydrologic Connectivity in the Edwards Aquifer between
  San Marcos Springs and Barton Springs during 2009 Drought Conditions":
  Review, round 1, its three reviews marked complete; its only assigned
  author is Lise Kumiega (`lkumiega`).
- Submission 10, "Condensing Water Availability Models to Focus on
  Specific Water Management Systems": Review, round 1, two reviews
  submitted; its only assigned author is John Novak (`jnovak`).

Preparation:

1. Sign in as `dbarnes`. Open submission 10, Review stage, "Round 1". For
   Aisla McCrae and then Adela Gallego: "Read Review" › "Mark as
   Complete" › "Mark as Complete". (Until then the round's "Request
   Response" is greyed.) [OMP: book 12, "Connecting ICTs to Development",
   Internal Review, "Round 1": Paul Hudson's review.]

One of two assigned authors disabled:

2. Open submission 13, Review stage, "Round 1". Participants › "Assign" ›
   role "Author" › "Search" for "Corino" › choose Carlo Corino (`ccorino`)
   › "OK". [OMP: book 16, "A Designer's Log: Case Studies in
   Instructional Design", External Review, "Round 1"; Arthur Clark
   (`aclark`).]
3. Sign in as `rvaca`. Settings › Users & Roles › "Users": Carlo Corino's
   row › "Options" › "Disable User" › "OK".
4. Sign in as `dbarnes`. Open submission 13, Review stage, "Round 1". The
   "Author Response" table lists Lise Kumiega alone, "Ready To Invite
   Author". Press "Request Response". [OMP: the review stage has no
   "Author Response" table. Type
   `/index.php/publicknowledge/en/reviewResponse/requestAuthorResponse?stageId=3&reviewRoundId=18&submissionId=16`;
   `reviewRoundId` is the review round's ID, the number after
   `workflow_3_` in the address of "Round 1" (18 on the dataset).]

The only assigned author disabled while the page is open:

5. As `dbarnes`, open submission 10, Review stage, "Round 1", and press
   "Request Response". The page opens with "To" John Novak; leave it
   open. [OMP: type
   `/index.php/publicknowledge/en/reviewResponse/requestAuthorResponse?stageId=2&reviewRoundId=12&submissionId=12`
   (the round's ID after `workflow_2_`, 12 on the dataset); "To" reads
   Laurent Elder, `lelder`.]
6. In a second browser, sign in as `rvaca` and disable John Novak
   (Settings › Users & Roles › "Users" › his row › "Options" › "Disable
   User" › "OK").
7. Back on the request page, press "Submit Request".
8. Reload the request page.
9. As `rvaca`, enable John Novak again (his row › "Options" › "Enable
   User" › "OK").
10. As `dbarnes`, open submission 10, Review stage, "Round 1". [OMP: no
    table to read.]

**Expected**: at step 4 the "Request Author Response" page with "To"
Lise Kumiega. At step 7 a refusal saying that no assigned author can
receive the request, and nothing sent. At step 8 the page again, with
nobody in "To". At step 10 the table reads John Novak "Ready To Invite
Author" with "Request Response" enabled: no request was recorded.

**Observed** (OJS and OMP alike): at step 4 a blank white page, no title
and no text; the page answers 500 and the server log reads

```
PHP Fatal error:  Uncaught Error: Call to a member function getFullName() on null in lib/pkp/classes/components/RequestReviewResponsePage.php:259
```

At step 7 the dialog "Error" / "An email must have a "To", "Cc", or
"Bcc" header." with "OK", from

```
POST /index.php/publicknowledge/api/v1/reviews/10/8/authorResponse/requestResponse
500 {"error":"An email must have a \"To\", \"Cc\", or \"Bcc\" header."}
production.ERROR: An email must have a "To", "Cc", or "Bcc" header. {"exception":"[object] (Symfony\\Component\\Mime\\Exception\\LogicException(code: 0): ... at lib/pkp/lib/vendor/symfony/mime/Message.php:128)
```

No email reaches John Novak. At step 8 the same blank page and fatal
error as at step 4. At step 10 John Novak's row reads "Ready To Invite Author" and
"Request Response" is enabled: the failed send recorded nothing. Seen on PHP 8.3.

## Cause

The request page builds its "To" in
`RequestReviewResponsePage::getAssignedAuthors()`
(`lib/pkp/classes/components/RequestReviewResponsePage.php`) from the
review stage's author assignments, looking each user up with
`Repo::user()->get($authorUserId)`. That call returns `null` for a
disabled account (`$allowDisabled` defaults to false), and the method
keeps the `null` as an author. `getConfig()` hands the list to the
mailable, whose `Recipient::recipients()` drops the null, and then to
`recipientOptions()`, which calls `getFullName()` on it at line 259: the
fatal error behind the blank page.

The send looks the authors up again.
`PKPReviewController::requestAuthorResponse()` calls
`AuthorResponseManager::sendAuthorRequest()`, which uses the decisions'
`NotifyAuthors::sendAuthorEmail()`. That method drops the disabled
accounts (`array_filter`) and hands `Mail::send()` whatever is left; no
check before it asks whether any author is left. With no enabled author
and no Cc or Bcc, the message has no recipient and Symfony's mailer
throws. The controller sets `isAuthorResponseRequested` and
`dateAuthorResponseRequested` on the round only after the send returns,
so nothing is recorded. With a Cc or Bcc typed on the page, the mailer
does not throw: the request goes to the Cc alone and the round is
recorded as asked, with no author told (code, not walked).

The feature was written in January 2026 on the decisions' assigned-author
lookup as it then stood, which kept `null` for a disabled account. In
June, `pkp/pkp-lib#12217` (`84fc784da3`) fixed the decisions:
`Steps::getStageParticipants()` now skips a `null` user, the decision's
`steps\Email` drops disabled recipients, and the new
`Email::isValidStep()` lets `Steps::addStep()` refuse an email step with
nobody to send to. That fix did not reach the request page's copy of the
lookup, and the request has nothing like `isValidStep()` before it sends.

Reach:

- OJS through "Request Response" and OMP through the page's address,
  both symptoms: walked. The page and the request handler have one code
  path for every editorial role (code).
- A submission with no author assigned to the review stage at all: its
  page, opened by its address, has an empty "To", and "Submit Request"
  fails the same way (code, not walked).
- The decisions: `sendAuthorEmail()` would throw the same mail error if
  every assigned author were disabled while a decision's page stood open;
  `Decision\Repository::add()` stores the decision before
  `runAdditionalActions()` sends the emails (code, not walked). Left out
  of this report.

## Proposed fix

Give the author response one definition of who can receive the request,
and use it both where the page is built and where the request is checked
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/request-author-response-disabled-author-server-error/fix.diff)).
This is a proposal; the team decides.

1. `AuthorResponseManager::getRecipientAuthors()`, a new method built on
   the existing `getAssignedAuthorIds()`, returns the assigned authors
   whose accounts are enabled, skipping a `null` user as
   `Steps::getStageParticipants()` does:

   ```php
   public function getRecipientAuthors(): array
   {
       $authors = [];
       foreach (array_unique($this->getAssignedAuthorIds($this->submission)) as $userId) {
           $user = Repo::user()->get((int) $userId);
           if ($user) {
               $authors[$user->getId()] = $user;
           }
       }
       return $authors;
   }
   ```

2. `RequestReviewResponsePage::getConfig()` takes its "To" from it, with
   the manager it already builds, and its own `getAssignedAuthors()` goes.
3. `RequestAuthorResponse::passedValidation()`
   (`lib/pkp/api/v1/reviews/formRequests/RequestAuthorResponse.php`)
   refuses the request with 422 when the method returns nobody, beside
   its existing 409 and 422 refusals, so the page shows the message in its
   "Error" dialog. Because the check runs before the send, it also covers
   a request with a Cc.
4. The message is a new key,
   `editor.submission.reviewRound.authorResponse.noRecipientAuthors`:
   "None of the authors assigned to this submission can receive the
   request: their accounts are disabled, or no author is assigned. Enable
   an author's account or assign an author, then try again." The table's
   `noActiveAuthors` ("No authors are assigned to this submission.") would
   tell an editor who can see an assigned author that there is none.

Tried on OJS and OMP `main` with the steps above: step 4 opened the page
with "To" Lise Kumiega (Michael Power on OMP); step 7 was refused in the
"Error" dialog with the new message, nothing sent; step 8 opened the page
with nobody in "To"; step 10 read as before. A request to an enabled
author (steps 1, 5 and 7, nobody disabled) went out with the fix in and
out alike: "Request for review response sent" and the email in the
author's mailbox.

**Alternatives**:

- Keep the page's own lookup and add a third copy of the stage-assignment
  query to the form request: it works (an earlier version of this fix was
  tried), but the copies drift apart, as the decisions' fix showed.
- Return early in `NotifyAuthors::sendAuthorEmail()` when no recipient is
  left: the editor would read "Request for review response sent" with
  nothing sent, and the round would be recorded as asked.
- List the disabled authors in "To" greyed: the request still could not
  reach them, and the composer has no notion of a recipient shown but not
  sent to.

**What goes with it**: no stored data is wrong, since the failed send
records nothing. The new string goes to translation. The guard is a U30
e2e scenario (with one of two assigned authors disabled, the page opens
addressed to the other; with the only one disabled while the page is
open, "Submit Request" is refused with the message); lib/pkp has no
tests of its API form requests to add a unit test to.

Small: one method and two callers in pkp-lib, one new string, and the
e2e scenario.

## Evidence

- Kept walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/request-author-response-disabled-author-server-error/walk.js)
  with its
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/request-author-response-disabled-author-server-error/lib.js),
  on an install reset to PKP's default test dataset (pkp/datasets
  27ee8da6, 2026-12-13, PostgreSQL):
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/request-author-response-disabled-author-server-error/walk.js`
  (and `omp`); `NEIGHBOUR=1` runs only the check that a request to an
  enabled author still goes out (steps 1, 5 and 7, nobody disabled). The
  script reads each round's ID from the database where a person reads
  the address, and after step 7 also reads `review_round_settings` and
  the author's mailbox.
- Walked on OJS and OMP `main`, 2026-12-14: every Observed line is from
  that walk. Steps 9 and 10 were added after a first full walk, which
  had read the round's state only in the database.
- Fix trial: `node bin/try-fix.js apply <fix.diff> ojs omp`, the walk
  and the enabled-author check with the fix in, `revert`, the
  enabled-author check again; the dataset reloaded before each run.
  The first version of the fix (the page's own lookup with a `null`
  check, a third copy of the query in the form request, and the
  `noActiveAuthors` message) was tried the same way with the same
  outcome, the message aside.
- 3.5: the walk on the `stable-3_5_0` install reset to that dataset
  (OJS and OMP) found no "Author Response" table on OJS submission 10's
  round, and the page's address answers 404 on both apps. The code
  agrees: no `RequestReviewResponsePage`, `ReviewResponseHandler` or
  `RequestAuthorResponse` in lib/pkp `ce61febf00`.
- 3.4 and 3.3 (code): no author response request in lib/pkp
  `origin/stable-3_4_0` (`c0bff44f51`) or `origin/stable-3_3_0`
  (`1b0700cb7f`); `3dff6a7b6e` is on neither branch.
- Code read on `main`: `RequestReviewResponsePage::getConfig()`,
  `getAssignedAuthors()`, `recipientOptions()`;
  `ReviewResponseHandler::requestAuthorResponse()`;
  `RequestAuthorResponse::passedValidation()`;
  `PKPReviewController::requestAuthorResponse()`;
  `AuthorResponseManager::sendAuthorRequest()`,
  `addEmailDataToMailable()`, `getAssignedAuthorIds()`;
  `NotifyAuthors::sendAuthorEmail()`; `Recipient::recipients()`;
  Symfony `Message::ensureValidity()`; `User\Repository::get()`;
  `Steps::getStageParticipants()`, `Steps::addStep()`,
  `steps\Email::isValidStep()` and the decision types' use of them;
  `Decision\Repository::add()`; ui-library
  `AuthorResponseRequestManagerStore.js` (`hasNoActiveAuthors`, the
  button's condition) and `useWorkflowNavigationConfigOJS.js` (the menu
  key carries the round's ID). Every `Repo::user()->get(` in the author
  response code: `ReviewRoundAuthorResponseResource` and
  `AuthorResponse` allow disabled accounts; the page's is the only
  unchecked one.
- Introduced: `git blame` of `getAssignedAuthors()` and of
  `requestAuthorResponse()` leads to `3dff6a7b6e` ("pkp/pkp-lib#12048
  Capture author review response (#12207)"), which added the page, the
  form request and the controller method; the lines are unchanged since,
  apart from `passedValidation()`'s readiness check (`9ae12b2c6c`,
  `pkp/pkp-lib#13831`), which did not touch the recipients. The
  decisions' fix is `84fc784da3` (`pkp/pkp-lib#12773` for
  `pkp/pkp-lib#12217`, 2026-06-09); the decisions' `count($authors)`
  check before it is older.
- Upstream search (2026-12-14): pkp/pkp-lib, pkp/ojs and
  pkp/ui-library by the symptom's words ("author response disabled",
  "Request Author Response" blank, the mail error's text) and by
  `RequestReviewResponsePage`, `getAssignedAuthors`,
  `requestAuthorResponse` and `noActiveAuthors`. Read and set aside:
  `pkp/pkp-lib#12217` (the decisions, fixed), `pkp/pkp-lib#12789` (tasks
  and discussions with a disabled author, closed),
  `pkp/ui-library#1023` (greys the button when no assigned author is
  enabled; leaves the page and the send alone), `pkp/pkp-lib#13715`
  (the request page's empty subject or message).
- Tips: OJS `main` a3434179fb (lib/pkp 8b5643375d, lib/ui-library
  964319d1); OMP `main` a97675df4 (lib/pkp 8b5643375d, lib/ui-library
  964319d1). 3.5: OJS de74352074, OMP f9910f58e (lib/pkp ce61febf00,
  lib/ui-library da8eeb50). 3.4: OJS 792fe5d38b, lib/pkp c0bff44f51.
  3.3: OJS 8c435cf489, lib/pkp 1b0700cb7f.
- Not walked: MySQL (nothing here depends on the database); the
  Section Editor and the Site Administrator as the editor; the Cc case,
  the no-author-assigned case and the decisions' case named in the
  Cause.
