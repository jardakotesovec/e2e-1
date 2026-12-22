# On MySQL and MariaDB, "Add Contributor" fails while a long Native XML import runs

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Crash** server
- **Affects**
  - main: OJS, OMP, OPS
  - ore: OJS (code; the same two methods)
  - 3.5: none (code; no table of contributor roles)
  - 3.4: none (code; the same)
  - 3.3: none (code; the same)
- **Environment** only on MySQL 8.0 and MariaDB 10.11 (walked on MySQL 8.0.46 and MariaDB 10.11.19 with PHP 8.3); not on PostgreSQL (walked on 18.7)
- **Introduced** `pkp/pkp-lib#11765` for `pkp/pkp-lib#857` · [52d3a0f8e7](https://github.com/pkp/pkp-lib/commit/52d3a0f8e70659ff8a1507068866a6abdeb8ec90) · 2025-11-11 · jyhein (jyhein)
- **Upstream** none found (2026-12-22)
- **Tracked in** spec U41 [A36](https://github.com/pkp/e2e/blob/main/docs/specs/U41-contributors-and-affiliations.md#a36)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

On a journal, press or preprint server whose database is MySQL or
MariaDB, pressing "Save" in "Add Contributor" gets no answer while a
Native XML import is running anywhere on the install. If the import goes
on for another 50 seconds or so, the save ends in a server error: "An
unexpected error has occurred. Please reload the page and try again."
After a shorter import, the save goes through when the import ends.

The failed save still stores the new contributor, without a role, and the
list does not show it until the page is reloaded. Pressing "Save" again
after the import adds the person a second time.

An author's "Begin Submission" fails with the same error during such an
import. It has a second, older cause as well, which the fix below leaves
in place: "Add Contributor" is cured by it, "Begin Submission" is not.

## Impact

- **Lost**: no typed text. The submission is left with an extra
  contributor who has no role. A failed "Begin Submission" leaves the
  author an "Incomplete" submission without a title.
- **Who**: editors adding contributors, and authors starting a submission
  or adding contributors to one, in every journal of the install, during
  one large import. 160 articles with a 1 MB PDF each (a 224 MB file) took
  63 seconds here; 80 of them took 30 seconds, so saves only waited.
- **Way round**: wait for the import to end and save again, then delete
  the row without a role. An author can open the "Incomplete" submission
  with "Complete submission" and fill it in, or remove it with "Cancel".
  Nothing on screen mentions the import.

Medium: everyday tasks fail with a server error, but only during an import
of well over a hundred articles at once, and they work again when it ends.
It would be high if an import the size of one issue were enough.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, OJS, loaded on MariaDB 10.11 or
  MySQL 8.0 (`ojs/main/mariadb` or `ojs/main/mysql` in pkp/datasets), with
  the database's default `innodb_lock_wait_timeout` of 50 seconds.
- On OMP and OPS, take any two submissions to export and a third to work
  on. Each exported one must have at least one contributor: an import
  without contributors blocks nothing.
- A web server that answers two requests at once. PHP's built-in server
  does with `PHP_CLI_SERVER_WORKERS=2` in front of `php -S`.
- Two browsers, for two people signed in at the same time.

Preparing a long import:

1. In the first browser, sign in as the Journal Manager `rvaca` and open
   Tools › "Import/Export" › "Native XML Plugin" › "Export Articles"
   ("Export" on OMP, "Export Preprints" on OPS). Tick submissions 4,
   "Computer Skill Requirements for New and Existing Teachers", and 8,
   "Traditions and Trends in the Study of the Commons". Press "Export
   Articles" ("Export Submissions", "Export Preprints"), then "Download
   Exported File", and save it as `native.xml`.
2. Make a long import file from it: the two submissions 150 times, without
   their files. Save this as `repeat-items.php` and run
   `php repeat-items.php native.xml import.xml 150`:

   ```php
   <?php
   [, $in, $out, $n] = $argv;
   $xml = preg_replace('~<(submission_file|article_galley|preprint_galley|publication_format)\b.*?</\1>~s', '', file_get_contents($in));
   preg_match('~<(article|monograph|preprint)\b.*</\1>~s', $xml, $items);
   file_put_contents($out, str_replace($items[0], str_repeat($items[0] . "\n", (int) $n), $xml));
   ```

   This import took 102 seconds here. The import has to run for well over
   a minute, so raise the count if yours ends sooner.

Saving during the import:

3. In the second browser, sign in as the editor `dbarnes`. Open submission
   7, "Developing efficacy beliefs in the classroom" › "Publication" ›
   "Contributors" ("Preprint" › "Contributors" on OPS) and press "Add
   Contributor". Fill in Given Name `Lea`, Family Name `u41c`, Email
   `lea.u41c@mailinator.com` and Country "Canada", and tick "Author". Do
   not save yet.
4. As `rvaca`, on the plugin's "Import" tab, choose `import.xml` and press
   "Import".
5. Right after, as `dbarnes`, press "Save".
6. When the import has ended, press "Save" again in the panel that is
   still open, then reload the page.

A shorter way: run `SET GLOBAL innodb_lock_wait_timeout = 5` on the
database, restart PHP, and repeat the submissions 50 times. Step 5 then
fails after 5 seconds, during an import of 31 seconds.

**Expected**: step 5 saves at once, as on PostgreSQL. The panel closes and
the list shows "Lea u41c" once, with the badge "Author".

**Observed**: the save in step 5 answers after 50 seconds, while the
import is still running:

```
POST /index.php/publicknowledge/api/v1/submissions/7/publications/8/contributors
500 after 50.2 s
```

The page shows "An unexpected error has occurred. Please reload the page
and try again.", the panel stays open, and the list behind it is
unchanged. The import completes. After step 6 the list shows "Lea u41c"
twice: once with no badge, and once with "Author".

## Cause

The import runs in one database transaction
(`PKPImportExportDeployment::import()`, lib/pkp
`classes/plugins/importexport/PKPImportExportDeployment.php`, line 624),
so every lock it takes is held until it ends.

For each contributor it stores, `author\DAO::insert()` calls
`addCreditRoles()` (`DELETE` at line 57) and `addContributorRoles()`
(line 36) of `PKP\author\creditContributorRole\Repository`, in lib/pkp
`classes/author/creditContributorRole/Repository.php`. Both begin with a
`DELETE` of the contributor's old roles, although a contributor just
inserted has none:

```php
// Delete old roles
CreditContributorRole::query()
    ->withContributorId($contributorId)
    ->whereNotNull('credit_role_id')
    ->whereNotIn('credit_role_id', $identifiersWithIds)
    ->delete();
```

On MySQL and MariaDB, at their default isolation level (repeatable read),
a `DELETE` that matches no row locks the gap in the index where the row
would be. A new contributor has the highest ID, so that gap is the end of
the index on `credit_contributor_roles`, a table all journals of the
install share. The import holds it, and nobody else can store the roles of
a new contributor until the import ends. PostgreSQL has no such lock.

"Add Contributor" stores the contributor first, then waits on the roles.
After `innodb_lock_wait_timeout` the database gives up with error 1205,
"Lock wait timeout exceeded". The request has no transaction of its own,
so the contributor stays without a role. That half-saved contributor is
[pkp-e2e#954](https://github.com/pkp/e2e/issues/954), whose fix would
remove it but not the wait.

On MySQL the adding request's own `DELETE` can wait too. It stops at the
row the import has meanwhile stored for the contributor with the next ID.
So it is not enough to remove the `DELETE` from the import alone.

036af20d17, which added the CRediT roles, read the old roles first and ran
the `DELETE` only when there was something to delete. 52d3a0f8e7 replaced
that with the unconditional `DELETE` when it added contributor roles.

Reach, on every journal of the install while an import runs:

- "Add Contributor" (`PKPSubmissionController::addContributor()`), in the
  workflow: on screen. The author's "Contributors" step in the submission
  wizard sends the same request: in the code.
- "Begin Submission" (`PKPSubmissionController::add()`, which adds the
  submitter as a contributor): on screen, the same 500 after 50 seconds
  on MySQL and MariaDB. When the start form offers "Submit As" (the
  submitter holds two roles that may submit), the save waits earlier, on
  the second cause below, and never reaches the contributor (on screen,
  OJS on MariaDB, 2026-12-22).
- "Edit", when it gives a new CRediT role to the last contributor stored
  before the import: on screen, the same 500, and the change is not saved.
- Every other save of a contributor runs both methods through
  `author\DAO::update()`: "Save Order", a change of the submission's
  language, and the ORCID requests, jobs and return page (`OrcidManager`,
  `OrcidController`, `VerifyIdentityWithOrcid`, `OrcidHandler`,
  `SendAuthorMail`, `SendUpdateScopeMail`, `DepositOrcidSubmission`). In
  the code. By the lock described above, they can wait only for that last
  contributor.
- A new version (`PKP\publication\Repository::version()`), which copies
  the contributors: in the code.
- Imports from the command line: `tools/importExport.php` with the native
  plugin runs the same transaction, and OMP's CSV import stores its
  contributors the same way. In the code.

## Proposed fix

This cures "Add Contributor" and the CRediT "Edit". "Begin Submission"
gets one step further and then still fails, when its title is saved; with
"Submit As" on the form it fails as before, when the chosen role is
saved. Its second cause is another `DELETE` that may match no row, the second of the
three in `EntityUpdate::updateSettings()` (lib/pkp
`classes/core/traits/EntityUpdate.php`, lines 141 to 144), which removes
the settings an object no longer has. That one is to be reported on its
own and is not part of this fix.

Read the IDs of the old roles first, and delete by those IDs only when
there are any. Both methods share one helper
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/add-contributor-fails-during-native-import/fix.diff)):

```diff
         // Delete old roles
-        CreditContributorRole::query()
-            ->withContributorId($contributorId)
-            ->whereNotNull('credit_role_id')
-            ->whereNotIn('credit_role_id', $identifiersWithIds)
-            ->delete();
+        $this->deleteRoles(
+            CreditContributorRole::query()
+                ->withContributorId($contributorId)
+                ->whereNotNull('credit_role_id')
+                ->whereNotIn('credit_role_id', $identifiersWithIds)
+        );
```

```php
protected function deleteRoles(Builder $query): void
{
    $ids = $query->pluck('credit_contributor_role_id');

    if ($ids->isNotEmpty()) {
        CreditContributorRole::query()->whereKey($ids)->delete();
    }
}
```

The import then takes no lock on the end of the index, and the adding
request has no `DELETE` that could wait. An edit that drops a role still
deletes it.

Tried on OJS, OMP and OPS on MariaDB and on OJS on MySQL: during the
import, "Save" answered in at most 0.2 seconds and the list showed "Lea
u41c" once, with "Author". An "Edit" that swaps one CRediT role for
another and "Author" for "Translator" stored the same rows with the fix in
and out. On PostgreSQL the steps and that "Edit" gave the same result with
the fix as without it, on all three apps.

**Alternatives**

- Run the import's transaction at read committed, PostgreSQL's level.
  The steps passed with it, but the wait remains possible. In a test with
  two connections, MariaDB kept the lock of the `DELETE` at that level
  too, and on MySQL the adding request's own `DELETE` still waited.
  `pkp/pkp-lib#10275` proposed that level for every connection and was
  closed with the default kept.
- One transaction per imported submission. The locks would be short, but
  a failed import would no longer leave the install untouched.

**What goes with it**

- "Begin Submission", for whoever takes its second cause: with the
  `DELETE` at line 141 guarded as well, the wizard opened in 2 seconds on
  both databases.
- A new version also saves the new publication's settings, so it may meet
  that second cause too. Not walked.
- A test: a unit test that stores a contributor with roles and checks in
  the query log that no `DELETE` ran on `credit_contributor_roles`.
- No data repair. A contributor left without a role can be deleted or
  given one in "Edit".

Small: a few lines in one shared class, and a unit test.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/add-contributor-fails-during-native-import/walk.js)
  (helpers in `lib.js`, the import file from `repeat-items.php`). Run on a
  reset install:
  `PKP_E2E_LINE=mariadb PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/add-contributor-fails-during-native-import/walk.js [steps|begin|credit|nb]`
  (`PKP_E2E_LINE=mysql` likewise; without a line on PostgreSQL). By
  default it seeds its own three submissions and signs the two people in
  on two servers over one database. `DATASET=1` takes the dataset's users
  and submissions as the Steps do, and `WORKERS=1` one server with two
  workers.
