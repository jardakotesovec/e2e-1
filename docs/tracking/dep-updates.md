# UI dependency updates: what is open

The state of the UI dependency update (`docs/process/DEP-UPDATE.md`):
the set of pull requests waiting for review, the packages held back,
and what still has to be in place before the first run. Only open
items; a merged set and a package that got through are deleted.

## Before the first run

The process cannot run until these are done. Delete a line when it is.

- The bot account has signed PKP's contributor agreement
  (`https://cla-assistant.io/pkp/ojs`), or the `license/cla` check fails
  on every pull request it opens.

## Open set

**2026-12-14, checked, pull requests not opened yet** (the line
above). Five packages `npm audit` reports: vue 3.5.47, dompurify 3.5.1,
http-proxy-middleware 3.0.11, brace-expansion and follow-redirects
(behind others); no change to our code. Branches
`dep-update-2026-12-14` on `pkp-e2e-bot/ui-library` (`051f9a8b`, one
`[dep update] …` commit), `/ojs` (`c67a053574`), `/omp` (`f5511611b`),
`/ops` (`05e408ea02`), each `Submodule update ##…##`: the same trees CI
ran, under other commit messages then. CI [49312551876](https://github.com/pkp-e2e-bot/e2e/actions/runs/49312551876)
9/9 green (OPS U01 S7 green on retry, not the update's: ci-triage
"Flake watch"). The ui-library pull request's description is
`docs/reports/dep-update/2026-12-14-ui-library.md` (the app pull
requests' numbers to fill in). No companion branch. A run before these
are open finishes this set (step 7 on) instead of starting another.

## Held packages

None.

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
