# A reader who deletes their own comment under an article still sees it counted until the page reloads

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS
  - ore: OJS (code; same code as main)
  - 3.5: none (code; no public comments)
  - 3.4: none (code; no public comments)
  - 3.3: none (code; no public comments)
- **Introduced** `pkp/ui-library#702` for `pkp/pkp-lib#11327` · [9e613aad0b](https://github.com/pkp/ui-library/commit/9e613aad0bde8e64947de81706a0c38c86609eba) · 2025-09-16 · Jarda Kotěšovec (jardakotesovec)
- **Upstream** pkp/pkp-lib#13902 (open), this report's origin; PR pkp/ui-library#1067, which took this report's fix whole and merged on 2026-12-14 as `bb10ceeb1a`; the app's pointer to it is pkp/ojs#6246 (open), and `ore`'s port pkp/ui-library#1091 with pkp/ojs#6247 (open)
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13902`
- **Checked** 2026-12-07, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A signed-in reader who deletes their own comment under an article
("…" › "Delete Comment" › "Delete") sees the comment leave the list,
but the counts on the page keep counting it: the version's heading
under "Comments on this publication" stays at "Version of Record 1.0
(1)" over an empty list, and when the comment had been approved the
sidebar's "All Comments (1)" stays too. Adding a comment, by contrast,
updates the heading at once.

It happens on every journal with public comments switched on, in OJS's
default theme. The article page offers "Delete Comment" on one's own
comments only; a moderator deletes other people's comments on the back
office's Comments page.

## Impact

- **Lost**: nothing; the comment is deleted, and other visitors and
  the next page load see the right counts.
- **Who**: any signed-in reader, author or editor who deletes a comment
  of their own on an article's page.
- **Way round**: reloading the page shows the right counts.

Low: only the deleting reader's own open page shows a count one too
high.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (`publicknowledge`, "Journal
  of Public Knowledge").
- Public comments switched on, which the dataset leaves off: sign in as
  `dbarnes`, open Settings › Website › "Content" › "Comments", tick
  "Enable Public Comments" and press "Save".

A comment awaiting approval:

1. Sign in as `ccorino` (Carlo Corino, Author and Reader).
2. Open article 17, "Antimicrobial, heavy metal resistance and plasmid
   profile of coliforms isolated from nosocomial infections in a
   hospital in Isfahan, Iran"
   (`/index.php/publicknowledge/article/view/17`). Under "Comments on
   this publication" the heading reads "Version of Record 1.0 (0)".
3. Type "lt1207c comment by ccorino" in the comment box and press
   "Submit". The comment appears with the notice that a moderator must
   approve it, and the heading reads "Version of Record 1.0 (1)".
4. On that comment press "…", then "Delete Comment", then "Delete" in
   the "Delete Comment" window ("Are you sure you want to delete your
   comment?").
5. Reload the page.

An approved comment (from a freshly loaded dataset, the same
preconditions):

6. As `ccorino`, take steps 2 and 3 again.
7. Sign in as `dbarnes`, open Content › Comments, on the comment's row
   press "More Actions" › "View Comment", then "Approve Comment".
8. Sign in as `ccorino` and open article 17 again: the heading reads
   "Version of Record 1.0 (1)" and the sidebar "All Comments (1)".
9. Delete the comment as in step 4, then reload the page.

**Expected**: after step 4 the comment is gone and the heading reads
"Version of Record 1.0 (0)"; after the delete in step 9 the heading
reads "(0)" and the sidebar "All Comments (0)".

**Observed**: after step 4 the comment is gone (the delete request
answers 200) but the heading still reads "Version of Record 1.0 (1)",
over an empty list; after step 5 it reads "(0)". After the delete in
step 9 the heading still reads "Version of Record 1.0 (1)" and the
sidebar "All Comments (1)"; after the reload, "(0)" and "All Comments
(0)".

## Cause

The landing page's comments are the ui-library frontend component
`<pkp-comments>`, whose state lives in the Pinia store
`src/frontend/components/PkpComments/usePkpCommentsStore.js`. It holds
two counts:

- `commentsCountPerPublication[publicationId]`, the version heading's
  number (`getVersionLabel()`): the approved comments plus the viewer's
  own unapproved ones. The server works it out in
  `UserCommentComponent::__construct()` and `getConfig()` passes it
  to the page; after that, `loadComments()` overwrites it from the
  paginated answer's `itemCount`, once when the page mounts
  (`initialize()`) and again after every load.
- `allCommentsCount`, the sidebar's "All Comments (n)"
  (`PkpScrollToCommentsAllComments.vue`): the approved comments over
  every version, from the same constructor. Nothing in the store writes
  it after `initialize()`.

`addComment()` re-reads the version after its POST
(`loadComments(publicationId, true)`), so the heading follows; a new
comment is never approved, so the sidebar has nothing to follow. The
`commentDelete()` action's "Delete" callback, on a successful DELETE,
only filters the comment out of `versionState.comments` (lines 248 to
252 on main) and changes neither count.

`commentDelete()` has removed the comment only locally since the store
was written in 9e613aad0b. At that point the heading was static for
adding too;
[68e190c305](https://github.com/pkp/ui-library/commit/68e190c3058ac95065910934316133ca3ecc4793)
(`pkp/ui-library#834` for `pkp/pkp-lib#12420`) made `loadComments()`
write it, which fixed adding and left deleting as the one action that
does not update it.

Reach:

- "Show {n} more comments" (the default theme), read in the code and
  not walked: after a delete, the next press asks the server for page
  `currentPage + 1` at the old page size. The server's pages have
  moved up by one, so the first comment of the old next page is never
  fetched until the page is reloaded. It needs more comments on the
  version than one page holds (the journal's "Items per page", 25 in
  the dataset).
- The new Eidos theme's comments (`<pkp-comments-section>`,
  `src/frontend/components/PkpCommentsSection/usePkpCommentsStore.js`),
  read in the code: its `deleteComment()` filters the list the same
  way. Its `allCommentsCount` stays one too high, but no component
  shows it (the tab's count is drawn by the server). Its
  `loadComments()` also asks for `currentPage + 1` at
  `pageSize: itemsPerPage`, so it has the same "Show more" skip.
- OMP and OPS: their landing pages carry no reader comments.

## Proposed fix

In `commentDelete()`'s success branch, lower the version's count, and
lower "All Comments" too when the deleted comment was approved
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/comment-count-after-delete/fix.diff),
paths relative to the OJS checkout, so `patch -p3` in the ui-library):