- Walked 2026-12-22, "Save" pressed 1 second after "Import":

  | Database | App | Submissions | "Save" | Import |
  |---|---|---|---|---|
  | MariaDB 10.11.19 | OJS | the dataset's, 300 items | 500 after 50.2 s | 102 s |
  | MariaDB 10.11.19 | OJS | seeded, 1,200 items | 500 after 50.1 s | 94 s |
  | MariaDB 10.11.19 | OMP | seeded, 220 items | 500 after 50.2 s | 89 s |
  | MariaDB 10.11.19 | OPS | seeded, 1,200 items | 500 after 50.1 s | 103 s |
  | MySQL 8.0.46 | OJS | seeded, 1,200 items | 500 after 50.2 s | 98 s |

  On OPS with an import of 50 seconds, "Save" answered 200 after 48.5
  seconds, as the import ended, and the contributor had its role. The
  dataset was not walked on MySQL, nor for OMP and OPS.
- The shorter way was walked on the dataset on MariaDB: "Save" answered
  500 after 5.3 seconds.
- Import size, on the dataset on MariaDB, submissions 4 and 8 with a 1 MB
  PDF as each one's file: 80 articles (112 MB) took 30 seconds and "Save"
  answered 200 after 29 seconds; 160 (224 MB) took 63 seconds. There
  "Save" answered at once, because so large a file is still being read one
  second after "Import". A save pressed later in that import was not tried.
