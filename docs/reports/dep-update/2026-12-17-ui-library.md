Dependency update of 2026-12-17: five packages that `npm audit` reports, the smallest steps first, in one commit. Our code needed no change.

The apps get no pull request: once this one merges, the submodule update moves OJS, OMP and OPS to it. The checks below ran on the apps' branches `dep-update-2026-12-17` of the bot's forks ([ojs](https://github.com/pkp-e2e-bot/ojs/tree/dep-update-2026-12-17), [omp](https://github.com/pkp-e2e-bot/omp/tree/dep-update-2026-12-17), [ops](https://github.com/pkp-e2e-bot/ops/tree/dep-update-2026-12-17)). Each is `main` plus one `Submodule update` commit: the pointer to this branch and what `npm run sync-lock` writes. That is the commit the submodule update will make. Each app's lockfile moves exactly the packages ui-library's does.

## The batch

| Package | From | To | Step | Kind | Advisory | What changed for us |
|---|---|---|---|---|---|---|
| semver (behind `less` › `make-dir`) | 5.7.2 | 5.7.3 | patch | development | moderate, ReDoS in range parsing (GHSA-rfgr-cjwv-66j6) | Nothing we use changed. The fix backports v7's range parsing to v5, and only `less` uses it, at build time. |
| sucrase (behind `tailwindcss` 3) | 3.35.0 | 3.35.1 | patch | development | moderate, through its `glob` | Nothing we use changed. It now finds files with `tinyglobby` instead of `glob`, which takes 20 packages out of the lockfile. Tailwind uses it to load its config; `styles/build.css` is byte-identical in all three apps. |
| postcss-selector-parser (behind `tailwindcss` 3 and `eslint-plugin-vue`) | 6.1.4 | 6.1.6 | patch | development | moderate, CPU exhaustion on crafted selectors (GHSA-rj75-hqrm-r3gf) | Nothing we use changed. It parses selectors in linear time and keeps its own copy of `cssesc`. `styles/build.css` is byte-identical and the linter reports exactly what it does on `main`. |
| cross-spawn (behind `cross-env`, `eslint`, `cypress`) | 7.0.6 | 7.1.2 | minor | development | critical: three Windows-only advisories on how arguments are escaped for batch files (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) | Nothing changes outside Windows. On Windows, a command run through `cmd.exe` must now be one program name, with its arguments passed separately. Our one `cross-env` script, `storybookWithProxy`, runs `storybook` with arguments, so it still works. 7.1.2 also fixes the `.cmd` shims in `node_modules/.bin`, which 7.1.0 had broken. |
| vite (rolldown 1.2.15 → 1.5.1 behind it) | 8.3.5 | 8.4.4 | minor | development | critical, a dev server exposed to the network permits remote code execution (GHSA-p4f5-76q4-ffq7, fixed in 8.3.7) | Our code needs no change, but this is the one entry that changes what users get, because vite builds every bundle (`js/build.js`, `js/build_frontend.js`, `styles/build.css` in each app, and OJS's Eidos theme). Rolldown's minor releases changed tree-shaking and minifier output, which makes every JavaScript bundle a few KB smaller (sizes below). Their breaking changes don't reach us: `experimental.nativeMagicString`, built-in plugins from another rolldown copy, and `require()` of bundled ES modules (1.4), and the CLI's `--input` (1.3). Of vite's own changes, two touch options we set. "Skip emitting empty CSS files" (8.4.0) leaves OJS's `styles/build_frontend.css` in place (it isn't empty and is byte-identical). The checks against CSS entry points under `cssCodeSplit: false` (8.3.8, 8.4.0) don't apply, because our entry points are JavaScript. |

`package.json` raises vite's floor to `^8.4.4`. The other four aren't named there, and only the lockfile moves them.

Also moved behind vite, and read: `@oxc-project/types` 0.155 → 0.163 (types only), `@rolldown/pluginutils` 1.0.1 → 1.1.2, and the optional `napi-windows-process-start-time` 0.1.0, which is new. That package installs only on Windows and is published by sapphi-red, a member of Vite's core team.

## Changes to our code

None.

## Checks

- ui-library: `npm ci`; the linter (the same 2 errors and 198 warnings as `main`); `npx vitest run` (167 of 167, as on `main`); `npm run build-storybook` (it builds). `npm audit` reports 28 vulnerabilities instead of 33, and critical ones go from 3 to 1 (storybook).
- OJS, OMP, OPS: `npm ci` and `npm run build` (Eidos included in OJS). No build warning is new. Each app emits the same files as on `main`; only Eidos's hashed `main-*.js` gets a new name, and it is loaded through the Vite manifest. Sizes, `main` → this branch (gzip in brackets):

  | | OJS | OMP | OPS |
  |---|---|---|---|
  | `js/build.js` | 7,703,231 → 7,691,314 (2,462,162 → 2,456,522) | 3,493,698 → 3,486,123 (1,051,420 → 1,046,728) | 3,460,630 → 3,453,092 (1,045,261 → 1,040,580) |
  | `js/build_frontend.js` | 745,014 → 744,183 (237,391 → 236,750) | 185,248 → 185,201 (67,041 → 66,901) | 185,248 → 185,201 (67,041 → 66,901) |
  | `styles/build.css` | byte-identical | byte-identical | byte-identical |

  The 7.5–12 KB less of `js/build.js` is rolldown's tree-shaking and minifier. Every string literal in the `main` bundles is still in the new ones; only the minified names and the code between literals differ.
- The e2e suites (pkp/e2e) on the three app branches: all 9 jobs green, none on a retry, [run 50110970120](https://github.com/pkp-e2e-bot/e2e/actions/runs/50110970120) (OJS `d0422835d9`, OMP `89a897c18`, OPS `0e49586152`; every build in it reports rolldown 1.5.1).
- The pull request's own checks: `run-tests`, `chromatic-deployment` and Storybook Publish green. Chromatic's UI Tests first asked for 26 changes to be accepted, and now reads "2 changes denied". Its baseline is old: no build on `main` has been tested since 2026-12-14 ("Update your plan to resume testing" on every one since `c3a26b3754`), so the 26 most likely include `main`'s own changes since then. To find out which are this update's, I built Storybook from `main` and from this branch and screenshotted all 392 stories in Chromium (1200×900, full page, animations off). All 392 are pixel-identical once rendered. Two of them, `Components/Badge` "Variant Success Bg" and `Components/Button` "Warnable Disabled", differed on the first pass, but a second shot of `main` differed from the first too, and five settled shots of each give one image on both builds. So I find no visual change from this update; if the 2 denied changes are those two stories, they are a timing difference in Chromatic's capture.
- Walked by hand: nothing. No release note points at a screen, and every bundle the change touches is driven by the suites above (Eidos by U76 on OJS).

## Held

Nothing of this batch is held. qs was the fifth package at first and was taken out: inside the ranges it reaches only 6.14.4, because `cypress` 14's `@cypress/request` pins `~6.14.1`, and its four advisories are fixed only from 6.16.1. It moves with cypress 16.

Next in line, not taken (the run was limited to five packages): browserslist 4.26 → 4.29 and ws 8.18 → 8.23 (high, minor steps behind other packages), then the Storybook family (`storybook`, `@storybook/*`, `eslint-plugin-storybook` 10.3.3 → 10.6.11, critical: the dev server, and it also brings `esbuild` 0.28 and `vue-component-meta` 3), then the majors the audit reports (tinymce 8, cypress 16, eslint 10). `prosemirror-view` (high, an XSS on paste) still can't move, because `@sciflow/editor-core` pins 1.41.8.

## For the reviewer

The visual differences Chromatic shows on this pull request are yours to accept or deny: 26 against a baseline from 2026-12-14, 2 of them denied so far. The local comparison under Checks found none of this update's own: the CSS is byte-identical, nothing in the components changed, and all 392 stories render the same as on `main`.

@jardakotesovec
