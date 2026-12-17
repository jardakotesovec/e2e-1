# PR review: [pkp/pkp-lib#14019](https://github.com/pkp/pkp-lib/issues/14019), Parsed HTML body text improperly escaped in JATS template

- **Reviewed** round 1, 2026-12-17 (ewhanson):
  - `main`: pkp/jatsTemplate [#133](https://github.com/pkp/jatsTemplate/pull/133) `c28fac144b` (on `dce309abeb`), with pkp/ojs [#6291](https://github.com/pkp/ojs/pull/6291) `4870ae0902`, a pointer bump
  - 3.5: pkp/jatsTemplate [#132](https://github.com/pkp/jatsTemplate/pull/132) `8e7944cec9` (on `fc51429cd4`), with pkp/ojs [#6275](https://github.com/pkp/ojs/pull/6275) `02f6201a9a`, a pointer bump
- **Tracked in** spec U48 [A7](https://github.com/pkp/e2e/blob/main/docs/specs/U48-jats-and-body-text.md#a7) ([pkp-e2e#564](https://github.com/pkp/e2e/issues/564))
- **Model** claude-opus-5-5

The issue's own case is fixed on both branches: the galley's
paragraphs are real `<p>` elements and "&" is written `&amp;` once. The
items below are what the new code does with other galleys. All were
run with `body.php` in the kept check
[checks/sync/jatsTemplate-133](https://github.com/pkp/e2e/tree/main/shared/playwright/checks/sync/jatsTemplate-133)
on PKP's default OJS dataset, at the plugin's base and at the PR head.
The results were the same on `main` and 3.5. Each body was checked
against the JATS 1.2 Publishing DTD (`validate-dtd.php`), and every body
was valid at the base. `fix-main.diff` and `fix-3_5_0.diff` in the kit
fix all four items. With them, all eleven cases give valid JATS with
every paragraph kept, no PHP warnings, and `<body/>` again for the 3.5
PDF-only article.

CI at the heads: 3.5
[50129562981](https://github.com/pkp-e2e-bot/e2e/actions/runs/50129562981)
3/3 green. `main`
[50129492624](https://github.com/pkp-e2e-bot/e2e/actions/runs/50129492624)
2/3 green. The one red is U45 S22, the Crossref check that a paragraph
made only of formatted words is written on one line. ojs#6291 branches
off before ojs#6283 moved the crossref pointer to `acaa51028a`
(pkp-lib#14052), so it is not the PR's: the test passes on the VM at
the merge result (OJS `main` `0dde94a7dc` with the plugin at `c28fac144b`).

## 1. Paragraphs written without a Latin letter or digit are dropped from the body (medium)

**Steps** (OJS, PKP's default dataset; `main` and 3.5)

1. As `dbarnes`, add an "HTML" galley to submission 5 from a file whose
   body is `<p>日本語の段落です。</p><p>第二段落：結果。</p>` (or
   Russian, Greek, Arabic paragraphs), then open "JATS XML".
   Expected: both paragraphs in `<body>`. Observed: `<body>` holds no
   paragraph. With Russian, `<p>Первый абзац статьи.</p>` is
   dropped and `<p>Второй абзац, 2 таблицы.</p>` is kept, because of
   the "2". At the base the text was all there (escaped).

**Cause** `classes/ArticleBody.php` (the new "Remove empty paragraphs"
line): `preg_replace('/<p>\W*<\/p>/', '', $text)` has no `u` flag, so
`\W` matches each byte of a UTF-8 character. A paragraph with no ASCII
letter, digit or underscore counts as "empty".

**Fix** `'/<p>\W*<\/p>/u'`: PHP's `u` makes `\W` Unicode-aware. Tried:
the CJK, Cyrillic, Greek and Arabic paragraphs are kept, and `<p>&nbsp;</p>`,
`<p> </p>`, `<p>—</p>` and `<p>...</p>` are still removed.

## 2. A heading, list or table in the galley is written straight into `<body>`, which JATS does not allow (medium)

**Steps** (as item 1)

1. Use the issue's own file (`<h1>Introduction</h1>` before two
   paragraphs), or one with `<ul><li>`, `<table>`, `<blockquote>` or a
   `<div>` with text.
   Expected: the text outside paragraphs in a paragraph of its own
   (`<p>Introduction</p>`, as pkp-e2e#564's Expected has it). Observed:
   `<body>\nIntroduction\n<p>First paragraph…</p>…`: bare text in
   `<body>`. The XML fails the JATS DTD ("Element body content does not
   follow the DTD"); at the base it passed. A galley with no `<p>` at
   all gives a body of text only.

**Cause** The purifier keeps only `p` and leaves the text of every
other element in place. `appendXML()` then puts that text into `<body>`
as text nodes.

**Fix** `$config->set('AutoFormat.AutoParagraph', true);` beside
`HTML.Allowed`: the purifier wraps text outside a paragraph in `<p>`.
Tried: the issue's file gives
`<p>Introduction</p><p>First paragraph…</p><p>Second paragraph: salt &amp; pepper.</p>`,
and every case is DTD-valid. (A list's items still run together in one
paragraph, as they did at the base.)

## 3. 3.5: a galley that cannot be parsed now gives `<body><p/></body>` and ends the search (low)

**Steps** (OJS 3.5, PKP's default dataset; a test install has no
`index[application/pdf]` helper, as `config.TEMPLATE.inc.php` ships
it commented out)

1. Open "JATS XML" for submission 17, whose only galley is a PDF.
   Expected: `<body/>`, as at the base. Observed: `<body><p/></body>`.
   A galley after it in the order (another type that could be parsed)
   is no longer tried.

**Cause** jatsTemplate#132 puts
`$text = '<p>' . htmlspecialchars($text, ENT_IGNORE) . '</p>';` after
the `if ($parser && $parser->open())` block, not inside it (#133 on
`main` has it inside). When the parser opens nothing, `$text` is
`<p></p>`, which is not empty. This is also the plugin's
`ArticleBodyTest::testCreate` (expects `<body/>`), the only failure in
ojs#6275's own checks
([run 49923131786](https://github.com/pkp/ojs/actions/runs/49923131786)).

**Fix** Move the line inside the `if`, as on `main`. Tried: `<body/>`
again.

## 4. Plain text with a character XML forbids falls back to unparagraphed, double-escaped text (low)

**Steps** (as item 1, `main` and 3.5)

1. Add a "TXT" galley to submission 9 from a file holding
   `Page one & more.<form feed>Page two < three.` and open "JATS XML".
   Expected: `<p>Page one &amp; more.…Page two &lt; three.</p>`, as at
   the base. Observed: `<body>Page one &amp;amp; more.�Page two &amp;lt; three.</body>`:
   no paragraph (DTD-invalid), the escaping doubled (the issue's own
   symptom), and three PHP warnings from
   `DOMDocumentFragment::appendXML()` ("PCDATA invalid Char value 12").

**Cause** `htmlspecialchars()` passes C0 control characters through.
`appendXML()` refuses them, and the fallback
`createTextNode(strip_tags($text))` escapes the already escaped text a
second time, outside any `<p>`.

**Fix** `htmlspecialchars($text, ENT_IGNORE | ENT_XML1 | ENT_DISALLOWED)`
replaces the characters XML 1.0 forbids with U+FFFD, so `appendXML()`
takes the text. Tried: `<p>Page one &amp; more.�Page two &lt; three.</p>`
with no warning. The fallback itself still doubles the escaping (it
would need `html_entity_decode()` and a `<p>`), but no case here
reaches it any more.
