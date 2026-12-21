# The UI dependency update

The apps' frontend is built from npm packages: Vue, PrimeVue, TinyMCE,
Vite and some eighty more that are named directly, and several hundred
behind those. They are one list, in pkp/ui-library's `package.json`,
which OJS, OMP and OPS install as an npm workspace (ui-library's README,
"Dependencies").

This session moves that list forward. It updates the packages, puts the
update through the checks a code change gets, makes the changes our own
code needs to keep working, and opens a pull request on ui-library for
the maintainer to review and merge. The question it answers for him
is: **does this update break anything, and what did we have to change
for it?**

It works on `main` only. The stable versions and `ore` keep the
dependencies they have.

The apps get no pull request of their own. Once a ui-library or
pkp-lib commit lands on `main`, PKP's submodule update
(pkp/pkp-lib#14035, `submodule-update.yml` in each app) pushes the new
pointer and the `package-lock.json` that `npm run sync-lock` gives to
`main` of OJS, OMP and OPS. The run still builds the apps' side on
branches of the bot's forks, because the suites need an app whose
lockfile has moved (step 5), but nothing proposes those branches.

## What a run may write on GitHub

This session writes to pkp's app repositories (the only other writer is
a fix asked for in the thread, `MAINTENANCE.md` "Fix PRs on request"),
and it writes only this:

- branches on the bot's own forks: `pkp-e2e-bot/ui-library`, `/ojs`,
  `/omp`, `/ops` and `/pkp-lib` (an app's for the checks, and for its
  own pull request in the case below);
- a pull request from the ui-library branch to `main` of
  pkp/ui-library and, when `lib/pkp` had to change, one from the pkp-lib
  branch to pkp/pkp-lib. An app gets one only when its own code (its
  `js`, its templates) had to change, and that pull request carries
  that change alone: the pointer and the lockfile are the submodule
  update's.

It never pushes to a pkp repository, never merges or closes a pull
request, and writes no comment, review or label there. Everything else
in `MAINTENANCE.md` "Where direction comes from" holds.

It uses two of the bot's logins for that (harness.md "The bot's GitHub
logins"), because the default one can do neither: `~/.config/gh-ci`
pushes to the forks, and `~/.config/gh-pkp-lib` opens the pull requests
and edits their descriptions. A run that finds a fork missing or a
login refused stops and says which.

## Starting a run

A run starts from a message to the bot on Mattermost or from a
schedule; the prompt only points here. It runs on the VM, in a slot of
its own.

"Run the ui dependency update" takes every package that is behind. The
message can narrow it, and at the beginning it should, because a large
update is hard to check and hard to review:

- **which**: "… for primevue and reka-ui";
- **how many**: "… for at most five packages". The run then takes, in
  this order, packages `npm audit` reports, production dependencies,
  development dependencies; within each the smallest step first (patch,
  minor, major);
- **how far**: "… inside the ranges" takes only the versions
  `package.json` already allows, so no major version and no change to
  `package.json`; "… without majors" also takes minor versions a range
  excludes.

A package named in `docs/tracking/dep-updates.md` as held is left out
unless the message names it.

One run makes one set of pull requests. While an earlier set is still
open, a new run stops and says so: two sets would both rewrite
ui-library's lockfile. "Update the dependency PRs" is the message for a
change to the open set: what the maintainer asks for in that message, or in the
review comments it points to, is done on the same branches.

## The steps

1. **Read the state.** Pull this repo. Fetch `main` of the five
   repositories. Check that no app's `package.json` has dependencies of
   its own (the layout this process relies on), that the forks and both
   logins are there, and that `dep-updates.md` names no open set.

2. **Choose the batch.** In a clean ui-library at `main`, `npm outdated`
   lists every package that is behind and `npm audit` those with a known
   vulnerability. Apply what the message asked for. Write the batch down:
   package, current version, new version, patch, minor or major,
   production or development.

3. **Read what changed in each package.** For every package of the
   batch read its release notes or changelog between the two versions;
   for a major version also its migration guide. Then find where we use
   it: ui-library's `src`, `lib/pkp/js`, the apps' `js` and templates,
   the plugins that are built with the app. Give each package one of
   three answers:
   - nothing we use changed;
   - something we use changed, and our code has to follow: which files;
   - something a user sees may behave differently: which screens.

   A package behind others counts too. When the lockfile moves a
   package nobody named (a new Vue compiler behind `vue`), read its
   notes when the step is a minor or major version.

