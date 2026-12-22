# An anonymous public review can empty an article's list of peer reviews sorted by "Reviewer"

- **Severity** low
- **Effort** small
- **Kind** defect
- **Crash** script
- **Affects**
  - main: OJS (only with a theme that shows ui-library's review display; none ships with OJS)
  - ore: OJS (code; the OJS branch the ORE project runs)
  - 3.5: none (code; no public review option)
  - 3.4: none (code; no public review option)
  - 3.3: none (code; no public review option)
- **Introduced** `pkp/ui-library#774`, which names no issue · [0b259d60](https://github.com/pkp/ui-library/commit/0b259d609ab2f4e9aab63c04081cea396c8f5ead) · 2026-01-23 · Jarda Kotěšovec (jardakotesovec)
- **Upstream** pkp/pkp-lib#14037 (open), this report's origin; it also asks for a wider design for mixed open and anonymous reviews, which this fix neither needs nor includes. No pull request names it. Searched 2026-12-22
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14037`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

On an article with both open and anonymous public reviews, a reader who
sorts the peer reviews by "Reviewer" can get an empty list, without even
the open reviews, because the page's script fails. In Chromium browsers
such as Chrome the list is empty unless the newest review is an
anonymous one. In Firefox it is empty unless every open reviewer has a
review newer than all the anonymous ones.

When the list does show, it puts all the anonymous reviews under one
blank heading, as if one person had written them.

"Review Round", the order the page opens on, lists every review, and
pressing it brings them back without reloading the page. There, an
anonymous review has a blank where the reviewer's name goes.

No theme that ships with OJS uses this review display, so a journal
meets the fault only with a custom theme that does.

## Impact

- **Lost**: the list by reviewer. No review is lost, but nothing tells
  the reader that the empty list is an error.
- **Who**: readers on a journal with such a theme that publishes both
  kinds of review. ORE's readers do not meet it: `pkp/pkp-lib#14037`
  says ORE will never have anonymous reviews.
- **Way round**: "Review Round", on the same page.

Low: only a custom theme shows the display, and every review can still
be read. It would be medium once a bundled theme shows it.

## Steps to reproduce

The display is ui-library's `<pkp-open-review>`, and a theme has to put
it on the article page. The steps add it to the Default theme with a
patch, the section proposed in
[pkp-e2e#218](https://github.com/pkp/e2e/issues/218).

Preconditions:

- PKP's default test dataset for OJS `main`.
- [mount.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/mount.diff)
  applied in the OJS folder: `patch -p1 < mount.diff`.

Steps:

1. Sign in as `dbarnes` and open submission 13, "Hydrologic Connectivity
   in the Edwards Aquifer…". Its three reviews are already marked
   complete, and all are "Anonymous Reviewer/Anonymous Author".
2. In "Reviewers", Julie Janssen's row: "More Actions" › "Edit". Choose
   "Open", tick "Publicly Show Reviewer Comments", press "OK".
3. The same for Adela Gallego.
4. Aisla McCrae's row: "More Actions" › "Edit". Tick "Publicly Show
   Reviewer Comments" only, so the review stays anonymous, and press
   "OK".
5. "Accept Submission": go through its steps and press "Record
   Decision". Then "Send To Production" the same way.
6. In "Title & Abstract", press "Schedule For Publication". Pick
   "Version of Record", "Major Revision" and "Assign To Current/Back
   Issue" with "Vol. 1 No. 2 (2014)", press "Confirm", then "Publish".
7. Sign out and open `/index.php/publicknowledge/article/view/13`.
   Scroll to "Peer Review".
8. Next to "Sort by:", press "Reviewer".

**Expected**: step 7 lists three reviews, the anonymous one marked as
such. Step 8 lists the same three by reviewer: Adela Gallego's and Julie
Janssen's under their names, and the anonymous one under a heading that
says so.

**Observed**: in step 7 the second review has no name:

```
Revisions Requested  Adela Gallego | Review Date: December 21, 2026
Revisions Requested  | Review Date: December 21, 2026
Revisions Requested  Julie Janssen | Review Date: December 21, 2026
```

In step 8 nothing shows under the two buttons. The browser's console has
held this error since the page opened (Chromium; Firefox's list is empty
too):

```
TypeError: Cannot read properties of null (reading 'localeCompare')
```

Pressing "Review Round" brings the three reviews back, with no reload.

With only Julie Janssen's review made "Open", and the other two public
but anonymous, Firefox shows the empty list again. Chromium shows a
list: her review under "Julie Janssen", then both anonymous reviews
under one heading with no text.

## Cause

The display takes for granted that every review names its reviewer. For
an anonymous review the server withholds the reviewer on purpose:
`SubmissionPeerReviewResource` (pkp-lib) sends `reviewerId` and
`reviewerFullName` as `null` when the review type is not "Open". That
rule is older than the display. It came with `pkp/pkp-lib#12045` in
`PublicationPeerReviewResource`, which `pkp/pkp-lib#11922` later turned
into today's class.

In `usePkpOpenReviewStore.js` (ui-library,
`src/frontend/components/PkpOpenReview/`), the computed list
`reviewerGroups` goes wrong twice:

- It groups the reviews by `reviewerId`, so every anonymous review falls
  into one group, whose key and name are `null`.
- It sorts the groups with
  `a.reviewerFullName.localeCompare(b.reviewerFullName)` (line 219). When
  the sort passes the nameless group as `a`, this throws and the list is
  never drawn. As `b` it does no harm. Which one it is depends on the
  browser and on the order of the reviews.

The error is there before "Reviewer" is pressed because the hidden tab
is drawn together with the page (`PkpTabRoot.vue` sets
`:unmount-on-hide="false"`).

The blank name in "Review Round" has the same cause.
`PkpOpenReviewByRound.vue` prints `reviewerFullName` and then the "|",
with no check for a missing name, and so does
`PkpOpenReviewReviewDetails.vue`, the opened review, for the name alone.

Reach:

- **OMP and OPS** do not have the display in their reader bundle (code).
- **The Eidos theme** (bundled with OJS) has the shared blank heading but
  not the script error. It draws its own list in
  `tab-peer-review.blade`, which also groups by `reviewerId` but does not
  sort by name. This fix does not reach that file (spec U76
  [A32](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a32)).

## Proposed fix

A proposal; the team decides. Give an anonymous review a name and a
group of its own in the store, which every part of the display reads
from. In `usePkpOpenReviewStore.js`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/fix.diff)
has the whole change, ready to apply):

```diff
 import {usePkpTab} from '@/frontend/composables/usePkpTab';
+import {usePkpLocalize} from '@/frontend/composables/usePkpLocalize';
 
@@
 export const usePkpOpenReviewStore = defineStore('pkpOpenReview', () => {
+	const {t} = usePkpLocalize();
+
 	// State
@@
 								...review,
+								// An anonymous review comes without its reviewer's name
+								reviewerFullName:
+									review.reviewerFullName ||
+									t('submission.submit.contributorType.anonymous'),
 								reviewerRecommendationTypeKey: typeInfo?.key || null,
@@
 			for (const review of round.reviews || []) {
-				const reviewerId = review.reviewerId;
-
-				if (!reviewerMap.has(reviewerId)) {
-					reviewerMap.set(reviewerId, {
-						reviewerId: reviewerId,
+				// An anonymous review has no reviewerId. It gets a group of its own,
+				// so that two anonymous reviewers never read as one.
+				const groupKey = review.reviewerId ?? `anonymous-${review.id}`;
+
+				if (!reviewerMap.has(groupKey)) {
+					reviewerMap.set(groupKey, {
+						groupKey,
+						reviewerId: review.reviewerId,
 						reviewerFullName: review.reviewerFullName,
@@
 				// Add review (round reference is already attached in initialize)
-				reviewerMap.get(reviewerId).reviews.push(review);
+				reviewerMap.get(groupKey).reviews.push(review);
 			}
```

And in `PkpOpenReviewByReviewer.vue`:

```diff
 			v-for="reviewer in store.reviewerGroups"
-			:key="reviewer.reviewerId"
+			:key="reviewer.groupKey"
 			:class="cn('reviewerItem')"
```

The sort stays as it is, since every group now has a name. "Anonymous" is
the word Eidos uses for these reviews in "Review Round", and
`OpenReviewComponent::getLocaleKeys()` already sends it to the page.

Tried on OJS `main`, in Chromium and Firefox. Step 7 reads "Anonymous |
Review Date: …", and step 8 lists "Adela Gallego", "Anonymous" and
"Julie Janssen", with no script error. With two anonymous reviews, each
has its own "Anonymous" heading. An article whose reviews are all open
reads the same with and without the fix, in both orders.

**Alternatives**:

- Only guard the sort (`a.reviewerFullName ?? ''`): the list shows again,
  but the heading stays empty and all anonymous reviews still read as one
  person's.
- Leave anonymous reviews out of "Reviewer" and say so in a note, as the
  pkp-lib issue suggests: a design choice that needs a new text. It
  can follow this fix.
- Send "Anonymous" from the server in place of `null`: it would change
  the public API, whose clients can tell an anonymous review by the
  `null`.

**What goes with it**:

- An anonymous reviewer who reviewed two rounds gets two "Anonymous"
  headings. The page cannot join them, because the server does not say
  they are the same person.
- A theme that fills the display's slots gets "Anonymous" in
  `reviewerFullName` instead of `null`. To tell the two kinds apart, a
  slot that gets a review can read its `isReviewOpen`. The
  `reviewerHeader` slot gets the group, which has no such field; there
  `reviewerId` is still `null` for an anonymous reviewer.
- "Anonymous" is translated only in English so far; other languages show
  the English word.
- Backport to `ore`: the diff applies, but `OpenReviewComponent` there
  does not send the "Anonymous" key yet, so that line has to be added.
- Test: a vitest unit test of the store's `reviewerGroups`, with two
  open reviews and an anonymous one. `initialize()` sorts reviews by
  `dateCompleted`, newest first, so the anonymous one needs the middle
  date; the test then fails on today's code. It has to stub
  `pkp.const.reviewerRecommendationType`, which the store reads when it
  is created, and the "Anonymous" text in `pkp.localeKeys`. The Storybook
  data (`mockOpenReviewData.js`) has no anonymous review and should get
  one.

Small: two files in ui-library and a unit test. The wider design the
pkp-lib issue asks for is separate work.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/walk.js)
  (helpers in `lib.js` beside it). With no argument it takes the Steps;
  `two` makes only Julie Janssen's review Open; `neighbour` is the
  comparison, submission 10 with both its reviews Open and public. Each reads the
  article signed out in Chromium 151 and Firefox 153. On an OJS install
  freshly loaded from the default dataset (pkp/datasets 68c0a808,
  2026-12-21; PostgreSQL), with `mount.diff` applied:
  `PROBE_FEATURE=<fleet> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/open-review-reviewer-sort-anonymous/walk.js [two|neighbour]`.
