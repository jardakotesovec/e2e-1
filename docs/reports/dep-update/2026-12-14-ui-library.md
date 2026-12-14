Dependency update of 2026-12-14: five packages that `npm audit` reports, the smallest steps first, in one commit; no change to our code was needed.

Pull requests of this set: pkp/ui-library (this one), pkp/ojs#6245, pkp/omp#2660, pkp/ops#1586 (each moves `lib/ui-library` to this branch and runs `npm run sync-lock`; the three lockfiles move exactly the same packages as ui-library's).

## The batch

| Package | From | To | Step | Kind | Advisory | What changed for us |
|---|---|---|---|---|---|---|
| vue | 3.5.22 | 3.5.47 | patch | production | high, `@vue/server-renderer` attribute-name XSS (GHSA-g2v6-rqmx-r4w6, fixed in 3.5.42) | Our code needs no change; we never render on a server, so the advisory does not reach us. 25 patch releases of fixes: Transition enter/leave timing on a quick show-then-hide (#14443, #16358, #16362), mounting an app no longer flushes other apps' pending watchers on the spot (#15757: the nested apps `pkp.registry.init` mounts inside legacy modals and grids), `defineModel` syncing a reverted value (#14897: `PkpCombobox`, `PkpCommentReport`). The SFC compiler's output for all 638 components in ui-library and the OJS plugins is identical, apart from `key` no longer passed as a slot prop on `<slot v-if>` (#15051) in `Autosuggest`, `TableColumn`, `TableBody` and `TableRowGroupWrapper`, which nothing reads. |
| dompurify | 3.4.17 | 3.5.1 | minor | production | high, `SAFE_FOR_TEMPLATES` bypass | Nothing we use changed. Our two configurations (`directives/stripUnsafeHtml.js`, `WorkflowPublicationBodyTextPDF.js`) use no `SAFE_FOR_TEMPLATES`, `IN_PLACE`, `RETURN_*` or DOM input, which is what 3.5.0 changed; the SVG allow-list lost four names that are not SVG elements. |
| http-proxy-middleware | 3.0.5 | 3.0.11 | patch | development | high, four (router bypass, `fixRequestBody`, `ws`) | Nothing we use changed: only Storybook's optional `/index.php` proxy (`.storybook/middleware.js`), which uses none of `router`, `ws`, `fixRequestBody`. |
| brace-expansion (behind minimatch) | 1.1.21, 2.1.7, 5.0.4, 5.0.12 | 1.1.22, 2.1.8, 5.1.4 | patch, minor | development | high, DoS | Nothing we use changed; none of it reaches a browser bundle. |
| follow-redirects (behind http-proxy) | 1.15.9 | 1.16.3 | minor | development | moderate, auth headers on cross-domain redirects | Nothing we use changed: `http-proxy` loads it only with `followRedirects`, which we do not set. |

`package.json` raises the floors of vue, dompurify and http-proxy-middleware to the fixed versions, so the ranges no longer admit the vulnerable ones.

Moved behind vue, read too: `entities` 4.5.0 → 7.0.1 (major; used only by the Node build of the compiler, which compiles SFCs at build time with identical output; the browser compiler for the in-DOM templates decodes entities with the DOM), `@babel/parser` 7.28 → 7.29, `postcss` 8.5.31 → 8.5.35, `csstype`, `source-map-js`, `magic-string`: nothing we use changed.

## Changes to our code

None.

## Checks

- ui-library: `npm ci`, the linter (the same 2 errors and 198 warnings as `main`), `npx vitest run` (162 of 162). `npm run build-storybook` fails, as it does on `main`: `PkpComments` and `PkpCommentsSection` both declare the stories `Frontend/PkpComments` ("Duplicate stories with id"), which is also why `chromatic-deployment` is red on `main` (run 49301992788). So Chromatic shows no visual diff for this pull request until that is fixed on `main`.
- OJS, OMP, OPS: `npm ci`, `npm run build`, no new build warning. Sizes, `main` → this branch (gzip in brackets):

  | | OJS | OMP | OPS |
  |---|---|---|---|
  | `js/build.js` | 7,686,596 → 7,702,754 (+6.6 KB) | 3,476,983 → 3,493,213 (+6.0 KB) | 3,443,913 → 3,460,145 (+6.1 KB) |
  | `js/build_frontend.js` | 728,542 → 744,691 (+5.8 KB) | 170,604 → 185,248 (+5.1 KB) | 170,604 → 185,248 (+5.1 KB) |
  | `styles/build.css` | unchanged | unchanged | unchanged |

  The ~16 KB of JavaScript per bundle is Vue's own growth across 25 patch releases (runtime-core, runtime-dom and reactivity sources).
- The e2e suites (pkp/e2e) on the three app branches: all 9 jobs green, [run 49312551876](https://github.com/pkp-e2e-bot/e2e/actions/runs/49312551876). One test passed only on its retry: OPS U01 S7, where the Users list's search for "Bea" showed no row within 10 s. It failed in none of the 40 runs before it on either repo. On this update applied to a local OPS it passed 30 of 30 (and 10 of 10 on `main`), so it is not counted as this update's.
- The pull requests' own checks: everything green but two. Chromatic here, for the reason above. And one of OJS's five test jobs (PHP 8.2, MariaDB; [job](https://github.com/pkp/ojs/actions/runs/49324670295/job/151777149153)): `ReviewerRecommendation.cy.js:107`, where the row's "More Actions" menu did not open right after "Add Recommendation" saved (the screenshot has the focus back on "Add Recommendation"). The same test passed in OJS's other four jobs, with the same build. A Playwright reproduction of those steps on a local OJS (`shared/playwright/checks/sync/dep-update-2026-12-14/recommendation-menu.js` in pkp/e2e) opened the menu 15 of 15 times on `main` and 45 of 45 with this update, so I don't count it as this update's. A rerun of that job should be green.
- Walked by hand: nothing. Every screen the release notes point at (the backend's loading and notification transitions, the legacy modals and grids, the reader comment report dialog) is driven by the suites above.

## Held

Nothing of this batch. Next in line, not taken (the run was limited to five packages): the Storybook family (`storybook` and `@storybook/*`, 10.3.3 → 10.6.10, critical advisory on the dev server; seven packages that move together), then the majors the audit reports (tinymce 8, cypress 16, eslint 10). `prosemirror-view` (high, paste XSS) cannot move: `@sciflow/editor-core` pins 1.41.8.

## For the reviewer

Chromatic cannot show visual differences until `main`'s duplicate `Frontend/PkpComments` stories are fixed (see Checks).

@jardakotesovec
