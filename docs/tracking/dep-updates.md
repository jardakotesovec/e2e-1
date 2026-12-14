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
- The `~/.config/gh-pkp-lib` token may open pull requests on
  pkp/ui-library, pkp/ojs, pkp/omp, pkp/ops and pkp/pkp-lib. The
  permission is added and waits for pkp's approval. Checked with a
  request to open a pull request from a branch that does not exist: 422
  means the token may, 403 (the answer so far) that it may not.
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
