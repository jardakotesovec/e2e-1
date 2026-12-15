# Merging an account deletes its public comments and reports, and a merged moderator's approved comments stop loading

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS; OMP, OPS (code; only for comments written through the REST API)
  - ore: OJS (code; same code as main)
  - 3.5: none (code; no public comments)
  - 3.4: none (code; no public comments)
  - 3.3: none (code; no public comments)
- **Introduced** `pkp/pkp-lib#11410` for `pkp/pkp-lib#11326` · [3aa127313b](https://github.com/pkp/pkp-lib/commit/3aa127313b5366cd01deddb48a096164d8d12484) · 2025-06-18 · Taslan Graham (taslangraham); the approver's part with `pkp/pkp-lib#11647` for `pkp/pkp-lib#11576` · [1869f217fd](https://github.com/pkp/pkp-lib/commit/1869f217fda0b6f3ce5c86445b181516ce89e552) · 2025-08-28 · Taslan Graham (taslangraham)
- **Upstream** pkp/pkp-lib#13813 (open), this report's origin; fix in PR pkp/pkp-lib#13814 with pkp/ojs#6088 (both open), not yet in main, covering the comments and reports but not the approvals
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13813`; spec U14 [A16](https://github.com/pkp/e2e/blob/main/docs/specs/U14-reader-comments-and-moderation.md#a16)
- **Checked** 2026-12-08, each branch's tip (the commits in Evidence)
- **Model** claude-mythos-5-2, parts on claude-opus-5-5

**Update 2026-12-14**: the team ruled, in the PR review of pkp/pkp-lib#13814 (taslangraham, on Mattermost), that a report the merge leaves on the kept account's own comment is kept. The PR's head `1cb6a16f0a` also moves the approvals, as the Proposed fix does.

## Summary

Merging one account into another (Users & Roles › Users › the row's
"Merge user") deletes the merged account's public comments and its
reports on other readers' comments, and after the merge of a
moderator's account the app fails on the server wherever a comment that
moderator approved is read. The account it is merged into takes over
the merged account's other work: its roles, assignments, files and
discussion messages.

The deleted comments leave the article's page and the Comments page.
Another reader's comment that the merged account had reported stays
published but is no longer listed under "Reported", so the moderators
lose a complaint nobody had looked at yet.

After a moderator's merge, the Comments page opens an "Error" dialog
and lists "No Items" under "All" and "Approved". An article with a
comment that moderator approved shows none of its comments, to
signed-in and signed-out readers alike.

It needs a journal that has switched public comments on (they are off
by default). No numbered release carries public comments yet; the `ore`
tags do.

## Impact

- **Lost**: the merged account's public comments, approved ones
  included, and its reports awaiting a moderator, for good. After a
  moderator's merge, the comments that moderator approved, and the
  others under the same articles, are still stored but shown nowhere.
  Nobody is told: the "Confirm" dialog says only that the account "will
  not exist afterwards", the merge closes without a message, and the
  article's page shows a count of 0 and no error.
- **Who**: Journal Managers and Site Administrators who merge an
  account that commented, reported or approved a comment; the article's
  readers; every moderator of the journal.
- **Way round**: none. Before a merge, the Comments page names the
  account in the "User" column of the comments it wrote, and inside
  each comment's window beside a report it filed or an approval it
  gave; no screen lists what one account reported or approved. After
  the merge no screen restores the deleted comments and reports, and
  the comments a merged moderator approved are on no tab of the
  Comments page, so nobody can hide or approve them again.

Medium: comments and open reports are destroyed, and after a
moderator's merge a journal's comments stop showing and cannot be
moderated, silently and with no way round; but it takes the merge of an
account that commented, reported or approved, on a journal that has
switched public comments on. It would be high if merging a moderator's
account were an everyday action.

## Steps to reproduce

Preconditions: PKP's default test dataset, OJS `main`, freshly loaded
before each group of steps. `dphillips` (Dana Phillips), `ddiouf`
(Diaga Diouf) and `amwandenga` (Alan Mwandenga) are Authors and Readers
of the journal; `dbarnes` (Daniel Barnes) is its editor, `rvaca`
(Ramiro Vaca) its manager and `dbuskins` (David Buskins) a section
editor. Submission 17, "Antimicrobial, heavy metal resistance and
plasmid profile of coliforms isolated from nosocomial infections in a
hospital in Isfahan, Iran", is published.

A reader's account is merged:

1. Sign in as `dbarnes`. Settings › Website › "Content" › "Comments":
   tick "Enable Public Comments", "Save".
2. Sign in as `dphillips`. Open submission 17's page
   (`/index.php/publicknowledge/article/view/17`), type "lv8c comment
   by dphillips" in the comment box, "Submit".
3. Sign in as `ddiouf`. On the same page type "lv8c comment by
   ddiouf", "Submit".
4. Sign in as `dbarnes`. Content › Comments: on each of the two rows
   "…" › "View Comment" › "Approve Comment".
5. Sign in as `dphillips`. On submission 17's page, on Diaga Diouf's
   comment "…" › "Report", reason "lv8c report by dphillips", "Submit".
6. Sign in as `dbarnes`. Content › Comments: "All" lists both comments,
   "lv8c comment by dphillips" with "Dana Phillips" under "User";
   "Reported" lists "lv8c comment by ddiouf", and its "…" › "View
   Comment" shows one row under "Reports": "Dana Phillips", "lv8c
   report by dphillips".
7. Settings › Users & Roles, "Users": search "Phillips", the row's "…"
   › "Merge user". In "Merge user" press "Search", type "Mwandenga",
   "Search"; on Alan Mwandenga's row the arrow › "Merge into this
   User", then "OK" in "Confirm".
8. Content › Comments: look at the four tabs, and at "View Comment" on
   "lv8c comment by ddiouf".
9. Open submission 17's page.

A moderator's account is merged (on a freshly loaded dataset):

10. Step 1 again.
11. Sign in as `dphillips` and, on submission 17's page, submit the
    comment "lv8c comment approved by rvaca". Sign in as `ddiouf` and
    submit "lv8c comment approved by dbarnes" there.
12. Sign in as `rvaca`. Content › Comments: on "lv8c comment approved
    by rvaca" "…" › "View Comment" › "Approve Comment".
13. Sign in as `dbarnes`. Approve "lv8c comment approved by dbarnes"
    the same way. "View Comment" on the first comment now reads "This
    comment was approved on 2026-12-08 by Ramiro Vaca." (the day's
    date).
14. Settings › Users & Roles, "Users": search "Vaca", the row's "…" ›
    "Merge user". In "Merge user" press "Search", type "Buskins",
    "Search"; on David Buskins's row the arrow › "Merge into this
    User", then "OK" in "Confirm".
15. Content › Comments.
16. Open submission 17's page; sign out and open it again.

**Expected**: after step 7 the merge has handed Dana Phillips's comment
and report to Alan Mwandenga, as it hands over the account's other
work. "All" and "Approved" still list "lv8c comment by dphillips", now
with "Alan Mwandenga" under "User". "Reported" still lists "lv8c
comment by ddiouf", whose "Reports" table holds the one row, now by
Alan Mwandenga. The article's page shows both comments.

After step 14 the Comments page lists both comments, the first one's
window reads "This comment was approved on 2026-12-08 by David
Buskins.", and the article's page shows both comments.

**Observed**: at step 7 the "Confirm" dialog reads:

```
Are you sure you wish to merge the account with the username "dphillips" into the account with the username "amwandenga"? The account with the username "dphillips" will not exist afterwards. This action is not reversible.
```

The merge answers 200 and the window closes without a message. At
step 8 "lv8c comment by dphillips" is on none of the four tabs: "All"
and "Approved" list "lv8c comment by ddiouf" alone, its status
"Approved" where it read "Approved, Reported" before, and "Reported"
reads "No Items". Its "Reports" table reads "No one has reported this
comment yet". At step 9 the article's page shows Diaga Diouf's comment
alone.

The merge at step 14 answers 200 the same way. At step 15 the Comments
page opens a dialog and its "All" and "Approved" tabs read "No Items":

```
Error
Call to a member function getFullName() on null
```

The page's list request fails, and the server log names the line (PHP
8.3):

```
GET /index.php/publicknowledge/api/v1/comments?offset=0&count=25&page=1&perPage=25 → 500
{"error":"Call to a member function getFullName() on null"}

production.ERROR: Call to a member function getFullName() on null {"exception":"[object] (Error(code: 0): Call to a member function getFullName() on null at …/lib/pkp/api/v1/comments/resources/UserCommentResource.php:60)
```

At step 16 the article's page reads "Comments on this publication",
"Version of Record 1.0 (0)" and shows no comment, signed in and signed
out: neither the comment Ramiro Vaca approved nor the one Daniel Barnes
approved. Its request
`GET …/api/v1/comments/public?publicationIds=18&offset=0&count=25&page=1&perPage=25`
answers 500 with the same body.

## Cause

`PKP\user\Repository::mergeUsers()` (lib/pkp
`classes/user/Repository.php`) moves the old account's work to the new
account one kind at a time: submission files, notes, decisions, review
assignments, the email and event logs, editorial comments,
notifications, roles and stage assignments. Its last step deletes the
old account: `$this->delete($this->get($oldUserId, true))`. It has no
step for the three places where the public comments' tables name an
account.

Two are foreign keys to `users` with `onDelete('cascade')`
(`UserCommentsMigration`): `user_comments.user_id`, the writer, and
`user_comment_reports.user_id`, the reporter. The database deletes
those rows when the merge deletes the account's row.

The third is `approvedByUserId`, a row of `user_comment_settings` that
`UserCommentController::setApproval()` writes, with no foreign key. It
keeps the deleted account's id. `UserCommentResource::toArray()` (line
60) then calls
`Repo::user()->get($this->approvedByUserId)->getFullName()` on the
null that `get()` returns. PHP builds that array before `mergeWhen()`
decides whether the reader is a moderator, so the call runs for every
reader, and one such comment fails the whole answer it is part of: the
moderators' list, a single comment's read and the article's public
list.

That a merge should hand these over is the team's own reading, not
this report's. The method's doc comment gives the new account "all
"assets"" of the old one. `pkp/pkp-lib#13813` asks for it: "These
comments should be transferred to the new user, similar to how other
resources are transferred to the new user's account. Additionally, any
reports that the user made on a public comment should be transferred
to the new user too." And the open `pkp/pkp-lib#13814` does it. The
one case where a manager wants the deletion is a merge made to remove
a spam account, which "What goes with it" weighs.

The two tables came with `pkp/pkp-lib#11410` and the approval record
with `pkp/pkp-lib#11647`; neither touched `mergeUsers()`.

Reach:

- Reports other readers filed on the merged account's comments go with
  the comments, through `user_comment_reports.user_comment_id`'s own
  cascade (code).
- `tools/mergeUsers.php` (`MergeUsersTool`) calls the same method
  (code).
- The editor's two tasks about the deleted comment and the deleted
  report stay in the Tasks panel, each with an empty line under its
  sentence (on screen, after step 7). Rows left behind by a deleted
  comment are the fault reported in
  [pkp-e2e#904](https://github.com/pkp/e2e/issues/904).
- A press and a preprint server carry the same merge, the same tables,
  the same `api/v1/comments` routes, the "Comments" settings tab and
  the Comments page. None of their screens writes a comment, so one
  exists there only when a REST API client posted it; a merge then
  deletes it, or breaks its reads, the same way (code, not driven).
- The approver's lookup fails the same way for an approver whose
  account is disabled: `Repo::user()->get()` returns null for a
  disabled account unless its second argument is true, which the
  writer's lookup in `UserComment` passes and this one does not (code,
  not driven). That is a fault of the read, with a fix of its own,
  which this report does not cover.

## Proposed fix

Move all three references before the old account is deleted: a
`transfer()` in `PKP\userComment\Repository`, called from
`mergeUsers()`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/merged-account-comments-and-reports-deleted/fix.diff)).

