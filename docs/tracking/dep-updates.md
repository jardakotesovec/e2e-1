# UI dependency updates: what is open

The state of the UI dependency update (`docs/process/DEP-UPDATE.md`):
the set of pull requests waiting for review, and the packages held back. Only open items; a merged set and a package that got through are deleted.

## Open set

**2026-12-17**: pkp/ui-library#1103 (the report; no app or pkp-lib
pull request, none of their code changed). Five packages `npm audit`
reports: semver 5.7.3, sucrase 3.35.1, postcss-selector-parser 6.1.6,
cross-spawn 7.1.2, vite 8.4.4 (rolldown 1.5.1 behind it); qs taken out
(inside the ranges it reaches only 6.14.4, still vulnerable, until
cypress 16). No change to our code. Branches `dep-update-2026-12-17` on
`pkp-e2e-bot/ui-library` (`5b8ec7ae`, one `[dep update] …` commit) and,
for the checks only, `/ojs` (`d0422835d9`), `/omp` (`89a897c18`),
`/ops` (`0e49586152`), each `main` plus `Submodule update`: the commit
the submodule update will make. CI [50110970120](https://github.com/pkp-e2e-bot/e2e/actions/runs/50110970120)
9/9 green, none on a retry. The pull request's own checks: green except Chromatic's UI Tests (26 changes against the stale 2026-12-14 baseline, as no `main` build has been tested since; "2 changes denied" when recorded). A local screenshot of all 392 stories, `main` against the branch, found them pixel-identical once rendered. The description is
`docs/reports/dep-update/2026-12-17-ui-library.md`. No companion branch.

## Held packages

None.

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