- Fix trial: the same three walks with `trial.diff` (`mount.diff` and
  `fix.diff` in one) in place of `mount.diff`, applied with
  `node bin/try-fix.js apply <diff> ojs`.
- Which browser fails when: before the sort, the groups stand in the
  order of their newest review. Of two groups next to each other,
  Chromium calls the compare function with the later one as `a`, Firefox
  with the earlier one. So the sort fails in Chromium unless the
  anonymous group is first, and in Firefox unless it is last. Checked
  with plain lists in both browsers (anonymous first, last and in the
  middle). Safari was not checked.
- Tips: OJS `main` dee1cf2291 (pkp-lib 5e06408cbf, ui-library 2d8999b9);
  OMP `main` 23029face and OPS `main` 17927c3c95 (both pkp-lib
  9c2fa5dd11, ui-library f8f56a67); OJS `ore` 42e067a82c (pkp-lib
  f09af4d2f5, ui-library fb3d9fdf); OJS `stable-3_5_0` 779e32b9e9
  (pkp-lib 9d0bd86381, ui-library 0f33b2fc); OJS `stable-3_4_0`
  1f58386677 (pkp-lib c0bff44f51, ui-library a82664be); OJS
  `stable-3_3_0` a75ac8122d (pkp-lib 1b0700cb7f, ui-library 7f29ba6b).
