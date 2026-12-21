# On Arabic pages, an article's page range in an issue's table of contents reads backwards ("71-98")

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

## Summary

An Arabic reader reads a range of numbers from right to left, so pages 71
to 98 should appear as "98-71", with the first page at the right. In an
issue's table of contents in the default theme, a range typed with an
ordinary hyphen appears as "71-98", which reads from the last page to the
first. On `main` the Eidos theme shows the same on an article's page.

No page number is wrong, and a journal can correct its own pages with one
rule in its style sheet.

Persian is not affected: the W3C's guidance expects "71-98" there. For
Hebrew there is a conflict to decide: the same guidance supports today's
display, and a journal running in Hebrew asks for the opposite. The fix
for Arabic does not wait for that decision.

## Impact

- **Lost.** Nothing. The range's two numbers are in the wrong order for
  the reader, and the smaller one still shows where the article starts.
- **Who.** Readers of a journal's Arabic pages, for every article whose
  "Pages" holds a range typed with a hyphen and the digits 0 to 9.
- **Way round.** A manager uploads a "Journal style sheet" with the rule
  at the end of "Proposed fix". Typing the range with an en dash ("71–98")
  also turns it round, but the article's generated JATS XML then loses the
  page numbers. It also changes Hebrew and Persian pages, and has to be
  done article by article.

Low: the order is unidiomatic, and nothing is lost or unreadable.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for OJS `main`, journal `publicknowledge`.
  Its current issue, "Vol. 1 No. 2 (2014)", lists "The Signalling Theory
  Dividends" with the pages 71-98.
- Arabic, which the dataset lacks:
  - signed in as `admin`, Administration › "Site Settings" › "Site
    Setup" › "Languages" › "Install Locale", tick "Arabic/العربية (ar)",
    "Save";
  - signed in as `rvaca` (manager), Settings › "Website" › "Setup" ›
    "Languages", tick "UI" on the Arabic row.

Steps, signed out:

1. Open `/index.php/publicknowledge/ar/issue/current`.
2. Read the page numbers of "The Signalling Theory Dividends".

**Expected:** the first page is at the right and the last at the left. On
the screen, from left to right, that is "98-71".

**Observed:** "71-98", with the first page at the left.

The same page already shows the expected order elsewhere: the issue's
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
left. The page numbers stand alone in their element, with no Arabic
letter before them, so the exception never applies, and neither the
template nor the theme's `rtl.less` makes up for it.

What decides the order, as checked in Chromium and Firefox:

| Typed | Shown on an Arabic, Hebrew or Persian page |
|---|---|
| 9-38 (hyphen) | 9-38 |
| 9–38 (en dash) | 38–9 |
| ٩-٣٨ (hyphen, Arabic digits) | ٣٨-٩ |

**What each language expects.**

- **Arabic: right to left.** The W3C's
  [Strings and bidi](https://www.w3.org/International/articles/strings-and-bidi/)
  says a range such as 10-12 "would look like this in Arabic: 12-10", and
  describes this fault: a range isolated from the Arabic text before it
  loses that order.
- **Persian: left to right.** The same article calls that order "fine for
  Persian (and Hebrew)".
- **Hebrew: the sources and the Hebrew journal disagree.** The W3C article is
  quoted above, and Richard Ishida's
  [notes on Hebrew](https://r12a.github.io/scripts/hebr/he.html) say a
  range "generally runs left to right in Hebrew (unlike Arabic)". The
  journal, which wrote to the PKP team, says its ranges need to run right
  to left. No ruling by a Hebrew language authority was found.

Reach:

- Every list that uses `article_summary.tpl`: an issue's page, the home
  page's current issue and the search results (all three checked on
  screen), and category pages (code). On `main` only, also the home page's
  latest articles (code).
- The Eidos theme (`main` only) prints no pages in its lists. Its article
  page does, under the "Metadata" tab, and shows "71-98" in Arabic
  (checked on screen). That comes from
  `templates/components/metadata-blocks/pages.blade`, which also prints
  the pages alone in an element.
- The default theme's article page shows the pages only within "How to
  Cite". There the range takes its order from the citation's text: with
  an English title and journal name it reads left to right, as it should
  (checked on screen).

## Proposed fix

Put an Arabic letter mark (U+061C, an invisible character made for this)
before the page numbers on Arabic pages. This is the W3C article's own
remedy. The default theme can do it in `rtl.less`:
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-range-order/fix.diff).

```diff
 	.obj_article_summary {

+		// Arabic puts the first page of a range on the right. A hyphen between
+		// European digits (9-38) keeps the range left-to-right unless an Arabic
+		// letter mark (U+061C) comes before it.
+		.pages:lang(ar):before {
+			content: "\061C";
+		}
+
```

The rule changes the display alone. The stored pages, the metadata sent
to other services and the text a reader copies stay as typed. It covers
several ranges in one field ("9-38, 45-50") and leaves "e12-e15" and
"pp. 9-38" as they are.

