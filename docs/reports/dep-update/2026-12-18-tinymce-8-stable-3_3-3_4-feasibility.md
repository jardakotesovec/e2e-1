# TinyMCE 8 on 3.3 and 3.4: feasibility, and whether the output stays the same (2026-12-18)

A research run, asked for in the thread: could `stable-3_3_0` and
`stable-3_4_0` ship TinyMCE 8 (8.12.0) instead of the 4.9.11 and 5.10.x
they run, without regressions, and would the HTML the fields store stay
the same? It builds on pkp/pkp-lib#14066 (the 3.3 and 3.4 dependency
updates, about to be merged): the editor files on those branches are the
same as on the stable tips, and only the package versions move (3.4's
npm `tinymce` becomes 5.10.9, and 3.3 moves to vue-cli 5 / webpack 5).
Nothing was proposed or pushed.

Whether TinyMCE 8 makes the branch's own security workarounds
unnecessary is a security judgment, so it is not made here. It belongs
to the `sec-report` agent, and the material for it is in the private repo
(`../pkp-e2e-sec`, the assessment of 2026-12-18).

## The short answer

**Feasible, and the stored output can be kept the same.** The harness
below ran 434 stored values and 21 user actions through each field's
configuration on the old editor and on 8.12.0:

- **Content already in the database** (loaded and saved again without an
  edit) comes out byte-identical on 8 for 431 of the 434 values in the
  legacy fields. In the Vue fields, 432 have the same DOM (8 writes
  `<br>` where 4.x/5.x wrote `<br />`), and with `element_format: 'xhtml'`
  those 432 are byte-identical too. The maintainer's ruling: the `<br>`
  difference is no problem, so the port can keep 8's default. The title
  field matches on all 434.
- **The maintainer's ruling (2026-12-21):** the `<br>` change and the
  empty paragraph from `<p><p>` typos are accepted (the translations get
  fixed in a separate commit). Everything else keeps the behaviour 3.3
  and 3.4 have today, the Vue field's link conversion included.