```diff
 							versionState.comments = versionState.comments.filter(
 								(c) => c.id !== comment.id,
 							);
+							commentsCountPerPublication.value[publicationId] = Math.max(
+								0,
+								(commentsCountPerPublication.value[publicationId] || 0) - 1,
+							);
+							// An approved comment is also counted in "All Comments (n)".
+							if (comment.isApproved) {
+								allCommentsCount.value = Math.max(0, allCommentsCount.value - 1);
+							}
```

This is cut from fix.diff, which also rewrites the comment above the
filter into two lines. Its first four added lines are
`pkp/ui-library#1067`'s change, and the `isApproved` lines are added
here.

Tried on OJS `main`. With it in, step 4 leaves the heading at
"(0)", and the delete in step 9 leaves "(0)" and "All Comments (0)":
the Expected. A second check, for what the fix must leave alone: two of
one's own comments awaiting approval, the older deleted. With the fix
in, the heading went from "(2)" to "(1)", the other comment stayed
listed, "All Comments (0)" did not move, and a reload agreed. With the
fix out, the heading stayed at "(2)".

**Alternatives**:

- `pkp/ui-library#1067` alone: tried on OJS `main`, it shows step 4's
  Expected and passes the same two-comment check, but it does not
  cover an approved comment: it leaves `allCommentsCount` alone, so
  after the delete in step 9 the sidebar would still read "All
  Comments (1)" (read in its diff; steps 6–9 were not walked with it).
- Re-read the version after the delete, as `addComment()` does
  (`await loadComments(publicationId, true)`): this also keeps the
  server's paging in step (the "Show more" skip), but it drops the extra
  pages the reader had loaded, costs a request per delete, and still
  leaves "All Comments", which `loadComments()` does not write.

**What goes with it**:

