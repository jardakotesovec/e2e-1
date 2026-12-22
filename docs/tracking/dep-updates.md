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
apps' pointer moves to the merged commit. pkp/omp#2678 **merged** 2026-12-21 10:32 UTC by the maintainer, 35 s
after its force-push and before any CI ran on that head (omp
`stable-3_3_0` `b987e7e`; its push run 50781119217 green on all 12 jobs, `CompetingInterests.spec.js` passing on all 11 test jobs).
It has no `Submodule update` (removed at his word; head `7000bc8`), so
OMP's `lib/ui-library` stays at the old pointer until pkp/ui-library#1105
merges and the pointer moves and carries a test fix at his word
(`7000bc8`, first pushed as `4209060`: `CompetingInterests.spec.js` signs out at the
end of its first test; ci-triage's 2026-12-21 paragraph). Regression read of both sets (asked in the thread,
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

**2026-12-21, TinyMCE 8.12.0 on `stable-3_3_0` and `stable-3_4_0`** (asked
in the thread, for pkp/pkp-lib#14066; its comment
[7950884342](https://github.com/pkp/pkp-lib/issues/14066#issuecomment-7950884342)
is the overview). 3.3: pkp/pkp-lib#14091, pkp/ui-library#1108,
pkp/tinymce#101, pkp/ojs#6306, pkp/omp#2688, pkp/ops#1617 (on pkp/ops#1607,
still open). 3.4: pkp/pkp-lib#14090, pkp/ui-library#1107, pkp/tinymce#100,
pkp/ojs#6305, pkp/omp#2687, pkp/ops#1616. Branches `i14066-3_3_0` and
`i14066-3_4_0` on the bot's forks. CI, 2026-12-22: 3.4 green; 3.3 on
Cypress 9.7, 31 of 33 test jobs green, the two reds timeouts without an
editor (OJS `CcorinoSubmission`, the branch's known flake; OMP
`MdawsonSubmission`, `waitJQuery` after the proof files' save). OJS's and
OMP's `lib/pkp` pointer is one commit behind pkp-lib#14091's head (OPS's
galley wait only). Owed before the merge: the security check of the removed
pkp-lib#13933 normalisation (the maintainer: Mythos, once its usage is
back). Notes: `shared/playwright/checks/sync/tinymce8-real/port-3_3/` and
`port-3_4/`. On the merge: the apps' pointers move to the merged commits;
delete this row and the forks' branches.

## Held packages

| Package | Stays at | Could not reach | What failed | What would unblock it |
|---|---|---|---|---|
| cypress | 15.21.2 | 16.6.0 | 16 removes `Cypress.env()` (about 300 calls in the apps' suites, the installer step included) and `cy.exec()` (`lib/pkp/cypress/support/commands.js`, the Statistics tests), and supports Node 22+ only while CI runs Node 20 | pkp-github-actions installing each branch's own Cypress (it pins 12.17.4) on Node 22, and the suites moved to `Cypress.expose()` and `cy.task` |
| eslint | 8.57.1 | 10.17.0 | Not failed: a change of its own. Flat config, eslint-plugin-vue 10, @vue/eslint-config-prettier 10, @eslint/js and globals new, @rushstack/eslint-patch gone; the apps' own `npm run lint` breaks on their `.eslintrc.cjs` (a trial config reproduces today's result exactly) | A run (or the maintainer) taking it with an `eslint.config.js` in each app; the trial's findings in ui-library#1104's "Held" |
