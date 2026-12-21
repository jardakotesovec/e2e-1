# On Hebrew and Arabic pages, an article's page range in an issue's table of contents reads backwards ("71-98")

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS
  - 3.5: OJS
  - 3.4: OJS (code)
  - 3.3: OJS (code)
- **Introduced** not traced; present since at least [afe2ceaec5](https://github.com/pkp/ojs/commit/afe2ceaec552a179dad052705b085554273377bf) (2016-12-13), which gave the theme its right-to-left styles
- **Upstream** none found (2026-12-21)
- **Tracked in** spec U13 [OJS18](https://github.com/pkp/e2e/blob/main/docs/specs/U13-article-landing-page-and-reading.md#ojs18)
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

Update 2026-12-21: Hebrew is part of the fault. The Academy of the Hebrew
Language, the official authority on Hebrew, says a range of numbers is
written from right to left, so the fix now covers Hebrew as well as
Arabic. Persian usage turned out to be mixed. The fix was tried again.

## Summary

Hebrew and Arabic readers read a range of numbers from right to left, so
pages 71 to 98 should appear as "98-71", with the first page at the right.
In an issue's table of contents in the default theme, a range typed with
an ordinary hyphen appears as "71-98", which they read from the last page
to the first. On `main` the Eidos theme shows the same on an article's
page.

No page number is wrong, and a journal can correct its own pages with one
rule in its style sheet. Persian usage is mixed, and the fix leaves
Persian pages as they are.

## Impact

- **Lost.** Nothing. The smaller number still shows where the article
  starts.
- **Who.** Readers of a journal's Hebrew and Arabic pages, for every
  article whose "Pages" holds a range typed with a hyphen and the digits 0
  to 9.
- **Way round.** A manager uploads a "Journal style sheet" with the rule
  at the end of "Proposed fix". Typing the range with an en dash ("71–98")
  also turns it round, but the article's generated JATS XML then loses the
  page numbers. An en dash is what the Academy of the Hebrew Language
  prescribes, so the Hebrew editors who follow it see the right order and
  are the ones who lose the page numbers there.

Low: the numbers stand in the wrong order for the reader, and nothing is
lost or unreadable.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for OJS `main`, journal `publicknowledge`.
  Its current issue, "Vol. 1 No. 2 (2014)", lists "The Signalling Theory
  Dividends" with the pages 71-98.
- Hebrew and Arabic, which the dataset lacks:
  - signed in as `admin`, Administration › "Site Settings" › "Site
    Setup" › "Languages" › "Install Locale", tick "Hebrew/עברית (he)" and
    "Arabic/العربية (ar)", "Save";
  - signed in as `rvaca` (manager), Settings › "Website" › "Setup" ›
    "Languages", tick "UI" on both rows.

Steps, signed out:

1. Open `/index.php/publicknowledge/he/issue/current` and read the page
   numbers of "The Signalling Theory Dividends".
2. Open `/index.php/publicknowledge/ar/issue/current` and read them there.

**Expected:** in both languages the first page is at the right and the last at the left. On
the screen, from left to right, that is "98-71".

**Observed:** in both languages "71-98", with the first page at the left.

The Arabic page already shows the expected order elsewhere: the issue's
publication date stands after the Arabic word for "Published" and runs
from right to left. The date is the day the dataset was built, so it
varies: 2026-12-21 appeared as "21-12-2026".

## Cause

`templates/frontend/objects/article_summary.tpl` prints the pages as
typed, in an element of their own
([line 73](https://github.com/pkp/ojs/blob/dee1cf2291/templates/frontend/objects/article_summary.tpl#L73)):

```smarty
<div class="pages">{$submissionPages|escape}</div>
```

Browsers order such text by the Unicode bidirectional algorithm. It
treats a hyphen between two European digits (0 to 9) as part of the
number, so the range runs left to right even on a right-to-left page. The
exception is a range that follows an Arabic letter, which runs right to
left; a Hebrew letter does not have that effect. The page numbers stand
alone in their element, with no Arabic
letter before them, so the exception never applies, and neither the
template nor the theme's `rtl.less` makes up for it.

What decides the order, as checked in Chromium and Firefox:

| Typed | Shown on an Arabic, Hebrew or Persian page |
|---|---|
| 9-38 (hyphen) | 9-38 |
| 9–38 (en dash) | 38–9 |
| ٩-٣٨ (hyphen, Arabic digits) | ٣٨-٩ |

**What each language expects.**

- **Hebrew: right to left.** The
  [Academy of the Hebrew Language](https://x.com/hebacademy/status/977094456334868482)
  writes that "a range of numbers is written in Hebrew from right to left,
  in the ordinary direction of writing of our language". One of its
  examples is a page range, pp. 24–37, which on the screen looks like
  "37–24" from left to right.
  - Hebrew Wikipedia's
    [style page](https://he.wikipedia.org/wiki/%D7%95%D7%99%D7%A7%D7%99%D7%A4%D7%93%D7%99%D7%94:%D7%9E%D7%A7%D7%A3_%D7%95%D7%A7%D7%95_%D7%9E%D7%A4%D7%A8%D7%99%D7%93)
    gives the same rule: the smaller value on the right, then the larger.
    It warns that the plain hyphen shows the two the wrong way round.
  - Writers mostly follow it: of 1,144 page ranges sampled from Hebrew
    Wikipedia, 81% show right to left.
  - Two sources accept left to right in Hebrew, and neither names a source
    of its own: the W3C article below, in a remark in brackets, and
    Richard Ishida's
    [notes on Hebrew](https://r12a.github.io/scripts/hebr/he.html).
- **Arabic: right to left.** The W3C's
  [Strings and bidi](https://www.w3.org/International/articles/strings-and-bidi/)
  says a range such as 10-12 "would look like this in Arabic: 12-10", and
  describes this fault: a range isolated from the Arabic text before it
  loses that order.
- **Persian: mixed.** The W3C article calls left to right "fine for
  Persian (and Hebrew)". Of 537 page ranges sampled from Persian
  Wikipedia, 54% show right to left. A 2001
  [message on the Unicode list](https://unicode.org/mail-arch/unicode-ml/Archives-Old/UML025/0605.html)
  quotes a Persian style guide for right to left, while its author had
  seen the other order more often.

Reach:

- Every list that uses `article_summary.tpl`: an issue's page, the home
  page's current issue and the search results (all three checked on
  screen), and category pages (code). On `main` only, also the home page's
  latest articles (code).
- The Eidos theme (`main` only) prints no pages in its lists. Its article
  page does, under the "Metadata" tab, and shows "71-98" in Hebrew and
  Arabic (checked on screen). That comes from
  `templates/components/metadata-blocks/pages.blade`, which also prints
  the pages alone in an element.
- The default theme's article page shows the pages only within "How to
  Cite". There the range takes its order from the citation's text: with
  an English title and journal name it reads left to right, as it should
  (checked on screen).

## Proposed fix

Put an Arabic letter mark (U+061C, an invisible character made for this)
before the page numbers on Hebrew and Arabic pages. The W3C article gives
this remedy for Arabic. It works on a Hebrew page too, because the browser
looks at the character before the number and not at the page's language.
The default theme can do it in `rtl.less`:
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-range-order/fix.diff).

```diff
 	.obj_article_summary {

+		// Hebrew and Arabic put the first page of a range on the right. A hyphen
+		// between European digits (9-38) keeps the range left-to-right unless an
+		// Arabic letter mark (U+061C) comes before it, in Hebrew too.
+		.pages:lang(he):before,
+		.pages:lang(ar):before {
+			content: "\061C";
+		}
+
```

The fix changes how every Hebrew and Arabic journal on the default theme
shows its hyphenated ranges, without the journal doing anything. It
changes the display alone: the stored pages, the metadata sent to other
services and the text a reader copies stay as typed.

It covers several ranges in one field ("9-38, 45-50") and leaves "e12-e15"
and "pp. 9-38" as they are. A range typed after a Hebrew word in the same
field, such as the abbreviation for "pp.", also stays left to right.

Tried on `main`. With it in, the issue page, the home page and a search
show "98-71" in Hebrew and in Arabic. The Persian and English issue pages
are pixel for pixel the same with the fix in and out.

Alternatives:

- Print the letter mark in the template, for Hebrew and Arabic. It works
  the same way, but the invisible character goes along when a reader copies the
  pages, and a theme with its own copy of the template misses it.
- Show an en dash in place of the hyphen. It needs no language check, and
  it is the character the Academy of the Hebrew Language asks for, but it
  also turns the range round in Persian.
- The right-to-left mark (U+200F) in place of the Arabic letter mark: no
  effect on the range (checked in Chromium and Firefox).
- `dir` or `<bdi>` on the element: no effect, since the hyphen counts as
  part of the number whatever the element's direction.

What goes with it:

- Ranges typed in reverse. An editor may have typed "98-71" with a hyphen
  so that the page looks right today. With the fix such a range appears as
  "71-98", the wrong way round (tried on `main` with "120-99").
  - Its metadata is already wrong today: the article's JATS XML and its
    Google Scholar tags give 120 as the first page and 99 as the last, and
    the JATS XML counts -20 pages.
  - The release note should tell Hebrew and Arabic journals to type the
    lower number first.
- Eidos (`main` only) needs the same rule for its "Pages" block. It goes
  in the source file
  `plugins/themes/eidos/src/css/components/metadata-blocks/_default.css`,
  from which `npm run build` makes the theme's stylesheet with Vite:

  ```css
  .metadata-block-id-pages .metadata-block-content:lang(he)::before,
  .metadata-block-id-pages .metadata-block-content:lang(ar)::before {
    content: "\061C";
  }
  ```

  It is not in the diff. Tried as a "Journal style sheet" with Eidos
  chosen, not in the source file: the article page shows "98-71" in Hebrew
  and Arabic, and still "71-98" in Persian and English.
- Backport: the diff applies as it stands to 3.5, 3.4 and 3.3.
- The place of the page numbers in the entry is another fault, with its
  own report:
  [In Hebrew or Arabic, an issue's table of contents prints page numbers on the wrong side, over covers](https://github.com/pkp/e2e/blob/main/docs/issues/U13-OJS17-rtl-toc-page-numbers-wrong-side.md).
  Its fix is in the same block of `rtl.less`, so the two diffs conflict:
  `git apply` refuses the second in either order. To take both, use
  [fix-both.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/fix-both.diff),
  which was tried on `main` too.
- A test: an issue page in Hebrew and in Arabic with a hyphenated range,
  its first page drawn to the right of its last.
- Until it is fixed, a journal can put this rule in Settings › "Website"
  › "Appearance" › "Advanced" › "Journal style sheet" (tried on `main` and
  3.5, in Hebrew and Arabic):

```css
.obj_article_summary .pages:lang(he)::before,
.obj_article_summary .pages:lang(ar)::before {
	content: "\061C";
}
```

Small: one rule in the default theme and the same rule in Eidos, both in
the OJS repository.

## Evidence

- Kept script:
  `shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js`
  (helpers in `lib.js` beside it). It takes the Steps in Hebrew, Arabic,
  Persian and English and reads each range's characters by their place on
  the screen. Modes that run alone after them: `neighbour` (read-only),
  `endash`, `reversed` (then `again`, read-only), `cite` (after `endash`), `sheet`, `sheets` (with the rules for
  the page numbers' place) and `eidos` (`main`, before and after the
  Eidos rule).
  - main: `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js [mode]`
    on an install freshly loaded from the default dataset; for 3.5, the
    same with `PKP_E2E_LINE=stable-3_5_0` in front.
  - Fix trial: `node bin/try-fix.js apply …/fix.diff ojs`, a reset, the
    walk, `neighbour`, `reversed`,
    `node bin/try-fix.js revert …/fix.diff ojs`, `again`, `neighbour`; then
    `fix-both.diff` applied, `again`, `neighbour`, and reverted. With both
    in, Hebrew and Arabic show "98-71" and Persian "71-98", all at the
    entry's left edge.
- What Hebrew expects, as read on 2026-12-21:
  - The Academy's post on X was read in full as a search engine returned
    it. The page itself refuses automated reading, so open it once by hand
    before quoting it. It says: "טווח של מספרים נכתב בעברית מימין לשמאל, על
    פי כיוון הכתיבה הרגיל בלשוננו". Search excerpts of the Academy's
    [punctuation rules](https://hebrew-academy.org.il/topic/hahlatot/punctuation/)
    ask for an en dash without spaces and give "chapters 5–12, and not
    12–5" as the example.
  - Hebrew Wikipedia's style page and its page on dates were read in full.
  - The samples: page ranges in the search excerpts of 1,000 results on
    Hebrew Wikipedia and of a like search on Persian Wikipedia. They are
    convenience samples, not a census.

    | Hebrew range | Shows | Count |
    |---|---|---|
    | en dash, lower number first | right to left | 829 |
    | hyphen, numbers typed in reverse | right to left | 102 |
    | hyphen, lower number first | left to right | 212 |
    | other | | 1 |
  - A 2001 message on the Unicode list calls left to right the more common
    practice in Hebrew, and says the matter is not well defined.
- Where it came from: a user of a journal running in Hebrew wrote to the
  PKP team, who passed it on directly on 2026-12-21. There is no GitHub
  issue.
- Walked on `main` and `stable-3_5_0`, in Chromium, on PostgreSQL (a
  database plays no part), from pkp/datasets 68c0a80 (2026-12-21), with
  the same result. `reversed` and the revised fix ran on `main` alone. The
  table under Cause, the several ranges, "e12-e15", "pp. 9-38" and a range
  after a Hebrew word were read on a bare right-to-left page in Chromium and
  Firefox, with and without the rule. Safari was not checked.
- The en dash as a way round, walked on `main` and 3.5: `dbarnes`
  unpublished article 17, typed 99–120 in "Pages" ("Publication
  Settings"; 3.5: "Issue"), saved and published.
  - It reads "120–99" in Arabic, Hebrew and Persian, and "99–120" in
    English.
  - "How to Cite", the RIS and the BibTeX hold the range (the BibTeX
    prints an en dash for a hyphen too). The dataset has the "Citation
    Style Language" plugin off, so `rvaca` turned it on.
  - The workflow's "JATS XML" page has no `fpage`, `lpage` or
    `page-count` for article 17. Article 1, with a hyphen, has all three.
    `ArticleFront.php` in the `jatsTemplate` plugin matches a hyphen only.
  - Read on `main` alone: Google Scholar's `citation_firstpage` and
    `citation_lastpage` are right (99, 120), and OAI-PMH (`oai_dc`,
    `marcxml`) carries the range as typed.
  - Crossref, DataCite, DOAJ and PubMed (code): all read
    `PKPPublication::getPageArray()`, which takes an en dash as a hyphen
    on `main`, 3.5 and 3.4. On 3.3 it does not, so the range is not split
    there.
- Tips: OJS `main` dee1cf2291, its `lib/pkp` 5e06408cbf; `stable-3_5_0`
  779e32b9e9, its `lib/pkp` 9d0bd86381; `stable-3_4_0` 1f58386677, its
  `lib/pkp` c0bff44f51; `stable-3_3_0` a75ac8122d, its `lib/pkp`
  1b0700cb7f.
- Code reads on 3.4 and 3.3: `article_summary.tpl` prints the pages alone
  in the same element, `rtl.less` has no rule for them, and the page's
  `<html>` names the language, which the fix's
  `:lang(he)` and `:lang(ar)` need. A dry
  run of `fix.diff`, and of `fix-both.diff`, applies on 3.5, 3.4 and 3.3.
- The Hebrew journal's screenshots show the hyphenated ranges left to right in
  Hebrew, as walked. Year ranges in their article titles read right to
  left ("1967-1949"); which character those were typed with is not known.
- Upstream: pkp/pkp-lib, pkp/ojs and pkp/ui-library, issues and PRs, by
  "rtl", "right-to-left", "hebrew", "arabic", "persian", "page range",
  "page numbers", "en dash", "bidi", "article_summary" and
  "submissionPages". None is this fault.
- Not driven: 3.4 and 3.3, category pages, the home page's latest
  articles (`main`), a Hebrew or Arabic citation, and other themes.
- Unverified: what other languages written in Arabic script (Urdu,
  Pashto, Kurdish) expect. The fix leaves them as they are.