- The `ore` branch carries the same `commentDelete()` and takes the
  same change.
- The "Show more" skip, in both stores, is left out: fixing it means
  re-reading the pages after a delete or keeping an offset, which is a
  choice for the team.
- A test: the e2e campaign's scenario for deleting one's own comment
  now expects the heading to keep the old count until a reload. With the
  fix it expects the new count at once.

Small: six lines in one ui-library store and one e2e assertion.

## Evidence

- `ore` is the branch of pkp/ojs, pkp-lib and ui-library that the ORE project runs OJS from in production until the 3.6 release, cut from `main` on 2026-10-13 and receiving `main`'s fixes as cherry-picks.
- Kept script:
  [shared/playwright/checks/issues/comment-count-after-delete/walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/comment-count-after-delete/walk.js)
  with its `lib.js` (it uses the OJS U14 page objects,
  `apps/ojs/playwright/pages/ReaderCommentsPages.js`):
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs <script>`
  on a dataset fleet. `MODE=walk` (default) takes steps 1–5,
  `MODE=approved` steps 6–9, `MODE=nb` the neighbour check (two own
  comments awaiting approval, the older deleted). It runs on an install
  loaded from PKP's default dataset (pkp/datasets
  [e4e9f49d](https://github.com/pkp/datasets/commit/e4e9f49d5c45389c7beeb7a72551a99ef4ce76d2),
  2026-12-07), PHP 8.3, PostgreSQL; nothing here depends on the
  database.
- main (ojs baf7bfcec1, lib/pkp 33a47e07db, lib/ui-library 45fea10bf3):
  steps 1–9 walked, OJS only; Observed as above. The delete went out
  as `POST /api/v1/comments/1` with `X-Http-Method-Override: DELETE`
  and answered 200; no request after it re-read the comments; no
  server error and no script error on the page.
- Fix trials, each walk on a freshly loaded dataset:
  [pr1067.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/comment-count-after-delete/pr1067.diff)
  (`pkp/ui-library#1067` as it stands) with `MODE=walk` and `MODE=nb`
  in, `MODE=nb` out; then fix.diff with `MODE=walk`, `MODE=approved`
  and `MODE=nb` in. The pull request alone was not walked through
  steps 6–9: the sidebar's reading there follows from its diff, which
  does not touch `allCommentsCount`.
- OMP (omp 8ce492d9b) and OPS (ops 8302ec2302): not walked; no
  template of either app or its themes carries `<pkp-comments>`.
- ore (code; ojs 785159b026, lib/ui-library 8b799900db): the same
  `commentDelete()` filter without a count change, and `loadComments()`
  writing the heading's count as on main.
- 3.5 (code; ojs 2a8ff45160, lib/pkp c9944f479a, lib/ui-library
  da8eeb507c): no `api/v1/comments`, no `UserCommentComponent`, no
  `src/frontend` in the ui-library, and `article_details.tpl` carries
  no `<pkp-comments>`: public comments do not exist there, so the Steps
  cannot be taken. 3.4 (ojs `upstream/stable-3_4_0` 792fe5d38b, lib/pkp
  `origin/stable-3_4_0` c0bff44f51) and 3.3 (ojs
  `upstream/stable-3_3_0` 51f4b53f37, lib/pkp `origin/stable-3_3_0`
  1b0700cb7f): the same, no comments API and no `<pkp-comments>` in
  `article_details.tpl`.
- Introduced: `git blame` on lines 248–252 gives 9e613aad0b for every
  line. In 9e613aad0b `loadComments()` did not write
  `commentsCountPerPublication`; 68e190c305 (2026-03-13, Taslan A.
  Graham, taslangraham) made it write it from `itemCount`.
- Upstream search (2026-12-07), pkp/pkp-lib, pkp/ojs and
  pkp/ui-library, issues and PRs, by "comment count delete", "public
  comments count", "comment deleted count not updated", then
  `usePkpCommentsStore`, `commentDelete`, `commentsCountPerPublication`:
  only `pkp/pkp-lib#13902` and `pkp/ui-library#1067`. `pkp/pkp-lib#12420`
  (closed) is the "Show More" count, fixed by 68e190c305, another fault.
