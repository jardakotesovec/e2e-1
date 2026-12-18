Dependency update of 2026-12-18: ten entries. Seven are packages `npm audit` reports, and the last three are patch releases of production dependencies. The smallest steps come first, all in one commit. `npm audit` goes from 28 vulnerabilities to 14: critical 1 → 0, high 8 → 3, moderate 18 → 11, low 1 → 0. Our code in this repository needed no change.

To be merged together with pkp/pkp-lib#14065, which moves pkp-lib's Composer copy of TinyMCE to the same 8.12.0 (see "Changes to our code"). Each merge starts the apps' submodule update on its own.

The apps get no pull request: once this one merges, the submodule update moves OJS, OMP and OPS to it. The checks below ran on the apps' branches `dep-update-2026-12-18` of the bot's forks ([ojs](https://github.com/pkp-e2e-bot/ojs/tree/dep-update-2026-12-18), [omp](https://github.com/pkp-e2e-bot/omp/tree/dep-update-2026-12-18), [ops](https://github.com/pkp-e2e-bot/ops/tree/dep-update-2026-12-18)). Each is `main` plus one `Submodule update` commit, which points `lib/ui-library` at this branch and `lib/pkp` at the pkp-lib one, and carries what `npm run sync-lock` writes. Each app's lockfile moves exactly the packages this one does.

## The batch

| Package | From | To | Step | Kind | Advisory | What changed for us |
|---|---|---|---|---|---|---|
| browserslist (behind `autoprefixer`; caniuse-lite 1.0.30001747 → 1.0.30001835, update-browserslist-db 1.4.0) | 4.26.3 | 4.29.6 | minor | development | high: unbounded memory growth (GHSA-c83g-rgw3-j3cx) and a crash or prototype write through `browserslist-stats.json` (GHSA-73wf-gq98-2v4g), fixed in 4.28.7 | Nothing we use changed. Neither ui-library nor the apps set a query, so the default list moves to newer browsers. The prefixes autoprefixer adds stay the same: every app's `styles/build.css` is byte-identical. |
| ws (behind `storybook`) | 8.18.3 | 8.23.3 | minor | development | high: two memory-exhaustion DoS (GHSA-96hv-2xvq-fx4p, GHSA-37g9-w4hg-h9qr); moderate: memory disclosure (GHSA-58qx-3vcg-4xpx) | Nothing we use changed. Only Storybook's dev server uses it. |
| esbuild (behind `storybook`, and vite's optional peer) | 0.27.7 | 0.28.2 | minor (0.x) | development | low: the dev server reads arbitrary files on Windows (GHSA-g7r4-m6w7-qqqr) | Nothing we use changed. Nothing of ours imports it: the apps build with rolldown. 0.28's breaking items (`with {type:'text'}` imports, an integrity check on its fallback binary download) don't touch us. |
| The Storybook family: `storybook`, `@storybook/addon-a11y`, `-addon-docs`, `-addon-links`, `-addon-themes`, `-vue3-vite`, `eslint-plugin-storybook` | 10.3.3 | 10.6.11 | minor | development | critical: missing origin validation in the preview (GHSA-f2ph-cmg5-wxc8); high: dev-server code injection from the local network (GHSA-px85-f4q5-jh77); both fixed in 10.6.2. Behind it, `vue-component-meta` and `@vue/language-core` 2.2.8 → 3.4.3 and `@typescript-eslint/*` 8.57 → 8.76 clear the minimatch advisories on their chains (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). | Nothing in `.storybook/` or the stories changed. We already set `docgen: 'vue-component-meta'`, so 10.6's vue-docgen-api deprecation doesn't apply, and we never imported `@storybook/csf-plugin`, which it drops. `storybook dev` now sends `frame-ancestors` restricted to localhost; `storybookWithProxy` is unaffected. Two things look different in Storybook. The docs pages get a "Reset story" button and a new MDX implementation. In the Controls tables, a prop typed as a union of numbers or booleans now gets a select. Stories render as before. **New file:** 10.6.11 writes `.storybook/storybook.lock` on a first local run (not on CI) and asks for it to be committed. Only telemetry reads it; no screen or prompt depends on it. It is ignored instead (see "Changes to our code"). |
| cypress (`@cypress/request` 3.0.10 → 4.0.1 behind it, which takes qs 6.14.2 → 6.17.2 and drops uuid 8.3.2; extract-zip leaves the tree) | 14.5.4 | 15.21.2 | major | development | high: extract-zip symlink path traversal and arbitrary file write (GHSA-jmr9-qjv8-65gv, GHSA-7pqw-9j4j-h8q3); moderate: uuid (GHSA-w5hq-g745-h8pq) and qs (four advisories) under `@cypress/request` | Nothing we use changed. 15 keeps Node 20 and every command the apps' suites call. `Cypress.env()` and `cy.exec()` only print a deprecation warning. pkp's CI doesn't run this version: pkp-github-actions installs `cypress@12.17.4` before `npm install`, so the apps' Cypress jobs keep running 12.17.4 until that pin goes. Here it only changes which binary `npm install` downloads. 16.6.0 is held; see "Held". |
| tinymce | 7.9.3 | 8.12.0 | major | production | high: stored XSS through the media plugin's `data-mce-object` (GHSA-mf2p-h6hf-fcwm). 7.9.4, which fixes it, is a commercial-only release and isn't on npm; the community fix is 8.9.3. | The code here needs no change. Every editor we create already passes `license_key: 'gpl'`, which 8 makes mandatory. `@tinymce/tinymce-vue` 6.3.0 already accepts 8. No option we set was removed or renamed in 8. None of our editors loads the media plugin, so the advisory doesn't reach us, but 7.x gets no more community fixes. **What a user may see** (walked by hand, below): the URL box in the image and link windows is now `type="text" inputmode="url"`, so the browser no longer validates it as a URL. A decorative image gets `alt=""` instead of `role="presentation"`. `allow_html_in_comments` now defaults to false, so HTML inside an HTML comment is dropped when stored content loads. Strings new in 8 show in English in other languages until pkp's `langs/*.js` include them. The editor's iframe now has a `title` that screen readers announce. The divider under the toolbar is 1px thinner, because 8's skin drops its own header line. **What had to follow:** pkp-lib's Composer copy, and one test of ours (both below). |
| vue (with `@vue/compiler-*`, `runtime-*`, `reactivity`, `shared`, `server-renderer`) | 3.5.47 | 3.5.48 | patch | production | none | Nothing we use changed. Most of its 17 fixes are in hydration and SSR, which we don't use. The others are Suspense transitions, a Safari JIT workaround, and v-pre keeping the colon of a directive argument. |
| jquery-ui | 1.14.1 | 1.14.2 | patch | production | none | Nothing we use changed. Spinner no longer depends on jquery-mousewheel, and we call no `.spinner()`. Tabs now handle encoded hashes and panel IDs, and URL credentials for remote tabs. The legacy tabbed pages are driven by the suites below. The minified file is now built with SWC. |
| mathjax | 4.1.1 | 4.1.3 | patch | production | none | Something a user may see: the Body Text editor's equations. 4.1.2 corrects the TeX size macros: `\tiny` and `\Tiny` were swapped, `\small` was too small, and `\large` and every larger size was one step too big. An equation using them now renders at LaTeX's sizes, so mostly smaller (measured below). 4.1.2 and 4.1.3 also bring rendering and speech fixes (stretchy delimiters, `\bbox` padding, line breaking, an infinite loop in enrichment). An equation without size macros renders exactly as before. |
| @fastify/deepmerge | 3.2.0 | 3.2.4 | patch | production | none | Nothing we use changed. `index.js` is byte-identical between the two versions; only the types and the packaging changed. `PkpUsageChart` uses it with default options. |

`package.json` raises the floors of the Storybook family to `^10.6.11`, cypress to `^15.21.2` and tinymce to `^8.12.0`. The others move in the lockfile only.

Also moved behind these, and read: react and react-dom 19.2.1 → 19.3.1 (Storybook's manager), `@testing-library/*` patches, `oxc-parser` and `oxc-resolver` (new, behind `@storybook/builder-vite`), and rollup, which leaves the tree.

## Changes to our code

- **In this pull request**, after the update commit:
  - `[dep update] Ignore .storybook/storybook.lock, which Storybook writes on a first local run`: in `.gitignore`. Storybook 10.6.11 writes the file on the first local `storybook dev` or `build` and logs "Commit this file". It records the first Storybook version that ran, and only telemetry reads it. Each developer gets one such log line, then an ignored file.
  - `[dep update] Turn off Storybook's telemetry`: `core.disableTelemetry` in `.storybook/main.js`. Telemetry was on, and from 10.6.11 its events carry the lock's contents. This does not stop the file being written: `dev` and `build` create it before they read `main.js`.
  - Neither changes what the apps build. The apps' branches the checks ran on point at the update commit (`76da1b2f94`).
- **pkp/pkp-lib#14065**, `[dep update] tinymce/tinymce 8.12.0 in Composer, the version ui-library's tinymce moves to`: `composer.json` `^7.6` → `^8.12`, and `composer.lock`. The legacy jQuery forms (custom blocks, static pages, the grid forms) run the core from `js/build.js`, but they load the `fullscreen` plugin and the `tinymce-5` skin from the Composer copy (`baseURL` is `lib/pkp/lib/vendor/tinymce/tinymce`). Without this commit they would run an 8 core with a 7.9.3 plugin and skin. It also clears the same advisory from `composer audit`.
- **The e2e suite** (pkp/e2e, companion branch `dep-update-2026-12-18`, to be merged with these): U09's page object looked for the image window's Source box by `input[type="url"]`. It now also accepts `input[inputmode="url"]`, which works on both 7 and 8.

## Checks

- **ui-library:**
  - `npm ci`.
  - The linter reports the same 2 errors and 198 warnings as `main`, rule for rule.
  - `npx vitest run` passes 167 of 167, as on `main`.
  - `npm run build-storybook` builds, with no new warning.
  - `npm audit` goes from 28 to 14.
- **OJS, OMP, OPS:** `npm ci` and `npm run build`, with Eidos included in OJS. No build warning is new. Sizes, `main` (with #1103) → this branch, gzip in brackets:

  | | OJS | OMP | OPS |
  |---|---|---|---|
  | `js/build.js` | 7,691,847 → 7,791,567 (2,450,987 → 2,483,342) | 3,486,123 → 3,584,809 (1,043,904 → 1,074,917) | 3,453,092 → 3,551,589 (1,037,792 → 1,068,886) |
  | `js/build_frontend.js` | 744,183 → 744,697 (236,306 → 236,481) | 185,201 → 185,717 (66,805 → 67,003) | 185,201 → 185,717 (66,805 → 67,003) |
  | `styles/build.css` | byte-identical | byte-identical | byte-identical |

  `js/build.js` grows by about 100 KB (31 KB gzipped), which is TinyMCE 8's core. `js/build_frontend.js` grows by about 500 bytes, which is Vue 3.5.48.
- **The e2e suites** (pkp/e2e) on the three app branches: [run 50295098686](https://github.com/pkp-e2e-bot/e2e/actions/runs/50295098686), on OJS `318c744500`, OMP `2b360a8e90` and OPS `b15a7d0e63`, with the suite's companion branch `dep-update-2026-12-18`. All 9 jobs are red, on exactly the 56 tests that today's nightly on `main` has red ([50269877038](https://github.com/pkp/e2e/actions/runs/50269877038)). That failure is known and not this update's: pkp-lib `54fe299d4f` took laravel/scout 11, and every Search and category page answers 500 ([pkp-e2e#1260](https://github.com/pkp/e2e/issues/1260)). Nothing else is red. One test was flaky, OJS U76 S6 (Eidos), red on its first try and green on the retry. Its server log shows the known missing `cache/t_compile` file while another worker saves a theme, a flake the suite already tracks. U09's tests, which drive the legacy editor's image window, are green with the companion's page-object fix.
- **This pull request's own checks:** `run-tests`, `chromatic-deployment` and Storybook Publish (392 stories) are green. Chromatic's UI Tests asks for 30 changes to be accepted, against its own baseline. To find out which changes are this update's, I built Storybook from `main` and from this branch and screenshotted all 392 stories in Chromium (1200×900, full page, animations off), each a second time wherever the first shots differed. Every story exists in both builds. 33 differed on one shot only (timing), and 26 differ steadily:
  - **13 with a TinyMCE editor** (`FieldRichTextarea` base, heavy, medium, word limit; `FieldPreparedContent`; Composer; Modal and SideModal with a form; the multilingual Form; Submission wizard; Review Details' two "Modify Review"; Add Task Template). This is the one visible change in the update. Under the toolbar, `main` draws two grey rows: TinyMCE 7's own 1px `#ccc` header line and our `#bbb` border. TinyMCE 8's skin no longer draws its line, so the divider is 1px instead of 2px. Nothing else in the editors moves.
  - **13 others** (FileAttacher, FieldAuthors, FieldBaseAutosuggest disabled, FieldControlledVocab, FieldSlider, FieldTextarea small, PkpCite, CatalogListPanel, ListPanel with filter, SubmissionsListPanel, CitationManager, BodyTextEditor's two SelectedCitation stories). These differ only in the anti-aliasing of a few rounded-corner pixels, by 1 to 15 levels of a colour channel. Storybook's CSS chunks are byte-identical in the two builds, so this is not a style change.
  
  Chromatic counts 30 against its own baseline, which may be older than `main`, so its count and this one need not match.

## Walked by hand

On OJS, once on `main` and once with this update applied (the npm update plus pkp-lib's Composer move), the same script drove these screens and compared them:

- **The legacy editor** (Website › Plugins › Custom Block Manager › "Add Block"): TinyMCE 7.9.3 → 8.12.0. Its core, plugins (pkpTags, pkpWordcount, fullscreen) and skin load from the same paths. The bar has the same eleven buttons. "Fullscreen" opens and closes. The image window has the same tabs ("General", "Upload"). The Source box changes from `type="url"` to `type="text" inputmode="url"`. Typed text saves to the same HTML. The screenshots of the fullscreen editor and the image window are byte-identical; the editor's differs only in the scratch journal's name.
- **A Vue rich-text field** (Settings › Journal › Masthead, five editors): the version is 8.12.0. The buttons are the same. In the screenshot, apart from the journal's name, the line under each toolbar is 1px thinner (see the Storybook comparison under Checks). No editor shows a notice.
- **Body Text** (Publication › "Body Text"): MathJax 4.1.1 → 4.1.3 loads, and the editor opens. The same TeX rendered by the editor's `tex2svgPromise` measures:

  | TeX | 4.1.1 | 4.1.3 |
  |---|---|---|
  | `x+y`, `\frac{a}{b}+\sqrt{c}`, `\scriptsize x`, `\normalsize x` | unchanged | unchanged |
  | `\tiny x` | 0.647ex × 0.512ex | 0.776ex × 0.615ex (the old `\Tiny`) |
  | `\Tiny x` | 0.776ex × 0.615ex | 0.647ex × 0.512ex (the old `\tiny`) |
  | `\small x` | 1.1ex × 0.871ex | 1.165ex × 0.922ex |
  | `\large x` | 1.553ex × 1.23ex | 1.417ex × 1.122ex |
  | `\Large x` … `\Huge x` | 1.864 … 3.222ex wide | 1.553 … 2.684ex wide (each the size one step below it had) |

  Body text saved before the update with these macros will look smaller where it used `\large` and the sizes above it.

## Held

- **cypress 16.6.0** (stays at 15.21.2). 16 removes `Cypress.env()` and `cy.exec()`. The apps' suites call `Cypress.env()` about 300 times, including the installer step in `lib/pkp/cypress/support/commands.js`, so every data suite would fail at installation. 16 also supports only Node 22 and newer, while CI runs Node 20. Unblocked when pkp-github-actions installs each branch's own Cypress on Node 22 and the suites move to `Cypress.expose()` and `cy.task`.
- **eslint 10.17.0** (stays at 8.57.1; it clears a moderate advisory chain in the lint cache: file-entry-cache, flat-cache, rimraf). It needs a flat config, eslint-plugin-vue 10 and @vue/eslint-config-prettier 10. It also breaks the apps' own `npm run lint`, which runs this eslint with their `.eslintrc.cjs`. A tried `eslint.config.js` gives exactly the same lint result as today. It is a change of its own, with an `eslint.config.js` in each app. The trial also found a real bug that the newer `no-constant-binary-expression` rule reports: `src/managers/DiscussionManager/DiscussionManagerFormDisplayModal.vue:121` has `!!workItemData.value?.dateClosed ?? !!props.workItem?.dateClosed`, whose right-hand side is never read.

Not taken, and why:
- **uuid 9 → 14.** Its advisory covers only `v3`, `v5` and `v6` with a buffer argument; we call `v4()`. `@sciflow/pandoc-ast` pins `uuid ^9`, so the audit finding stays whatever we do.
- **prosemirror-view.** It is pinned by `@sciflow/editor-core`.
- **rollup-plugin-copy, copyfiles, glob.** The only fix npm offers is a downgrade to rollup-plugin-copy 2.

## For the reviewer

- The visual differences Chromatic shows on this pull request are yours to accept or deny. The update's own are the TinyMCE toolbar's 1px thinner divider and the corner anti-aliasing (under "This pull request's own checks").

@jardakotesovec
