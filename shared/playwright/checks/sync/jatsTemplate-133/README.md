# PR review of pkp/pkp-lib#14019 (pkp/jatsTemplate#133 + ojs#6291 `main`, #132 + ojs#6275 `stable-3_5_0`)

The JATS Template plugin's `<body>` from an HTML galley, with the galley's paragraphs as real elements
(pkp-e2e#564, U48 A7). The issue's own walk is
`shared/playwright/checks/issues/jats-body-html-markup-as-text/walk.js` (steps and `WALK=nb`).

- `body.php` + `cases/`: swaps the stored file of a submission's HTML galley (`c*.html`, submission 5 after
  walk.js's steps) or TXT galley (`t*.txt`, submission 9 after `WALK=nb`) for each case, runs
  `ArticleBody::create()`, puts the file back and prints the body as JSON lines. It writes `<out>/<case>.xml`
  (the body in a minimal article, `control.xml` the valid control) for `../jatsTemplate-123/validate-dtd.php`.
  Run from the app checkout on dataset fleet 1:
  `PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php <this dir>/body.php $PWD 5 <out> <this dir>/cases/c*.html`,
  then `php ../jatsTemplate-123/validate-dtd.php checkouts/ojs <out>/*.xml` (3.5 ships no DTD: use `main`'s).
  The whole generated XML (`createDefaultJatsContent`) needs a web request, so it is not built here.
- `pdf-only.php`: the body for submission 17 (one PDF galley, no `index[application/pdf]` helper on the test
  installs).
- `cases/t03-empty.txt` (round 2): an empty plain-text galley.
- `empty-first.sh` (round 2, item 5): gives submission 17 (one "PDF" galley) submission 9's "TXT" galley (after
  `WALK=nb`) as a second galley and sets an `index[application/pdf]` helper that prints nothing (as `pdftotext`
  does for a scanned PDF), runs `pdf-only.php` on 17, then puts the galley and the config back. Run from the app
  checkout: `sh <this dir>/empty-first.sh ojs_test_ds1` (3.5: `ojs_test_3_5_ds1`).
- `fix-r2-main.diff` (on #133 `19edd54215`) and `fix-r2-3_5_0.diff` (on #132 `e5d9994223`): item 5's fix, the
  plain text wrapped in `<p>` only when it is not empty or whitespace.
- `fix-main.diff` (on #133 `c28fac144b`) and `fix-3_5_0.diff` (on #132 `8e7944cec9`): `AutoFormat.AutoParagraph`,
  the `u` flag on the empty-paragraph pattern, `ENT_XML1 | ENT_DISALLOWED` on the plain text, and on 3.5 the
  plain-text `<p>` moved inside the parser's `if`.
- Round 1, 2026-12-17, OJS `main` `0dde94a7dc` and `stable-3_5_0` `343262868b`, the plugin at the PR heads and at
  the pointers' commits (`7e37aceeb4`, `fc51429cd4`). The walk at the heads, both branches: the paragraphs are
  elements, "salt &amp; pepper" is escaped once, "Introduction" is bare text in `<body>`, and the plain-text
  control is unchanged. The cases at the heads, both branches the same: CJK, Greek, Arabic paragraphs and a
  Cyrillic paragraph without a digit are dropped (item 1); headings, lists, tables, a lone `<div>` are bare text,
  DTD-invalid (item 2); a form feed in plain text takes the fallback, double-escaped, unparagraphed, with three
  warnings (item 4). The PDF-only article on 3.5 gives `<body><p/></body>`, `<body/>` at the base (item 3), and
  the plugin's `ArticleBodyTest::testCreate` failed on ojs#6275's own checks. Every case is DTD-valid at the base
  (with the A7 garbling) and with the fix diffs (every paragraph kept, no warning).
- Round 2, 2026-12-17, the same checkouts, the plugin at #133 `19edd54215` and #132 `e5d9994223` (round 1's four
  fixes as the diffs had them; the body now built inside the galley loop). The walk at the heads, both branches:
  `<p>Introduction</p>`, the paragraphs as elements, "&amp;" once, the plain-text control unchanged. The eleven
  cases: every paragraph kept, no warning, all DTD-valid, the same on both branches; submission 17 gives `<body/>`
  on 3.5 and no body on `main`, as at the base. Item 5: `t03-empty.txt` and `empty-first.sh` give
  `<body><p/></body>` at the heads (the empty `<p>` wrapping returns from the loop), and at the bases no body
  (`main`) or `<body/>` (3.5) and the TXT galley's paragraph; with `fix-r2-*.diff` the TXT galley's paragraph
  again. A helper printing only spaces and a newline gives a `<p>` of whitespace at the bases and the heads, and
  the fix skips it too.
- Round 3, 2026-12-17, the plugin at #133 `2079fa45c6` and #132 `acdeb6072f` (round 2's heads plus item 5's fix, as
  `fix-r2-*.diff` has it), fresh dataset fleets: the walk (steps and nb) and the twelve cases as in round 2 on both
  branches (`t03-empty.txt`: no body on `main`, `<body/>` on 3.5, as at the bases), all DTD-valid; `pdf-only.php`
  as at the bases; `empty-first.sh` with the empty helper and with one printing only spaces and a newline gives the
  TXT galley's paragraph on both branches.
