# TinyMCE 8.12.0 on stable-3_3_0 (OJS, OMP, OPS): port notes

Port of 2026-12-21, from TinyMCE 4.9.11 to 8.12.0. Opened the same day as pkp-lib#14091, ui-library#1108, ojs#6306, omp#2688, ops#1617 (on ops#1607) and (2026-12-22) tinymce#101, branches `i14066-3_3_0` on the bot's forks.

- **The rule** (the maintainer's): follow what 3.5/main did, except where that upgrade lost something 3.3 does; there 3.3's behaviour is kept. The rulings given in the thread are marked "ruled".
- **The spec**: `docs/reports/dep-update/2026-12-18-tinymce-8-port-inventory.md`, §1 (rows 1–39 below).
- **Line numbers** are in the files after the port, unless "base" is named.

## Bases

The port sits on pkp's `stable-3_3_0` tips of 2026-12-21:

| Repo | Base | Note |
|---|---|---|
| ojs | `a75ac8122d` | carries pkp-lib#14066 (ojs#6296) |
| omp | `b987e7ef1` | carries pkp-lib#14066 (omp#2678) |
| ops | `4fae0bb7f2` | **the head of ops#1607 (pkp-lib#14066), which is still open**. The tip `0d8ac417dd` points at ui-library `b24e5beb`, without #14066. ops#1607's ui-library `0835635f` has the same tree as `7f29ba6b`. The OPS pull request needs ops#1607 merged first, or must carry it. |
| pkp-lib | `1b0700cb7f` | the same in all three apps |
| ui-library | `7f29ba6b` | the ojs and omp pointer, and ops#1607's tree |
| tinymce plugin | `34f85dbc` | the same in all three apps |

## Files changed

The scratch trees are `/home/e2e/tmce8-s2/port33/{ojs,omp,ops}`, and their diffs are in `/home/e2e/tmce8-s2/port33/diffs/`: `pkp-lib.diff`, `ui-library.diff`, `tinymce.diff`, `ojs.diff`, `omp.diff` and `ops.diff`. The apps' submodule pointers are not in the diffs; the pull requests bump them.

| Repo | Files |
|---|---|
| pkp-lib | `composer.json`, `composer.lock`, `cypress/support/commands.js`, `js/classes/Handler.js`, `js/controllers/SiteHandler.js`, `js/controllers/form/MultilingualInputHandler.js`, `tools/buildjs.sh` |
| ui-library | `package.json`, `package-lock.json`, `src/components/Form/fields/FieldRichTextarea.vue`, `src/main.js` (the docs app) |
| tinymce plugin | `plugins/pkpTags/plugin.js`, `plugins/pkpWordcount/plugin.js`, `plugins/pkpWordcount/styles/editor.css`, new `plugins/pkpPasteFromWord/plugin.js` and `LICENSE.txt` |
| each app | `package.json`, `package-lock.json`, `cypress/support/index.js`, `js/pkp.min.js` (rebuilt from the app's own `registry/minifiedScripts.txt`) |

- `port-src.diff` in this folder is the source part, with paths from the OJS root. It leaves out the lockfiles and `js/pkp.min.js`: `npm install`, `composer update tinymce/tinymce` and `tools/minify.sh` regenerate those.
- The diffs the walk applied are in `.reports/tmce8/3_3/after-{ojs,omp,ops}.diff`, and `after-ops-full.diff` for the live OPS checkout, which is on the tip without ops#1607.

## Inventory rows

### Legacy jQuery side (lib/pkp/js)

| Row | What changed | Why | Where |
|---|---|---|---|
| 1 | Composer `"tinymce/tinymce": "4.*"` → `"^8.12"`. The lock was made with `composer update tinymce/tinymce --no-install --no-scripts --no-plugins` (Composer 2.10.3); Composer's own `platform` (`{}` → `[]`) and `plugin-api-version` (2.9.0 → 2.6.0) changes were put back. `content-hash` `15f56be5…` → `29be7342…`; the package's version, the reference `82e89b18f0391e3e14dd588489bffadb8ae65d7c`, the license and the time change. `composer validate`: the lock is in sync. | as 3.5/main | `lib/pkp/composer.json:9`, `lib/pkp/composer.lock:7,5451-5506` |
| 2 | The plugin list is an array without `paste` and `noneditable`, with `-pkpPasteFromWord` added | as 3.5/main (plus the Word filter, which 3.4 kept) | `SiteHandler.js:157-158` |
| 3 | `theme: 'modern'` removed (the default `silver` theme) | as 3.5/main | base `SiteHandler.js:150` |
| 4 | `license_key: 'gpl'` | as 3.5/main | `SiteHandler.js:173` |
| 5 | `skin: 'tinymce-5'` | as 3.5/main | `SiteHandler.js:172` |
| 6 | The upload handler returns a Promise; it rejects with 3.3's `responseJSON.errorMessage`. `Promise` is added to JSLint's `--predef`. | as 3.5/main (pkp-lib#11001); the error field kept from 3.3 | `SiteHandler.js:188-211`, `lib/pkp/tools/buildjs.sh:168` |
| 7 | The params are stored in `SiteHandler.prototype.tinymceParams_`, and `Handler.initializeTinyMCE()` reads them instead of `tinyMCE.EditorManager.settings`. If they were never stored, no editors are created (3.5 throws). | as 3.5/main | `SiteHandler.js:126,231`; `Handler.js:689-714` |
| 8 | The per-field options (`readonly`, `pkpwordcount` with `statusbar` and `elementpath: false`, `directionality`, rows → `height`) come from the new `SiteHandler.prototype.getTinyMCEFieldParams($textarea)`, with a fresh plugins list per editor. `Handler.js` passes `$.extend({}, params, getTinyMCEFieldParams(…))` to `createEditor`. `elementpath: false` keeps the abstract's status bar to the word count, as on 4.9. | kept from 3.3 (per-editor options, no leak between editors; the 3.4 port's design) | `SiteHandler.js:260-300`, `Handler.js:697-714` |
| 8a | The toolbar is set on each editor's own copy (`richToolbar` or `toolbar`). 3.3's `settings.defaultToolbar` carry-over is gone: after an extended editor, the next form's plain editors no longer get the rich toolbar. | ruled (the carry-over is not kept; as main's pkp-lib#12937) | `Handler.js:707-712`; base `Handler.js:692-707` |
| 9 | The `deactivate` handler acts only when `tinyMCEObject.target.initialized`. 3.3's `li` `addClass('show')` is kept, behind the same guard. 3.4 had dropped it (pkp-lib#8518), 3.5 too. | as 3.5/main (the guard); the `li` class kept from 3.3 | `SiteHandler.js:346-357` |
| 10 | `SaveContent` → `GetContent` for the tags back to `{$tags}`; #13933's DOMParser + `createTextNode` kept. Plain-text reads are skipped. The walk shows the difference: `getContent()` in a legacy decision form now returns `{$submissionUrl}`, not the chip `<span>`; the stored value was the tag before and after. | as 3.5/main (3.5 `3e755e97d9`) | `SiteHandler.js:375-394` |
| 11 | `.mce-toolbar[role='menubar']` → `.tox-menubar, .tox-promotion` in the `FullscreenStateChanged init` handler. The legacy menu bar stays, shown in fullscreen only, as on 3.3: no `menubar: false` in the defaults. `promotion: false` is set, as 8 otherwise puts its "Get all features" link in the menu row, where it stays visible when the menu bar is hidden. 8 keeps an empty `.tox-promotion` area beside the menu bar even with `promotion: false`, a 5px strip above the toolbar (its `padding-top`), so the handler hides and shows it with the menu bar. | ruled (keep 3.3's fullscreen menu bar; `promotion: false`) | `SiteHandler.js:175,397-408` |
| 12 | The tag rendering `BeforeSetContent` is unchanged. pkp-lib#13933's normalising `BeforeSetContent` handler (base `SiteHandler.js:318-331`, from 3.3 lib/pkp `09ce797677`) is **removed, as 3.5/main (maintainer's ruling 2026-12-21)**. | ruled | `SiteHandler.js:359-372` (the one kept) |
| 13 | `PluginManager.load` for pkpTags and pkpwordcount unchanged; `pkpPasteFromWord` added | as 3.5/main, plus the Word plugin | `SiteHandler.js:139-147` |
| 14 | `createEditor(id, settings).render()`, with the per-editor copy (row 8) | — | `Handler.js:714` |
| 15 | MultilingualInputHandler reads `getContent()` only when `editor.initialized`, otherwise `$textarea.val()` | as 3.5/main (`5af8e67ab4`) | `MultilingualInputHandler.js:169-176` |
| 16 | No change. The walk's decision form (step 13: import the reviews, insert a tag, save) ran `EditorDecisionFormHandler`'s `get`/`getContent`/`setContent` without error. | — | — |
| 17 | No change: `.pkpTag mceNonEditable` works with 8's core non-editable | as 3.5/main | — |
| 18 | No extern change needed: the Closure check is clean | — | — |
| 19 | — | — | — |
| extra | `contextmenu: false`, `sandbox_iframes: false`, `table_use_colgroups: false` (with the comment "Keep column widths on the cells, as TinyMCE 4 did") | `contextmenu` and `sandbox_iframes` as 3.5/main; `table_use_colgroups` ruled | `SiteHandler.js:171,176-178` |
| extra | No `menubar: false` (see row 11); no `noneditable_regexp` (3.5's pkp-lib#11803 is not on 3.3) | ruled / kept from 3.3 | — |

### plugins/generic/tinymce

| Row | What changed | Why | Where |
|---|---|---|---|
| 20 | No change: the script tag loads the Composer copy, which must hold 8.12.0 (see "The vendor copy" below) | — | — |
| 21 | Not done (optional): no language packs; English, as today | as the 3.4 port | — |
| 22 | `pkpTags/plugin.js` is 3.4's file (`5072395`): `editor.ui.registry.addMenuButton` with `fetch`, the `non-breaking` icon, and a disabled "No tags are available." item when there are none (3.3's panel was empty) | as 3.4/3.5/main | `plugins/pkpTags/plugin.js:1-52` |
| 23 | `pkpWordcount/plugin.js` rewritten for the `silver` theme, so 3.3's legacy abstract keeps its counter and limit. On `init` it adds `<div class="pkpwordcount" aria-live="polite">` to `.tox-statusbar__text-container`, writes `editor.translate(['Words: {0}', n])` and adds `maxReached` past the textarea's `wordCount`, or `disabled` when read-only; it updates on `SetContent BeforeAddUndo keyup`. `styles/editor.css` rewritten to match (red at the limit). Difference: the counter is red already when the form opens over the limit; on 4.9 it turned red only at the first keystroke. | kept from 3.3 (the 3.4/3.5 file is dead; their abstract is a Vue field) | `plugins/pkpWordcount/plugin.js:14-78`, `plugins/pkpWordcount/styles/editor.css:1-24` |
| 24 | The pkpTags `.mce` rules are unchanged (cosmetic, as 3.5) | as 3.5/main | — |
| extra | New `plugins/pkpPasteFromWord/plugin.js` and `LICENSE.txt`: the 3.4 port's file, unchanged (5.10.9's Word filter, `PastePreProcess` prepended) | kept from 3.3 (Word paste as 4.9 wrote it; the 3.4 port's answer) | `plugins/pkpPasteFromWord/plugin.js:1-395` |

### Vue field (lib/ui-library `FieldRichTextarea.vue`, tinymce-vue 1.1.2, the global `tinymce`)

| Row | What changed | Why | Where |
|---|---|---|---|
| 25 | **PHP strings kept.** `normalizePlugins()` splits strings on `/[ ,]+/` and drops `paste`, `noneditable` and empty names. The prop takes `[String, Array]`, and the editor gets `:plugins="compiledPlugins"`. No PHP file changed. | kept from 3.3 (pkp/textEditorExtras appends to the string with `.=`); as the 3.4 port | `FieldRichTextarea.vue:52,96-115,136-137,207-209` |
| 26 | The URL callback keeps `{$var}` and passes every other URL to TinyMCE's own `convertURL(url, name, node)`, with `options.unset('urlconverter_callback')` / `options.set(...)` around the call in a `try/finally`. Relative URLs still become absolute; the walk's stored links are identical before and after. | ruled (kept from 3.3) | `FieldRichTextarea.vue:235-250,279` |
| 27 | The Insert Content button is rebuilt with `editor.ui.registry.addMenuButton('pkpPreparedContent', {icon: 'non-breaking', fetch})`. Each item's label is the text of the sanitised value (DOMParser `textContent`), and it inserts the value or `getPlaceholder(key, value)` as before. The button is appended to the toolbar in the `compiledToolbar` computed (`' \| pkpPreparedContent'` when there is prepared content), as 8 reads the toolbar before setup. `editor.settings.toolbar +=` is gone. | 3.3-specific (#27); the toolbar as 3.5's FieldPreparedContent | `FieldRichTextarea.vue:51,220-230,321-345` |
| 28 | The upload handler returns a Promise | as 3.5/main (`e77417b9`) | `FieldRichTextarea.vue:284-307` |
| 29 | `license_key: 'gpl'` in init (tinymce-vue 1.1.2 has no prop) | as 3.5/main | `FieldRichTextarea.vue:265` |
| 30 | `directionality` `'rtl' : 'ltr'` (was `: null`) | as 3.4/3.5 | `FieldRichTextarea.vue:280-282` |
| 31 | `editor.fire('focus'/'blur')` → `editor.dispatch(...)` | 8's API | `FieldRichTextarea.vue:311-312` |
| 32 | The `.mce-tinymce` / `.mce-container` / `.mce-popover` styles are replaced by `.tox-tinymce-inline`, `.tox-editor-header`, `.tox-toolbar*`, `.tox-toolbar__group`, `.tox-tbtn` (hover and pressed in `@primary`) and `.mce-content-body` line height; `outline: none` on the focused body. The fixed toolbar looks as on 4.9 (screenshots), slightly taller. | 3.3-specific | `FieldRichTextarea.vue:530,570-623` |
| 33 | No change (`this.$refs.editor.editor` exists on 1.1.2) | — | — |
| 34 | `normalizeIncomingContent()` (base `FieldRichTextarea.vue:95-113`) and its call in `setup` (base `:263`), from ui-library `b5df2e8c` (pkp-lib#13933), are **removed, as 3.5/main (maintainer's ruling 2026-12-21)**. 3.3 has no FieldPreparedContent, so there is no `insert()` call to remove. The `setup` chaining that commit added (`self.init.setup(editor)`) is kept, and so is the blur handler's DOMParser placeholder replacement (`:392`). | ruled | `FieldRichTextarea.vue:316-319` |
| 35 | No `language` (optional): English, as today | as the 3.4 port | — |
| 36 | ui-library's docs app (`src/main.js`) imports `tinymce/tinymce`, the default icons, the `silver` theme, the `dom` model, the code/image/link/lists plugins and the `tinymce-5` skin (`skin.js`, `content.inline.js`); no `modern`, `paste`, `noneditable` or `lightgray`. npm `tinymce` `^4.9.11` → `^8.12.0` in ui-library (lock edited by hand: version, resolved, integrity). | needed for the docs build | `lib/ui-library/src/main.js:2-11`, `lib/ui-library/package.json:24`, `lib/ui-library/package-lock.json:23,12753-12755` |
| extra | Init adds `skin: 'tinymce-5'`, `sandbox_iframes: false`, `external_plugins` (pkpPasteFromWord, when `$.pkp.plugins.generic.tinymceplugin` exists), `contextmenu: false`, `table_use_colgroups: false`, and keeps 3.3's `inline: true`, `fixed_toolbar_container` and `menubar: false`, with `toolbar_persist: true` so the toolbar stays shown when the field is not focused, as on 4.9 | as 3.5/main; `table_use_colgroups` ruled; inline kept from 3.3 | `FieldRichTextarea.vue:128,253-274` |
| caret | **No change needed.** tinymce-vue 1.1.2 already updates the model on `change keyup undo redo` (its default `modelEvents`), the value the 3.4 port had to set. The walk's caret check (typing after Ctrl+B/Ctrl+I) shows no jump, before or after. | ruled (the fix, where it is needed) | — |

### Tests (Cypress)

| Row | What changed | Where |
|---|---|---|
| 37 | `@foreachbe/cypress-tinymce` is removed from each app's `devDependencies`, from both sections of each lock, and from `cypress/support/index.js`. Its four commands (`getTinyMce`, `setContent`, `setTinyMceContent`, `getTinyMceContent`) are now in lib/pkp's `commands.js` and look the editor up with `win.tinymce.get(id)` (as 3.5's `1165ce9aff`). | `lib/pkp/cypress/support/commands.js:13-37`; each app's `package.json:32`, `cypress/support/index.js:19` |
| 38 | No change (`cy.wait(2000)`) | — |
| 39 | The suite needs a newer browser than Cypress 5.6's Electron 85: TinyMCE 8 calls `crypto.randomUUID()` in a secure context (Chrome 92, Firefox 95, Safari 15.4) and uses complex `:not()` selectors (Chrome 88), so on Electron 85 every page with an editor throws and the data suite fails from `20-CreateContext` on (the PRs' first CI runs, 2026-12-21). On plain `http://` TinyMCE makes the id itself. Each app moves to `cypress` `^9.7.0` (Electron 100; the last version with `cypress.json` and Node 12), development packages only in the lock. The commands in pkp-lib's `commands.js` wait until the editor is initialized (as 3.4's do): without it OMP's `LelderSubmission` set the review comment before the editor existed. `setTinyMceContent` does not reach the Vue model of `20-CreateContext`'s description, and did not on 4.9 either (pkp's 3.3 datasets hold no `description`). Local runs, 2026-12-22, `npm run cypress` on the three apps: OMP 24 of 25 (the race above, passed with the wait), OPS 27 of 28, OJS the branch's own 6 local reds plus `50-CreateIssues`, which clicked Create Issue while the grids reloaded after the publish (failed 2 of 2 after `40-CreateUsers`, passed 2 of 2 with a `cy.waitJQuery()` in the test) and takes `Vkarbasizaed` with it. OPS's galley save (`createSubmission`, 2 s + 3 s of waits, then Save) was now and then held back inside Cypress 9 for over 10 s, here and in both first OPS jobs on CI (the server got the request only when the test gave up); 2 of 48 saves in a loop, 0 of 108 with the 3 s wait cut to 1 s, which pkp-lib#14091 does; why it depends on the wait is not known (idle connections alone do not reproduce it). Not explained, no editor involved: `50-SubmissionGroups` found no moderators in 2 of 7 runs. | `lib/pkp/cypress/support/commands.js`; each app's `package.json`, `package-lock.json`; OJS's `cypress/tests/data/50-CreateIssues.spec.js` |

## The vendor copy and the builds

- **The vendor copy**: `lib/pkp/lib/vendor/tinymce/tinymce` must hold 8.12.0, the same version as npm. The walk used the Composer dist of `82e89b18f0391e3e14dd588489bffadb8ae65d7c` (from codeload.github.com, identical to the npm package but for `.npmignore`). It was swapped in before the try-fix apply and swapped back to 4.9.11 after the revert.
- **Build**: Node 12.22.12 / npm 6.14.16, which works. `npm ci` and `npm run build` pass in all three apps. The only warnings are the existing prettier ones in `FieldRichTextarea.vue` (`function(` spacing), as on the tip. No `vue.config.js` change is needed on 3.3, as the Vue field uses the global `tinymce` and its skin loads from the vendor copy.
- **Closure check** (native `google-closure-compiler-linux@20200719.0.0`, `buildjs.sh`'s flags and externs): 0 warnings on the base and on the port.
- **JSLint**, editions 2012-02-03 and 2013-02-03 under Node with `buildjs.sh`'s options, on the three changed legacy files: the same before and after (0/0/0 and 6/10/3).
- **Minify**: the same pass reproduces each app's committed `js/pkp.min.js` byte for byte on the base. Each app's `js/pkp.min.js` is rebuilt from its own `registry/minifiedScripts.txt` (25+/24- lines).
- **Headless smoke**, all three apps, from the sources and from `js/pkp.min.js` (`/home/e2e/tmce8-s2/port33/tools/smoke.js`). All passed:
  - every editor initialised, with no notification;
  - the read-only/rtl/3-row legacy editor is readonly, rtl, 60px;
  - the legacy word counter counts and turns red past the limit;
  - the Vue field's `Words: n/limit` works;
  - the Insert Content menu lists the decoded labels;
  - the Vue URLs come out absolute, with `{$var}` kept;
  - the Promise upload resolves;
  - the legacy tags come back as `{$x}`;
  - the Vue toolbar shows unfocused.

## Removed, as 3.5/main (maintainer's ruling 2026-12-21)

- `lib/pkp/js/controllers/SiteHandler.js`: the `BeforeSetContent` normalisation handler of pkp-lib#13933 (base `SiteHandler.js:318-331`, 3.3 lib/pkp commit `09ce797677`). The same commit's DOMParser + `createTextNode` tag replacement is kept, now on `GetContent` (row 10).
- `lib/ui-library/src/components/Form/fields/FieldRichTextarea.vue`: `normalizeIncomingContent()` and its call in `setup`, from pkp-lib#13933 (base `FieldRichTextarea.vue:95-113,263`, ui-library commit `b5df2e8c`). The `setup` chaining from the same commit is kept.
- **Others searched for, none found.** I read lib/pkp's JS history since 2024 (`SiteHandler.js`, `Handler.js`, `TinyMCEHelper.js`, and any commit naming TinyMCE), ui-library's `FieldRichTextarea.vue`/`FieldRichText*.vue` history and the tinymce plugin's log. pkp-lib#13933 is the only 3.3-only TinyMCE workaround. ui-library `bf37079d` (pkp-lib#9421, `v-strip-unsafe-html`) is not TinyMCE code and was not touched.

## For the security read

These are listed for the reader; this port gives no view on them.

- The two removals above.
- `sandbox_iframes: false` in both setups, as 3.5/main.
- `convert_unsafe_embeds` is left at 8's default.
- The Word filter `pkpPasteFromWord` runs on `PastePreProcess`, prepended (the 3.4 port's file).
- The Insert Content labels are now built from the sanitised value's `textContent` (DOMParser), where 4.9's panel took HTML.
- 8's non-editable core is active in every editor.

## Open for the maintainer

- **The legacy editors' edit area is smaller.** 8's `height` is the whole editor, 4.9's was the edit area. The rows→height rule (20px a row) is unchanged, as on 3.4/3.5, so a 10-row field went from 237px to 200px overall.
- **The abstract's counter is red at load** when the stored abstract is already over the limit; 4.9 waited for a keystroke.
- **Notify's Insert Tag** shows a disabled "No tags are available." item where 3.3 showed an empty panel (3.4's plugin file).
- **`getContent()` returns tags as `{$tag}`** in legacy editors (`GetContent`, as 3.5), not only on save. Code that reads `getContent()` and expected the chip markup would see the difference; the walk found none.
- **Placeholders**: 8 shows a textarea's `placeholder` attribute in empty legacy editors (for example the language name in an empty multilingual bio field), where 4.9 showed nothing. 3.4/3.5 do the same; 3.3's own `mcePlaceholder` code was already inert (it reads `tinyMCEObject.id` from the event).
- **Branding**: the status bar says "Build with TinyMCE" where 4.9 said "Powered by Tiny". It shows only where the status bar shows, that is, the abstract with a word limit.
- **Contributor modal bio**: plain toolbar now (the ruled carry-over removal).
- **A selection made before opening the link dialog is no longer kept** after the dialog closes (cosmetic, 8's behaviour).
- **The read-only review form**: 8 keeps the body `contenteditable="true"` in readonly mode but blocks input; the walk typed into it and nothing changed.
- **Language packs** (row 21/35) not done.
- **WebKit** not run; **Firefox** only for an OJS subset (steps 01, 05, 06, 10 and 13 on the port before the menu-bar ruling, then 06 and 08 on the final port), before the maintainer's "Chromium is enough"; its screenshot pairs show the port before the menu-bar ruling.
- **Not walkable in 3.3 core**: tables (no core field loads the table plugin) and a Vue field with a `wordLimit` (3.3's abstract is legacy).
- **OPS**: ops#1607 (pkp-lib#14066) is still open; see "Bases".

## 3.3's own faults seen in the walk (not fixed)

- OPS, workflow settings → Emails: two console TypeErrors from the Vue form (`hasMultilingualFields` reading `find` of undefined, then `mounted` reading `[0]`). They occur on pkp's OPS tip without the port, on tip + ops#1607, and with the port.
- The OMP dataset's email signature holds literal `{$ldelim}…{$rdelim}`, the dataset's own content.
