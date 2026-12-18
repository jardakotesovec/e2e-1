# UI dependency updates: what is open

The state of the UI dependency update (`docs/process/DEP-UPDATE.md`):
the set of pull requests waiting for review, and the packages held back. Only open items; a merged set and a package that got through are deleted.

## Open set

**2026-12-18, `stable-3_3_0`** (asked in the thread, outside DEP-UPDATE's
`main`-only scope; the feasibility read is
`docs/reports/dep-update/2026-12-18-stable-3_3_0-feasibility.md`):
pkp/ui-library#1105 (the report), pkp/ojs#6296, pkp/omp#2678,
pkp/ops#1607 (for pkp/pkp-lib#14066), each app `[dep update]` plus `Submodule update` to
ui-library `0835635f`. 3.4's toolchain (vue-cli 5, eslint 7, less 4.1.3)
with vue 2.7.16, dompurify 3.5.1, moment 2.31.0; `npm audit` 175 → 44
per app. Branches `dep-update-2026-12-18-3_3_0` on `pkp-e2e-bot/ui-library`,
`/ojs`, `/omp`, `/ops`. The apps' own Cypress and PHPUnit jobs are the
check; Snyk is red on the apps (serialize-javascript 6.0.2, new with
vue-cli 5, fix needs Node 20). Descriptions:
`docs/reports/dep-update/2026-12-18-3_3_0-*.md`. On the merge or close:
delete this row and the forks' branches; after ui-library's merge the
apps' pointer moves to the merged commit. Regression read of both sets (asked in the thread,
2026-12-18): `docs/reports/pr-review/2026-12-18-pkp-lib-14066.md`, deleted
with this row.

**2026-12-18, `stable-3_4_0`** (asked in the thread, same issue and
strategy): pkp/ui-library#1106 (the report), pkp/ojs#6297,
pkp/omp#2679, pkp/ops#1608 (for pkp/pkp-lib#14066), each app
`[dep update]` plus `Submodule update` to ui-library `52f73020`. No
toolchain change: floors raised for dompurify ^3.5.1, moment ^2.31.0,
tinymce ^5.10.9, then `npm audit fix` inside the ranges (vue 2.7.16);
`npm audit` 90 → 49 per app, nothing new. Branches
`dep-update-2026-12-18-3_4_0` on the four forks. Descriptions:
`docs/reports/dep-update/2026-12-18-3_4_0-*.md`. On the merge or close:
as the 3.3 set.

**2026-12-18**: pkp/ui-library#1104 (the report) and pkp/pkp-lib#14065
(tinymce/tinymce 8.12.0 in Composer, to be merged with it); no app pull
request, none of their code changed. Ten entries: browserslist 4.29.6,
ws 8.23.3, esbuild 0.28.2, the Storybook family 10.6.11 (with
`.storybook/storybook.lock` ignored and Storybook's telemetry off, two
commits after the update, at the maintainer's word), cypress 15.21.2, tinymce 8.12.0,
vue 3.5.48, jquery-ui 1.14.2, mathjax 4.1.3, @fastify/deepmerge 3.2.4;
`npm audit` 28 → 14. Branches `dep-update-2026-12-18` on
`pkp-e2e-bot/ui-library` (`cf5837d02d`; the update commit `76da1b2f94`, which
the apps' branches point at), `/pkp-lib` (`993adf8daa`) and,
for the checks only, `/ojs` (`318c744500`), `/omp` (`2b360a8e90`),
`/ops` (`b15a7d0e63`), each `main` plus `Submodule update`. CI
[50295098686](https://github.com/pkp-e2e-bot/e2e/actions/runs/50295098686):
the nightly's 56 K-U15-A21 reds exactly, nothing else (OJS U76 S6 flaky,
the `t_compile` class). Companion branch `dep-update-2026-12-18` of this
repo: U09's image window finds TinyMCE 8's Source box
(`input[inputmode="url"]`), and harness.md names Cypress 15 on `main`;
merged once the set is. Walked on OJS:
`shared/playwright/checks/sync/dep-update-2026-12-18/editors.js`. The
descriptions are `docs/reports/dep-update/2026-12-18-*.md`. The pull
requests' own checks: green but Chromatic's UI Tests (30 changes, the
reviewer's); a local screenshot of all 392 stories finds the update's own
in 13 TinyMCE stories (TinyMCE 7's 1px header line under the toolbar
gone) and corner anti-aliasing in 13 others. On the merge: delete this
row and the forks' branches, and merge the companion.

## Held packages

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
| cypress | 15.21.2 | 16.6.0 | 16 removes `Cypress.env()` (about 300 calls in the apps' suites, the installer step included) and `cy.exec()` (`lib/pkp/cypress/support/commands.js`, the Statistics tests), and supports Node 22+ only while CI runs Node 20 | pkp-github-actions installing each branch's own Cypress (it pins 12.17.4) on Node 22, and the suites moved to `Cypress.expose()` and `cy.task` |
| eslint | 8.57.1 | 10.17.0 | Not failed: a change of its own. Flat config, eslint-plugin-vue 10, @vue/eslint-config-prettier 10, @eslint/js and globals new, @rushstack/eslint-patch gone; the apps' own `npm run lint` breaks on their `.eslintrc.cjs` (a trial config reproduces today's result exactly) | A run (or the maintainer) taking it with an `eslint.config.js` in each app; the trial's findings in ui-library#1104's "Held" |