```diff
--- a/lib/pkp/classes/user/Repository.php
+++ b/lib/pkp/classes/user/Repository.php
@@ -418,6 +418,8 @@
             }
         }
 
+        Repo::userComment()->transfer($oldUserId, $newUserId);
+
         AuditLog::log(AuditEvent::USER_MERGED, LogLevel::NOTICE, ['oldUserId' => $oldUserId, 'newUserId' => $newUserId]);
 
         $this->delete($this->get($oldUserId, true));
--- a/lib/pkp/classes/userComment/Repository.php
+++ b/lib/pkp/classes/userComment/Repository.php
+    /**
+     * Transfer all comments and reports from one user to another,
+     * and the approvals the old user gave.
+     */
+    public function transfer(int $oldUserId, int $newUserId): void
+    {
+        UserComment::query()
+            ->where('user_id', $oldUserId)
+            ->update(['user_id' => $newUserId]);
+
+        UserCommentReport::query()
+            ->where('user_id', $oldUserId)
+            ->update(['user_id' => $newUserId]);
+
+        DB::table('user_comment_settings')
+            ->where('setting_name', 'approvedByUserId')
+            ->where('setting_value', (string) $oldUserId)
+            ->update(['setting_value' => (string) $newUserId]);
+    }
```

The diff's remaining hunks take the items-per-page read out of the
repository's constructor and leave it to `getPerPage()`. The
constructor reads it from the request's journal, and the command-line
tool's request has none. With the hunks above and the constructor as
it is today, `php tools/mergeUsers.php amwandenga zwoods` stops at the
new call, after the merge has already taken the merged account's
roles from it (PHP 8.3):