- `begin` and `credit` were walked on OJS on both databases: 500 after
  50.1 to 50.2 seconds each.
- The author's unfinished submission, on screen on MariaDB: "My
  Submissions" lists it as "Incomplete", with "Complete submission", which
  opens the wizard. "Details" has an empty "Title", "Contributors" lists
  the author without a role, and "Review" asks for the file, the title and
  the abstract but does not mention the role. It was not submitted.
  "Cancel" was seen, not pressed; that it deletes the submission is from
  the code (`Repo::submission()->canCurrentUserDelete()`).
- What waits:
  [locks.php](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/add-contributor-fails-during-native-import/locks.php)
  (`php locks.php <port> <database>`) plays the import and the add on two
  connections at both isolation levels. With the import's `DELETE` gone
  and no `DELETE` in the add, the `INSERT` goes through on both databases.
  In the walks the waiting statement was the `INSERT` into
  `credit_contributor_roles`, on MariaDB at the end of the index
  `contributor_id_credit_role_id_unique`; in one MySQL walk it was the
  add's `DELETE`.
- Fix trial: `steps` and `nb` (the role-swapping "Edit") with the fix in,
  `nb` again without it, on every seeded install in the table and on
  PostgreSQL for the three apps. `credit` (OJS, both
  databases) saved in 0.1 seconds. On PostgreSQL "Save" answered 200 in
  0.1 to 0.2 seconds beside imports of 85 to 107 seconds, with the fix and
  without. The read committed variant and the guard in `updateSettings()`
  were tried on OJS on both databases. The unit test was not written.