4. **Make the update.** Create the branch `dep-update-<yyyy-mm-dd>` from
   `main` in each repository, with `--no-track`. Update the packages in
   ui-library with the commands its README gives, all in one commit
   whose message is `[dep update]` and the list of packages with their
   new versions (`[dep update] vue 3.5.47, dompurify 3.5.1`); a family
   that moves together (the `@storybook/*` packages) is one entry. A
   change our code needs is its own commit after it, `[dep update]` and
   what it changes, in the repository the code lives in. In each app,
   point `lib/ui-library` (and `lib/pkp`, when it changed) at the new
   commit, run `npm run sync-lock` and commit the pointer and
   `package-lock.json` with the general message `Submodule update`:
   the same commit the submodule update makes after the merge, here
   only so the checks run what `main` will be. An app whose own code
   changed keeps that change on its own branch,
   `dep-update-<yyyy-mm-dd>`, the commits on `main` without
   `Submodule update`: that branch is the one its pull request
   proposes. Its checks run on a second branch,
   `dep-update-<yyyy-mm-dd>-ci`, which is that branch plus the
   `Submodule update` commit. A change made later in the review goes
   on the first branch and is copied to the second.
   No commit names a pkp-lib issue: a dependency update has none of its
   own (the maintainer's ruling, 2026-12-14).

5. **Check it**, in this order, cheapest first. A failure is traced to
   its package before going on.
   1. ui-library alone: `npm ci`, the linter, `npx vitest run`,
      `npm run build-storybook`.
   2. Each app: `npm ci`, `npm run build`. Compare the size of
      `js/build.js`, `js/build_frontend.js` and `styles/build.css` with
      a build of `main`, and read the build's warnings: a new warning
      is a finding.
   3. The three whole suites on CI, against the branches:
      `node bin/ci.js dispatch --ojs-repo pkp-e2e-bot/ojs --ojs-ref dep-update-<date>`
      with the same two options for `omp` and `ops` (`dep-update-<date>-ci`
      for an app whose own code changed, step 4). Set the reds
      against the latest nightly and `ci-triage.md`: a test that is red
      there too is not this update's.
   4. Walk, on this slot's apps with the update applied, every screen
      step 3 named under "a user may see a difference" that no test of
      the suite covers. Walk it on `main` first, so that what differs
      is the update's doing. The update is applied like a fix that is
      being tried, and taken out again the same way (harness.md "Trying
      a fix").

6. **Settle every failure.** A red test or a difference on a screen
   has one of three ends:
   - our code needed to follow the package: change it, as step 4 says,
     and run the check again;
   - the test relied on something the package never promised (the exact
     markup of a third-party widget): fix the test on a companion
     branch of this repo, named like the app branches, so the pull
     requests run green against it (`MAINTENANCE.md` "A developer's PR
     fails the suite");
   - the new version is at fault, or the change it needs is more than
     this run can make and verify: take the package out of the batch,
     run the checks again, and add it to `dep-updates.md` as held, with
     the version it stays at, the version it could not reach, what
     failed and what would unblock it.

   The set that goes out is green, or its reds are known ones named in
   the pull request.

7. **Open the pull requests.** Push the branches to the forks
   (`GH_CONFIG_DIR=~/.config/gh-ci git push <fork's URL> <branch>`), the
   apps' too, since the CI run of step 5 names them. Open the ui-library
   pull request, then pkp-lib's when there is one, and an app's only in
   the case "What a run may write" names, from the branch without
   `Submodule update`
   (`GH_CONFIG_DIR=~/.config/gh-pkp-lib gh pr create -R pkp/<repo> --head pkp-e2e-bot:<branch>`).
   Each is titled like the ui-library commit (step 4) and names the
   others. A pkp-lib pull request says it is to be merged together
   with ui-library's: each merge starts the apps' submodule update
   on its own. The ui-library pull request carries the report; the
   others link to it. The report, for a reviewer who has not followed
   the run:
   - the table of the batch from step 2, each package with its answer
     from step 3 in a sentence;
   - what was changed in our code, and why, per commit;
   - the checks that ran and their result, with the CI run's link and
     the apps' branches it ran (the commit the submodule update will
     make), and the bundle sizes before and after;
   - what was walked by hand, and what was seen;
   - what was held, and why;
   - what is left for the reviewer: the visual differences Chromatic
     shows on the ui-library pull request are his to accept.

   The description ends by tagging the maintainer, `@jardakotesovec`,
   with no "Generated with Claude Code" line: the bot's account already
   says who wrote it (the maintainer's ruling, 2026-12-14). The same
   holds for the other pull requests' descriptions, and for every
   commit pushed to a fork for pkp: no `Co-Authored-By: Claude …`
   trailer, whatever the session's attribution reminder says (the
   maintainer's ruling, 2026-12-21, on pkp/omp#2678's test fix). A
   `Co-authored-by` names only a person whose work the commit builds
   on.

8. **Read the pull requests' own checks.** ui-library runs its tests
   and Chromatic, pkp-lib (when there is a pull request) its own jobs.
   Wait for them. The apps' Cypress and PHPUnit jobs run only after the
   merge, on the submodule update's push, and the upstream session
   reads them there ("After the review"). A red one that the
   update caused goes back to step 6, and its fix is pushed to the
   same branch.

9. **Record and report.** Write the open set into `dep-updates.md`:
   the date, the pull requests, the apps' branches on the forks, the
   companion branch if any. Commit and
   push this repo. Post on Mattermost, tagging @jarda.kotesovec: what
   was updated in one line, the ui-library pull request's link, what
   was changed in our code, what was held, and anything the reviewer
   has to decide.

## After the review

Merging is the maintainer's. The merge starts the submodule update,
whose "Submodule update" commits on the apps' `main` the upstream
session reads like any other (`MAINTENANCE.md`): it sets their trees
against the apps' branches the run checked, and reads the apps' own
Cypress and PHPUnit jobs and this suite at those commits. A red one
the update caused is a regression of the usual kind.

The next run, whatever it was started for, first looks at the open
set in `dep-updates.md`: once its pull requests are merged or closed it
deletes the row and the forks' branches (the apps' included), merges
the companion branch's test changes the usual way, and goes on. A held package stays in the file until a run gets it
through or the maintainer says it stays where it is.
