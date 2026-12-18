# 3.3's npm audit: what an update can reach (feasibility, 2026-12-18)

A research run, asked for in the thread: can the packages `npm audit`
reports on `stable-3_3_0` be updated, and at what cost? Nothing was
proposed or pushed. `DEP-UPDATE.md` works on `main` only ("the stable
versions keep the dependencies they have"), so a 3.3 update is the
maintainer's call; this note is the material for it.

This says what an update can reach. It does not say whether any advisory
affects a 3.3 install: that is a security judgment, the `sec-report`
agent's (`../pkp-e2e-sec/security_policy.md` "Who judges"), and the
private repo's read of the libraries 3.3 ships
(`hunt-3.3/old-libs.md`) covers it.

## What was read

pkp's `stable-3_3_0` tips: ojs `470a578c08`, omp `50f5608ac`, ops
`0d8ac417dd`, lib/pkp `1b0700cb7f`, ui-library `b24e5beb`. On 3.3 each
app has its own `package.json` and lockfile (no workspace). The three
name the same packages, built by vue-cli 4 (webpack 4) on Node 12, the
version pkp's CI for the branch uses (`.github/workflows/stable-3_3_0.yml`,
`node_version: 12`).

`npm audit` flags the same **175 packages in each app** (11 low,
73 moderate, 64 high, 27 critical, out of about 1,520). Only 6 are
production dependencies:

| Package | Locked | In `js/build.js`? | Clean version |
|---|---|---|---|
| dompurify | 3.0.8 | yes | 3.5.1, inside `^3.0.8` |
| lodash (via v-tooltip) | 4.17.20 | yes | 4.18.1, inside the range |
| moment | 2.29.1 | yes | 2.31.0, inside `^2.27.0` |
| vue | 2.6.12 | yes (with the template compiler, `runtimeCompiler: true`) | none on 2.x: the advisory covers all of Vue 2 |
| @tinymce/tinymce-vue | 1.1.2 | yes | flagged only through `vue` |
| tinymce (npm) | 4.9.11 | **no** | 7.0+ |

The npm `tinymce` is not in the apps' bundle: only ui-library's own
docs entry (`src/main.js`) imports it. The editor 3.3 runs is the
Composer copy, `lib/pkp/lib/vendor/tinymce/tinymce` 4.9.11, loaded by
`plugins/generic/tinymce`. `npm audit` does not see that copy. 4.9.11
is the last 4.x release.

The other 169 are build and test tools: vue-cli 4 with webpack 4 and
its dev server, eslint 5, less 3, lint-staged 8 and Cypress 5.6.

## Option A: lockfile only (`npm audit fix`, no `package.json` change)

- **175 → 130** in each app (OJS, OMP and OPS give the same counts).
  Production: **6 → 3**, leaving only `vue`, `@tinymce/tinymce-vue`
  and the unused `tinymce`.
- The lockfile moves dompurify 3.5.1, lodash 4.18.1 and moment 2.31.0.
  It also moves **vue 2.6.12 → 2.7.16** inside `^2.6.12`, together with
  vue-template-compiler and vue-loader 15.11.1. That gains nothing on
  the advisory, since Vue 2.7 is still in its range, but 3.4 already
  runs Vue 2.7.14 in production.
- OJS builds on Node 12. `js/build.js` grows from 1288 to 1320 KiB
  (383 → 394 KiB gzipped). No new build warning.
- npm `overrides` for the rest inside their majors clear only 5 more
  (130 → 125). The others are held at old majors by webpack 4 and
  vue-cli 4.
- Not run through the Cypress suite on its own; option B's run covers
  the same production packages.

## Option B: A plus 3.4's vue-cli 5 toolchain