```
PHP Fatal error:  Uncaught Error: Call to a member function getData() on null in …/lib/pkp/classes/userComment/Repository.php:39
```

How this relates to the open pull requests:

- `pkp/pkp-lib#13814` holds the `transfer()` for comments and reports,
  its call and the constructor change; this diff takes those hunks
  unchanged and adds the third statement, for the approvals.
- Its other hunks delete the tasks left behind when a comment goes
  with its publication or with its writer's account, and route the
  API's three delete actions through one helper for that. They concern
  the blank tasks of
  [pkp-e2e#904](https://github.com/pkp/e2e/issues/904), change nothing
  about what a merge keeps, and were not tried here.
- `pkp/ojs#6088` only moves OJS's `lib/pkp` pointer to that change.

Tried on `main`, OJS:

- With the pull request's hunks alone, steps 1 to 9 show their
  Expected, and steps 10 to 16 still fail as in Observed.
- With the whole diff both groups show their Expected. After step 7
  "lv8c comment by dphillips" was listed with "Alan Mwandenga" under
  "User" and shown on the article's page under his name, "lv8c comment
  by ddiouf" stayed under "Reported" with its report now by Alan
  Mwandenga, and the editor's tasks about both kept their text. After
  step 14 the Comments page listed both comments, the first one's
  window read "This comment was approved on 2026-12-08 by David
  Buskins." and the other's still "by Daniel Barnes.", and the
  article's page showed both, signed in and signed out.
- A third walk checked that the fix moves nothing it should not.
  `ddiouf` reported a comment by `dphillips`, `zwoods` wrote another
  comment, and `ddiouf` was merged into `dphillips`. With and without
  the fix the merge completed and both comments stayed under their
  writers' names. Without the fix the report was deleted; with it the
  report stayed on the comment, now in Dana Phillips's own name.
- `php tools/mergeUsers.php` completed with the whole diff in and
  moved the merged account's comment.

A report in the name of the comment's own writer, as in the third
walk, is a state the screens never offer: a reader's own comment has
no "Report" in its menu. A merge produces it whenever one of the two
accounts had reported the other's comment. The diff keeps such a
report, and a moderator can delete it from the comment's window.
Dropping it in `transfer()` instead was the team's call; they ruled to keep it (below).

The fix follows the merge's own pattern: `Repo::note()->transfer()` and
`Repo::notification()->transfer()` are one update each, called from the
same method. The approval is updated in `user_comment_settings`
directly because `SettingsBuilder::update()` writes settings for one
model at a time.

**Alternatives**:

- Keep the deletion and say so in the "Confirm" dialog: the manager is
  told, the comments and reports are still lost, and a merged
  moderator's approvals still break the reads.
- Change the two foreign keys so that a deleted account's comments
  stay: a schema change with a migration, and it leaves comments with
  no writer to show.

**What goes with it**:

- Stored data: comments and reports a merge already deleted are gone.
  Comments whose approver an earlier merge deleted keep failing after
  the fix, on an install of `main` or `ore` where such a merge was
  made, until their `approvedByUserId` row is cleared or the read
  tolerates a missing account (the last Reach bullet).
- `transfer()` goes through Eloquent, so it also sets `updated_at` to
  the time of the merge on every comment and report it moves (seen in
  both tables after the trial); the comments API returns it as
  `updatedAt`.
- The diff applies to `ore` as it stands.
- A behavior change for merges made to remove an account:
  `tools/mergeUsers.php`'s usage text gives merging spam accounts into
  one's own as its example. Today such a merge removes the account's
  comments; with the fix they pass to the kept account, as its notes
  and files already do, and a moderator deletes them on the Comments
  page.
- The guard: a unit test in pkp-lib of `mergeUsers()` with an old
  account that wrote a comment, filed a report and approved a comment.
  Here, spec U14's scenario 13 ("The writer's account is merged away
  or removed from the journal") asserts the deletion today and turns
  with the fix.

Small: one method, one call and the constructor's line in pkp-lib,
with no migration, tried.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/merged-account-comments-and-reports-deleted/walk.js)
  with its
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/merged-account-comments-and-reports-deleted/lib.js),
  run on an install freshly loaded from the default dataset:
  `node bin/probe.js ojs shared/playwright/checks/issues/merged-account-comments-and-reports-deleted/walk.js [approver|neighbour]`.
  The default mode takes steps 1 to 9, then reads the editor's Tasks
  panel (the Cause's tasks bullet); `approver` takes steps 10 to 16;
  `neighbour` is the fix trial's third walk.
- Walked on `main`, OJS, on PKP's default test dataset (pkp/datasets
  4442b7e2, 2026-12-08), PostgreSQL, PHP 8.3. Both merge requests
  answered 200 and the server log held no error line for them. MySQL
  not checked; the cascade comes from the same migration on every
  database.
