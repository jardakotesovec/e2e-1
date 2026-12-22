# A press or preprint server that turns on automatic DOI deposit never has its DOIs deposited

- **Severity** medium
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OMP (with a DOI agency plugin installed), OPS
  - 3.5: OMP (with a DOI agency plugin installed), OPS
  - 3.4: OMP (with a DOI agency plugin installed), OPS (code)
  - 3.3: OPS (code; another cause)
- **Introduced** OPS: `pkp/ops#225` with `pkp/pkp-lib#7350` for `pkp/pkp-lib#7014` · [baf9653198](https://github.com/pkp/ops/commit/baf9653198b503cb3c53346443e9ae4f90da8cff) · 2022-02-15 · Erik Hanson (ewhanson); OMP: `pkp/pkp-lib#7782` for `pkp/pkp-lib#4056` · [8d0ae28813](https://github.com/pkp/pkp-lib/commit/8d0ae28813a3d25b0c0aee544502f58929c68996) · 2022-05-18 · Erik Hanson (ewhanson)
- **Upstream** pkp/pkp-lib#14036 (open), this report's origin; PRs pkp/pkp-lib#14092, pkp/ojs#6307, pkp/omp#2689 and pkp/ops#1618 (all open) carry the code change on `main`, without a test, a 3.5 backport or a decision on boxes already ticked
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14036`; spec U45 [OPS2](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#ops2)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

A manager of a press or a preprint server chooses a DOI registration
agency and ticks "Enable automatic depositing". The screen promises that
DOIs will be deposited "at scheduled intervals", and the choice is saved,
but no deposit ever runs. A journal with the same setting has its DOIs
deposited once a day.

Published works keep an assigned DOI that is not registered, so its link
does not work for readers. Nothing warns the manager; the DOIs page only
goes on showing "Unregistered". The way round is to press "Deposit All"
on that page after every publication.

A preprint server meets this with the Crossref plugin it ships with. A
press meets it only after installing an agency plugin from elsewhere, UB
Heidelberg's DataCite plugin for one: OMP ships none, and PKP's Plugin
Gallery has none for OMP 3.5 or `main`.

## Impact

- **Lost**: the agency's record of every work whose deposit was left to
  the box, and a working DOI link on its page.
- **Who**: only those who ticked the box, which is off by default. An
  upgrade from 3.3 carries over a preprint server's tick in the Crossref
  export plugin's "OPS will deposit assigned DOIs automatically to
  CrossRef." (read in the code), so such a server is affected without
  its manager ticking anything in the new version.
- **Way round**: "Deposit All" sends every waiting DOI at once. On a 3.3
  server that box does nothing either, and the way round is "Deposit" on
  the "Preprints" tab of the Crossref export plugin (code).

Medium: the promised deposit never happens, but the manager can see it
and make up for it. The setting's help points to the DOIs page, which
shows these DOIs as "Unregistered" and deposits them in one press. It
would be high if that page showed them as sent.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, `main` or `stable-3_5_0`: OPS
  (`publicknowledge`, preprint 2, "The Facets Of Job Satisfaction: A
  Nine-Nation Comparative Study Of Construct Equivalence") or OMP
  (`publicknowledge`, monograph 14, "From Bricks to Brains: The Embodied
  Cognitive Science of LEGO Robots"). Both works are published.
- OMP only: a registration agency plugin. The steps use a small
  [stand-in agency](https://github.com/pkp/e2e/tree/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/standInAgency)
  that sends nothing and marks a deposited DOI "Registered". Pack its
  folder with `tar -czf standInAgency.tar.gz standInAgency`.

Steps:

1. OMP only: as `admin`, Settings › Website › "Plugins", "Upload A New
   Plugin", choose `standInAgency.tar.gz`, "Save".
2. As `dbarnes`, Settings › Website › "Plugins": tick "Crossref Manager
   Plugin" (OMP: "Stand-in DOI Agency Plugin").
3. Settings › Distribution › "DOIs" › "Setup": "DOI Prefix" `10.1234`,
   "Save".
4. "Registration", in the same place: "Registration Agency" "Crossref",
   "Depositor name" `Public Knowledge Project`, "Depositor email"
   `dbarnes@mailinator.com` (OMP: "Stand-in agency", which has no
   further fields). Tick "Enable automatic depositing". "Save".
5. "DOIs" in the side menu: tick the work, "Bulk Actions" › "Assign
   DOIs", confirm "Assign DOIs". Its row reads "Unregistered".
6. Run the daily deposit task. The short way, in the app's folder:

   ```
   php lib/pkp/tools/scheduler.php test --name='PKP\task\DepositDois'
   ```

   On OMP and OPS today it ends in the error shown under Observed. Where
   the task exists (OJS, or OMP and OPS with the fix) it only queues the
   deposit: open two or three pages of the site afterwards, or run
   `php lib/pkp/tools/jobs.php run`.

   Or wait for the real run, with the dataset's `task_runner = On`. Open
   no page in the minute before midnight, since the task runner starts
   at most once in 60 seconds. Open one page in the first minute after
   midnight, then two more so that queued jobs run. New files in
   `files_dir/scheduledTaskLogs/`, such as `RemoveFailedJobs-….log`,
   show that the run happened. On `main` midnight is in UTC, and a
   missed minute means waiting for the next night. On 3.5 midnight is in
   the `date.timezone` of `php.ini`, and a page opened later still
   starts the run. Evidence says how to move midnight.

7. Open "DOIs" again.

**Expected**: the daily run deposits the DOI, so its row no longer reads
"Unregistered". The stand-in agency's reads "Registered". Crossref's
reads "Submitted" or "Registered", or "Error" with "View Error" where
Crossref refuses the deposit or cannot be reached.

**Observed**: the row still reads "Unregistered", with "The metadata for
this item has not been submitted to Crossref." (OMP: "… to Stand-in
agency."), although the other daily tasks ran. The command of step 6
finds no such task:

```
ERROR  No matching scheduled task found.
```

Pressing "Deposit All" after step 7 does deposit the DOI. The press's
turns "Registered". The server's turns "Error", because the test install
cannot reach Crossref.

OJS is the control. Article 17, taken through the same steps with
Crossref, turns "Error" in the daily run itself: its deposit was tried,
and could not reach Crossref either.

## Cause

The setting is offered by code all three apps share, but the task that
acts on it is scheduled by OJS alone.

`PKPDoiRegistrationSettingsForm` (lib/pkp
`classes/components/forms/context/`, line 99) adds the "Enable automatic
depositing" box in every app once an agency plugin is enabled, and shows
it when an agency is chosen. The box is stored as `automaticDoiDeposit`.
The only code that acts on it is the job `PKP\jobs\doi\DepositContext`,
and the only code that queues that job is the daily task
`PKP\task\DepositDois`.

`DepositDois` is registered in OJS's `classes/scheduler/Scheduler.php`.
The `Scheduler` classes of OMP and OPS do not register it, and neither
does the `PKPScheduler` they extend, so nothing there acts on the box.

OMP was meant to hide the box. Automatic deposit was left out of OMP on
purpose in `pkp/pkp-lib#7014`, because no agency plugin existed for OMP
then ([comment](https://github.com/pkp/pkp-lib/issues/7014#issuecomment-1022301936)).
That reason is gone, and `pkp/pkp-lib#14036` asks for the deposit in OMP.
Its `DoiSetupSettingsForm` (line 63) still calls
`removeField(Context::SETTING_DOI_AUTOMATIC_DEPOSIT)`, but `8d0ae28813`
moved the box from the "Setup" form to the "Registration" form, where
that call does not reach it. OPS has offered the box without the task since
DOIs moved into the core in `baf9653198`.

The rest of the deposit works on both apps: "Deposit All" calls the same
`Repo::doi()->depositAll()` that `DepositContext` calls (walked).

## Proposed fix

What is left to do: the open pull requests carry the code change below,
on `main` only. Still owed are a test, the 3.5 backport, and a decision
on the boxes already ticked.

The change: schedule `DepositDois` for every app in
`PKPScheduler::registerSchedules()`, beside the other tasks all apps
share, and drop OJS's own registration so that the task is not listed
twice. Remove OMP's `removeField()` call and its comment, which no longer
describe anything.

```diff
--- a/lib/pkp/classes/scheduledTask/PKPScheduler.php
+++ b/lib/pkp/classes/scheduledTask/PKPScheduler.php
@@ registerSchedules()
+        $this
+            ->schedule
+            ->call(fn () => (new DepositDois())->execute())
+            ->daily()
+            ->name(DepositDois::class)
+            ->withoutOverlapping();
+
         // We only load all plugins and register their scheduled tasks when running under the CLI
```

The same change with the unit test this report adds is, per app, in
[fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/fix-ojs.diff),
[fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/fix-omp.diff)
and
[fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/fix-ops.diff).
It was tried on `main` on the three apps: the daily run then deposits the
DOI on OMP and OPS, OJS still deposits and lists the task once, and with
the box left unticked the daily run deposits nothing on any of them.

The rule belongs in the shared class because the box does. `DepositContext`
already checks each press's or server's setting, so scheduling the task
everywhere changes nothing for those that leave the box unticked.

**Alternatives**

- Hide the box on OMP and OPS, as OMP once meant to. The screen would be
  honest, but the apps would lose a deposit their code already supports.
- Register the task in OMP's and OPS's own `Scheduler`. It works, but
  each app would then hold its own copy of the rule, and a forgotten copy
  is how this fault came about.

**What goes with it**

- Boxes already ticked: the first daily run after the update deposits
  every waiting DOI of the published works ("Unregistered", "Error" and
  "Needs Sync"). Recommended: let it, and say so in the release notes of
  `main` and 3.5. The manager asked for exactly this, the DOIs are the
  ones "Deposit All" would send, and a box unticked by an upgrade would
  end the deposits silently once more. The other choice, an upgrade step
  that unticks the box on OMP and OPS, adds a migration and its test on
  both branches; the effort stays medium, at its upper end.
- A DOI the agency refuses stays "Error" and is sent again every night,
  as on OJS today; the fix does not change that.
- 3.5: backport it. The code changes apply there with shifted lines; the
  test's import needs placing by hand.
- 3.4: only if the team still takes such fixes there. Tasks are listed in
  each app's `registry/scheduledTasks.xml`, so OMP and OPS would each get
  the `PKP\task\DepositDois` entry OJS has (not tried).
- 3.3: no fix proposed. An entry in the Crossref plugin's empty
  `scheduledTasks.xml` would not be enough, since its `CrossrefInfoSender`
  still asks for OJS's article export filter, which OPS does not have.
- The guard: the unit test in the diffs, in lib/pkp's `SchedulerTest`,
  asks the app's schedule for exactly one daily `DepositDois`. It fails
  on OMP without the fix and passes with it.

Medium: a few lines, but in three repositories (pkp-lib, OJS and OMP; OPS
needs only the lib/pkp update), with a test.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/automatic-doi-deposit-never-runs/lib.js)
  and the stand-in agency's folder. On an install loaded from the default
  dataset:
  `PROBE_FEATURE=<feature> node bin/probe.js all shared/playwright/checks/issues/automatic-doi-deposit-never-runs/walk.js`
  (`<feature>` names the campaign's test install; the script's head has
  the 3.5 commands). `NEIGHBOUR=1` is the neighbour check: the same steps
  with the box left unticked.
- Tips: `main` OJS `dee1cf2291` (lib/pkp `5e06408cbf`), OMP `23029face`,
  OPS `17927c3c95` (lib/pkp `9c2fa5dd11` in both); `stable-3_5_0` OJS
  `779e32b9e9`, OMP `e2fe5daae`, OPS `64e0b29a16` (lib/pkp `9d0bd86381`);
  `upstream/stable-3_4_0` OMP `f6cea876e`, OPS `b3c5d13f50` (lib/pkp
  `c0bff44f51`); `upstream/stable-3_3_0` OMP `b987e7ef1`, OPS
  `0d8ac417dd`. pkp/datasets `68c0a808` (2026-12-21), the `pgsql` dumps
  of `main` and `stable-3_5_0`, on PostgreSQL. MySQL not checked; nothing
  here depends on the database.
- Walked 2026-12-22 on a freshly loaded dataset each time: `main` and 3.5
  (the Steps on OMP and OPS, and on OJS as the control), then the fix
  trial on `main` on the three apps: the Steps with the fix in, and the
  neighbour check with it in and out.
- The daily run was a real one. The script moves the schedule's midnight
  close by, opens a page in that minute, and lists the tasks' own logs.
  On OMP and OPS these hold `RemoveFailedJobs`, `UsageStatsLoader` and
  others, and no `DepositDois`; on OJS, and on every app with the fix in,
  `DepositDois` too.
- Moving midnight takes a different key on each branch, and neither is
  the documented `[general] time_zone`. On `main` the schedule reads
  `[general] timezone`, a second key that the config template does not
  have (`ScheduleServiceProvider`, line 150); the script adds it, for
  example `timezone = "-02:18"`. On 3.5 the web task runner's schedule is
  built before `time_zone` is applied, so it follows PHP's
  `date.timezone`; the test server was started with
  `America/St_Johns`, whose midnight is 03:30 UTC.
- OMP was walked with the stand-in agency only. The third-party plugins
  that register a press's DOIs were not installed. The stand-in registers
  the monograph's DOI alone, so automatic deposits of chapter, format and
  file DOIs were not walked. `DAO::getAllDepositableSubmissionIds()` in
  OMP covers all four (code).
- The test installs reach no outside host, so a Crossref deposit ends in
  "Error"; no DOI was sent to Crossref.
- The unit test ran on OMP in a copy of the app with a `config.inc.php`:
  the new test fails on today's `PKPScheduler` ("actual size 0 matches
  expected size 1") and the whole `SchedulerTest` passes with the fix. It
  was not run on OJS or OPS.
- The fix was not walked on 3.5; `patch --dry-run` applies every code hunk
  of the three diffs there and refuses only the test's import line.
- Introduced: `pkp/pkp-lib#7350` brought the box, the task and the job;
  only OJS's part of that work ([81664e1421](https://github.com/pkp/ojs/commit/81664e1421))
  scheduled the task. OMP's part ([440b0394cb](https://github.com/pkp/omp/commit/440b0394cb051e53fb3c16d83d2f3a9e50a85190))
  removed the box from the form it was then on. The dates are the
  commits' arrival on `main`.
- 3.4 (code): `PKPDoiRegistrationSettingsForm` offers the box the same
  way, OMP's `removeField()` call is on the wrong form there too, and only
  OJS's `registry/scheduledTasks.xml` names the task. OPS's 3.4 upgrade
  (`I7014_DoiMigration`) copies the 3.3 plugin's `automaticRegistration`
  into `automaticDoiDeposit`.
- 3.3 (code): the box is `automaticRegistration`, read only by the
  Crossref export plugin's `CrossrefInfoSender` task, which the plugin's
  `scheduledTasks.xml` has not listed since OPS's copy of the plugin was
  made (`383acb2e76`, 2020-02-06). A separate "Crossref Deposit Plugin"
  there deposits a preprint as it is posted, whatever the box says, on
  the servers that enable it. OMP 3.3 ships no agency plugin and has no
  such box.