3.4 made this move in ojs `552ed05a8f` (pkp/pkp-lib#8518, "Update npm
dependencies", 2022): four files and a few lines besides the
lockfile. The same set applied to 3.3:

- **App `package.json`** (each of the three):
  - `@vue/cli-*` ^5;
  - `@babel/core` and `@babel/eslint-parser` replace `babel-eslint`;
  - eslint ^7.32, eslint-plugin-vue ^8, eslint-config-prettier ^8,
    eslint-plugin-prettier ^4, `@vue/eslint-config-prettier` ^7;
  - less-loader ^8 and less **`~4.1.3`**, because less 4.2 and later
    does not parse on Node 12 (`??`). 3.4's lock has 4.1.3 too;
  - `vue-template-compiler` ^2.6.14;
  - lint-staged removed: 3.3 has no configuration for it and nothing
    runs it;
  - in its `eslintConfig`, the parser `@babel/eslint-parser` and
    `vue/multi-word-component-names: off`, as on 3.4.
- **`vue.config.js`**: `config.plugins.delete('copy')` in place of the
  copy plugin's `tap`, as on 3.4.
- **ui-library `package.json`**: the same parser and rule in its
  `eslintConfig`, because the build lints ui-library's files with
  ui-library's configuration. A real backport would also move
  ui-library's own devDependencies, as 3.4's ui-library did. The trial
  did not need them: the apps build with their own `node_modules`.
- **eslint-plugin-vue 8 finds 4 errors, which stop the build**
  (`lintOnSave`):
  - `FieldPubId.vue:147`: the default of `submissionId` is not a
    number;
  - `Dialog.vue:79`: the default of `title` is not a string;
  - `SubmissionsListPanel.vue:333` and `:336`: the component changes
    its `items` and `itemsMax` props.

  The trial made the two rules warnings. A backport would fix the
  three files or keep those rules as warnings.

Result on OJS:

- `npm audit`: **175 → 47** (5 low, 27 moderate, 11 high, 4 critical).
- The build passes on Node 12, and `npm run lint` gives 0 errors
  (8 prettier warnings).
- `js/build.js` shrinks from 1288 to 1222 KiB (383 → 334 KiB
  gzipped).
- vue-cli 5 builds a legacy bundle and then a module bundle into the
  same `build.js`, so the module bundle is the one that ships. 3.4 has
  the same setup and the same effect.
- The build gives about 2,280 prettier warnings, because eslint-plugin-prettier 4
  brings Prettier 2's trailing commas and arrow parentheses. It also
  gives webpack 5 notices: "export 'default' (imported as 'style0') was
  not found" for some `<style>` blocks, and `../styles/build.css` being
  written outside `output.path`. A 3.4 build was not compared, so
  whether these are 3.4's too is not known.
- **pkp's own 3.3 Cypress data suite for OJS** (Cypress 5.6, Electron,
  run locally by `npm run cypress -- ojs`) passes the same tests as
  the unchanged branch:

  | | Specs | Tests | Failed |
  |---|---|---|---|
  | Unchanged branch | 22 of 24 pass | 37 of 43 | AmwandengaSubmission (5: the versioning and unpublish tests), CcorinoSubmission (1: "Create a submission") |
  | Option B | 22 of 24 pass | 37 of 43 | the same 6 tests, the same assertions |

  The 6 failures were there before this change, and they are the
  branch's own.

## What stays after B (47)

| Group | Packages | What would clear it |
|---|---|---|
| Vue 2 itself | vue, vue-template-compiler, vue-loader 15, @vue/component-compiler-utils, @tinymce/tinymce-vue, v-tooltip/vue-resize, vue-js-modal | No Vue 2 release does; only Vue 3, which is 3.5's rewrite of the UI |
| vue-cli 5's own tree | webpack-dev-server 4, webpack-dev-middleware, sockjs, websocket-driver, serialize-javascript, postcss (inside component-compiler-utils), css-minimizer/cssnano/svgo, yorkie/execa/cross-spawn | No fix in vue-cli 5, the last release (vue-cli is in maintenance). The dev-server group is used only by `vue-cli-service serve`, which 3.3's scripts never call. The only way out is a move off vue-cli (Vite) |
| eslint 7 | eslint, file-entry-cache, flat-cache, glob, rimraf, eslint-plugin-vue | eslint 9 or later with a flat config: a lint change, not a runtime one |
| Cypress 5.6 | cypress, @cypress/request, form-data, extract-zip, qs, uuid | Cypress 15.15.1 or later, which needs Node 20+ and a move of 3.3's test suite (`cypress.json`, its plugins, the commands that later versions removed). 3.4 is on Cypress 10 and still flagged. Test-only: none of it ships |
| tinymce (npm) | tinymce | Removing it from the apps' `package.json` clears the line, since the bundle does not use it, but changes nothing that ships |

**TinyMCE** is a separate question from npm. The advisories npm lists
for it are clear only from 7.0, and 3.5 ships 7.9.3. 3.4's 5.10.9
is still within the high ones. Moving 3.3's editor, the Composer copy,
from 4.9.11 to 7 is a port of the editor setup rather than a dependency
bump:

- the `modern` theme is gone (since 5), and `paste` was merged into the
  core (in 6);
- the custom `pkpTags` and `pkpWordcount` plugins would have to move;
- so would the two set-ups, `lib/pkp/js/controllers/SiteHandler.js` and
  `FieldRichTextarea.vue`;
- `@tinymce/tinymce-vue` would go from 1 to 3.

None of that was tried.

## Not checked

- OMP and OPS builds and suites (their packages and audit counts
  match OJS's).
- Option A alone through the suite.
- Screens the data suite does not reach.
- Older browsers, which the module bundle no longer serves (as on
  3.4).

## Recommendation

**B is feasible** and was checked on OJS. It is 3.4's own change, a
few lines in four files per app plus three small ui-library fixes and
new lockfiles. It takes the audit from 175 to 47 and the shipped
bundle from 6 flagged packages to Vue 2's own. **A** gets the same
bundle result with the lockfiles alone. It leaves the build tools at
130 and uses Vue 2.7, which 3.4 already runs.

Below 47, every step is a major one: Vite, eslint 9, Cypress 15 on
Node 20, or Vue 3. TinyMCE needs an editor port. None is a dependency
update for a stable branch.

The trial used `bin/try-fix.js`, and it was reverted afterwards; its
diffs were not kept.