- OMP and OPS not driven. Their lib/pkp holds the same `mergeUsers()`,
  `UserCommentsMigration` and `UserCommentController`, each app has
  `api/v1/comments/index.php` and the Content › Comments menu entry
  in its `TemplateManager`, and their test installs hold the tables.
  No request was sent to their comments API: the Steps would be a
  request no screen of theirs sends.
- 3.5 (code): pkp-lib `stable-3_5_0` has no `classes/userComment` and
  no `UserCommentsMigration`. The script run on the `stable-3_5_0` OJS
  install stopped at step 1: Settings › Website has no "Content" tab
  and no "Comments", and submission 17's page has no comment box.
- 3.4 and 3.3 (code): no file under pkp-lib `stable-3_4_0` or
  `stable-3_3_0` names `userComment`.
- `ore` (code): read in pkp-lib's `ore` branch and in the `ore`
  checkout's `lib/pkp`: the same `mergeUsers()` with no step for the
  comments' tables, the same constructor, the same cascades and the
  same line 60 of `UserCommentResource`.
- Releases: in pkp-lib, `git tag --contains 3aa127313b` lists
  `ore-2026-10-13` and `ore-2026-10-21` and no numbered tag.
- Introduced: `git log --diff-filter=A` on
  `classes/migration/install/UserCommentsMigration.php` gives
  3aa127313b, whose version of the file already declares both
  `user_id` cascades. a67e84494e (`pkp/pkp-lib#12772`, 2026-05-20)
  later added the publication and journal foreign keys, not these.
  `git blame` on `UserCommentResource.php` line 60 and on
  `setApproval()`'s `approvedByUserId` line gives 1869f217fd.
