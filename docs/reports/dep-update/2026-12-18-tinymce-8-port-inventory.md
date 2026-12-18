# TinyMCE 8.12.0 on stable-3_3_0 and stable-3_4_0: port inventory

Read-only research, 2026-12-18. These checkouts were read:
`checkouts/stable-3_3_0/ojs` (lib/pkp `1b0700cb7f`, ui-library `b24e5beb`), `checkouts/stable-3_4_0/ojs` (ui-library `ab1cff85`) and `checkouts/stable-3_5_0/ojs` (lib/pkp `9d0bd86381`, ui-library `71d1fe2046`).
For package.json, the lockfiles, vue.config.js and FieldRichTextarea.vue I also read the dep-update branches `dep-update-2026-12-18-3_3_0` and `-3_4_0` on pkp-e2e-bot/{ojs,ui-library}. They were fetched into a scratch clone.
TinyMCE 8.12.0 itself came from the npm tarball (`npm pack tinymce@8.12.0`, sha512 `BKCi9fov…`), unpacked in a scratch folder.
Most claims about 8 below were therefore **read in 8.12.0's own `tinymce.js`**, cited as `8.12:tinymce.js:N`. Claims that rest on 7.9.3 only are marked so.
Paths are relative to `checkouts/stable-3_X_0/ojs` unless they say otherwise. OMP and OPS carry the same lib/pkp, ui-library and plugin code, and the same counts.

Severity: **blocker** means the editor or a feature fails outright. **work** means a real change or a design decision. **trivial** means a mechanical edit.

## 0. Facts in 8.12.0 that drive the checklist

- **Options are copied before `setup` runs.** The `Editor` constructor copies the options at `8.12:tinymce.js:41965` (`normalizeOptions(editorManager.defaultOptions, options)`). It calls `setup` only later, at `:42033`. 7.9.3 does the same (`:37068`, then `:37121`).
  In 4.9 and 5.10, `editor.settings` was a live object that `render`/`init` read afterwards. There, `setup` could change it: 4.9's settings are built at `lib/vendor/.../tinymce.js:25793` and setup runs at `:25820`.
- **`editor.settings`, `tinymce.editors` and `tinymce.EditorManager.settings` are gone.** `editors` is internal (`8.12:tinymce.js:42663`, `let editors = []`). Look editors up with `tinymce.get(id)` (`:43036`).
  `getParam` still exists (`:42081`). `editor.fire` still exists but is deprecated, and 8 warns on it (`:40497`). `Editor.prototype.setMode` is gone; use `editor.mode.set` (`:41302`). `EditorManager` is still exported (public API), and so are `triggerSave` (`:43213`) and `createEditor` (`:43097`).
- **Plugin lists.** An array is not split; a string is split on `/[ ,]/` (`8.12:tinymce.js:39685`). The `-` skip-load prefix still works (`:39265`).
- **`forced_root_block`** must be a non-empty string (`8.12:tinymce.js:10116`; 7.9.3 `:9600`).
- **License key.** Without `license_key`, 8.12 disables the editor: "The editor is disabled because a TinyMCE license key has not been provided." (`8.12:tinymce.js:26527`). It also tries to load `plugins/licensekeymanager/plugin.js`, which the npm package does not ship (`:26597-26640`). With `'gpl'`, no plugin is loaded (`:26588`).
  7.9.3 only logs an "evaluation mode" warning (`7.9.3:tinymce.js:34122`). That is why 3.5 works today even where a key might be missing, and it is not a guarantee for 8.
- **`sandbox_iframes` and `convert_unsafe_embeds`** both default to true (`8.12:tinymce.js:10760`, `:10779`).
- **8.12 ships these plugins:** accordion advlist anchor autolink autoresize autosave charmap code codesample directionality emoticons fullscreen help image importcss insertdatetime link lists media nonbreaking pagebreak preview quickbars save searchreplace table visualblocks visualchars wordcount.
  There is no `paste`, no `noneditable` (both moved into the core in 6) and no `licensekeymanager`. Skins: `oxide`, `oxide-dark`, `tinymce-5`, `tinymce-5-dark`. There is one model, `dom`.
- **Base URL.** If `window.tinymce` already exists when a second copy loads, the second copy takes the first copy's base URL (`8.12:tinymce.js`, `EditorManager.setup`: `preInit = window.tinymce`). On 3.4 the Composer copy is loaded and then the bundle, so the bundled core loads its plugins, skins, models and icons from the Composer copy's folder.
  So on 3.4, **the Composer copy and the npm copy must be the same 8.12.0** (inferred from that code, high confidence).
- **ES level.** 8.12.0's `tinymce.js`, `tinymce.min.js` and `themes/silver/theme.js` parse only at **ES2022**: optional chaining at `:101`, `??` at `:375`, static class fields at `:207`. I tested with acorn 8.14 at 2018 through 2022.
  7.9.3 parses at ES2018. This is the build question in section 3.
- **License.** 8.12.0 is `SEE LICENSE IN license.md`: GPLv2-or-later, or Tiny's commercial terms (`license.md`). Other versions:
  - 4.9.11 and 5.10.x are `LGPL-2.1-only` (vendor `composer.json`) / `LGPL-2.1` (npm);
  - 7.9.3 is `GPL-2.0-or-later`;
  - 6.x was MIT (migration guide, not verified here).

  PKP's apps are GPLv3 (`docs/COPYING` on 3.3 and 3.4: "Version 3, 29 June 2007"), so GPLv2-or-later code can be combined with them. The 3.3 and 3.4 tinymce plugin repo still carries a GPLv2 `LICENSE`; 3.5 moved it to GPLv3 (plugin `1ce1d07`, pkp-lib#9079).

