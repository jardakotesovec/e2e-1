# UI dependency updates: what is open

The state of the UI dependency update (`docs/process/DEP-UPDATE.md`):
the set of pull requests waiting for review, the packages held back,
and what still has to be in place before the first run. Only open
items; a merged set and a package that got through are deleted.

**Issue for commits and titles**: not chosen yet (see below).

## Before the first run

The process cannot run until these are done. Delete a line when it is.

- pkp/pkp-lib#13870 is merged: ui-library holds the one list of
  dependencies and the apps have `npm run sync-lock` (pkp/ui-library#1063,
  pkp/ojs#6117, pkp/omp#2593, pkp/ops#1525).
- The bot has its forks: `pkp-e2e-bot/ui-library`, `/ojs`, `/omp`,
  `/ops`, `/pkp-lib`. None of the bot's tokens may create a fork, so
  they are made by hand, signed in as the bot.
- `~/.config/gh-forks` on the VM: a fine-grained token of pkp-e2e-bot
  for its own account, on those five forks, with Contents and Workflows
  both "Read and write". Workflows is needed because a branch cut from
  pkp's `main` carries workflow files newer than the fork's.
- `~/.config/gh-app-prs` on the VM: a fine-grained token of pkp-e2e-bot
  for the pkp organization, on pkp/ui-library, pkp/ojs, pkp/omp, pkp/ops
  and pkp/pkp-lib, with Pull requests "Read and write", expiring within
  366 days (pkp refuses a longer-lived token). Checked with a request to
  open a pull request from a branch that does not exist: 422 means the
  token may, 403 that it may not.
- Both logins described in harness.md "The bot's GitHub logins".
- The bot account has signed PKP's contributor agreement
  (`https://cla-assistant.io/pkp/ojs`), or the `license/cla` check fails
  on every pull request it opens.
- A pkp-lib issue for dependency updates exists, and its number is
  written at the top of this file.
- The walk of step 5 has a way to put a branch's lockfile and submodule
  commits on a slot's apps: `bin/try-fix.js` builds on a change under
  `lib/ui-library/` but does not run `npm ci` when `package-lock.json`
  changes.

## Open set

None.

## Held packages

None.

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