- Code read on `main`: the store, the `PkpOpenReview*` components,
  `SubmissionPeerReviewResource`, `OpenReviewComponent`,
  `PeerReviewLoader`, `ArticleHandler::view()`, each app's
  `js/load_frontend.js`, `PkpTabRoot.vue`, Eidos's
  `tab-peer-review.blade`, and a search of the three apps' templates and
  bundled themes for `<pkp-open-review>`. No other reader component sorts by a name that can be missing (a search for
  `localeCompare` and `reviewerFullName` in ui-library).
- `ore` (code): its store has the same sort on the same line. Not
  walked.
- 3.5, 3.4 and 3.3 (code): ui-library has no `src/frontend` folder
  there, and pkp-lib no public visibility field for reviews, so there
  was nothing to walk.
- Introduced: `git blame` and `git log -L` on the sort line both end at
  0b259d60, the commit that added the file. The withheld name is from
  pkp-lib
  [78f612800c](https://github.com/pkp/pkp-lib/commit/78f612800c)
  (2025-11-28), in the class that
  [756ec10460](https://github.com/pkp/pkp-lib/commit/756ec104606a88759dcb55ec0e6aed9a89c1dc35)
  renamed and reworked.
- Upstream search, 2026-12-22, in pkp/pkp-lib, pkp/ojs and
  pkp/ui-library, by the symptom's words and by `PkpOpenReview`,
  `usePkpOpenReviewStore`, `reviewerGroups` and `localeCompare`. Read and
  not the same fault: `pkp/pkp-lib#14029` (which reviews the public
  status counts), `pkp/pkp-lib#13524`, `pkp/ui-library#817`.
- The other points of `pkp/pkp-lib#14037` are requests and are not
  covered here: a note that some reviews may be anonymous, and hiding
  reviews that are not public (the server already leaves those out,
  `PeerReviewLoader::getAcceptedReviewAssignments()`).
