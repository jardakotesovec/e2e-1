# TinyMCE 8 on 3.4: the real pages, before and after (2026-12-21)

Asked in the thread after the feasibility read
([2026-12-18-tinymce-8-stable-3_3-3_4-feasibility.md](2026-12-18-tinymce-8-stable-3_3-3_4-feasibility.md)):
port TinyMCE 8.12.0 onto `stable-3_4_0`, walk the real pages before and after,
with screenshots of each feature, covering both the Vue fields and the legacy
(jQuery) editors. The maintainer's rule for the port: follow what `main`/3.5
did, except where 3.5 lost behaviour, which keeps 3.4's. 3.3 comes next.
Nothing was pushed to pkp's repositories.

## The short answer

- **The stored HTML stays the same.** Of the 12 features walked (5 Vue, 7
  legacy), every saved and edited value is byte-identical to 3.4 today,
  except for the two improvements the harness predicted:
  - no `&nbsp;` before a word typed bold or italic (`with&nbsp;<strong>` → `with <strong>`), in both editor kinds;
  - one leftover `<span style="font-weight: 400;">` fewer in a Google Docs paste.

  Word pastes, links (the Vue field's absolute conversion included),
  `{$variable}` links and Insert Content, lists, titles with italics and a
  pasted second paragraph, the issue description, the custom block and the
  reviewer's comments all match.
- **The live walk found two faults in the first port, both fixed and walked
  again:**
  1. **The caret jumped to the start of a Vue field** when typing right
     after Ctrl+B or Ctrl+I ("ab ", Ctrl+B, "c" leaves the caret at the
     start, the next letter lands there). tinymce-vue emits the value on
     `input` while TinyMCE 7/8 still holds a transient no-break space;
     TinyMCE swaps it for a space a moment later, the wrapper's value watcher
     sees a difference and calls `setContent`, which resets the caret.
     **The same fault is on 3.5 (TinyMCE 7.9.3) and on `main` (8.12.0) today**
     (walked on both, OJS dataset fleets, Settings › Journal › Masthead).
     The port's fix: `model-events="change keyup undo redo"` on the field's
     `<editor>` (3.3's tinymce-vue 1.x used `keyup` too). Not yet filed.
  2. **A title with a pasted second paragraph kept its `<div>`** and the
     publication save answered 400: the paste leaves the text outside the
     root block, and the port's unwrap gave up on that shape. The unwrap now
     keeps top-level text and joins the parts as 5.10 stored them.
- **What looks different:**
  - The editors use TinyMCE 8's `tinymce-5` skin instead of PKP's custom 5.x
    skin. Dialogs (link, image, source code) use larger type, and the Vue
    fields are 30 to 70 px taller (the one-line title is not), from the
    status bar.
  - **Legacy fullscreen's menu bar** (File, Edit, View, Insert, Format,
    Tools; pkp-lib#505, 2015: the basic toolbar, more tools in
    fullscreen): the first port copied 3.5's `menubar: false` and lost it.
    Kept now (the maintainer's ruling, 2026-12-21): no `menubar: false`,
    3.4's show/hide code shows it in fullscreen only, and `promotion:
    false` keeps TinyMCE 8's "Get all features" link out of that row,
    which otherwise stays visible outside fullscreen. Walked again
    (`06`, `08`): as on 3.4.
  - The title field's formatting button ("A") shows while the field is not
    focused; 3.4 hides it until focus (`04a-title-field`).
  - After a link is made through the dialog, 5.10 leaves the link text
    selected and 8 does not.
- **Unchanged:** the read-only comments of a completed review (both boxes
  read-only on 3.4 and on the port: the per-editor options keep 3.4's
  behaviour, where 3.5's shared object does not, pkp/e2e#1261), right-to-left
  is not walked here (the dataset has no RTL locale), and no console error
  came from the editors on either side (the one 500 is the plugin gallery's
  known test-install failure).

## What was walked

The 3.4 OJS dataset fleet (pkp/datasets `96f81ba6`), freshly loaded before
each pass, on `stable-3_4_0` OJS `56a16de500` (lib/pkp `c0bff44f51`) with
pkp-lib#14066's 3.4 dependency update applied (TinyMCE 5.10.9) as "before",
and that plus the port (TinyMCE 8.12.0 in npm and in the Composer copy) as
"after". Chromium for all 12 steps, Firefox 153 for steps 01, 04, 05, 06
and 10; WebKit needs system libraries the VM lacks.

| Step | Editor | What it does |
|---|---|---|
| 01 Masthead | Vue `FieldRichTextarea` | type paragraphs, bold, italic, a list; three links through the link dialog (page-relative, root-relative, absolute); image and source dialogs; Word paste into Editorial Team, Google Docs paste into the summary; save, reload, the French tab, the reader's About and Editorial Team pages |
| 02 Email template | Vue `FieldPreparedContent` | Manage Emails › Submission Confirmation: Insert Content (`{$authors}`), a `{$authorSubmissionUrl}` link, save |
| 03 Announcement | Vue, in a modal | type, bold, a root link, save, the reader's announcements page |
| 04 Title and abstract | Vue `FieldRichText` (one line) and `FieldRichTextarea` | italic in the title, a two-paragraph paste into the title, Word paste into the abstract, save |
| 05 Decision letter | Vue Composer | Accept Submission's letter: type, bold, a page-relative link, Attach Files |
| 06 Section | legacy, multilingual, modal | type, bold, a page-relative link (legacy fields keep it as typed), source dialog, save |
| 07 Issue | legacy, modal | Word paste into the description, save |
| 08 Custom block | legacy | type, a link, image dialog, fullscreen, save |
| 09 Profile bio | legacy, multilingual | type, italic, save |
| 10 Reviewer comments | legacy | an open review (submission 12) typed into; a completed one (submission 7) read-only |
| 11 Discussion | legacy, modal | type, bold |
| 12 Notify | legacy, modal | the Notify window's message |

## The port

`shared/playwright/checks/sync/tinymce8-real/port-3_4/port-src.diff` (15
source files from the OJS app root, against 3.4 with pkp-lib#14066's update)
and `PORT-NOTES.md` beside it, which walks the inventory rows. In short:

- As 3.5: `license_key: 'gpl'`, skin `tinymce-5` (`menubar: false` in the
  Vue field only, as 3.4 had it), `sandbox_iframes: false`, `convert_unsafe_embeds` left at 8's default, no
  `paste`/`noneditable` plugins, `models/dom`, Promise upload handlers, the
  deactivate and multilingual guards, toolbar buttons added before init,
  `tinymce.get(id)` in the Cypress commands.
- Kept from 3.4: the Vue field's link conversion, per-editor legacy options
  (not 3.5's shared object), the PHP plugin
  strings (normalised in the Vue field, so textEditorExtras' `.=` works), and
  Word/Google Docs paste cleanup through 5.10.9's Word filter as a PKP
  editor plugin (`pkpPasteFromWord`, LGPL-2.1 header kept).
- Table column widths stay on the cells: `table_use_colgroups: false` in the
  Vue field and the legacy defaults (the maintainer's ruling, 2026-12-21).
  No PKP code or plugin ever set a table option; TinyMCE 6 changed the
  default from `false` (5.10.9 `plugins/table/plugin.js:5178`) to `true`
  (7.9.3 and 8.12.0 `models/dom/model.js`), and 3.5 and main took it unasked.
  4.9 on 3.3 writes per-cell widths too.
- The legacy toolbar carry-over is not kept (the maintainer's ruling,
  2026-12-21). On 3.3 and 3.4 an AJAX form loaded after a form whose last
  editor is `rich="extended"` stores the extended toolbar as its default
  (`Handler.js` `settings.defaultToolbar = settings.toolbar`), so its plain
  editors show lists and superscript/subscript. Main removed this on purpose
  (pkp-lib#12937, `7ed17a6074`); the port's per-editor options do the same.
  Seen on 3.4 only in quickSubmit's contributor modal (no 3.4 core template
  is extended); on 3.3 the submission abstract is extended, so the
  contributor modal's Bio, Competing Interests and Mailing Address there
  lose those buttons too (inferred, not walked).
- pkp-lib#13933's `BeforeSetContent` normalisation removed in both editor
  kinds, as 3.5 and main carry none (the maintainer's ruling, 2026-12-21; a
  security check of the port follows). Its `GetContent` part stays, as on
  3.5 and main.
- The two fixes above. OMP and OPS need the same diff plus their own
  `js/pkp.min.js`; not walked.

The lockfiles and `js/pkp.min.js` are regenerated (`npm install`, the app's
minify step); the vendor copy in `lib/pkp/lib/vendor/tinymce/tinymce` has to
be the same 8.12.0 as the npm one (Composer `^8.12`).

## Plugins

The gallery's newest 3.3 and 3.4 release of each plugin (175 tarballs, 99
products) were read: none calls TinyMCE's JavaScript API, none ships its own
TinyMCE, none styles `.mce-`/`.tox-`. Three set editor options from PHP as
strings: textEditorExtras (appends `code`, `image`, `table`), dataverse
(`'paste,link,lists,image,code'`) and partnerLogos (prepared content, 3.3).
The port's string normalisation covers the first two; partnerLogos depends
on 3.3's Insert Content rebuild.

The gallery releases that use an editor were then walked before and after
on the 3.4 OJS dataset fleet (harness.md "The plugin sandbox": a listed
release runs outside the sandbox; the walk refuses every non-local host):
pkp's textEditorExtras v1_0_1-1, quickSubmit v1_0_7-3, browseBySection,
sword, authorRequirements, openid and the bundled Static Pages, and the
third-party dataverse v3.4.8.12, customQuestions v1.1.0.1, plumAnalytics
v1.5.0-0, material v3_0_5-1 and ammoniteTheme 3.4.3.0 (on healthSciences).
**None breaks**: every editor loads with the plugin's options and saves,
and the stored HTML differs only as in the core walk, plus 8's empty
paragraph after an inserted table. Two visible differences: quickSubmit's
contributor modal shows the plain toolbar where 3.4 leaked the extended
one (ruled above), and 8's table picker and dialogs are larger. Found on
the way, not TinyMCE: customQuestions' migration fails on PostgreSQL (an
index named like the table's primary key), and authorRequirements' and
openid's 3.4 templates name the working-languages field `userLocales[]`
where 3.4 reads `locales`. Script `walk34-plugins.js`.

## The final port, on pkp's tips (2026-12-21)

The pull requests' state: pkp's `stable-3_4_0` tips with pkp-lib#14066
merged, `table_use_colgroups: false`, #13933's normalisation removed,
applied to OJS, OMP and OPS (each with its own rebuilt `js/pkp.min.js`).

- OJS, the 12 features in Chromium: all pass; the stored HTML as above.
- textEditorExtras (P1): the table's widths are on the cells again,
  byte-identical to 3.4; 8's empty paragraph after the table stays.
- OMP and OPS, Chromium, before and after: masthead (Vue, links, Word and
  Google Docs paste), email template with Insert Content, announcement,
  profile bio (legacy). All pass; stored HTML differs only by the `&nbsp;`
  and Google Docs points and, in an OPS email template, `<br>` for `<br />`.
- Lint (ui-library's ESLint/Prettier on the four components), JSLint and
  the Closure check: clean. Each app's minify step reproduces its committed
  `js/pkp.min.js` from the unchanged sources byte for byte.

## Not done yet

- The security read (which workarounds 8 makes unnecessary; `sandbox_iframes`,
  `convert_unsafe_embeds`, the paste hook's place) is owed by the
  `sec-report` agent and can run now. The PRs drop
  pkp-lib#13933's normalisation before it (the maintainer's ruling), and
  the check reads the port as it is in them.
- Image upload itself, right to left and WebKit. (3.3 is ported:
  `shared/playwright/checks/sync/tinymce8-real/port-3_3/PORT-NOTES.md`. The
  apps' Cypress suites run on the pull requests' CI, 3.4's green on
  2026-12-21.)

## Reproducing

```
# before: pkp-lib#14066's 3.4 update as a try-fix diff (app and ui-library package files)
PKP_E2E_LINE=stable-3_4_0 node bin/try-fix.js apply <before diff> ojs
PKP_E2E_LINE=stable-3_4_0 npm run fleet-prep -- --feature tmce8-34 --dataset 1 --reset --apps ojs
STATE=before [ENGINE=firefox STEPS=01,04,05,06,10] PKP_E2E_LINE=stable-3_4_0 PROBE_FEATURE=tmce8-34 PROBE_AGENT=w \
  node bin/probe.js ojs shared/playwright/checks/sync/tinymce8-real/walk34.js
# after: revert, put 8.12.0 into lib/pkp/lib/vendor/tinymce/tinymce, apply the before diff plus the port, reset, STATE=after
node shared/playwright/checks/sync/tinymce8-real/compare.js .reports/tmce8-34/w chromium
node shared/playwright/checks/sync/tinymce8-real/pair.js .reports/tmce8-34/w <out dir> chromium
```
