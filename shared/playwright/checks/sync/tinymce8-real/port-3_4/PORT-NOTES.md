# TinyMCE 8.12.0 on stable-3_4_0 (OJS): prototype port, notes


> **Changed after the live walk (2026-12-21), on top of these notes; `port-src.diff` carries them all:**
> - `FieldRichTextarea.vue`: `model-events="change keyup undo redo"` on `<editor>`. With tinymce-vue 3.2.8's
>   default (`change input undo redo`) the value is emitted on `input` while TinyMCE 7/8 still holds a
>   transient no-break space; TinyMCE swaps it for a space a moment later, the wrapper's value watcher sees
>   a difference and calls `setContent`, and the caret jumps to the start (typing after Ctrl+B/Ctrl+I).
>   The same fault is on 3.5 (7.9.3) and `main` (8.12.0), whose tinymce-vue 6 has the same watcher.
> - `FieldRichText.vue` `unwrapRootBlocks()`: top-level text outside the root `<div>`s (a paste of two
>   paragraphs into a title leaves the pasted text there) is kept and joined without a separator, as the
>   5.10 field stored it. Before, the function returned the HTML unchanged, the title kept its `<div>` and
>   the publication save answered 400.
> - `table_use_colgroups: false` in `FieldRichTextarea.vue`'s init and `SiteHandler.js`'s defaults (the
>   maintainer's ruling, 2026-12-21): column widths stay on the cells, as 5.10 and 4.9 wrote them. 6+
>   defaults to a `<colgroup>`.
> - pkp-lib#13933's `BeforeSetContent` normalisation removed, as 3.5 and main carry none (the maintainer's
>   ruling, 2026-12-21): `SiteHandler.js`'s handler, and in the Vue field `normalizeContent`,
>   `normalizeIncomingContent`, the `setup` wrapper that ran it, FieldRichText's `init.setup(editor)` call and
>   FieldPreparedContent's `insert()` call to it. #13933's `GetContent` part (DOMParser, tags back as text
>   nodes) stays, as on 3.5 and main. The rows below that say the normalisation is kept are superseded.
> - The port is now based on pkp's `stable-3_4_0` tips with pkp-lib#14066 merged (ojs `e39c06da51`, omp
>   `a94dd5103`, ops `b7d6efdfce`, pkp-lib `c0bff44f51`, ui-library `a82664be`, tinymce `5072395`); OMP and OPS
>   carry the same package and `vue.config.js` change and their own rebuilt `js/pkp.min.js`.
> - Legacy menu bar kept (the maintainer's ruling, 2026-12-21): `menubar: false` removed from `SiteHandler.js`'s
>   defaults, so 3.4's `FullscreenStateChanged init` handler shows it in fullscreen only again; `promotion: false`
>   added, as TinyMCE 8's upgrade link otherwise keeps the menu row visible outside fullscreen. Row A3 is superseded
>   on that point.
> - The lockfiles and `js/pkp.min.js` are not in `port-src.diff`: `npm install` and `tools/minify.sh`
>   regenerate them (the walk used the full diff kept in the slot's `.reports/tmce8/3_4/after4-ojs.diff`, after3 before the table option).

Prototype for live testing, 2026-12-21. Nothing was committed or pushed.
Scratch tree: `/tmp/tmce8-s2/port34/ojs`. It holds local clones of `checkouts/stable-3_4_0/ojs` (`56a16de500`), lib/pkp `c0bff44f51`, lib/ui-library `ab1cff85` and plugins/generic/tinymce `5072395`, with `before-ojs.diff` applied and the port on top.

- **The diff**: `port-ojs.diff` in this folder, 19 files, paths from the OJS app root.
  It applies with `patch -p1` after `before-ojs.diff`. Checked on fresh clones: every file came out byte-identical to the scratch tree. It also passes `patch --dry-run` on the live `checkouts/stable-3_4_0/ojs`.
- **Spec followed**: `docs/reports/dep-update/2026-12-18-tinymce-8-port-inventory.md` (rows A1–A27 below) and the maintainer's rule. 3.5's port (pkp-lib#9366 and the follow-ups in `checkouts/stable-3_5_0/ojs`) is copied except where it lost behaviour.
- **Line numbers** below are in the files after the port.

## Inventory rows

| Row | What changed | Where |
|---|---|---|
| A1 | npm `tinymce` `^5.10.9` → `^8.12.0` in the app and in ui-library. The lock entries were edited by hand: version, resolved and integrity, at the three places each lock has them. `npm install --package-lock-only` rewrote about 40 unrelated entries (`requires: {}`, `devOptional`), so I did not use it. `npm ci` accepts both locks: the app's for real, ui-library's with `--dry-run`. Composer: see "Composer" below. | `package.json:21`, `package-lock.json:18,12379-12383,22934-22938`; `lib/ui-library/package.json:24`, `lib/ui-library/package-lock.json:24,11302-11306,20904-20908`; `lib/pkp/composer.json:34` |
| A2 | Legacy plugin list is now an array without `paste` and `noneditable` (as 3.5), with `-pkpPasteFromWord` added | `lib/pkp/js/controllers/SiteHandler.js:157-158` |
| A3 | Added `license_key: 'gpl'` and `skin: 'tinymce-5'`, plus `menubar: false` and `sandbox_iframes: false` (as 3.5). `contextmenu: false` was already there. | `SiteHandler.js:171-175` |
| A4 | The upload handler returns a Promise (as 3.5's pkp-lib#11001). It still rejects with 3.4's `r.responseJSON.errorMessage`, the translated message from `APIResponse.php:67`; 3.5 reads `.error`, the locale key. `Promise` is added to JSLint's `--predef` (3.5 `b89d794399`). | `SiteHandler.js:185-208`, `lib/pkp/tools/buildjs.sh:149` |
| A5 | The params are stored in `SiteHandler.prototype.tinymceParams_`, declared as in 3.5. `Handler.initializeTinyMCE()` reads them instead of `tinyMCE.EditorManager.settings`. | `SiteHandler.js:120-126,226-228`; `lib/pkp/js/classes/Handler.js:689-714` |
| A6 / §7a | **Kept from 3.4, not 3.5.** The per-field options (`readonly`, `pkpwordcount` + `statusbar`, `directionality`, rows→`height`) moved out of the setup callback into the new `SiteHandler.prototype.getTinyMCEFieldParams($textarea)`. It returns a fresh object with its own copy of the plugins list. `Handler.js` passes `$.extend({}, params, getTinyMCEFieldParams($(this)))` to `createEditor`, and sets the toolbar on that copy, never on the shared object. Same design as the pkp/e2e#1261 fix (`shared/playwright/checks/sync/pkp-lib-10773/fix.diff`). | `SiteHandler.js:250-295`, `Handler.js:697-714` |
| A7 | Deactivate guard on `tinyMCEObject.target.initialized` (3.5 `4045d9241e`) | `SiteHandler.js:341-347` |
| A8 | MultilingualInputHandler reads `editor.getContent()` only when `editor.initialized`, otherwise `$textarea.val()` (3.5 `5af8e67ab4`, verbatim) | `lib/pkp/js/controllers/form/MultilingualInputHandler.js:169-181` |
| A9 | No change (API-compatible) | — |
| A10 | Imports `tinymce/tinymce` and `tinymce/models/dom`; the `noneditable` and `paste` imports are gone | `lib/ui-library/src/components/Form/fields/FieldRichTextarea.vue:92-99` |
| A11 | **PHP strings kept.** `normalizePlugins()` splits strings on `/[ ,]+/` and drops `paste`, `noneditable` and empty names. The prop accepts `[String, Array]`, and the editor gets `:plugins="compiledPlugins"`. No PHP file changed, so pkp/textEditorExtras' `.=` keeps working. | `FieldRichTextarea.vue:51,118-137,166-169,230-237` |
| A12 / §7b | **Kept from 3.4, not 3.5.** The URL callback keeps `{$var}` and passes every other URL to TinyMCE's own `convertURL(url, name, node)`, with `options.unset`/`options.set` around the call (the harness's `urlConvKeep`, in a `try/finally`). Smoke: `/public/x.pdf` → `http://localhost/public/x.pdf`, `about/submissions` is resolved against the page, `{$submissionUrl}` is kept. That is 3.4's output. | `FieldRichTextarea.vue:247-262` |
| A13 | `license_key: 'gpl'` and `sandbox_iframes: false` in `compiledInit`. There is no `license-key` prop on tinymce-vue 3.2.8. | `FieldRichTextarea.vue:272-273` |
| A14 | The app's `vue.config.js` now copies `node_modules/tinymce/skins/ui/tinymce-5/*.css` into `lib/pkp/styles/tinymce`, which is `skin_url`. This is 3.5's vite glob; it used to copy ui-library's 5.x PKP skin. Built: skin, content, content.inline and shadowdom CSS, `.css` and `.min.css`. | `vue.config.js:38-44` |
| A15 | Vue upload handler returns a Promise (same error field as A4) | `FieldRichTextarea.vue:289-310` |
| A16 / §7c | `forced_root_block: 'div'`. Instead of 3.5's `replace(/<\/?div>/g, '')`, a `PostProcess` handler (skipped for `format: 'text'`) calls `unwrapRootBlocks()`. That function scans only the top level: comments are skipped, and `div` tags are depth-counted. It unwraps only attribute-less top-level `<div>`s and joins them with a space (§7c). Anything else (text or another element between blocks, attributes, unbalanced tags) is returned unchanged. | `lib/ui-library/src/components/Form/fields/FieldRichText.vue:4-53,106-109,147-152` |
| A17 | Left as is: `delete init.url_converter_callback` is still misspelt and a no-op, so the title field keeps the parent's callback, as on 3.4 | `FieldRichText.vue:101` |
| A18 | No change; `init.setup(editor)` still runs the parent's setup, so the #13933 normalisation runs in the title field too | — |
| A19 | `pkpInsert` is appended to the toolbar in `textareaProps`, before init (3.5 b4c4d1ca), with 3.4's separator `' \| pkpInsert'`; the button is still registered in setup | `lib/ui-library/src/components/Form/fields/FieldPreparedContent.vue:107-111` |
| A20 | No change (`$refs.editor.editor` exists on tinymce-vue 3.2.8) | — |
| A21 | Composer: the toolbar comes from a computed `bodyToolbar`, with `' \| pkpAttachFiles'` when there are attachers. The order is base, pkpAttachFiles, pkpInsert, as 3.4 produced. `editor.settings.toolbar +=` is gone. `plugins="link"` is kept: it is normalised (3.5 has `:plugins="['link']"`). | `lib/ui-library/src/components/Composer/Composer.vue:216,529-542` |
| A22 | `editor.fire('focus'/'blur')` → `editor.dispatch(...)` | `FieldRichTextarea.vue:315-316` |
| A23 | **Kept**: `normalizeIncomingContent` (pkp-lib#13933), unchanged, still in the field's setup | `FieldRichTextarea.vue:139-150,320-321` |
| A24 | No change (pkpTags is already on `ui.registry`) | — |
| A25 | No change (pkpWordcount is a dead plugin since 5) | — |
| A26 | Not done (optional): no language packs, English as today | — |
| A27 | Cypress `setTinyMceContent`/`getTinyMceContent` look the editor up with `win.tinymce?.get(id)` (3.5 1165ce9aff). No other Cypress file in OJS or lib/pkp touches the TinyMCE API. | `lib/pkp/cypress/support/commands.js:14-50` |

## The extras the rule asks for

- **pkp-lib#13933 in SiteHandler**: the `BeforeSetContent` normalisation is unchanged (`SiteHandler.js:365-378`).
- **Word and Google Docs paste**: new plugin `plugins/generic/tinymce/plugins/pkpPasteFromWord/plugin.js`, with `LICENSE.txt` beside it (5.10.9's LGPL-2.1 text, copied).
  - **Source**: lines 562-872 of 5.10.9's `plugins/paste/plugin.js` (`isWordContent` … `filterWordContent`), unchanged. The header keeps Tiny's copyright and LGPL notice and the version line.
  - **Around the filter**: 5.10.9's own `nbsp`, `isRegExp` and `filter` helpers; the five modules from 8's public API (`tinymce.util.Tools`, `html.DomParser`, `html.Serializer`, `html.Node`, `html.Schema`); and the paste options at 5's defaults (OJS sets none of them).
  - **Registration**: `PluginManager.add('pkpPasteFromWord')`, with a `PastePreProcess` handler **prepended** (`editor.on(..., true)`, `plugin.js:378-393`), so it runs ahead of 8's own WebKit-style filter, as 5 ran it before the event.
  - **Internal pastes**: unlike the harness's `!e.internal`, the filter also runs on them, because 5's `process()` did (`5.10.9 plugins/paste/plugin.js:910-912`).
  - **Generator**: `/tmp/tmce8-s2/port34/tools/make-plugin.py` (asserts the line bounds).
  - **Loaded by the legacy editors**: `PluginManager.load` plus `-pkpPasteFromWord` in the plugin list, like pkpTags (`SiteHandler.js:143-146,157-158`).
  - **Loaded by the Vue fields**: `external_plugins`, only when `$.pkp.plugins.generic.tinymceplugin` exists (`FieldRichTextarea.vue:263-274`).
  - **How 3.4 loads pkp plugins in the Vue bundle**: there was no precedent. The bundle imports npm tinymce, which overwrites `window.tinymce`, and SiteHandler runs on DOM ready, after `build.js`. So both setups use the bundled copy's PluginManager. That copy also takes the Composer copy's base URL. A Vue app can mount before SiteHandler's `PluginManager.load`, which is why the Vue side uses `external_plugins`.
  - **Smoke result**: Word paste is byte-identical to 3.4 (the 2026-12-18 harness's `legacy34`/`vue34`/`title34` outputs) in a legacy editor, FieldRichTextarea and FieldRichText. Google Docs paste matches the feasibility report: identical in the title field, and one `span style="font-weight: 400"` fewer in the other two.
- **8's `<br>` and the `<p><p>` empty paragraph**: accepted, with no `element_format`. `convert_unsafe_embeds` is left at 8's default.

## Composer (lib/pkp)

The diff carries both files. The vendor copy itself (`lib/pkp/lib/vendor/tinymce/tinymce`) is **not** swapped: that is for the session (`composer install` from this lock, or the 8.12.0 dist copied in).

- `lib/pkp/composer.json:34`: `"tinymce/tinymce": "^5.7"` → `"tinymce/tinymce": "^8.12"`.
- `lib/pkp/composer.lock`:
  - **How it was made**: `composer update tinymce/tinymce --no-install --no-scripts --no-plugins` (Composer 2.10.3) on a scratch copy, then two edits by hand. Composer 2.10's own changes to `platform` (`[]` → `{}`) and `plugin-api-version` (`2.6.0` → `2.9.0`) were put back. `composer validate` is clean (the lock is in sync).
  - **What changes**:
    - line 7: `content-hash` `2aaf08fdfad7ab39074f4acd6696ba44` → `8222fa0b1b2bc692c6a794ae71b6a48b`;
    - the `tinymce/tinymce` package at lines 7752-7810:
      - `version` `5.10.9` → `8.12.0`;
      - the source/dist reference `e5650a256f8941a0593ec0b9d3c435f20f1d4245` → `82e89b18f0391e3e14dd588489bffadb8ae65d7c` (the source `reference`, the dist `url` and the dist `reference`);
      - `extra.component` reordered, with `models/*/model(.min).js` added;
      - `license` `LGPL-2.1-only` → `SEE LICENSE IN license.md`;
      - `support.source` `…/tree/5.10.9` → `…/tree/8.12.0`;
      - `time` `2023-11-15T00:42:08+00:00` → `2026-12-16T01:33:19+00:00`.
- PHP: 8.12's Composer package has no PHP requirement (inventory #1), so the platform `8.0.2` is fine.

## Build, lint and smoke

- **Build**: Node 16.20.2 / npm 8.19.4 in the scratch app root.
  - `npm ci --ignore-scripts` succeeded (the lock is consistent).
  - `npm run build` ended with exit 0 in 51 s.
  - `js/build.js` is 2528.76 KiB and contains `majorVersion:"8",minorVersion:"12.0"`. It also contains `license_key:"gpl"`, `forced_root_block:"div"`, `options.unset("urlconverter_callback")` and the `pkpPasteFromWord` URL.
  - It parses with acorn only at ES2022 (fails at 2020 and 2021). As the inventory predicted, 8's code ships untranspiled: `transpileDependencies` lists only vue2-dropzone.
  - "Compiled with 110 warnings". These are the `export 'default' (imported as 'style0')` notice, which every component gets (untouched ones too), and three prettier warnings in `FieldOptions.vue`, which I did not touch. The five Vue files I changed have no ESLint or prettier warning.
- **Closure check pass** (`buildjs.sh`'s first pass): there is no Java on this machine. I ran the same command with the native `google-closure-compiler-linux@20200719.0.0` (the same version as the app's `google-closure-compiler-java`), using the same flags and externs (`/tmp/tmce8-s2/port34/tools/closure-check.sh`). Result: **0 warnings** on the port, and 0 on the baseline. A deliberate parse error was reported, so the run does check.
  No `closure-externs.js` change was needed.
- **JSLint** (jslint4java needs Java): I ran JSLint editions 2012-02-03 and 2013-02-03 under Node with `buildjs.sh`'s options (`tools/jslint-run.js`) on the three changed legacy files. The findings are the same before and after the port, count and kind: 0/0/0 on 2012, and 6/10/3 old `typeof`/`else` remarks on 2013. This approximates jslint4java's bundled edition; it is not the same tool.
- **`js/pkp.min.js` rebuilt and in the diff.** The native compiler's minify pass on the baseline tree reproduces the committed `js/pkp.min.js` byte for byte. The same pass on the port gives the new file (`tools/minify.sh`; a 49-line diff).
- **Headless smoke** (Chromium, `/tmp/tmce8-s2/port34/tools/smoke.js`). A fake back-office page loads 8.12.0 as the Composer copy, jQuery and jQuery UI, the legacy JS and `js/build.js`. It runs SiteHandler, a Handler with three textareas, and three Vue fields. It passed both from the source scripts (`enable_minified` Off) and from the rebuilt `js/pkp.min.js` (On).
  - Every editor initialised, with no licence notification and no TinyMCE console warning.
  - Legacy, with no carry-over:
    - t1 (readonly, rtl, 3 rows) is readonly, rtl, 60px;
    - t2 (12 rows) is design, default direction, 240px;
    - t3 (extended) is design, 200px, with the rich toolbar.
  - All legacy editors loaded fullscreen, link, lists, code, image, pkpTags and pkpPasteFromWord.
  - The skin came from `skins/ui/tinymce-5` (legacy) and `lib/pkp/styles/tinymce` (Vue).
  - Vue: `'paste,link,lists,image,code'` loaded link, lists, image and code. `'paste'` gave just the Word plugin, and `'paste,link,noneditable'` gave link.
  - The prepared-content toolbar ends in `| pkpInsert`.
  - Title:
    - `Title <b>bold</b> &amp; <i>it</i>` came back as is;
    - `<p>one</p><p>two</p>` became `onetwo`, as 3.4;
    - empty stays empty.
  - The upload handler returns a Promise that resolves to the URL.

## Deviations from 3.5, and why

- **§7a**: per-editor options built before `createEditor`. 3.5's setup writes into the shared object do not reach the editor being set up and leak into later ones (pkp/e2e#1261).
  The toolbar is also set on the copy. 3.4 and 3.5 set `settings.defaultToolbar = settings.toolbar` on the shared object at every call, so after an extended editor the next form's plain editors got the rich toolbar; that latent carry-over is gone.
  `Handler.initializeTinyMCE()` creates no editors if `SiteHandler.initializeTinyMCE()` has not stored its params; 3.5 throws there.
- **§7b**: the URL conversion is kept.
- **§7c**: a top-level unwrap instead of the global regex.
- **§7d**: the #13933 normalisation is kept in both setups.
- **Not copied from 3.5**:
  - `noneditable_regexp: /\{\$[\w]+\}/g` and `noneditable_class: 'mceNonEditable pkpTag'` (3.5's pkp-lib#11803), which would turn typed `{$var}` text into chips in Vue fields. 3.4 does not do that.
  - 3.5's `language`/`language_url` in the Vue field (A26).
  - Its `license-key` prop (tinymce-vue 3.2.8 has none).
- **The PHP plugin strings** stay strings (A11); 3.5 changed them to arrays.
- **The legacy list is also normalised**: `getTinyMCEFieldParams` splits a string plugins value and drops `paste`/`noneditable`. That covers a third-party `tinymceParams` override that still passes 3.4's comma string. Without it, such an override would make 8 try to load a `paste` plugin.

## Open doubts (for the live walk)

- **`menubar: false` drops the fullscreen menubar.** I followed the rule's "as 3.5". On 3.4 (5.10, default `menubar: true`), the legacy editors render a menubar that `SiteHandler.js:403-413` hides, except in fullscreen. With `menubar: false` there is no menubar at all, so in fullscreen 3.4's File/Edit/Insert/… menus are gone, and that handler now does nothing. 3.5 has the same loss. Worth a look, or a ruling.
- **The Vue skin changes look.** 8's stock `tinymce-5` skin replaces PKP's custom 5.x skin (Noto Sans, PKP colours). The `.tox` overrides in FieldRichTextarea/FieldRichText were not re-checked against 8's markup.
  On an existing install, the copy leaves stale files in `lib/pkp/styles/tinymce` (`fonts/`, `skin.mobile*.css`, `content.mobile*.css`); they are harmless.
  ui-library's own `public/styles/tinymce` (the 5.x skin, used only by its docs app) was left alone.
- **Non-editable**: since 6, non-editable is core and active in every editor, so `.mceNonEditable` content is protected even in Vue fields whose PHP string never listed `noneditable`. On 3.4 only FieldRichTextarea's default list loaded it.
- **Multi-block titles**: joined with a space (§7c), where 3.4 ran blocks together. No real path was found that produces two root divs (pasted and stored blocks collapse into one), so this is theoretical.
- **Internal pastes**: the Word filter also runs on content copied inside the editor that still carries `Mso` classes or `mso-` styles, as 5 did.
- **The legacy placeholder** reads `tinyMCEObject.id` from the event object in its `init`/`activate`/`deactivate` handlers. That is undefined on 5 and 8 alike; this existed before the port and was not touched.
- **Not walked**: the real pages, dialogs (link, image, code) inside modals, image upload against the API, the email composer with attachers, readonly review forms, multilingual popovers (A8), Firefox and WebKit, and Cypress.

## What the session must do by hand

1. **Swap the vendor copy.** `lib/pkp/lib/vendor/tinymce/tinymce` must become 8.12.0, the same version as the npm copy, because the bundled core loads its plugins, skins, models and icons from the Composer copy's folder (inventory §0). This means `composer install` in lib/pkp with this lock, or the 8.12.0 dist or npm package copied in. The 8.12 npm tarball has the same layout and was what the smoke used.
2. **`npm ci` and `npm run build`** in the app root on Node 16. This writes `js/build.js`, `styles/build.css` and the skin into `lib/pkp/styles/tinymce`.
3. **`enable_minified`**: nothing to do. The diff carries the rebuilt `js/pkp.min.js`, which is the app's file at the app root, not `lib/pkp/js/pkp.min.js` (no such file exists on 3.4). With `enable_minified = On`, as the campaign's fleet config sets it, the page loads that file. Without the rebuild, the old minified code would throw on `tinyMCE.EditorManager.settings`. Running with Off also works (the smoke passed both ways). **OMP and OPS need their own `js/pkp.min.js` rebuilt** from their own `registry/minifiedScripts.txt` (`tools/minify.sh <app root> <app>/js/pkp.min.js`), plus their `package.json`/lock and `vue.config.js` hunks, which this OJS diff does not carry.
4. Run the browser cache-busting reload; the plugin URL is not versioned.

## Files in the scratch area

- `/tmp/tmce8-s2/port34/ojs`: the ported tree (built). `/tmp/tmce8-s2/port34/verify/ojs`: fresh clones with both diffs applied.
- `/tmp/tmce8-s2/port34/tools/`: `make-plugin.py`, `smoke.js`, `closure-check.sh`, `minify.sh`, `jslint-run.js`.
- `/tmp/tmce8-s2/port34/gcc/x/package/compiler`: the native Closure Compiler, from npm (an untrusted download, kept in its own folder).
- Logs: `/tmp/tmce8-s2/port34/build.log`, `smoke-.json` (sources), `smoke-1.json` (minified).