Tried on `main`. With it in, the Arabic issue page, home page and search
show "98-71". The Hebrew, Persian and English issue pages are pixel for
pixel the same with the fix in and out.

**For the team to decide: Hebrew.** Adding `.pages:lang(he):before` to
the rule gives the Hebrew journal the order it asks for. It was tried as
a style sheet on `main` and 3.5 and works. The fix leaves it out, since
the guidance found says the opposite and every Hebrew journal would
change. A second opinion from a Hebrew-speaking journal or translator
would settle it.

Alternatives:

- Print the letter mark in the template, for Arabic. It works the same
  way, but the invisible character goes along when a reader copies the
  pages, and a theme with its own copy of the template misses it.
- Show an en dash in place of the hyphen. It needs no language check, but
  it also turns the range round in Persian and Hebrew.
- `dir` or `<bdi>` on the element: no effect, since the hyphen counts as
  part of the number whatever the element's direction.

What goes with it:

- Eidos (`main` only) needs the same rule for its "Pages" block. It goes
  in the source file
  `plugins/themes/eidos/src/css/components/metadata-blocks/_default.css`,
  from which `npm run build` makes the theme's stylesheet with Vite:

  ```css
  .metadata-block-id-pages .metadata-block-content:lang(ar)::before {
    content: "\061C";
  }
  ```

  It is not in the diff. Tried as a "Journal style sheet" with Eidos
  chosen, not in the source file: the article page shows "98-71" in Arabic
  and still "71-98" in Hebrew, Persian and English.
- Backport: the diff applies as it stands to 3.5, 3.4 and 3.3.
- The place of the page numbers in the entry is another fault, with its
  own report:
  [In Hebrew or Arabic, an issue's table of contents prints page numbers on the wrong side, over covers](https://github.com/pkp/e2e/blob/main/docs/issues/U13-OJS17-rtl-toc-page-numbers-wrong-side.md).
  Its fix is in the same block of `rtl.less`, so the two diffs conflict:
  `git apply` refuses the second in either order. To take both, use
  [fix-both.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/fix-both.diff),
  which was tried on `main` too.
- A test: an Arabic issue page with a hyphenated range, its first page
  drawn to the right of its last.
- Until it is fixed, a journal can put this rule in Settings › "Website"
  › "Appearance" › "Advanced" › "Journal style sheet" (tried on `main` and
  3.5). It covers Hebrew as well, which the fix leaves out. A journal that
  wants the change in Arabic only deletes the first line, the one with
  `:lang(he)`:

```css
.obj_article_summary .pages:lang(he)::before,
.obj_article_summary .pages:lang(ar)::before {
	content: "\061C";
}
```

Small: one rule in the default theme and the same rule in Eidos, both in
the OJS repository. The Hebrew question can be answered later without
changing the approach.

## Evidence

- Kept script:
  `shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js`
  (helpers in `lib.js` beside it). It takes the Steps in Arabic, Hebrew,
  Persian and English and reads each range's characters by their place on
  the screen. Modes that run alone after them: `neighbour` (read-only),
  `endash`, `cite` (after `endash`), `sheet`, `sheets` (with the rules for
  the page numbers' place) and `eidos` (`main`, before and after the
  Eidos rule).
  - main: `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js [mode]`
    on an install freshly loaded from the default dataset; for 3.5, the
    same with `PKP_E2E_LINE=stable-3_5_0` in front.
  - Fix trial: `node bin/try-fix.js apply …/fix.diff ojs`, a reset, the
    walk, `neighbour`, `node bin/try-fix.js revert …/fix.diff ojs`,
    `neighbour`.
- Where it came from: a user of a journal running in Hebrew wrote to the
  PKP team, who passed it on directly on 2026-12-21. There is no GitHub
  issue.
- Walked on `main` and `stable-3_5_0`, in Chromium, on PostgreSQL (a
  database plays no part), from pkp/datasets 68c0a80 (2026-12-21), with
  the same result. The table under Cause, the several ranges, "e12-e15"
  and "pp. 9-38" were read on a bare right-to-left page in Chromium and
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
  `<html>` names the language, which the fix's `:lang(ar)` needs. A dry
  run of `fix.diff`, and of `fix-both.diff`, applies on 3.5, 3.4 and 3.3.
- The Hebrew journal's screenshots show the hyphenated ranges left to right in
  Hebrew, as walked. Year ranges in their article titles read right to
  left ("1967-1949"); which character those were typed with is not known.
- Upstream: pkp/pkp-lib, pkp/ojs and pkp/ui-library, issues and PRs, by
  "rtl", "right-to-left", "hebrew", "arabic", "persian", "page range",
  "page numbers", "en dash", "bidi", "article_summary" and
  "submissionPages". None is this fault.
- Not driven: 3.4 and 3.3, category pages, the home page's latest
  articles (`main`), an Arabic citation, and other themes.
- Unverified: what other languages written in Arabic script (Urdu,
  Pashto, Kurdish) expect. The fix leaves them as they are.