- Introduced: `git blame` on both `DELETE` statements gives 52d3a0f8e7
  (merged 2025-11-20 as f155593809). The code before it was read, not run.
- "none" for 3.5, 3.4 and 3.3 is about the contributor roles. The code of
  the second cause of "Begin Submission" is also in 3.5 and 3.4; whether
  "Begin Submission" fails there was not checked.
- Code reads: 3.5, 3.4 and 3.3 have no `credit_contributor_roles` table
  and no `creditContributorRole` classes. There the role is a column of
  the contributor's own row (`user_group_id`), and `author\DAO::insert()`
  (3.3: `SchemaDAO::insertObject()`) and the import's author filter only
  insert. pkp-lib's `ore` branch carries the `main` code.
- Tips: `main` OJS dee1cf2291 (lib/pkp 5e06408cbf), OMP 23029face
  (lib/pkp 9c2fa5dd11), OPS 17927c3c95, the same commits on the MySQL and
  MariaDB installs; pkp-lib `stable-3_5_0` 7052e85308, `stable-3_4_0`
  c0bff44f51, `stable-3_3_0` 1b0700cb7f, `ore` f09af4d2f5.
- Upstream: pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops and pkp/ui-library
  searched for "lock wait timeout", "deadlock", "import transaction",
  "contributor without role", and for `addCreditRoles`,
  `addContributorRoles` and `credit_contributor_roles`.
  `pkp/pkp-lib#13723` (sessions), `#9762` (statistics jobs) and `#8866`
  (region codes) are other lock faults.
- Not walked: OMP and OPS on MySQL, "Add Contributor" in the submission
  wizard, a second journal, a new version during an import, an
  import from the command line, and "Delete" on the row without a role.