## 1. Checklist for stable-3_3_0

### 1a. Legacy jQuery side (lib/pkp/js), loaded by the Composer copy through a script tag

| # | Where (3.3) | What breaks under 8 | 3.5's answer | Sev |
|---|---|---|---|---|
| 1 | `lib/pkp/composer.json:9` `"tinymce/tinymce": "4.*"` | It cannot reach 8. The 8.12 Composer package has no PHP requirement, so PHP 7.3 is fine. | `^7.6` (`lib/pkp/composer.json:36`, 1165ce9aff) | trivial |
| 2 | `SiteHandler.js:144-145` plugins `'paste,…,noneditable'` | `paste` and `noneditable` no longer exist, so their plugin load fails with an error notification. | array without them, `SiteHandler.js:151` (1165ce9aff) | trivial |
| 3 | `SiteHandler.js:150` `theme: 'modern'` | The theme was removed in 5, so the editor never renders. | dropped (3.4 already had) | blocker / trivial fix |
| 4 | `SiteHandler.js:140-159` no `license_key` | The editor is disabled on 8 (§0). | `license_key: 'gpl'`, `SiteHandler.js:166` | blocker / trivial fix |
| 5 | `SiteHandler.js:140-159` no skin | The default `oxide` skin loads from the vendor folder and works, but looks different. | `skin: 'tinymce-5'`, `SiteHandler.js:165` | trivial |
| 6 | `SiteHandler.js:168-190` `images_upload_handler(blobInfo, success, failure)` | 6+ expects a Promise, so image upload breaks. | Promise version, `SiteHandler.js:178-201` (cbe444aafb, pkp-lib#11001) plus `Promise` declared in `tools/buildjs.sh` (b89d794399) | blocker for uploads |
| 7 | `SiteHandler.js:208` `tinyMCE.init(params)` with no selector, read back through `tinyMCE.EditorManager.settings` in `Handler.js:692,701` | `EditorManager.settings` is gone, so `settings.defaultToolbar = …` (`Handler.js:694`) throws and **no legacy editor is created**. | stores the params in `SiteHandler.prototype.tinymceParams_` (`SiteHandler.js:124,219`), and `Handler.js:695,704` read that (1165ce9aff). **Fragile: see §7a.** | blocker |
| 8 | `SiteHandler.js:241,245-247,251,257` write `tinyMCEObject.settings.readonly/plugins/statusbar/directionality/height` in `setup` | `editor.settings` is gone, so the writes throw a TypeError inside the Editor constructor. | writes into the shared `tinymceParams_` instead (`SiteHandler.js:254-269`). **That does not reach the editor being set up (§7a).** Use `tinyMCEObject.options.set(…)` or per-editor options in `Handler.js` instead. | blocker |
| 9 | `SiteHandler.js:296-300` `deactivate`: `target.getContent()` and `target.dom.addClass(...)` | On 6+ every new editor becomes the active one, so `deactivate` fires on editors that are not initialized yet, and `getContent` then throws (pkp-lib#13489). | guard `tinyMCEObject.target.initialized`, `SiteHandler.js:309-312` (4045d9241e); the `li` addClass was dropped (3.4 already had) | work |
| 10 | `SiteHandler.js:334` `SaveContent` handler (tag placeholders back to `{$tags}`) | The `SaveContent` event still fires on `save()` in 8 (`8.12:tinymce.js:42355`). 3.4 and 3.5 use `GetContent`, which covers `getContent()` as well. | `GetContent`, `SiteHandler.js:331` | trivial (decide) |
| 11 | `SiteHandler.js:357-365` `.mce-toolbar[role='menubar']` | The 4.x DOM is gone. | `.tox-menubar` (`SiteHandler.js:358-360`) | trivial |
| 12 | `SiteHandler.js:303-331` BeforeSetContent tag rendering and normalisation (pkp-lib#13933) | Both are API-compatible (`on('BeforeSetContent')`). 3.5 has no equivalent of the normalising one (see §7d). | n/a | trivial |
| 13 | `SiteHandler.js:130-133` `PluginManager.load('pkpTags'/'pkpwordcount', url)` | Still exists (returns a Promise). | unchanged (`SiteHandler.js:137-140`) | none |
| 14 | `Handler.js:710` `EditorManager.createEditor(id, settings).render()` | Still exists (`8.12:tinymce.js:43097`). The settings object is now the shared one (§7a). | `Handler.js:713` | none |
| 15 | `MultilingualInputHandler.js:174-176` `EditorManager.get(id).getContent()` on an editor that is still rendering | Throws on 7+ (no serializer yet, pkp-lib#13180). | guard `editor.initialized`, else `$textarea.val()`: `MultilingualInputHandler.js:170-176` (5af8e67ab4) | work |
| 16 | `MultilingualInputHandler.js:219-248` `on('focus'/'blur')`, `getContainer()`; `FormHandler.js:235,474` `EditorManager.triggerSave()`; `FormHandler.js:523-525` `on('blur')`, `save()`; `EditorDecisionFormHandler.js:137-142,218` and `AddReviewerFormHandler.js:113-117` and `StageParticipantNotifyHandler.js:204-209` `get(id)`/`EditorManager.get`, `getContent`, `setContent` | All still exist in 8.12. Not checked: whether `EditorDecisionFormHandler`'s `get()` can run before the editor is initialized (inferred risk, same class as #15). | n/a (EditorDecisionFormHandler is gone in 3.4 and later) | trivial / verify |
| 17 | `TinyMCEHelper.js:97` `.pkpTag mceNonEditable` | Non-editable is core in 8 and its default class is `mceNonEditable` (`8.12:tinymce.js:10704`), so this works without the plugin. | 3.5 adds `noneditable_regexp` only in the Vue field (6aa09312, pkp-lib#11803) | none |
| 18 | `lib/pkp/tools/closure-externs.js:143-239` | It declares only the 4.x surface. Any new call (`options.set`, `.initialized`, `mode.set`) needs an extern, or the closure build in `tools/buildjs.sh` complains. | 3.5's externs are identical to 3.3's (diff empty) and its code uses `.initialized` (inferred: it is tolerated) | trivial |
| 19 | No query form handler touches TinyMCE. `GridHandler.js` matched "mce" only in variable names. | — | — | none |

### 1b. plugins/generic/tinymce (submodule pkp/tinymce, branch stable-3_3_0 `34f85db`)

| # | Where | What breaks | 3.5 | Sev |
|---|---|---|---|---|
| 20 | `TinyMCEPlugin.inc.php:68-74` script tag `lib/pkp/lib/vendor/tinymce/tinymce/tinymce(.min).js` | Nothing: the Composer copy can carry 8 by script tag. Themes, models, icons, plugins and skins load from the same folder. | same (`TinyMCEPlugin.php:80-86`) | none |
| 21 | `TinyMCEPlugin.inc.php:78-85` `file_exists($localePath)` on a **URL**, and `langs/` is empty (`langs/.gitignore`) | The language is never set, before or after the port. This is an existing bug (inferred: `file_exists` on an http URL is false). | plugin `getTinyMCELocale()` (globs `langs/*.js`, maps pt, zh_Hans and zh_Hant) plus 66 packs from TinyMCE 7 (plugin `36931b7`, `59d9b67`, `3f578e5`, pkp-lib#10924; mapping `5abedbc`, #12506) | work (optional: English-only today) |
| 22 | `plugins/pkpTags/plugin.js:25-58` `editor.addButton('pkpTags', {type:'panelbutton', panel:{html, onclick}})` | 4.x only (`addButton` was removed in 5), so the tag menu fails to register. | 3.4's rewrite with `editor.ui.registry.addMenuButton` + `fetch` (plugin `a283bd9`, pkp-lib#6826), identical on 3.5 | blocker for tag insertion / port 3.4's file |
| 23 | `plugins/pkpWordcount/plugin.js:15,20,22,52-61` `editor.theme.panel`, `statusbar.insert({type:'label'})`, `editor.settings.readonly` | The `modern`-theme UI API was gone in 5. The plugin turns into a silent no-op (`theme.panel` undefined, guarded at :52). **3.3's legacy abstract word counter disappears**: `submission/submissionMetadataFormTitleFields.tpl:32` (`rich="extended" wordCount=$wordCount`). | none. The same dead file is on 3.4 and 3.5; their abstract is a Vue field with `wordLimit`. | work (rewrite with the core `wordcount` plugin or a status-bar element) or an accepted regression |
| 24 | `plugins/*/styles/editor.css` (6 and 3 `.mce` rules) | Cosmetic. | unchanged on 3.5 | trivial |

### 1c. Vue field (lib/ui-library, `@tinymce/tinymce-vue` 1.1.2, global `tinymce`)

`FieldRichTextarea.vue` is identical on the dep-update branch.

| # | Where | What breaks | 3.5 | Sev |
|---|---|---|---|---|
| 25 | PHP: `lib/pkp/classes/components/forms/FieldRichTextarea.inc.php:23` `$plugins = 'paste,link,noneditable'` plus **16 `'plugins' => '…'` strings in 10 files** (PKPInformationForm, PKPEmailTemplateForm, PKPLicenseForm, PKPPrivacyForm, PKPAnnouncementForm, PKPReviewGuidanceForm, PKPAppearanceSetupForm, PKPMastheadForm, PKPAuthorGuidelinesForm, PKPAppearanceAdvancedForm) | tinymce-vue splits strings on `' '` only (`tinymce-vue/lib/es2015/Utils.js:128`), so `'paste,link,lists'` becomes **one** plugin name. 8 does not split array items (`8.12:tinymce.js:39685`), so it loads a plugin called `paste,link,lists`: the load fails and link and lists go missing. (4.9 and 5.10 joined and re-split, `4.9:14984`, `5.10:19843`.) | arrays without paste and noneditable (1165ce9aff, 10934 `321fc93362`), and a Vue prop `type: Array` (`FieldRichTextarea.vue:125-128`, b4c4d1ca) | blocker. **Recommended instead: normalise in the Vue field** (split on `/[ ,]+/`, drop `paste`/`noneditable`) and keep the PHP strings. See §6: pkp/textEditorExtras appends with `.=` and would turn an array into `"Array,code"`. |
| 26 | `FieldRichTextarea.vue:209-218` `urlconverter_callback` uses `this.settings.urlconverter_callback = false; this.convertURL(url)` | `this.settings` is undefined on 6+, so every URL conversion throws. | callback returns non-variable URLs unchanged (`FieldRichTextarea.vue:199-206`). **That changes behaviour (§7b).** | blocker |
| 27 | `FieldRichTextarea.vue:262-305` `editor.addButton('pkpPreparedContent', {type:'panelbutton'})` + `editor.settings.toolbar += ' \| pkpPreparedContent'` (`:268`, `:304`) | `addButton` is 4.x only and `editor.settings` is gone, so the field's setup throws and the editor is not created. | 3.4 and 3.5 split this into FieldPreparedContent, with a modal and a toolbar computed before init (`FieldPreparedContent.vue:91-93,122`). For 3.3: `ui.registry.addMenuButton` + `fetch` (as in pkpTags 3.4), and append to the `toolbar` prop in a computed. | blocker (only fields with preparedContent; every other field still runs `setup`, and only the `if` block throws) |
| 28 | `FieldRichTextarea.vue:232-251` callback-style `images_upload_handler` | Same as #6. | `FieldRichTextarea.vue:231-252` (e77417b9) | blocker for uploads |
| 29 | `FieldRichTextarea.vue:221-307` no `license_key` | The editor is disabled. | `license_key: 'gpl'` in init (`:211`) and `license-key="gpl"` on `<Editor>` (`:44`, a tinymce-vue 6 prop). With 1.1.2, pass it in `init` only. | blocker / trivial fix |
| 30 | `FieldRichTextarea.vue:228-230` `directionality: … : null` | The 8 processor is `'string'` (`8.12:tinymce.js:10823`). Inferred: it warns and falls back. | `'rtl' : 'ltr'` (3.4 `:238`) | trivial |
| 31 | `FieldRichTextarea.vue:257-258` `editor.fire('focus'/'blur')` | Works, with a deprecation warning in 8. | unchanged on 3.5 (`:257-258`); use `dispatch` | trivial |
| 32 | `FieldRichTextarea.vue:463-545` `.mce-tinymce`, `.mce-container…` styles (19 `.mce-`/`.tox` lines in ui-library src) | The inline toolbar's look is lost. | 3.4's `.tox-*` styles (16 lines) | work (CSS) |
| 33 | `FieldRichTextarea.vue:423` `this.$refs.editor.editor.getContent({format:'text'})` | Works (tinymce-vue sets `ctx.editor`). | `getEditor()` on tinymce-vue 6 | none |
| 34 | `FieldRichTextarea.vue:98-113` BeforeSetContent normalisation | API-compatible. 3.5 has none (§7d). | — | trivial |
| 35 | `FieldRichTextarea.vue` passes no `language` | English UI, as today. | `language`/`language_url` from the plugin data (`:226-229`) | optional |
| 36 | `ui-library/src/main.js:1-10` imports `tinymce`, `themes/modern`, `plugins/paste`, `noneditable`, `skins/lightgray` | This is ui-library's docs app, not the apps' bundle (the apps' `js/load.js` imports no tinymce). Its build breaks if the npm `tinymce` moves to 8. | n/a | trivial (or leave npm `tinymce` at 4, unused) |

### 1d. Tests (3.3)

| # | Where | What breaks | 3.5 | Sev |
|---|---|---|---|---|
| 37 | `cypress/support/index.js:19` imports `@foreachbe/cypress-tinymce` (`package.json:31`). Its `setTinyMceContent`/`getTinyMceContent`/`getTinyMce` use `win.tinymce.editors[id]` (`node_modules/@foreachbe/cypress-tinymce/index.js`). | `tinymce.editors` does not exist in 8, so a TypeError breaks every call: **10 call sites in OJS** (`lib/pkp/cypress/support/commands.js:226,363`, `Announcements.spec.js:32-33`, `20-CreateContext.spec.js:40-41`, `Discussions.spec.js:22,33`, `AmwandengaSubmission.spec.js:64,72`); OMP 20 and OPS 9 TinyMCE lines. | 3.4 dropped the package (ojs `468b04798b`, #7709) for its own commands; 3.5 switched those to `tinymce.get(id)` (`lib/pkp/cypress/support/commands.js:19,47`, 1165ce9aff) | blocker for the suite / port the 3.5 commands |
| 38 | Fixed `cy.wait(2000)` "Give TinyMCE control time" (`commands.js:361`, OMP `CompetingInterests.spec.js` ×5) | Timing only. | `waitUntil(... initialized)` (3.5 commands) | trivial |
| 39 | 3.3 Vue fields are inline, and tinymce-vue 1.1.2 updates the model on `change keyup undo redo` (`Utils.js:98`). A test's `setContent` fires none of those. | Inferred: whether `setTinyMceContent` still reaches the Vue model on 8 needs a run. On 4.9 the same path is in use. | 3.4 and 3.5 type into the iframe after `setContent('')` | verify |

## 2. Checklist for stable-3_4_0

The legacy JS is the same as 3.3 except where noted. `SiteHandler.js` differs from 3.3 only in: no `theme`, `contextmenu: false` (`:158`), no `li` addClass, `GetContent` (`:332`), and `.tox-menubar` (`:359-361`).

| # | Where (3.4) | What breaks | 3.5 | Sev |
|---|---|---|---|---|
| A1 | `lib/pkp/composer.json:34` `^5.7` and the npm `tinymce` in `package.json:21` (dep-update branch `^5.10.9`, lock 5.10.9) | **Both must move to the same 8.12.0** (base URL, §0). | Composer `^7.6`, npm `^7.9.3` (ojs 5f031f6b43, 553ade67fc) | trivial, in lockstep |
| A2 | `SiteHandler.js:144-145` plugins string with paste and noneditable | As in #2. | `:151` | trivial |
| A3 | `SiteHandler.js:140-159` no `license_key`, no skin | As in #4 and #5. | `:165-166` | blocker / trivial |
| A4 | `SiteHandler.js:168-190` upload handler | As in #6. | `:178-201` | blocker for uploads |
| A5 | `Handler.js:692,701` `EditorManager.settings` | As in #7. | `tinymceParams_` (§7a) | blocker |
| A6 | `SiteHandler.js:241-257` `tinyMCEObject.settings.*` in setup | As in #8. | §7a | blocker |
| A7 | `SiteHandler.js:296` `getContent` on deactivate | As in #9. | 4045d9241e | work |
| A8 | `MultilingualInputHandler.js:176` | As in #15. | 5af8e67ab4 | work |
| A9 | `AddReviewerFormHandler.js:113-117`, `StageParticipantNotifyHandler.js:204-209`, FormHandler | API-compatible. | — | none |
| A10 | `FieldRichTextarea.vue:92-100` imports `tinymce/plugins/noneditable` and `tinymce/plugins/paste`, and no `tinymce/models/dom` | The build fails (the modules do not exist in 8). Without the model, the editor cannot load (6+ needs `models/dom`). | `import 'tinymce/tinymce'`, `'tinymce/models/dom'`, no paste or noneditable (`FieldRichTextarea.vue:88-95`, b4c4d1ca) | blocker / trivial fix |
| A11 | PHP `FieldRichTextarea.php:27` `'paste,link,noneditable'`, `FieldRichText.php:35` `'paste'`, **23 `'plugins' => '…'` in 10 files** (as 3.3, plus `submission/SubmissionGuidanceSettings.php` ×9); Vue prop `type: String` (`FieldRichTextarea.vue:147-150`) | As in #25 (tinymce-vue 3.2.8 also splits on `' '`, `Utils.js:127`). | arrays and `type: Array` (1165ce9aff, b4c4d1ca, 321fc93362) | blocker. Same recommendation as #25: normalise in Vue. |
| A12 | `FieldRichTextarea.vue:218-229` `this.settings.urlconverter_callback` / `this.convertURL` | As in #26. | §7b | blocker |
| A13 | `FieldRichTextarea.vue:230-279` no `license_key` | As in #29. | `:211`, `:44` | blocker / trivial |
| A14 | `FieldRichTextarea.vue:231` `skin_url: this.$root.tinyMCE.skinUrl` → `lib/pkp/styles/tinymce` (`PKPTemplateManager.php:1509-1512`). That folder is copied from ui-library's **5.x custom PKP skin** (`lib/ui-library/public/styles/tinymce/skin.css`, 654 `.tox` rules, Noto Sans) by `vue.config.js:40-41`. | 8 needs skins rebuilt against its own markup (migration guide), so the 5.x skin is wrong for 8's DOM (split buttons, inferred). | copy `node_modules/tinymce/skins/ui/tinymce-5/**/*.css` into `lib/pkp/styles/tinymce` (ojs `vite.config.js:38-39`, 7d3520eb73, pkp-lib#11788). On 3.4: point `vue.config.js:40` at the npm `skins/ui/tinymce-5`. | work |
| A15 | `FieldRichTextarea.vue:245-264` upload handler | As in #6. | e77417b9 | blocker for uploads |
| A16 | `FieldRichText.vue:57` `forced_root_block: ''` | Invalid in 6+, so it falls back to `p` (`8.12:tinymce.js:10116`). **Titles and other one-line fields get stored wrapped in `<p>`.** | `forced_root_block: 'div'` + a PostProcess strip (`FieldRichText.vue:73,109-116`, b4c4d1ca, then a73c5835 pkp-lib#11275). **Fragile, §7c.** | blocker (data) |
| A17 | `FieldRichText.vue:50` `delete init.url_converter_callback` | The name is misspelt, so the delete is a no-op and the field keeps the parent's callback. The misspelling is still on 3.5 (`:66`). | — | trivial (note) |
| A18 | `FieldRichText.vue:83-84` `init.setup(editor)` | Fine once the parent's setup is fixed. 3.5 dropped the parent setup. | — | none |
| A19 | `FieldPreparedContent.vue:140` `editor.settings.toolbar += ' \| pkpInsert'` | Throws in setup, so no editor. | append to the `toolbar` prop in a computed (`FieldPreparedContent.vue:91-93`, b4c4d1ca) | blocker |
| A20 | `FieldPreparedContent.vue:172-174` `textarea.$refs.editor.editor.insertContent(normalizeContent(text))` | Works. | `getEditor().insertContent` (`:167`) | none |
| A21 | `Composer.vue:547` `editor.settings.toolbar += ' \| pkpAttachFiles'` (setup at `:539-547`); `:214` `plugins="link"` | Throws, so **the email composer has no editor**. | toolbar in data, appended before init (`Composer.vue:576`), `:plugins="['link']"` (`:216`) (b4c4d1ca) | blocker |
| A22 | `FieldRichTextarea.vue:269-270` `editor.fire` | Deprecated. | unchanged | trivial |
| A23 | `FieldRichTextarea.vue:108-130` normalisation (#13933) | API-compatible. 3.5 has none (§7d). | — | trivial |
| A24 | plugin `pkpTags/plugin.js` (3.4 = 3.5: `ui.registry.addMenuButton`) | Fine on 8 (the same code runs on 7.9.3). | same | none |
| A25 | plugin `pkpWordcount/plugin.js` | Already dead on 5.10 (`editor.theme.panel`). No legacy field on 3.4 sets `wordCount` (grep of the templates). | same dead file | none (cleanup) |
| A26 | plugin `TinyMCEPlugin.php:97-104` `file_exists($localePath)` on a URL | As in #21. | `getTinyMCELocale` + langs | optional |
| A27 | Cypress `lib/pkp/cypress/support/commands.js:16,19,40-41` `win.tinymce?.editors[tinyMceId]` | `editors` is undefined in 8, so `undefined[id]` throws (the `?.` sits before `editors`, not after). **All 30 `setTinyMceContent` and 1 `getTinyMceContent` calls in OJS fail** (OMP 33 and OPS 21 TinyMCE lines). `#…_ifr` (`:29,339,374`) is still `id + '_ifr'` in 8 (`8.12:tinymce.js:39006`). | `tinymce.get(id)` (`commands.js:19,47`, 1165ce9aff) | blocker for the suite / trivial fix |

## 3. Build

- **3.3 needs no bundling.** The Vue field uses the global `tinymce` (`FieldRichTextarea.vue` imports only `@tinymce/tinymce-vue`), and the apps' `js/load.js` imports no tinymce. The Composer copy, loaded by a script tag (`TinyMCEPlugin.inc.php:68-74`), can carry 8.12 on its own, with themes, models, icons, plugins and skins in `lib/pkp/lib/vendor/tinymce/tinymce/`. The npm `tinymce` (`package.json:19`) is unused by the bundle and can stay or go.
- **If 3.3 ever had to bundle 8:** on the stable tip it cannot. The tip runs webpack 4.44.2, whose `Parser.js:27` uses `ecmaVersion: 11` with acorn 6.4.1, and 8.12 needs ES2022.
  On the dep-update branch it can. The lock has webpack 5.114.0, acorn 8.19.2 and terser 5.51.4, and webpack 5 parses with `ecmaVersion: "latest"`. I checked that 3.4's acorn 8.8.1 parses 8.12's `tinymce.js` at `latest`, and that terser 5.16.1 minifies it (500 KB, 3 s).
  Node: per the dep-update reports, the branch builds on Node 12 (CI). acorn and terser are plain JS, so Node 12 is not a limit for parsing ES2022 input (inferred). `transpileDependencies` lists only `vue2-dropzone` (`vue.config.js:50`), so any bundled 8 code ships untranspiled.
- **3.4 bundles TinyMCE** (`FieldRichTextarea.vue:92-100` → `js/build.js`). The dep-update branch's vue-cli 5 / webpack 5.114 / terser 5.51.4 handle ES2022 input (tested with the tip's 5.76.1/5.16.1 tools). The build runs on Node 16 (3.4 CI).
  The output contains ES2022 (class fields), which needs Chrome 72+, Firefox 69+ and Safari 14.1+ for static fields (inferred). That is within 8's own support. vue-cli 5's legacy pass does not transpile node_modules/tinymce (`transpileDependencies: ['vue2-dropzone']`, `vue.config.js:61`), and the module bundle is the one that ships (dep-update report).
  Not built here; a real `npm run build` with 8.12 on Node 16 is still owed.

## 4. Languages, skins, license key

- **Languages.** 3.3 and 3.4 ship none: `plugins/generic/tinymce/langs/` holds only a `.gitignore`. Their lookup never matches (`file_exists` on a URL), so editors are English on both.
  3.5 added 66 TinyMCE 7 packs to the plugin repo (`36931b7`, pkp-lib#10924) and a filesystem lookup with fallbacks (`TinyMCEPlugin.php` `getTinyMCELocale`).
  Pack format: 4, 5, 7 and 8 all use `tinymce.addI18n(code, {...})`. The string keys changed with the UI rewrite, so 4.x/5.x packs would leave most of the UI in English, and 7's packs on 8 would miss only new strings (inferred).
  8 accepts both `en_GB.js` and `en-GB.js`; underscores are deprecated and go in 9 (migration guide). 3.5's mapping returns underscores (`pt_PT`, `zh_CN`).
  For a port: take 8's packs, and fix the lookup (port 3.5's `getTinyMCELocale`). Both are optional for "no regression", since English is today's behaviour.
- **Skins.** 3.3 uses `lightgray` (4.x, vendor `skins/lightgray`). 3.4's legacy fields use `oxide` from the vendor folder, and its Vue fields use PKP's 5.x custom skin (A14). 8.12 ships `oxide`, `oxide-dark`, `tinymce-5` and `tinymce-5-dark`.
  3.5 uses `skin: 'tinymce-5'` for the legacy fields (`SiteHandler.js:165`) and copies `tinymce-5` CSS for the Vue fields (A14).
- **License key.** It is mandatory in 8: without it the editor is disabled (§0). Every init path needs `license_key: 'gpl'`:
  - SiteHandler defaults;
  - the Vue `compiledInit` (both tinymce-vue versions pass `init` through unchanged; they inject only `readonly`, `selector`, `plugins`, `toolbar`, `inline`, `setup`);
  - any plugin that calls `tinymce.init` itself.

  `$.pkp.plugins.generic.tinymceplugin.tinymceParams` overrides are merged after the defaults (`SiteHandler.js:196`), so a third-party override cannot drop the key unless it sets one (inferred).

## 5. The Vue wrappers

**Verdict: both are usable with 8, with three caveats.** I read every call they make into tinymce, in `node_modules/@tinymce/tinymce-vue/lib/es2015/…` on 3.3 (1.1.2) and `lib/es2015/main/ts/…` on 3.4 (3.2.8).

| Call | 1.1.2 (3.3) | 3.2.8 (3.4) | In 7.9.3 / 8.12 |
|---|---|---|---|
| `window.tinymce` global | `TinyMCE.js` | `TinyMCE.js` | yes (8.12 `exportToWindowGlobal`) |
| `tinymce.init({...init, readonly, selector, plugins, toolbar, inline, setup})` | `Editor.js:36,46` | `Editor.js:35,46` | yes. `readonly` is a registered boolean (`8.12:10420`). **`plugins` is merged with `split(' ')`** (`Utils.js:128` / `:127`), so comma strings break (#25). |
| `editor.on('init')`, `editor.on(<event>)` for `on*` listeners | `Editor.js:38`, `Utils.js:83` | `Editor.js:37`, `Utils.js:83` | yes. The event-name list holds stale names (e.g. `BeforeRenderUI`), which are only never fired. |
| `editor.setContent(value)` at init and on value watch | `Utils.js:94,106` | `Utils.js:98,102` | yes |
| `editor.getContent()` / `getContent({format})` | `Utils.js:99` | `Utils.js:92,101` (format `undefined` when no `outputFormat`) | yes |
| model events | `'change keyup undo redo'` (`Utils.js:98`) | `'change input undo redo'` (`Utils.js:91`) | yes. In 6+, `change` fires later (on blur or undo levels), so 1.1.2 may lag behind toolbar actions until keyup or blur. 3.3's field commits on blur anyway (`FieldRichTextarea.vue:343-362`). Inferred; verify. |
| `editor.setMode(...)` in the `disabled` watcher | `Editor.js:56` | `Editor.js:57` | **gone in 6+.** It runs only when a `disabled` prop changes, and no PKP template binds `disabled` on `<editor>` (FieldRichTextarea template 3.3 `:46-56`, 3.4 `:45-54`; Composer uses `field-prepared-content`). Latent. |
| `tinymce.remove(editor)` in `beforeDestroy` (3.2.8: also `deactivated`, with `getContent` into a cache) | `Editor.js:74` | `Editor.js:76,82-83` | yes |
| cloud fallback when no global (`cloud.tinymce.com` / `cdn.tiny.cloud` channel 5) | `Editor.js:68` | `Editor.js:69` | dead path (the global is always present) |

Peer dependencies: 1.1.2 `vue ^2.5.17`, 3.2.8 `vue ^2.4.3`, so Vue 2.7.16 from the dep update is fine. 3.2.8 is the last Vue 2 line; 4+ is Vue 3.
Caveats:
1. Pass plugins as an array or a space-separated string.
2. Put `license_key` in `init`. There is no `license-key` prop before tinymce-vue 5 or 6.
3. Never bind `disabled` on `<editor>`; use `init.readonly` or `editor.mode.set` yourself.

## 6. Third-party plugins (bounded; a subagent's gh search, about 20 calls)

GitHub code search sees only default branches, mostly 3.5 or main, so the 3.3/3.4 branches were opened only for pkp/textEditorExtras and pkp/tinymce.
- I read `pkp/plugin-gallery` `plugins.xml` (main): 102 plugins, 86 GitHub repos with a 3.3.0.x or 3.4.0.x release. None calls a TinyMCE JS API on its default branch. Queries: `tinyMCE`, `tinymce.`, `addButton`, `mce-`, `editor.settings`, `getParam`, `activeEditor`, `tinyMCE.get`, `ui.registry`, `pkpTags`, and `tinymce`/`mce` per gallery repo.
- **pkp/textEditorExtras** (gallery, 3.3 and 3.4) changes TinyMCE options from PHP on `Form::config::before`. I verified `TextEditorExtrasPlugin.php:152,156,161` on stable-3_4_0: `$field->plugins .= ',' . $addition;` (code, image, table) plus table toolbar button names, all of which exist in 8.
  It needs **string** `plugins`: if core turns `$plugins` into arrays (3.5's way), PHP 8 produces `"Array,code"` and a warning. That is why #25/A11 recommend normalising in Vue.
- Templates using `rich=true` (customBlockManager, quickSubmit, staticPages, browseBySection) call no API. They depend only on SiteHandler/Handler being ported.
- `staticPages` (bundled) only reuses `plugins.generic.tinymce.variables.*` keys and `isTinyMCEInstalled()` (`StaticPagesPlugin.inc.php:39-42`). No change needed.
- Outside the gallery: `cboulanger/ojs-dossier-manager` reads `SiteHandler.prototype.tinymceParams_` (a 3.5-era internal). Lepidus plugins and pkp themes drive TinyMCE in their own Cypress tests only.
- Count: **0 gallery plugins with a breaking JS API call; 1 config-only plugin at risk only from an array change.** Not covered: the 3.3/3.4 branches of the other 85 gallery repos.

## 7. 3.5's port: what should not be copied as is

### 7a. `triggerSetup` writes into the shared `SiteHandler.prototype.tinymceParams_`

Code: 3.5 `SiteHandler.js:254,258-259,263,269`, from 1165ce9aff.
- **It does not affect the editor being set up.** All legacy editors come from `Handler.js:713` `EditorManager.createEditor(id, settings)`, where `settings` is the shared object (`:704`). SiteHandler's own `tinyMCE.init(tinymceParams)` (`:221`) has no selector or target, so it creates nothing (`7.9.3:tinymce.js:38004-38026` `findTargets` returns `[]`).
  The `Editor` constructor copies the options (`normalizeOptions` → `merge$1` shallow copy + `processPlugins` new array, `7.9.3:35052-35075`) at `:37068`, **before** it calls `setup` at `:37121`. 8.12 has the same order (`:41965` before `:42033`). Later reads use `editor.options`: `readonly` at init (`7.9.3:34451`; `8.12:38922`), plugins in `loadPlugins` (`7.9.3:34815-34830`).
  So the current editor never gets `readonly`, `pkpwordcount`, `statusbar`, `directionality` or its rows-based `height`.
- **It leaks into every editor created afterwards on the page.** The object lives on the prototype for the page's lifetime, nothing resets it, and AJAX-loaded forms (modals, tabs) reuse it. Effects (inferred from the code, not driven):
  - A readonly field makes every later legacy editor readonly. On 3.5 `reviewer/review/step3.tpl:49,52` with a closed review, `comments` stays editable and `commentsPrivate` is readonly only through the leak.
  - Each editor takes the previous field's height. The first takes TinyMCE's default 400 px (6+ default) instead of rows×20.
  - A `dir` attribute carries over to the next editor.
  - `plugins.push('pkpwordcount')` keeps growing the shared array. That is harmless, since the plugin is dead on 5+.
- **Port instead:** set the options per editor. Either compute them in `Handler.initializeTinyMCE` before `createEditor`, e.g. `$.extend({}, tinymceParams_, {readonly: …, height: …, directionality: …})` with a copied plugins array. Or call `tinyMCEObject.options.set('readonly', true)` etc. in `setup`.
  The second works because `setup` runs before render and init read those options (inferred from 7.9.3 and 8.12 code; `options.set` warns only for unregistered names, `7.9.3:36359-36361`). Both need a live check.

### 7b. The dropped `urlconverter_callback` fallback

3.4 (`FieldRichTextarea.vue:218-229`) handed any non-`{$var}` URL to TinyMCE's default `convertURL`. With `convert_urls: true`, `relative_urls: false` and `remove_script_host: false`, that turns relative http(s) URLs into absolute ones against the page's document base URL (`7.9.3:tinymce.js` `convertURL`; 8.12 `:42559-42581`, which adds a `keepsOrigin` check).
3.5's callback (`FieldRichTextarea.vue:199-206`, b4c4d1ca) returns every URL unchanged. So relative links and images typed or pasted into Vue rich fields are stored relative.
They then break wherever the HTML is shown at another path, notably in emails, which need absolute URLs (inferred; not driven). Uploads are not affected, because the upload API returns an absolute URL (inferred).
**Port instead:**

```
this.options.unset('urlconverter_callback'); url = this.convertURL(url, name, elm); this.options.set('urlconverter_callback', urlConverterCallback);
```

`options.unset` exists in 8.12 (`:41122`). Alternatively, call `this.documentBaseURI.toAbsolute(url, false)` for http, https and protocol-less URLs. Either reproduces 3.4.
FieldRichText also uses the callback, because its `delete init.url_converter_callback` is misspelt (A17).

### 7c. FieldRichText `PostProcess` `replace(/<\/?div>/g, '')`

`FieldRichText.vue:109-116` (a73c5835, pkp-lib#11275). It replaced b4c4d1ca's `/^<div>(.*)<\/div>$/`, which failed on multi-block content because `.` does not match the `\n` the serializer puts between blocks.
It works because `valid_elements` defaults to `b,i,u,sup,sub` (`:51-55`), so no other `div` and no div attributes survive. Fragile points:
- It is string surgery on every serialization.
- Multi-block content (a multi-line paste; Enter is blocked, paste is not) becomes `a\nb`: one title with an embedded newline instead of a rejected or space-joined value (inferred).
- A plugin that widens the valid elements (pkp-lib#12134 lets plugins change the format toolbar) or leaves a `<div attr>` would get its closing tags stripped and unbalanced markup.

**Port instead:** keep `forced_root_block: 'div'`, and in PostProcess (only when `e.format !== 'text'`) parse the content, unwrap only the top-level blocks and join them with a space.

### 7d. Other differences worth knowing (not judged)

- 3.5 sets `contextmenu: false` (7b5febc414, ui-library 1d31f1a0), `menubar: false` and `skin: 'tinymce-5'`. Copy all three.
- 3.5 FieldRichTextarea dropped its BeforeSetContent setup and `normalizeIncomingContent` altogether.
- **Security-shaped, routed unverified:**
  - 3.5 sets `sandbox_iframes: false` (`SiteHandler.js:168`, `FieldRichTextarea.vue:212`), opting out of the 7+/8 default. A port that copies 3.5 carries that choice.
  - The `data-mce-`/`mce:protected`/`srcdoc` normalisation that pkp-lib#13933 added on 3.3/3.4 (`SiteHandler.js:318-331`; 3.4 `FieldRichTextarea.vue:108-130`) is absent on 3.5/main (3.5's #13933 commit `3e755e97d9` took only the GetContent DOMParser part). Whether 8 still needs it is a question for the sec-report agent.

  Neither was investigated.

## Not done

- No build, run or browser drive with 8.12; every runtime effect above marked "inferred" is open.
- The 3.3/3.4 branches of 85 gallery repos (§6).
- The other legacy entry points that create editors outside `Handler.initializeTinyMCE` (none found in lib/pkp/js, but app templates with inline `tinymce.init` were not exhaustively searched).
