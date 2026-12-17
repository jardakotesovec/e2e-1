# PR review: [pkp/pkp-lib#14019](https://github.com/pkp/pkp-lib/issues/14019), Parsed HTML body text improperly escaped in JATS template

- **Reviewed** round 2, 2026-12-17 (ewhanson):
  - `main`: pkp/jatsTemplate [#133](https://github.com/pkp/jatsTemplate/pull/133) `19edd54215` (on `dce309abeb`; round 1 `c28fac144b`), with pkp/ojs [#6291](https://github.com/pkp/ojs/pull/6291) `b29e7da06a` (on `a11a4432d1`, now after ojs#6283), a pointer bump
  - 3.5: pkp/jatsTemplate [#132](https://github.com/pkp/jatsTemplate/pull/132) `e5d9994223` (on `fc51429cd4`; round 1 `8e7944cec9`), with pkp/ojs [#6275](https://github.com/pkp/ojs/pull/6275) `eba5954da7` (on `6bf45ff38e`), a pointer bump
- **Tracked in** spec U48 [A7](https://github.com/pkp/e2e/blob/main/docs/specs/U48-jats-and-body-text.md#a7) ([pkp-e2e#564](https://github.com/pkp/e2e/issues/564))
- **Model** claude-opus-5-5

Round 2's heads take round 1's four fixes as the kit's diffs had them,
and they now build the `<body>` inside the galley loop, returning on
the first galley with text. The issue's walk passes on both branches:
the galley's paragraphs are `<p>` elements, "Introduction" is a
paragraph of its own, "&" is written `&amp;` once, and the plain-text
control is unchanged. The eleven cases in the kept check
[checks/sync/jatsTemplate-133](https://github.com/pkp/e2e/tree/main/shared/playwright/checks/sync/jatsTemplate-133)
give the same bodies on `main` and 3.5. Every paragraph is kept, there
are no PHP warnings, and each body passes the JATS 1.2 Publishing DTD.
The 3.5 PDF-only article gives `<body/>` again (`main`: no body, as at
the base). This was driven on PKP's default OJS dataset.

Items 1 to 4 are settled. Item 5 below is new in this round. It comes
from the plain-text `<p>` wrapping (round 1's item 3 moved it inside
the parser's `if` on 3.5, and `main` had it there from the start).

CI at the heads: `main`
[50150217606](https://github.com/pkp-e2e-bot/e2e/actions/runs/50150217606)
3/3 green (round 1's U45 S22 red is gone: the rebase brought ojs#6283's crossref `acaa51028a`). 3.5
[50150284134](https://github.com/pkp-e2e-bot/e2e/actions/runs/50150284134)
3/3 green (the 3.5 suite has no JATS test: on 3.5 the walk and the cases carry the evidence).

## 5. A galley whose text extraction gives nothing ends the search with an empty paragraph (low)

**Steps** (OJS, PKP's default dataset; `main` and 3.5; `empty-first.sh` in the kit)

1. On an install with a PDF helper (`index[application/pdf]`, as
   production installs set it), give an article a scanned PDF galley
   (page images, so `pdftotext` prints nothing) and a second galley with
   text (a TXT, or a DOCX with its helper). Open "JATS XML".
   Expected: the second galley's text as `<body>`, as at the base.
   Observed: `<body><p/></body>`. The second galley is never tried. An
   empty TXT galley does the same.

**Cause** `classes/ArticleBody.php`: once the parser opens, `$text` is
always `'<p>' . htmlspecialchars($text, …) . '</p>'`, which is
`<p></p>` when nothing was read. It is not empty, so the loop builds
the body from it and returns. At the base `$text` stayed `''` and the
loop went on to the next galley.

**Fix** In the parser's `if`, wrap only when there is text:
`$text = trim($text) === '' ? '' : '<p>' . htmlspecialchars($text, ENT_IGNORE | ENT_XML1 | ENT_DISALLOWED) . '</p>';`
(`fix-r2-main.diff`, `fix-r2-3_5_0.diff`). Tried on both branches: the
TXT galley's paragraph again, and a PDF-only article gives no body on
`main` and `<body/>` on 3.5. Text that is only spaces and newlines (what
the config template's `pdftotext … | tr '[:cntrl:]' ' '` prints for a
scanned PDF) is also skipped. The base did not skip it, so this goes a
little further than the base. Only the empty case is a regression.

## Settled

- **Item 1** (round 1, medium: paragraphs with no Latin letter or digit
  dropped): fixed by the `u` flag on the empty-paragraph pattern. CJK,
  Cyrillic, Greek and Arabic paragraphs are kept, and empty ones
  (`&nbsp;`, `—`, `...`) are removed.
- **Item 2** (round 1, medium: a heading, list or table written into
  `<body>` as bare text, DTD-invalid): fixed by
  `AutoFormat.AutoParagraph`. The issue's file gives
  `<p>Introduction</p>`, a lone `<div>` gives a paragraph, and every case
  is DTD-valid. A list's items and a table's cells still run together in
  one paragraph ("First itemSecond item"), as at the base.
- **Item 3** (round 1, low, 3.5 only: an unparseable galley gave
  `<body><p/></body>` and ended the search): fixed by moving the
  wrapping inside the parser's `if`. Submission 17 gives `<body/>` again.
- **Item 4** (round 1, low: a control character in plain text fell back
  to double-escaped, unparagraphed text with three warnings): fixed by
  `ENT_XML1 | ENT_DISALLOWED`. The form feed becomes U+FFFD inside one
  `<p>`, with no warning. The fallback branch still double-escapes, but
  none of the cases reach it.
