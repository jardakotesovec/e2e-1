# Site Settings saves, and 3.5's daily scheduled tasks, log a PHP warning when no journal redirect is set

- **Severity** low
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OMP, OPS (installs upgraded from 3.4 too)
  - 3.5: OJS, OMP, OPS (installs upgraded from 3.4 too)
  - 3.4: none (code; the redirect is never empty there)
  - 3.3: none (code; the redirect is never empty there)
- **Introduced** `pkp/pkp-lib#10023` for `pkp/pkp-lib#8333` · [11c9f223bf](https://github.com/pkp/pkp-lib/commit/11c9f223bfe318535d23cfb741829f4958925434) · 2024-07-11 · Jonas Raoni Soares da Silva (jonasraoni)
- **Upstream** pkp/pkp-lib#13792 (open), the same fault for the Site Settings save; fix in PRs pkp/pkp-lib#13923 (main) and pkp/pkp-lib#13922 (stable-3_5_0), open, not yet merged, which read the missing value as null in `SiteDAO::updateObject()` and so also stop 3.5's scheduled-task lines
- **Tracked in** spec U60 [A3](https://github.com/pkp/e2e/blob/main/docs/specs/U60-site-settings.md#a3)
- **Checked** 2026-12-15, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-15: walked again on `main` and 3.5 (OJS, OMP, OPS), with
the same result. The Summary now gives the daily count on 3.5 for each
app (8 on OJS, 6 on OMP, 4 on OPS), as Observed already did, and names
two more tabs that warn, "ORCID" and "Announcements" › "Settings". Step 2
names the "ORCID" tab the page now shows. The Cause adds a change of
theme on the "Theme" tab, now walked on OJS `main` with "Eidos". The
upstream fixes, `pkp/pkp-lib#13922` and `pkp/pkp-lib#13923`, are still
open.

## Summary

A Site Administrator presses "Save" on Site Settings "Security",
"Information", "Bulk Emails", "Statistics", "ORCID", "Appearance" ›
"Setup" or "Announcements" › "Settings". The page shows "Saved" and
the change is stored, but each save also writes a PHP warning about a
missing "redirectContextId" to the server's error log. On an install
with `display_errors = On`, a development setting, the warning is
printed into the save's answer instead: the page shows "An unexpected
error has occurred. Please reload the page and try again." in place of
"Saved", though the change is stored.

On 3.5 the scheduled tasks write the same warning with nobody saving.
The first page request of each day that starts the daily tasks logs one
line per task and one more for recording their run times (8 a day on
OJS, 6 on OMP, 4 on OPS). On `main` the scheduled tasks do not write it.

It happens on every site with no "Journal redirect" ("Press redirect",
"Server redirect") set, which is the default. A one-journal site has no
way round.

## Impact

- **Lost.** Nothing is lost. The error log fills with lines that look
  like a fault and are not one, which hides the real faults in it. With
  `display_errors = On`, the Site Administrator is told that a save
  failed when it worked.
- **Who.** The server's administrator reading the log, on every install
  without a redirect. With `display_errors = On`, the Site Administrator
  on every save of those tabs.
- **Way round.** None on a one-journal site: Site Settings shows the
  "Settings" tab, which holds "Journal redirect", only once a second
  journal exists. With two or more journals, setting a redirect stops
  it, but the site's address then opens that journal instead of the
  site's home page.

Low: every save is stored. The one visible effect, an error notice for a
save that worked, needs `display_errors = On`, which the configuration
template and the default dataset leave off.

## Steps to reproduce

Preconditions:
- PKP's default test dataset for `main` (OJS, OMP or OPS), freshly
  loaded. It hosts one journal (press, server) and has no redirect set.
- A view of the server's PHP error log (the terminal running `php -S`,
  or the web server's error log). The dataset's `config.inc.php` has
  `display_errors = Off`, so warnings go to the log only.
- Steps 6 to 12 only: a second journal, created in step 6. While the
  site hosts one journal, Site Settings hides the "Settings",
  "Information" and "Appearance" tabs, and so the "Journal redirect"
  that "Settings" holds.

Steps:
1. Sign in as `admin` (password `admin`).
2. Open Administration › "Site Settings"
   (`/index.php/index/en/admin/settings`). The page shows "Site Setup"
   with "Security", "Languages", "Bulk Emails", "Statistics" and
   "ORCID".
3. Open "Security" and press "Save" without changing anything.
4. Open "Bulk Emails" and press "Save".
5. Open "Statistics" and press "Save".
6. Open Administration › "Hosted Journals" ("Hosted Presses", "Hosted
   Servers") › "Create Journal" ("Create Press", "Create Server"). Fill
   in "u60b Second Journal" as the title, `U60B` as the initials, "u60b
   Second Journal" and `u60b@mailinator.com` as the contact, "Canada" as
   the country and `u60bsecond` as the path. Tick "English" under
   "Languages", choose "English" under "Primary locale", and tick
   "Enable this journal to appear publicly on the site". Press "Save".
7. Open Administration › "Site Settings" › "Site Setup" ›
   "Information" and press "Save".
8. Open "Appearance" › "Setup" and press "Save".
9. Open "Site Setup" › "Settings". Type "u60b Site" in "Site Name",
   leave "Journal redirect" blank and press "Save".
10. Open "Security" and press "Save".
11. Open "Settings", choose "Journal of Public Knowledge" ("Public
    Knowledge Press", "Public Knowledge Preprint Server") in "Journal
    redirect" and press "Save".
12. Open "Security" and press "Save".

[3.5: there is no "Security" tab, so steps 3, 10 and 12 have no
counterpart. The 3.5 dataset also stores when each scheduled task last
ran, stamped on the day the dataset was built. Loaded on a later day,
its daily tasks are overdue, so step 1's page load runs them and shows
their lines. On any 3.5 install the batch comes with the first page
request a day after the daily tasks last ran, or at once after their
last-run times (the site setting `taskRunnerLastRunSummary`) are moved
back a day. Emptying that setting gives a single line instead, because
a task with no last-run time is only stamped, not run.]

**Expected:** each save shows "Saved", and the error log gains no line.

**Observed:** each save shows "Saved", and its request answers 200:

```
POST /index.php/index/api/v1/site   (X-Http-Method-Override: PUT)
```

Steps 3, 4, 5, 7, 8 and 10 each add this line (PHP 8.3) to PHP's error
log, one per save:

```
PHP Warning:  Undefined array key "redirectContextId" in …/lib/pkp/classes/site/SiteDAO.php on line 136
```

Steps 9, 11 and 12 add nothing. Step 10 shows that a "Settings" save
with the redirect blank does not stop it; step 12 shows that a set
redirect does.

With `display_errors = On` under `[debug]` in `config.inc.php`, step 3
shows no "Saved". The page shows the notice "An unexpected error has
occurred. Please reload the page and try again.", and the save's answer
(still 200, `application/json`) starts with the warning before the
site's settings:

```
<br />
<b>Warning</b>:  Undefined array key "redirectContextId" in <b>…/lib/pkp/classes/site/SiteDAO.php</b> on line <b>136</b><br />
{"about":{"en":"","fr_CA":""},…
```

On 3.5 the line names line 130. Step 1's first page load (the site's
address, which leads to the sign-in page) adds 8 of these lines on OJS,
6 on OMP and 4 on OPS, all at once and before any save: one for each
daily task the page load started (7, 5 and 3) and one for the final
record of their run times.

## Cause

`SiteDAO::updateObject()` (lib/pkp `classes/site/SiteDAO.php`) writes
every column of the `site` table on each call. It reads each column's
value from the site's data without checking it is there (line 136):

```php
foreach ($this->primaryTableColumns as $propName => $column) {
    $set[] = $column . ' = ?';
    $property = $schema->properties->{$propName};
    $params[] = $this->convertToDb(
        value: $sanitizedProps[$propName],
```

`SiteDAO::_fromRow()` leaves out a column whose value is null
(`if (isset($primaryRow[$column]))`, line 69). So when no redirect is
set, `redirect_context_id` is null, the site loaded by `getSite()` has
no `redirectContextId`, and the next `updateObject()` reads a missing
key. PHP 8 logs the warning and the read gives null, which is the value
already stored.

A "Settings" save is the exception because that form posts
`redirectContextId` (empty or a journal's id), so
`PKPSiteService::edit()` merges it in. The other tabs post only their own
fields.

The change that brought it, `pkp/pkp-lib#10023` for
`pkp/pkp-lib#8333` (adding missing foreign keys), renamed the column
`redirect` to `redirect_context_id` and made it nullable, with null for
"no redirect". Its upgrade step, `I8333_AddMissingForeignKeys`, turns a
stored 0 into null, so a site upgraded from 3.4 without a redirect has
the fault too. The column's foreign key (`nullOnDelete()`) also empties
the redirect when the journal it names is deleted. The old column was
`NOT NULL DEFAULT 0`, so `_fromRow()` always loaded a value and the
unguarded read in `updateObject()` never missed.

Reach (every caller of `SiteDAO::updateObject()` with a site loaded
while no redirect is set):

- `PKPSiteService::edit()`: the saves of "Security", "Information",
  "Bulk Emails", "Statistics", "ORCID", "Appearance" › "Setup" and
  "Announcements" › "Settings", each walked ("ORCID" and "Announcements"
  › "Settings" once each, beside the Steps). "Settings" does not warn
  (above). The "Theme" tab's save, `PKPSiteController::editTheme()`,
  calls it only when the theme itself changes. Walked on OJS `main`,
  the one app and version that ship a second theme: with a second
  journal, "Eidos" ticked under "Plugins", a save to "Eidos" and one
  back to "Default Theme" each log the line; a save that keeps the
  theme logs none.
- "Site Setup" › "Languages": installing or removing a language,
  enabling or disabling one for the site, and making one primary
  (`AdminLanguageGridHandler`, `InstallLanguageForm`); read in the code.
- `PKPApplication::getUUID()`, the first time a site with no unique ID
  needs one; read in the code. Installation itself sets the redirect to
  null explicitly, so it does not warn.
- 3.5 only: `ScheduledTaskHelper::saveLastRunTimes()`, added for
  `pkp/pkp-lib#13041` by
  [09534070b5](https://github.com/pkp/pkp-lib/commit/09534070b557646af9a2a052e0c3add3c2ca72ab)
  (PR `pkp/pkp-lib#13043`, into `stable-3_5_0` only). It stores the web
  task runner's last-run times as the site setting
  `taskRunnerLastRunSummary`, through `updateObject()`. The runner runs
  at the end of a page request (`[schedule] task_runner = On`, the
  default) at most once a minute. In `ScheduleTaskRunner::run()`:
  - a daily or monthly task whose stored run is before its latest
    boundary is stamped and saved before it starts (one line each), and
    the pass saves once more at the end (one line). So each day's first
    pass writes one line per daily task plus one: 8 on OJS (7 daily
    tasks), 6 on OMP, 4 on OPS; on the 1st of a month the monthly tasks
    add theirs (13 on OJS). OJS's seventh daily task, `DOAJInfoSender`,
    is scheduled by any of the DOAJ, Crossref and DataCite export
    plugins (`PubObjectsExportPlugin::registerSchedules()`, once for
    all three), which OJS ships installed; an OJS with none of them
    writes 7.
  - a task with no stored run is only stamped, not run, and the pass
    saves once at the end: one line for the pass, however many tasks.
  - an every-minute task that runs is saved at the end of its pass. The
    only one PKP schedules, the queued-jobs task, is off by default
    (`process_jobs_at_task_scheduler = Off`); turned on, it would write
    one line on each pass, up to one a minute.
  - a pass with nothing to start saves nothing.
  The batch in step 1 is the first case: the loaded dataset's stamps are
  from an earlier day. The later cases are read in the code. `main`
  has no `saveLastRunTimes()`: its runner writes no such line, and the
  `main` walk's step 1 logged none.

  Running the tasks from cron (`lib/pkp/tools/scheduler.php run`) writes
  none of these lines: that command runs Laravel's `ScheduleRunCommand`,
  which never calls `saveLastRunTimes()` (read in the code). The web
  runner still runs alongside it, with its own last-run times, unless
  `[schedule] task_runner = Off` is set, so an install that adds cron
  and leaves the default keeps the daily lines.

## Proposed fix

The open pull requests named under Upstream fix it: they make the
first Alternative below in `SiteDAO::updateObject()`, the method every
caller goes through, so the Site Settings saves and 3.5's scheduled
tasks both stop logging (read in the code, not tried). The
recommendation below is the variant tried here; it leaves a value the
site does not hold untouched instead of writing NULL.

A proposal, tried on `main` as
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/site-settings-save-logs-redirect-warning/fix.diff):
with it, every save of the Steps shows "Saved" and the log gains
nothing, on all three apps. With the fix applied and without it, a
redirect that is set stays set through a "Security" save, and a
"Settings" save with the redirect blank clears it (`redirect_context_id`
read back as 1, then null).

Recommended: in `SiteDAO::updateObject()`, write only the columns whose
value the site holds, as `EntityDAO::getPrimaryDbProps()` and
`SchemaDAO::_getPrimaryDbProps()` already do
(`array_key_exists($propName, $sanitizedProps)`):

```php
foreach ($this->primaryTableColumns as $propName => $column) {
    if (!array_key_exists($propName, $sanitizedProps)) {
        continue;
    }
    $set[] = $column . ' = ?';
    …
}
if (count($set)) {
    $this->update('UPDATE site SET ' . join(',', $set), $params);
}
```

A redirect that is cleared on screen still arrives as a null value and
is written.

**Alternatives:**

- `$sanitizedProps[$propName] ?? null`: also silences it, but it still
  writes NULL for a value the site never held.
- Loading the null column as a null value in `_fromRow()`, as
  `EntityDAO::fromRow()` does (`property_exists`): also stops it, but
  every loaded site then holds `redirectContextId: null`, which shows in
  the site's REST answer, a change for API clients. It can go with the
  recommended fix, but it is not needed.

**What goes with it:**

- Nothing stored is wrong, so no data repair.
- What changes for callers: an `updateObject()` call with a column's
  value left out keeps the stored value instead of writing NULL. No
  caller leaves a value out to clear it. The REST `PUT site` already
  merges the stored values first (`PKPSiteService::edit()`), and the
  `Site::edit` hook receives the same object as before.
- Backport: 3.5 has the same loop with the read at line 130; the guard
  applies there unchanged, but this diff does not apply as written,
  because the line is formatted differently there. 3.5 needs it more,
  because of the scheduled tasks. Not tried on 3.5.
- Guard: a pkp-lib unit test that loads a site with no redirect, saves
  it through `updateObject()` with PHP warnings turned into errors, and
  reads the redirect back as null.

Small: a check in one method, and a unit test.

## Evidence

- Kept script, which takes the Steps in the browser on an install loaded
  from PKP's default test dataset and keeps, for each save, its answer,
  the "Saved" line, the page's notices and the lines PHP wrote to the
  server log:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/site-settings-save-logs-redirect-warning/walk.js),
  with its helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/site-settings-save-logs-redirect-warning/lib.js).
  Run from the pkp-e2e root on an install reset to the dataset:
  `node bin/probe.js <app> shared/playwright/checks/issues/site-settings-save-logs-redirect-warning/walk.js [neighbour|theme|security]`.
  Its `neighbour` argument runs the redirect check of the Proposed fix;
  its `tabs` argument saves "ORCID" once on the one-journal site, then
  "Announcements" › "Settings" once after creating the second journal;
  its `theme` argument runs the theme change of the Cause (a second
  journal, "Eidos" ticked, "Eidos" saved, "Default Theme" saved, then a
  save that keeps it); its `security` argument runs steps 1 to 3 alone,
  which is how the `display_errors = On` save was walked on 2026-10-04
  (the setting changed by hand in the install's config, then put back).
- Branch tips walked on 2026-12-15: OJS `main` 54fbd386bd, OMP
  70c832a12b, OPS 5706ab4a74 (lib/pkp 97af0bead4 for all three); OJS
  `stable-3_5_0` 0a7927900e, OMP f9910f58ef, OPS d32fe2c0b1 (lib/pkp
  ce61febf00). Datasets: pkp/datasets 27ee8da6 (2026-12-13), `pgsql`.
  The walks ran on PostgreSQL with PHP 8.3's built-in server; the fault
  is a PHP array read and does not depend on the database.
- On 3.5, step 1's batch followed the walk's first request, `GET /`
  (302 to the sign-in page): 8, 6 and 4 lines in the server log, before
  the sign-in page's own request line. The script's own count for step
  1 started after that request's first line (7, 5, 3), so the server
  log is the record.
- On 2026-10-04 the OJS 3.5 store `taskRunnerLastRunSummary` showed,
  after step 1, seven daily tasks stamped at that moment and the
  monthly ones still at their dataset stamps. The 13-line batch of the
  1st of a month is in the same fleet's server log of 2026-10-01.
- The fix trial ran on 2026-10-04 on the `main` tips of then (OJS
  ff004d0973, OMP 3b0ecf794c, OPS c8af945bb7; lib/pkp 987776cd04 and
  3dc90c81a6). `SiteDAO.php` has not changed on `main` since
  (d6a9c82dbf, 2026-01-13), and the diff applies to today's tip as it
  stands; not tried again. The theme change was walked without the
  fix; the fix is in the method every caller goes through.
- The `display_errors = On` walk ran on 2026-10-04 on PHP 8.4's built-in
  server with `output_buffering = 0`. The save's answer was the site's
  settings after the save, with the warning in front, so the save
  completed. A server that buffers its output was not tried.
- `pkp/pkp-lib#13043` was found from the commit: GitHub's
  `repos/pkp/pkp-lib/commits/09534070b557646af9a2a052e0c3add3c2ca72ab/pulls`
  names it (merged into `stable-3_5_0` on 2026-09-14). The branch's
  history carries only the `pkp/pkp-lib#13041` commit messages.
  `pkp/pkp-lib#10023` was found the same way from 11c9f223bf, which
  `git log -S"'redirectContextId' => 'redirect_context_id'"` names as
  the change that made the column nullable; `git blame` on the read
  itself gives only formatting commits.
- Code reads: `SiteDAO::_fromRow()` and `updateObject()`,
  `PKPSiteService::edit()`, `PKPSiteController::editTheme()`,
  `PKPSiteConfigForm`, `AdminHandler::siteSettingsAvailability()`, the
  `redirectContextId` property in `schemas/site.json`, the other callers
  named in Cause, and `EntityDAO`/`SchemaDAO` for the pattern, on
  `main` (re-read 2026-12-15 for `editTheme()` and `edit()`, whose
  changes since 2026-10-04 touch only file uploads). On
  `stable-3_5_0`: the same, plus `ScheduleTaskRunner::run()`,
  `ScheduledTaskHelper::saveLastRunTimes()`,
  `ScheduleServiceProvider::boot()` and the schedules in `PKPScheduler`
  and each app's `Scheduler`; `main` still has no
  `saveLastRunTimes()`. On `stable-3_4_0` (lib/pkp c0bff44f51) and
  `stable-3_3_0` (lib/pkp 1b0700cb7f): `SiteDAO` has the same unguarded
  read, but the column is `redirect`, `NOT NULL DEFAULT 0`
  (`CommonMigration`), so the loaded site always holds it; no change to
  either since the first read.
- Upstream: pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops and pkp/ui-library
  searched on 2026-10-04 by the warning's words, the column and property
  names, `SiteDAO` and `taskRunnerLastRunSummary`; pkp/pkp-lib and
  pkp/ojs again on 2026-12-15 (`redirectContextId`,
  `taskRunnerLastRunSummary`, `SiteDAO updateObject`): nothing new, and
  `pkp/pkp-lib#13792`, `pkp/pkp-lib#13922` and `pkp/pkp-lib#13923`
  still open, the PRs not merged.
- Unverified: the daily batches on a running 3.5 install, and the
  one-line passes for tasks never stamped or for the queued-jobs task
  (read in `ScheduleTaskRunner::run()`). Also unverified, with
  `display_errors = On` on 3.5: the scheduled tasks' warnings would be
  printed at the end of whichever page or API answer ran them.
