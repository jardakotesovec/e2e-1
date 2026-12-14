# UI dependency updates: what is open

The state of the UI dependency update (`docs/process/DEP-UPDATE.md`):
the set of pull requests waiting for review, and the packages held back. Only open items; a merged set and a package that got through are deleted.

## Open set

**2026-12-14**: pkp/ui-library#1089 (the report), pkp/ojs#6245,
pkp/omp#2660, pkp/ops#1586, opened once the bot had signed the CLA.
Five packages `npm audit` reports: vue 3.5.47, dompurify 3.5.1,
http-proxy-middleware 3.0.11, brace-expansion and follow-redirects
(behind others); no change to our code. Branches
`dep-update-2026-12-14` on `pkp-e2e-bot/ui-library` (`051f9a8b`, one
`[dep update] …` commit), `/ojs` (`ee6603c5a6`), `/omp` (`e73764eef`),
`/ops` (`ac30e8ff76`), each `Submodule update`: the same trees CI
ran, under other commit messages then. CI [49312551876](https://github.com/pkp-e2e-bot/e2e/actions/runs/49312551876)
9/9 green (OPS U01 S7 green on retry, not the update's: ci-triage
"Flake watch"). The pull requests' own checks: green but ui-library's Chromatic (red on
`main` too, duplicate `Frontend/PkpComments` stories) and OJS's PHP 8.2 /
MariaDB job (`ReviewerRecommendation.cy.js:107`, a row's "More Actions"
menu unopened right after a save; green in OJS's other four jobs, and
`shared/playwright/checks/sync/dep-update-2026-12-14/recommendation-menu.js`
opened it 15/15 on `main`, 45/45 with the update: not the update's,
named in both descriptions). The ui-library pull request's description is
`docs/reports/dep-update/2026-12-14-ui-library.md`. No companion branch.

## Held packages

None.

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
