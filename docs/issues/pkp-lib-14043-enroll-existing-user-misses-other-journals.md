# "Enroll Existing User" no longer finds people whose only role is in another journal or press

- **Severity** medium
- **Effort** large (a team decision first; the code change itself is one method)
- **Kind** regression
- **Affects**
  - main: OJS, OMP
  - 3.5: OJS, OMP
  - 3.4: none (code; earlier 3.4.0 releases had the fault, 3.4.0-8 fixed it)
  - 3.3: none (code)
- **Introduced** `pkp/pkp-lib#11524` for `pkp/pkp-lib#11521` · [60f3f8445e](https://github.com/pkp/pkp-lib/commit/60f3f8445edd4191223840a5c5136e1df0a04275) (3.5: [92d7079b2d](https://github.com/pkp/pkp-lib/commit/92d7079b2d)) · 2025-06-16 · Touhidur Rahman (touhidurabir)
- **Upstream** pkp/pkp-lib#14043 (open), this report's origin
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `pkp/pkp-lib#14043`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An editor adding a reviewer to a submission opens "Enroll Existing User"
and types the name of someone who has an account on the same site through
another journal or press. The search answers "No Matches", as if the
person had no account, although the window offers to enroll an existing
user and earlier versions found them. Typing their email address or
username does not help.

"Create New Reviewer" then refuses the person's email address as already
in use. The way round is to invite them to the reviewer role from Users
& Roles and wait until they accept. A section editor or series editor
has no Users & Roles page and must ask a manager.

It mostly matters on sites that host more than one journal or press. On
a site with a single one, it affects only accounts that hold no role
there. The limit came in with a fix that stopped the search offering
people who already review for the journal (`pkp/pkp-lib#11521`); the
change proposed below keeps that fixed.

## Impact

- **Lost**: time, and possibly the reviewer. The two forms contradict
  each other. Neither tells the editor what to do next.
- **Who**: managers, editors, section editors and series editors who
  want a reviewer who holds no role yet in their own journal or press.
- **Way round**: "Settings" › "Users & Roles" › "Invite to a role", with
  the person's exact email address, username or ORCID iD. Once they
  accept, "Add Reviewer" lists them.

Medium: the task gets done, by a longer way round. It would be high if
nobody had one.

## Steps to reproduce

Preconditions: PKP's default test dataset for `main`, OJS or OMP. It
holds one journal (press), so steps 1 and 2 create a second one with a
reviewer of its own.

1. Sign in as `admin` (password `admin`). Under "Administration" ›
   "Hosted Journals" press "Create Journal" [OMP: "Hosted Presses",
   "Create Press"]. Enter the title "Second Journal ulc4", the initials
   "ULC4", a contact name and email, the country "Canada" and the path
   `ulc4b`. Choose English under "Languages" and "Primary locale", tick
   "Enable this journal to appear publicly on the site" [OMP: "Enable
   this press …"], and press "Save". Sign out.
2. Open `/index.php/ulc4b/en/user/register`. Register Nadia
   Okafor-ulc4, `ulc4rev@mailinator.com`, username `ulc4rev`. Tick the
   privacy box and "Yes, I would like to be contacted with requests to
   review submissions to this journal." [OMP: "… to this press."], and
   press "Register". Sign out.
3. Sign in as `dbarnes` (password `dbarnesdbarnes`). Open submission 12,
   "Sodium butyrate improves growth performance of weaned piglets during
   the first period after weaning":
   `/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=12`.
   [OMP: book 2, "The West and Beyond: New Perspectives on an Imagined
   Region".]
4. Under "Reviewers" press "Add Reviewer", then "Enroll Existing User".
5. Type "Okafor" in the "Search By Name" box.
6. Open the submission again as in step 3. Press "Add Reviewer", then
   "Create New Reviewer". Enter the given name "Nadia", the family name
   "Okafor-ulc4", the username `ulc4second` and the email
   `ulc4rev@mailinator.com`, and press "Add Reviewer".

**Expected**: step 5 suggests "Nadia Okafor-ulc4
(ulc4rev@mailinator.com)". Picking that entry and pressing "Add
Reviewer" gives them the reviewer role in this journal and adds them to
the submission's reviewers.

**Observed**: step 5 suggests only "No Matches". Step 6 leaves the
window open with the notice "The selected email address is already in
use by another user."

For comparison, typing "Fritz" at step 5 suggests "Maria Fritz
(mfritz@mailinator.com)", a Copyeditor of this journal.

## Cause

The box is filled by
`PKPReviewerGridHandler::getUsersNotAssignedAsReviewers()`
(`lib/pkp/classes/controllers/grid/users/reviewer/PKPReviewerGridHandler.php`),
which limits the search to people with a role in the current journal:

```php
$users = Repo::user()
    ->getCollector()
    ->filterByContextIds([$context->getId()])
    ->filterExcludeUserGroupIds($reviewerUserGroupIds)
    ->searchPhrase($term)
    ->getMany();
```

The team has treated this limit as a bug before. `pkp/pkp-lib#10373`
reported the same symptom in 3.4.0, and in November 2024 the
`filterByContextIds()` line was removed on 3.4
([93514b4688](https://github.com/pkp/pkp-lib/commit/93514b4688)) and on
`main` ([ba44315c22](https://github.com/pkp/pkp-lib/commit/ba44315c22)).
`pkp/pkp-lib#11524` put the line back in June 2025, before 3.5.0-0.

`pkp/pkp-lib#11521` had reported that the box offered people who were
already reviewers of the journal, and that adding one failed.
`filterExcludeUserGroupIds()` should have left them out, but on `main`
and 3.5 it does nothing by itself.
`PKP\user\Collector::buildUserGroupFilter()` returns early when no
group, role, journal, stage or masthead filter is set, and the exclusion
is applied after that return. Adding the journal filter got past the
return and made the exclusion work, and it narrowed the search as well.

3.4 needs no journal filter, because its fix for `pkp/pkp-lib#10373`
also restructured `buildUserGroupFilter()` so that the exclusion always
applies; the port to `main` left the early return in place.

Reach (checked in the code, except where noted):

- Everyone without a role in the current journal is missed, including
  an account with no role in any journal (checked on screen). The search
  compares the typed text with the name, email address and username
  alike, and the journal limit applies to all of them.
- OJS and OMP share this handler and add no search of their own. OPS has
  no review stage.
- No other code calls `filterExcludeUserGroupIds()`.
- The form itself still accepts these people:
  `EnrollExistingReviewerForm::isValidUserAndGroup()` refuses only
  someone who is already a reviewer of this journal.

## Proposed fix

**To decide first**: whether this search should cross journals at all.
`pkp/pkp-lib#10373` treated the limit to one journal as a bug. A comment
on `pkp/pkp-lib#14043` quotes `pkp/pkp-lib#9658`, which expects a
journal's editors not to see another journal's users. The issue also
lists open questions: who should have the search (1), which people it
should return (2 and 3), and a minimum term and a limit on the server
(4). Do not merge the change below before these are answered. What the
answers to 1 and 4 require belongs in the same change.

If the team wants the search to cross journals again, this is a
proposal: the change ajnyga suggests in `pkp/pkp-lib#14043`, together
with the answers above. It drops the journal filter and leaves out the
journal's current reviewers by user ID
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/enroll-search-misses-other-journals/fix.diff),
which also removes the `UserGroup` import, unused after it):

```diff
-        $reviewerUserGroupIds = UserGroup::query()
-            ->withContextIds([$context->getId()])
-            ->withRoleIds([Role::ROLE_ID_REVIEWER])
-            ->get()
-            ->pluck('id')
+        $reviewerUserIds = Repo::user()
+            ->getCollector()
+            ->filterByContextIds([$context->getId()])
+            ->filterByRoleIds([Role::ROLE_ID_REVIEWER])
+            ->getIds()
             ->toArray();
 
         $users = Repo::user()
             ->getCollector()
-            ->filterByContextIds([$context->getId()])
-            ->filterExcludeUserGroupIds($reviewerUserGroupIds)
+            ->excludeUserIds($reviewerUserIds)
             ->searchPhrase($term)
             ->getMany();
```

Tried on `main`, OJS and OMP. Nadia Okafor-ulc4 was suggested, and
"Add Reviewer" added them to the submission. A reviewer of this journal
and a reviewer of both journals still got "No Matches", and Maria Fritz
was still suggested.

Two more groups are now suggested, which the issue's table marks "Yes?"
and leaves to its questions 2 and 3: an account with no role in any
journal, and someone whose reviewer role in this journal has ended.
Adding the latter worked.

**Alternative**

- Finish the port of 93514b4688: apply the exclusion in
  `Collector::buildUserGroupFilter()` whatever the other filters are, as
  3.4 does, and remove the `filterByContextIds()` line. This repairs the
  collector itself. Its `NOT EXISTS` also avoids binding one parameter
  per reviewer, of which PostgreSQL allows 65,535 in a query (the
  issue's performance note). It leaves out people whose reviewer role
  has ended, unless the exclusion also checks the role's dates. Not
  tried.

**What goes with it**

- `filterExcludeUserGroupIds()` has no caller left after the fix. Remove
  it, or repair it as above, so that the next caller does not meet the
  same trap.
- No data repair.
- Backport to 3.5: the method's change applies as written. The import
  line has to be removed by hand, since the lines around it differ.
- A test with a second journal: its reviewer is suggested, and a
  reviewer of the current journal is not. OJS has
  `cypress/tests/integration/MultipleContexts.cy.js` for sites with more
  than one journal, though its test so far uses only one.

Large, because the decision comes first. The code change itself is small:
one method in one shared file, with existing collector filters, and a
test.

## Evidence

- Kept walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/enroll-search-misses-other-journals/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/enroll-search-misses-other-journals/lib.js),
  on an install reset to PKP's default test dataset (pkp/datasets
  68c0a808, 2026-12-21, PostgreSQL):
  `npm run fleet-prep -- --feature <feature> --dataset <n> --reset`, then
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/enroll-search-misses-other-journals/walk.js`
  (`omp` the same). The script's header names its other modes: what the
  fix must leave alone, a former reviewer added, and the way round.
- Walked on `main` and 3.5, OJS and OMP, through the screens alone. No
  server error or page script error on any run. The second press
  was named "Second Press ulc4".
- The way round was walked on both versions and apps: `dbarnes` invited
  the person by email address, they accepted, and "Add Reviewer" then
  listed them. That a username or ORCID iD finds them too is from spec
  [U06](https://github.com/pkp/e2e/blob/main/docs/specs/U06-user-invitations.md),
  not walked here. `sberardo` (OJS submission 12) and `dbuskins` (OMP
  book 9) got "No Matches" too, and their side menu has no "Settings".
- Fix trial on `main`:
  `node bin/try-fix.js apply shared/playwright/checks/issues/enroll-search-misses-other-journals/fix.diff ojs omp`,
  then the walk and the check of what it must leave alone, repeated
  after `revert`, each on a freshly loaded dataset. On 3.5 the
  diff was only dry-run: the method's hunk applies, the import's does
  not.
- Tips: `main` OJS a148707ff7, OMP 60341b482, lib/pkp 5b605986df (the
  files named here are the same at lib/pkp's later tip 77870df513). 3.5:
  OJS b5ffc64600, OMP 380ac8326, lib/pkp 9d0bd86381 (the same at
  0207c09588). 3.4: OJS 38dbdf9abd, OMP de71279ab, lib/pkp d0aaacaff1.
  3.3: OJS 53743f1254, OMP d998c0f26, lib/pkp b31c3ec78f.
- Code reads. 3.4: 93514b4688 is in the tags from 3_4_0-8 on, and its
  `Collector` applies `excludeUserGroupIds` outside the condition. The
  3.4 releases before that had the fault through
  [d0cd5cc32f](https://github.com/pkp/pkp-lib/commit/d0cd5cc32f)
  (`pkp/pkp-lib#8093`). 3.3 (`UserGroupDAO::getUsersNotInRole()`) finds
  people from other journals and leaves out this journal's reviewers.
  The match on email address and username:
  `Collector::buildSearchFilter()` on `main` and 3.5, read and not
  walked. A site with a single journal was not walked either.
- History of the early return in `Collector`: it came with
  [6f111cb1a9](https://github.com/pkp/pkp-lib/commit/6f111cb1a9)
  (`pkp/pkp-lib#6112`, 2021-11-20), and d0cd5cc32f put the first
  exclusion after it. 93514b4688 changes `buildUserGroupFilter()`'s
  structure on 3.4; ba44315c22, its port to `main`, changes only the
  exclusion's clause there. 92d7079b2d is in the tag 3_5_0-0.
- Upstream, searched 2026-12-22 in pkp/pkp-lib, pkp/ojs, pkp/omp and
  pkp/ui-library: "enroll existing user reviewer", "existing user
  reviewer another journal", getUsersNotAssignedAsReviewers,
  filterExcludeUserGroupIds. No second open issue is about this fault and
  no open pull request changes the search. `pkp/pkp-lib#9659` (open)
  plans an invitation step for "Enroll Existing User".
- Not driven: a disabled account (the search's own active-account filter
  is untouched by the fix); the alternative; the speed of the search on
  a site with very many accounts; MySQL.