- Fix trial, each walk on a freshly loaded dataset with the diff
  applied by `node bin/try-fix.js`: the pull request's hunks alone
  (the first version of `fix.diff`) with the default and `neighbour`
  walks, and again with the `approver` walk; the whole diff with all
  three walks. `neighbour` was also walked on unpatched code. The
  command-line runs were `php tools/mergeUsers.php amwandenga zwoods`
  under the install's config, after the `neighbour` walk for the whole
  diff ("Merge completed", zwoods's comment under amwandenga in
  `user_comments`), and on a fresh dataset with the diff's
  `transfer()` and its call but today's constructor (the error in the
  Proposed fix; afterwards `zwoods` still existed and held no role).
  With the fix in no walk recorded a failed request or a script error.
- After the `approver` walk with the whole diff, `user_comment_settings`
  held `approvedByUserId` 4 (David Buskins) for the first comment and 3
  (Daniel Barnes) for the second; unpatched and with the pull
  request's hunks alone it held 2, the deleted account's id.
- Upstream search 2026-12-08 on pkp/pkp-lib, pkp/ojs and
  pkp/ui-library: no second issue about this fault.
  `pkp/pkp-lib#4073` (closed) is about other tables the merge left
  behind.
- Tips: OJS `main` 67511606bb (pkp-lib fdc4d352a9, ui-library
  285b8d8f); OMP `main` adc1dc6a7 and OPS `main` 27c52bbb45 (pkp-lib
  35856bd380); OJS `stable-3_5_0` de74352074 (pkp-lib ce61febf00); the
  `ore` checkout, OJS 785159b026 with pkp-lib 37093c3bed, and pkp-lib's
  `ore` branch at 9f246222ca; pkp-lib `stable-3_4_0` c0bff44f51 and
  `stable-3_3_0` 1b0700cb7f.