- **8, not 7 (the maintainer's ruling, 2026-12-22).** 7 would ask for
  slightly older browsers, but it does not run in Cypress 5.6's Electron
  85 either: 6.8.6, 7.9.3 and 8.12.0 all fail there on complex `:not()`
  selectors (Chrome 88, Firefox 84, Safari 9). 8 adds
  `crypto.randomUUID()` in a secure context (Chrome 92, Firefox 95, Safari
  15.4), called while the script loads, so a polyfill would have to come
  before it; none is added. 7.9.3 is the last free 7: the fix of
  GHSA-mf2p-h6hf-fcwm (7.9.4) is commercial-only, and 7's support ended in
  November 2026.
- **The real pages on 3.4 (2026-12-21):** a port walked before and after,
  with screenshots, in
  [2026-12-21-tinymce-8-3_4-real-pages.md](2026-12-21-tinymce-8-3_4-real-pages.md).
- **Typing** (paragraphs, line breaks, bold and italic, superscript,
  links, `{$variable}` chips, lists, spaces) stores the same HTML, apart
  from two places where 8 is better and 4.x was buggy.
- **Pasting** is where 8 differs: its open-source core no longer cleans
  Word or Google Docs markup. 3.5 and main already have this difference
  today. Running TinyMCE 5.10.9's own Word filter as a paste hook on 8
  gives back byte-identical Word pastes in all three field types.
- **3.5's port is not a template to copy as is.** Two of its changes alter
  behaviour on 3.5 and main today (confirmed live, section 4).

The port is real work, not a version bump. On both lines every editor
fails until the blocker edits land. It is about 3.5's pkp-lib#9366 port,
plus the paste filter and the fixes below. 3.3 also needs its Vue field
(TinyMCE 4's `panelbutton`, the `.mce-` CSS) and the `modern` theme
reworked, so 3.3's users would see the editor's look change.

## What was measured

The harness is `shared/playwright/checks/sync/tinymce8-feasibility/`. It
loads each TinyMCE copy in headless Chromium, with each field's options
copied from the line's code, at a back-office page address.

- **Configurations:**
  - Legacy jQuery fields (`SiteHandler.js`): 3.3 runs 4.9.11 with the
    `modern` theme and the tag replacement on `SaveContent`. 3.4 runs
    5.10.9 with the tag replacement on `GetContent`. Each ran with and
    without the `{$variable}` map.
  - The Vue `FieldRichTextarea`: inline, both plugin sets, and the
    `urlconverter_callback`.
  - 3.4's one-line `FieldRichText`.
  - Each against 8.12.0 with 3.5's port of the same options (and 3.5's
    7.9.3 as a reference). The pkp-lib#13933 content normalization is kept
    on 3.3, 3.4 and the 8 port, and dropped on 3.5, as each line has it.
- **Corpus:**
  - 138 written cases: whitespace, entities, inline and block markup,
    lists, links (absolute, relative, `{$var}`, `javascript:`), images,
    frames, `object`/`embed`, tables, broken markup, Word markup
    already saved, variables and stored `pkpTag` spans.
  - Every distinct HTML shape stored in the 3.3 and 3.4 test datasets of
    OJS, OMP and OPS: 296 values, mostly email templates.
- **Actions:**
  - Typed with the keyboard: text, Enter, Enter twice, Shift+Enter,
    Ctrl+B, Ctrl+I, superscript, a link (absolute, relative and
    `{$var}`), a list, repeated spaces, select-all and delete, and a
    variable chip insert.
  - Pasted through a clipboard event: a Word document, a Google Docs
    selection, a web page fragment, plain text, a URL, and HTML into
    text.
- **Not covered:** Firefox and WebKit (not installed on this machine);
  the real app pages, built bundle, toolbar, dialogs and image upload
  (section 6).

## 1. Stored content, loaded and saved again

| Field | Old | Same bytes on 8 | Same DOM | Different |
|---|---|---|---|---|
| legacy, 3.3 | 4.9.11 | 431 | 0 | 3 |
| legacy, 3.4 | 5.10.9 | 431 | 0 | 3 |
| Vue field, 3.3 and 3.4 | 4.9.11 / 5.10.9 | 193 (432 with `element_format: 'xhtml'`) | 239 (0) | 2 |
| title, 3.4 | 5.10.9 | 434 | 0 | 0 |

This is the stored value (the old editor's output) loaded into 8 and
saved. The three differences:

- `allowfullscreen=""` becomes `allowfullscreen="allowfullscreen"`: the
  same attribute.
- A stray space in an `href` is trimmed.
- `<object>`/`<embed>` becomes an `<iframe>`. This is 8's
  `convert_unsafe_embeds` default; `convert_unsafe_embeds: false` keeps
  them. Whether to keep that default is part of the security read.

The raw corpus, fed straight into both editors (what a new save stores),
differs in 11 to 13 of the 434:

- **Broken markup from the parser**, such as `<p>a<p><p>b`: 4.x/5.x drop
  the empty paragraph and 8 keeps `<p>&nbsp;</p>`. This reaches real
  data. 49 OJS, 40 OMP and 32 OPS translation files of 3.4's
  `emails.po` (and 84 files on 3.5/main) have `<p><p>` typos, so an
  edited and saved email template would gain an empty line. 3.5 and main
  already behave this way. It can be fixed in the translations.
- `<strike>` is stored as `<s>` (4.x/5.x stored a `span` with
  `text-decoration`).
- A link around a block (`<a><p>…</p></a>`): 4.x/5.x dropped the link,
  and 8 keeps it.
- `<![CDATA[…]]>` becomes a comment (4.x dropped it).

The `{$variable}` chips of the legacy email fields go in and come back
out the same on 8, with and without the variable map.

## 2. Typing

All 15 typed actions store the same HTML in every field, except:

- **Bold after a space:** 4.x/5.x stored `x&nbsp;<strong>`, and 8 stores
  `x <strong>`.
- **A variable chip inserted in the 3.3/3.4 Vue field:** 4.x/5.x put the
  text typed next to the chip inside the chip's span. 8 does not.
- A scripted list in the inline field came out broken on 4.x/5.x and
  right on 8. This may be the harness's own focus handling and is not
  claimed.

## 3. Pasting

| Paste | 3.3 / 3.4 today | 8, as 3.5 configures it | 8 with 5.10.9's Word filter as a paste hook |
|---|---|---|---|
| Word | cleaned: `MsoNormal`, `mso-` styles, `o:p` and conditional comments removed, fake bullets turned into `<ul>` | kept: classes, `mso-` styles, `<!-- [if !supportLists]-->` comments and the "·" bullets as paragraphs; in the title field the comments are stored in the title | **identical** to 3.3/3.4 in the legacy, Vue and title fields |
| Google Docs | bold and italic kept as `<strong>`/`<em>` | bold and italic lost; `dir="ltr"` and `role="presentation"` kept; a whole title pasted as bold | bold and italic kept; one leftover `span style="font-weight: 400"` fewer than today |
| Web page | classes kept, styles removed | same, plus a trailing `<p>&nbsp;</p>` after a pasted block | same |
| Plain text | tab collapsed (3.3), `&nbsp;` padding (3.4) | as 3.4 | as 3.4 |

The Word filter is in 5.10.9's open-source paste plugin
(`plugins/paste/plugin.js:562-872`, LGPL-2.1). It uses only
`tinymce.html.DomParser`, `Serializer`, `Schema`, `Node` and
`util.Tools`, which 8 still exports. In the prototype it runs unchanged
from a `PastePreProcess` handler (`make-wordfilter.py` builds it). A
port would make it a PKP editor plugin used by both setups, with the
default `paste_word_valid_elements` it hardcodes. 3.5 and main have the
Word and Google Docs difference today; the same plugin would fix it
there.

Pasting a block also leaves a trailing `<p>&nbsp;</p>` on 8. A
`GetContent` trim of trailing empty paragraphs would remove it, if
wanted.

## 4. What not to copy from 3.5 (both confirmed live on 7.9.3 and 8.12.0)

- **Legacy field options in setup.** 3.5's `SiteHandler.js:254-269`
  writes `readonly`, `pkpwordcount`, `statusbar`, `directionality` and
  `height` into the shared `SiteHandler.prototype.tinymceParams_`. Since
  TinyMCE 6 the editor copies its options before `setup` runs, so none of
  this reaches the editor being set up. It does reach the editors created
  after it (`Handler.js:713` passes the same object). With three
  textareas (readonly, rtl, 3 rows; 12 rows; none):
  - the readonly one is **editable** and 400 px high, the default;
  - its `rtl` lands on the second and third editors;
  - each editor gets the previous one's height.

  This is a defect on 3.5 and main today, filed as
  [pkp-e2e#1261](https://github.com/pkp/e2e/issues/1261)
  ([docs/issues/2026-12-18-pkp-lib-10773.md](../../issues/2026-12-18-pkp-lib-10773.md)),
  with a fix tried on `main`. The port should build these per editor,
  as that fix does.
- **Link conversion in the Vue field.** 3.5 dropped the default
  conversion from the `urlconverter_callback`, so relative links typed
  into Vue fields are now stored as typed. 3.3/3.4 make them absolute (a
  root-relative `/public/…` gets the host). For the same output on 3.3
  and 3.4, keep the conversion: `options.unset('urlconverter_callback')`,
  `convertURL`, then `options.set` back (the harness's `urlConvKeep`;
  with it the six URL cases match).

  The conversion was intended. pkp-lib#4890 (ui-library `0d4e01fc`,
  2019) set `relative_urls: false`, `remove_script_host: false` and
  `convert_urls: true` with the image upload support, to store absolute
  URLs with the host. ui-library `da9b36a0` (2020) added the callback to
  keep `{$variables}`, and pkp-lib#6761 (`f56988fa`, 2021) passed every
  other URL to the default conversion. No `document_base_url` is set, so
  the page's address supplies the scheme and host. That is right for
  root-relative paths and uploads; a page-relative path resolves against
  the back-office page. It applies on every route a link takes into the
  field: the link dialog, a paste, and stored content opened and saved.
  3.5's ui-library `b4c4d1ca` (pkp-lib#9366) removed the lines that used
  the removed `this.settings` and gave no reason. Whether main and 3.5
  should get the conversion back is the team's call.
- **The title's `<div>` strip.** `replace(/<\/?div>/g, '')` gave the
  same output as 3.4 on all 434 values and all actions, because
  `valid_elements` blocks `div` in that field. It is safe as configured,
  but fragile if a plugin widens the field's valid elements. Unwrapping
  only the root block would be safer.
- **License key.** 8 disables an editor that has no
  `license_key: 'gpl'` ("The editor is disabled…"); 7.9.3 only warns.
  Every init has to carry it, including the ones plugins make.

## 5. The port work

The full checklist, with file:line on each line, 3.5's commit for each
item, and the wrappers, build, languages and tests, is in
`2026-12-18-tinymce-8-port-inventory.md`. The main points:

- **Both lines:**
  - Composer `tinymce/tinymce` and (on 3.4) npm `tinymce` both become
    8.12.0. On 3.4 they must match, because the bundled core loads its
    plugins and skins from the Composer copy's folder.
  - `license_key: 'gpl'`; `paste` and `noneditable` leave the plugin
    lists (they are core since 6); `models/dom` is imported.
  - Upload handlers return Promises.
  - `editor.settings`, `EditorManager.settings`, `tinymce.editors` and
    `editor.fire` are replaced.
  - The pkpTags plugin moves to `ui.registry` (3.4 already has it).
  - The Cypress helpers (3.3's `@foreachbe/cypress-tinymce`, 3.4's
    `setTinyMceContent`) are updated as 3.5 did.
- **The PHP plugin strings** (`'paste,link,lists'` in about 20 forms per
  line): normalising them in the Vue field (split, drop `paste` and
  `noneditable`) is better than 3.5's switch to arrays. pkp/textEditorExtras
  appends to the string on 3.4.
- **Wrappers:** tinymce-vue 1.1.2 (3.3) and 3.2.8 (3.4, the last Vue 2
  line) both work with 8 by their code. Plugins must be passed as an
  array or a space-separated string, the license key goes in `init`, and
  `disabled` must not be bound (its watcher calls the removed `setMode`;
  no PKP template binds it).
- **Build:**
  - 8.12.0 ships ES2022. Webpack 5 parses it, both 3.4's and the
    toolchain #14066 moves 3.3 to; 3.3's old webpack 4 could not.
  - 3.3 needs no bundling: the Composer script tag carries it and its Vue
    field uses the global `tinymce`.
- **3.3 only:**
  - The `modern` theme becomes `silver` (use the `tinymce-5` skin, as
    3.5 does).
  - The Vue field's prepared-content `panelbutton` (TinyMCE 4 only) is
    rebuilt as a menu button.
  - Its `.mce-` CSS is rewritten.
  - The legacy `pkpWordcount` plugin does nothing on 5+, so 3.3's legacy
    word counter goes (3.4 already lost it).
- **Languages:** 3.3 and 3.4 ship no TinyMCE language packs (English
  only today), so nothing regresses. 3.5's 66 packs could come later.
- **Licence:** 4.9 and 5.10 are LGPL-2.1, and 8 is GPLv2-or-later.
  That combines with the apps' GPLv3, as on 3.5.
- **Third-party plugins:** of the 86 gallery repositories with 3.3/3.4
  releases, none calls a TinyMCE JavaScript API on its default branch.
  Their stable branches were not searched.

## 6. What is not proven yet

- The real pages on a built bundle: toolbar and dialogs (link, image,
  source code), the dialog inside modals (3.5's pkp-lib#11693 and
  #11788), image upload, placeholders, multilingual fields, the email
  composer, readonly review forms.
- Firefox and WebKit. The serializer is TinyMCE's own, so engine
  differences should be small, but this was not run.
- The apps' Cypress suites on the port, and this repo's suites. The 3.3
  and 3.4 apps' own CI is the check there.

The next step would be a prototype branch per line on top of #14066, the
harness run against the built pages, and the apps' CI. The security
read (which workarounds 8 makes unnecessary, and what `sandbox_iframes`,
`convert_unsafe_embeds`, keeping the #13933 normalization and a paste
hook ahead of 8's own filter mean) goes to the `sec-report` agent.

## Reproducing

```
npm pack tinymce@5.10.9 tinymce@7.9.3 tinymce@8.12.0   # each unpacked to $TMCE_PKGS/t<version>/package
export TMCE_PKGS=… TMCE_WORK=…   # defaults /tmp/tmce8/pkgs, /tmp/tmce8
H=shared/playwright/checks/sync/tinymce8-feasibility
(cd checkouts/datasets && python3 -I ../../$H/extract.py {ojs,omp,ops}/stable-3_{3,4}_0/pgsql/database.sql)
python3 -I $H/make-wordfilter.py $TMCE_PKGS/t5.10.9/package > $TMCE_WORK/wordfilter.js
node $H/run.js $TMCE_WORK/out.json legacy33 legacy-t8 vue34 vue-t8x title34 title-t8
node $H/compare.js $TMCE_WORK/out.json legacy33 legacy-t8 vue34 vue-t8x title34 title-t8
node $H/edits.js $TMCE_WORK/edits.json legacy33 legacy-t8 legacy-t8w vue34 vue-t8w title34 title-t8w
node $H/leak.js
```

4.9.11 comes from the 3.3 checkout's Composer copy. The configuration
names are in `configs.js`.
