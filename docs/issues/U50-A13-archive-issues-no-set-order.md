# A journal's "Archives" lists its issues in no set order, and its pages can skip one, until a manager orders "Back Issues"

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS
  - 3.5: OJS
  - 3.4: OJS (code)
  - 3.3: OJS (code)
- **Introduced** `pkp/ojs#2059` for `pkp/pkp-lib#3705` · [ca17e94c27](https://github.com/pkp/ojs/commit/ca17e94c271368043a33e07b92f3b50c321b7925) · 2018-07-11 · Bozana Bokan (bozana)
- **Upstream** pkp/pkp-lib#4523 and pkp/pkp-lib#4065 (both closed without a fix in 2022 as outdated, asking for steps on a recent version): the same fault, reported on 3.1.1
- **Tracked in** spec U50 [A13](https://github.com/pkp/e2e/blob/main/docs/specs/U50-issues.md#a13)
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-21: the archive's pages also skip issues on a long
archive (walked, the Steps' second group), and an "Issue Data" save
moves an issue in the archive only on some installs (Cause).

## Summary

A reader opens a journal's "Archives" and expects its issues in the
order the editors see on "Back Issues": the current issue first, then
the rest newest first. Until a Journal Manager saves an order with
"Order" on "Back Issues", the archive instead lists them in an order the
database picks, which has nothing to do with the issues' dates. When
the archive runs to several pages, a page can repeat an issue from
another page, and another issue then appears on no page at all.

Nobody is told, and "Back Issues" looks right, so editors have no
reason to check. Saving an order once on "Back Issues" fixes the
archive. This reaches every journal with two or more published issues
that has never saved an order: every new journal starts without one,
and no upgrade saves one.

## Impact

- **Lost.** A public archive in date order, and on a long archive,
  issues: an issue left off every page can still be opened from its own
  address and from its articles' pages, but not by browsing "Archives".
- **Who.** Readers of the "Archives" page, on every database. Issues go
  missing from the pages, seen on PostgreSQL, only when a journal has
  many more published issues than one page holds: with "Items per page"
  at its default of 25, from about a hundred issues (Cause).
- **Way round.** A Journal Manager presses "Order" on "Back Issues",
  drags the issues into order and presses "Done"; the archive then
  follows that order on PostgreSQL, MySQL and MariaDB. The cost: each
  issue published later lands outside that order (at the bottom of both
  lists on PostgreSQL, at the top on MySQL and MariaDB), so the manager
  may reorder after each publication
  ([pkp-e2e#1097](https://github.com/pkp/e2e/issues/1097), which this
  fix leaves as it is).

Medium: a public page lists a journal's issues out of sequence, and on
a long archive leaves some off its pages, silently, but a manager can
set it right once on screen. It would be high if there were no way
round.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`, on PostgreSQL. Its journal
  `publicknowledge` holds "Vol. 1 No. 2 (2014)" (published, the current
  issue) and "Vol. 2 No. 1 (2015)" (unpublished). No order was ever
  saved on "Back Issues". The dataset already gives the 2015 issue a
  Date Published, the same day as the 2014 issue's and a few minutes
  later, and publishing keeps it.
- Nothing else. The first group publishes the second issue, then
  creates and publishes a third, so that the archive has three issues
  to order. The second group starts again from a freshly loaded dataset.

The order:

1. Sign in as `dbarnes`.
2. Issues (`/index.php/publicknowledge/en/manageIssues`), "Future
   Issues", the arrow of "Vol. 2 No. 1 (2015)", "Publish Issue". Untick
   the notification box, "OK".
3. "Create Issue": Volume 3, Number 1, Year 2016, Title "u50a13", "Save".
4. The arrow of "Vol. 3 No. 1 (2016): u50a13", "Publish Issue". Untick
   the box, "OK".
5. "Back Issues": read the list.
6. The journal's header, "Archives": read the list.
7. Issues, "Back Issues", the arrow of "Vol. 1 No. 2 (2014)", "Edit",
   tab "Issue Data", "Save" (nothing changed). (Step 6 already shows the
   fault; this step and the next two show the order moving. The step
   saves the 2014 issue, not the 2015 one, to leave "Back Issues" as it
   was: the save drops the time of day from the Date Published, and the
   2015 issue, dated a few minutes after the 2014 one on the same day,
   would fall below it there.)
8. "Back Issues": read the list again.
9. "Archives": read the list again.

**Expected:** at steps 6 and 9 the archive lists the issues as "Back
Issues" does at steps 5 and 8 (the current issue first, then by Date
Published, newest first):

```
u50a13 / Vol. 3 No. 1 (2016)
Vol. 2 No. 1 (2015)
Vol. 1 No. 2 (2014)
```

**Observed:** "Back Issues" reads as expected at steps 5 and 8. The
archive lists the issues oldest first at step 6. After the save at step
7, the saved issue drops to the bottom:

```
step 6:  Vol. 1 No. 2 (2014)
         Vol. 2 No. 1 (2015)
         u50a13 / Vol. 3 No. 1 (2016)

step 9:  Vol. 2 No. 1 (2015)
         u50a13 / Vol. 3 No. 1 (2016)
         Vol. 1 No. 2 (2014)
```

On MySQL the archive's list is that database's own, so it need not
match the lists above: compare step 6 with step 5 there.

The pages (the default dataset loaded afresh):

1. Sign in as `dbarnes`, and publish "Vol. 2 No. 1 (2015)" as in step 2
   above.
2. "Create Issue": Volume 3, Number 1, Year 2016, Title "u50hk1221g 3",
   "Save"; then its "Publish Issue", the box unticked, "OK".
3. Repeat step 2 for Volumes 4 to 9 (Years 2017 to 2022, Titles
   "u50hk1221g 4" to "u50hk1221g 9"). Nine issues are now published.
4. Settings › Website › "Setup" › "Lists": "Items per page" 2, "Save".
5. "Archives", then pages 2 to 5 through its page links.

**Expected:** the five pages list the nine issues once each, in the
order of "Back Issues" ("u50hk1221g 9" first, "Vol. 1 No. 2 (2014)"
last).

**Observed:**

```
page 1:  Vol. 2 No. 1 (2015)   Vol. 1 No. 2 (2014)
page 2:  u50hk1221g 4          Vol. 1 No. 2 (2014)
page 3:  u50hk1221g 5          u50hk1221g 6
page 4:  u50hk1221g 7          u50hk1221g 8
page 5:  u50hk1221g 9
```

"Vol. 1 No. 2 (2014)" is on pages 1 and 2, and "u50hk1221g 3" (Vol. 3
No. 1 (2016)) is on none.

## Cause

`IssueHandler::archive()` (`pages/issue/IssueHandler.php`) orders the
archive with `Collector::ORDERBY_SEQUENCE`, which the issue Collector
turns into `ORDER BY o.seq ASC` alone, `o` being `custom_issue_orders`.
That table holds a row only for issues placed by "Order" on "Back
Issues". `DAO::resequenceCustomIssueOrders()` keeps it filled once a
journal has any row, and returns at once while it has none. No install
or upgrade step writes a row (`OJSMigration` only creates the table).
So on a journal that never saved an order, every issue's `o.seq` is
null and the query has nothing to sort by.

The database then returns the rows in the order its query plan reads
them, and PostgreSQL picks the plan from the tables' sizes and
statistics. While the site's `issues` table is small, as on the default
dataset, it reads the table by a sequential scan, so the archive
follows the rows' places in the table. An `UPDATE` writes the row anew
wherever the table has room: on the default dataset that is the end,
so the issue saved at step 7 drops to the bottom of "Archives" ("Back
Issues" keeps its order). With a few thousand issues in the table,
PostgreSQL reads a journal's issues through the `issues_journal_id`
index instead, and there a save left the archive as it was. Steered to
other plans on the same rows, the query returned other orders
(Evidence).

Each archive page is a separate `LIMIT`/`OFFSET` query, and PostgreSQL
sorts each one again. When the rows number more than twice the page's
`LIMIT` plus `OFFSET`, it keeps only the rows it needs in a bounded
(top-N) heap sort, which does not keep the input order of rows that
tie, and every row ties on a null `o.seq`. Consecutive pages are then
cut from differently ordered lists, so one page can repeat an issue
and another issue can fall between pages. With nine issues and two per
page, that is pages 1 and 2 above (9 rows against bounds of 2 and 4),
while pages 3 to 5 follow the table. With 25 per page it starts above
50 issues; a run of the archive's query on a copy of the database first
left an issue off every page at 110. A saved order gives every
published issue its own `seq`, so the pages then follow it.

"Back Issues" (`BackIssueGridHandler::loadData()`) uses
`Collector::ORDERBY_PUBLISHED_ISSUES` instead: `o.seq ASC`, then the
current issue first, then `date_published DESC`. With no saved order it
falls back to those two, which the archive lacks.

Before ca17e94c27 the archive had no `orderBy` and took the issue
service's default, `date_published DESC`, newest first. That change, for
`pkp/pkp-lib#3705` ("Unable to Order back issues"), made the archive
follow the order saved on "Back Issues". It replaced the date ordering
with `seq` alone, instead of putting the saved order in front of it.
88aaa6b49f (`pkp/ojs#3162`, the move of issues to the Collector) only
carried the line over as `ORDERBY_SEQUENCE`.

Reach:

- The archive, seen on screen, is the only screen that orders issues by
  `ORDERBY_SEQUENCE`. Checked in the code: every other
  `Repo::issue()->getCollector()` caller in OJS uses another ordering or
  none.
- `GET /api/v1/issues?orderBy=seq` (`IssueController::getMany()`) maps to
  the same ordering and is unsorted on the same journals. No screen
  sends it (checked in the code, OJS and its ui-library).
- Not this fault: lists that have no ordering at all, such as the
  "Export Issues" list
  ([pkp-e2e#271](https://github.com/pkp/e2e/issues/271)).

## Proposed fix

Order the archive the way "Back Issues" does
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/fix.diff);
it applies one line lower on `stable-3_5_0`, line 171, and six lines
higher on `stable-3_4_0`, line 164):

```diff
--- a/pages/issue/IssueHandler.php
+++ b/pages/issue/IssueHandler.php
@@ -167,7 +167,7 @@
             ->limit($count)
             ->offset($offset)
             ->filterByContextIds([$context->getId()])
-            ->orderBy(Collector::ORDERBY_SEQUENCE)
+            ->orderBy(Collector::ORDERBY_PUBLISHED_ISSUES)
             ->filterByPublished(true);
 
         $issues = $collector->getMany()->toArray();
```

`ORDERBY_PUBLISHED_ISSUES` puts the saved order first, so the intent of
`pkp/pkp-lib#3705` is kept, and it falls back to the current issue and
the publication date where no order is saved. "Back Issues", the
sitemap, the pub-ID plugins and the export grids already use this
ordering, so the reader and the editor see one order by construction,
on MySQL and PostgreSQL alike. Paging stays in SQL.

Tried on `main`: with the fix, the Steps showed the Expected lists at
steps 6 and 9, and the five pages listed the nine issues once each, in
the order of "Back Issues". An order saved with "Order" on "Back Issues"
led the archive the same way with the fix as without it.

The fix leaves two things as they are:

- The API's `orderBy=seq` stays unsorted on journals with no saved
  order. After the fix it is the only user of `ORDERBY_SEQUENCE`. The
  first alternative below covers it too, if the team wants that in the
  same change.
- Issues that share both the current flag and the publication date stay
  unordered among themselves, on "Back Issues" too, and the archive's
  pages could then still skip among them (unverified). A last
  `i.issue_id` in `ORDERBY_PUBLISHED_ISSUES` would settle them for both
  lists; it is optional.

**Alternatives:**

- Add the two fallbacks to `ORDERBY_SEQUENCE` in the Collector. This
  also sorts the API's `orderBy=seq`, but leaves two constants meaning
  the same thing.
- Go back to `date_published DESC` when no order is saved (the fallback
  suggested in `pkp/pkp-lib#4065`). The archive would then still differ
  from "Back Issues" whenever the current issue is not the newest.
- Write a `custom_issue_orders` row for every issue on publish, so that
  `seq` always holds a value. That changes stored data, needs an upgrade
  migration for existing journals, and changes where a newly published
  issue lands in both lists.

**What goes with it:**

- No data repair.
- Backport: `stable-3_4_0`'s `archive()` and Collector are the same as
  `main`'s, and the diff applies there as it stands. On `stable-3_3_0` the archive passes `'orderBy' => 'seq'` to
  `IssueQueryBuilder`, which takes one column only. A backport there
  adds `i.current DESC` and `i.date_published DESC` after `o.seq` in
  `IssueQueryBuilder::getQuery()`. It must also add them to that query's
  `groupBy('i.issue_id', $this->orderColumn)`, or PostgreSQL refuses the
  query. Not tried.
- A guard, in the e2e campaign's own suite (its issues spec, U50)
  rather than in the fix's pull request: with no order saved, nine
  issues published and "Items per page" at 2, every page of "Archives"
  lists the issues in the order of "Back Issues", each issue on exactly
  one page. Without the fix, the order of a short list depends on
  PostgreSQL's plan and can match "Back Issues" by chance, while the
  pages' bounded sort mixed them up on the walk above; with the fix the
  check passes whatever the plan.

Small: one line in one OJS file, and an e2e check.

## Evidence

- Kept script that takes the Steps through the screens on an install
  loaded from PKP's default test dataset:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/walk.js)
  (helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/lib.js)),
  run with
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/archive-issues-no-set-order/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5). At steps 6 and 9 it
  also reads the database (`SELECT` and `EXPLAIN` only): each published
  issue's place in the table (`ctid`), the archive's query and its plan.
- The pages:
  [paging.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/paging.js),
  run the same way, takes the second group of Steps on `main`; it opens
  the page links' addresses (`issue/archive/2` and on) directly. Walked
  2026-12-21 without the fix (the Observed pages) and with it (the nine
  issues once each, in "Back Issues" order), each on a freshly loaded
  dataset. Not walked on 3.5, whose `archive()` and Collector are
  `main`'s. The only server errors were the plugin gallery's failed
  fetch of `pkp.sfu.ca` from the offline test install, when Settings ›
  Website opened.
- The fix, tried 2026-10-02 on `main` (OJS
  [b84f8e2e44](https://github.com/pkp/ojs/commit/b84f8e2e4495c7453dc1569fc160ea364a0dae51),
  lib/pkp ddd8ab243a), with walk.js and
  [neighbour.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/neighbour.js).
  neighbour.js takes steps 1 to 4, then "Order" on "Back Issues", drags
  "Vol. 1 No. 2 (2014)" to the top and presses "Done". No server error
  or page script error in any run. On 2026-12-21 the fix was tried again
  with paging.js only (above): the diff still applies to the `main`,
  3.5 and 3.4 tips below (`patch --dry-run`), and the archive's line and
  the Collector's orderings are unchanged since October.
- The way round on PostgreSQL:
  [after-order.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/archive-issues-no-set-order/after-order.js),
  walked on `main` (2026-10-02), takes steps 1 and 2, then saves an
  order with "Order" (2014 above 2015, "Done"), then creates and
  publishes "Vol. 3 No. 1 (2016): u50a13", which becomes current. "Back
  Issues" and "Archives" both read 2014, 2015, 2016.
- The way round on MySQL 8.0.46 and MariaDB 10.11.19, walked 2026-12-21
  on fresh installs of OJS `main` (`checkouts/mysql/ojs` 3e24ab6926,
  `checkouts/mariadb/ojs` a2e2c3054c), PHP 8.3, with pkp-e2e#1097's
  kept
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/back-issues-new-issue-on-top-mysql/walk.js)
  (`MODE=walk`): a new journal with three published issues, "Order",
  the oldest dragged to the top, "Done", then a fourth issue published.
  On both, "Back Issues" and "Archives" read the same list, the saved
  order kept and the new issue at the top. The new issue takes the next
  `seq` from `resequenceCustomIssueOrders()`, which sorts by
  `o.seq ASC`, so it lands where the database sorts NULL. The fix keeps
  `o.seq` first, so it does not change this.
- The order is stable between visits: without the fix, step 6 read the
  same list in all five walks (three on `main`, two on 3.5), and the
  archive changed only after the save at step 7. Per-visit order was
  not tested on MySQL.
- Walked 2026-12-21 on PostgreSQL 18, each install freshly loaded from
  pkp/datasets
  [80d7524e](https://github.com/pkp/datasets/commit/80d7524e1c5ad8c01bbfde7c7b184b4d6c19592e)
  (2026-12-20), `ojs/main/pgsql` and `ojs/stable-3_5_0/pgsql`, no
  upgrade needed (first walked 2026-10-02, the same lists):
  - main: OJS [66a863333d](https://github.com/pkp/ojs/commit/66a863333dca9d38341c998ddf2a7ae45b2b9859)
    (lib/pkp 9ad78fb9db). No server error or page script error.
  - 3.5: OJS [e674e90135](https://github.com/pkp/ojs/commit/e674e90135adee7e0e0fd782dcedaaf91a72587c)
    (lib/pkp 9d0bd86381). The same lists as on `main` at every step.
- The plan, read on both installs at steps 6 and 9: `Limit`, `Sort`
  on `o.seq`, a `Nested Loop Left Join` over a `Seq Scan on issues`.
  The archive's query returned the issues in `ctid` order each time:
  the 2014, 2015 and 2016 issues at `(0,2)`, `(0,3)` and `(0,6)` at step
  6, and the 2014 issue at `(0,7)` after the save at step 7. Then, on
  `main` after step 9, the same query in a read-only transaction with
  the planner steered (`SET LOCAL`), one setting at a time: with
  `enable_seqscan=off` alone (an index scan on `issues_journal_id`), and
  with `enable_nestloop=off` alone (a hash right join), it returned
  2015, 2014, 2016. With both off (a merge left join) it returned 2014,
  2015, 2016, the issues' IDs. The default plan returned 2015, 2016,
  2014.
- The plan on a larger table: a copy of the `main` database after step
  9 (`createdb -T`, dropped afterwards), with rows added to `issues` and
  `journals` by SQL and `ANALYZE` run. At 203 issues in the table the
  plan was still a sequential scan, and a save (`UPDATE` of the row's
  dates) moved the issue or not depending on where the new row version
  landed. At 5,203 it was a bitmap heap scan on `issues_journal_id`;
  two saves moved the rows' `ctid` and left the archive's order (2015,
  2014, 2016) as it was. On the same copy, a journal of 260 published
  issues paged 25 at a time showed 256 distinct issues on its 11 pages,
  and journals of 40 to 240 issues first left an issue off every page at
  110 (PostgreSQL 18.7). Unverified on screen at that size: the pages
  were walked only at 2 per page.
- The four journals whose saves did not move an issue: scratch journals
  of the campaign's own install of OJS `main`
  ([baf7bfcec1](https://github.com/pkp/ojs/commit/baf7bfcec1c37c44fb0504002e5b7447e159bfe9)), PostgreSQL,
  2026-12-08, four or five published issues each, two under the Default
  theme and two under Eidos, no order saved, two runs: after each of two
  "Issue Data" saves, each moving the issue's row in the table, six
  reads of "Archives" and six runs of the archive's query gave the order
  before the save. The order matched the issues' IDs on one journal and
  neither their IDs nor their places in the table on another, as the
  index scan above gives. Unverified: the plan PostgreSQL used there was
  not read.
- Code reads:
  - `main`: `customIssueOrderingExists()`; `classes/migration/install/OJSMigration.php`
    and the `classes/migration/upgrade/` steps that name
    `custom_issue_orders` (keys and foreign keys only).
  - 3.4 (code): OJS `upstream/stable-3_4_0`
    [56a16de500](https://github.com/pkp/ojs/commit/56a16de500a09bad26c334bbdbe9d517c9ed7829):
    `archive()` orders by `ORDERBY_SEQUENCE`, and its Collector's
    orderings are `main`'s.
  - 3.3 (code): OJS `upstream/stable-3_3_0`
    [470a578c08](https://github.com/pkp/ojs/commit/470a578c08a46f7a0702154fc8d3bbbd65f57391):
    `archive()` passes `'orderBy' => 'seq'`, and
    `IssueQueryBuilder::orderBy()` and `getQuery()` sort by `o.seq`
    alone. "Back Issues" there reads `IssueDAO::getPublishedIssues()`,
    `ORDER BY o.seq ASC, i.current DESC, i.date_published DESC`.
- Introduced: `git log -S"'orderBy' => 'seq'"` gives ca17e94c27. Read
  against its parent, the archive took the service's default
  `date_published DESC` there. Merged in `pkp/ojs#2059` on 2018-07-15
  (also `pkp/ojs#2052` for `stable-3_1_1`).
- Upstream: searched 2026-10-02 and 2026-12-21 in pkp/pkp-lib, pkp/ojs and
  pkp/ui-library, issues and PRs. `pkp/pkp-lib#4523` ("Frontend archive
  listing and backend archive listing ordered with different logic") and
  `pkp/pkp-lib#4065` ("Issue ordering on the archive page") describe this
  fault on 3.1.1; both were closed in 2022 as outdated. `pkp/pkp-lib#4097`
  fixed a PostgreSQL error the same change caused, not the order.
- Not driven: the API's `orderBy=seq`; the pages at the default 25 per
  page. MySQL and MariaDB not checked for the unsaved order or the
  pages: the exact lists are PostgreSQL's.
