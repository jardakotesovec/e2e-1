# In Hebrew or Arabic, an issue's table of contents prints page numbers on the wrong side, over covers

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS
  - 3.5: OJS
  - 3.4: OJS (code)
  - 3.3: OJS (code)
- **Introduced** `pkp/ojs#1157` for `pkp/pkp-lib#1906` · [afe2ceaec5](https://github.com/pkp/ojs/commit/afe2ceaec552a179dad052705b085554273377bf) · 2016-12-13 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-21)
- **Tracked in** spec U13 [OJS17](https://github.com/pkp/e2e/blob/main/docs/specs/U13-article-landing-page-and-reading.md#ojs17)
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

In English, an issue's table of contents starts each article's authors
under its title and puts its page numbers at the far end of the same
line. In a right-to-left language such as Hebrew, Arabic or Persian the
page numbers stay at the right instead of moving to the far left. When
the article has a cover image they are printed on top of it, and on a
dark cover they can hardly be read. Without a cover they take the place
where the authors should start, and the authors begin further in.

A journal can correct its own pages with a few lines in its style sheet.

It shows in the default theme, in a window 768 pixels wide or wider, and
in the same article entries on the home page and in search results.

## Impact

- **Lost.** No stored data. In the list, the page numbers of an article
  with a cover can be hard or impossible to read, depending on the
  picture. Without a cover they can be read, but the entry looks wrong:
  the authors start 65 pixels in from the title, also under an article
  with no page numbers.
- **Who.** Readers of every journal shown in a right-to-left language
  with the default theme. The overprinting needs an article with both a
  cover image and page numbers. A user of a journal running in Hebrew
  reported the page numbers' place to the PKP team.
- **Way round.** A manager uploads a "Journal style sheet" with the three
  rules at the end of "Proposed fix". They leave English pages as they
  are.

Low: the list still leads to every article, and only page numbers on a
cover are hard to read. Medium would fit if many right-to-left journals
give their articles covers, since the list then hides a field it is there
to show.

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
- A browser window 1280 pixels wide.

Steps:

1. Signed out, open `/index.php/publicknowledge/en/issue/current` and look at "The
   Signalling Theory Dividends": its authors start under the title, at
   the left, and "71-98" is at the far right of their line.
2. Open `/index.php/publicknowledge/he/issue/current`, then
   `/index.php/publicknowledge/ar/issue/current`.
3. Sign in as `dbarnes` (editor) and open submission 1, "The Signalling
   Theory Dividends". The workflow opens on its second version, which is
   not published yet.
4. Under "Publication", open "Publication Settings" (3.5: "Issue"),
   upload a dark picture under "Cover Image" and press "Save". Press
   "Publish", then "Publish" in the window that opens.
5. Sign out and open the pages of steps 1 and 2 again.

**Expected:** in Hebrew and Arabic the entry is the mirror of the English
one. The authors start at the right, under the title, and "71-98" is at
the far left of their line. With a cover, the picture is at the right,
the title and authors beside it, and "71-98" still at the far left.

**Observed:** in step 2 "71-98" is at the right, directly under the
title's start, and the authors start to its left. In step 5 "71-98" is
printed on the cover in Hebrew and Arabic, in the theme's dark text color.
In English it stands clear of the cover.

The entry runs from x 240 to x 1040 in every language:

| | Cover | Title starts at | Authors start at | "71-98" |
|---|---|---|---|---|
| English | none | 240 (left) | 240 (left) | 1008 to 1040, far right |
| Hebrew, Arabic | none | 1040 (right) | 975 | 1008 to 1040, right |
| English | 240 to 440 | 470 | 470 | 1008 to 1040, far right |
| Hebrew, Arabic | 858 to 1040 | 828 | 828 | 1008 to 1040, on the cover |

Beside a cover the authors do line up with the title. The article above,
"Antimicrobial, heavy metal resistance…", has neither a cover nor page
numbers, and its authors start at x 975. In Hebrew and Arabic titles wrap
70 pixels short of the entry's left edge, and the cover is drawn a little
smaller than in English. In a window 700 pixels wide the page numbers have
a line of their own, clear of the cover, and Hebrew and Arabic pages are
correct.

## Cause

The default theme's `styles/objects/article_summary.less` makes room for
the page numbers and places them, from the tablet width up:

- `.authors { padding-right: 5em; }`
- `.pages { position: absolute; top: 0; right: 0; }`

`styles/rtl.less`, which flips the theme for right-to-left languages,
mirrors neither. Its block for the entry sets the padding on the entry
itself instead of on the authors, and leaves the page numbers out
([line 152](https://github.com/pkp/ojs/blob/dee1cf2291/plugins/themes/default/styles/rtl.less#L152)):

```less
	.obj_article_summary {

		@media(min-width: @screen-tablet) {
			padding-right: 0;
			padding-left: 5em;
		}
	}
```

So the authors keep their `padding-right`, the page numbers keep
`right: 0`, and the entry gains an empty strip at its left.

The cover is mirrored: a few lines further down, `rtl.less` floats
`.cover` to the right. The page numbers are positioned within the line
that holds the authors, whose box runs on behind the floated cover, so
`right: 0` puts them on the picture. Both blocks have been like this since
the theme got its right-to-left styles.

Reach:

- Every list that uses `article_summary.tpl`: an issue's page, the home
  page's current issue and the search results (all three checked on
  screen, with and without a cover), and category pages (code). On `main`
  only, also the home page's latest articles (code).
- Not the Eidos theme, whose entries print no page numbers (checked on
  screen), and not OMP, which has no page numbers in its lists.
- OPS's `rtl.less` has the same misplaced padding on its preprint entry
  (`.obj_preprint_summary`), whose authors have the same
  `padding-right: 5em`. It has no page numbers to misplace. This was read
  in the code only, and the fix below does not cover it.

## Proposed fix

Mirror the two rules where they are set, in the block `rtl.less` already
has:
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/fix.diff).

```diff
 		@media(min-width: @screen-tablet) {
-			padding-right: 0;
-			padding-left: 5em;
+
+			.authors {
+				padding-right: 0;
+				padding-left: 5em;
+			}
+
+			.pages {
+				right: auto;
+				left: 0;
+			}
 		}
```

`rtl.less` is where the theme mirrors its other positions, with the same
`auto` and `0` pairs, so the fix adds no new pattern.

Tried on `main`. With it in, Hebrew and Arabic show the Expected, with
and without a cover: "71-98" stands from x 240 to x 272, clear of the
cover, the authors start under the title, and the titles use the full
width. The home page and a search in Hebrew and Arabic are correct too.
English pages, and the 700-pixel window in English, Hebrew and Arabic, are
pixel for pixel the same with the fix in and out.

Alternatives:

- Logical properties in `article_summary.less`
  (`padding-inline-end: 5em`, `inset-inline-end: 0`) and no block in
  `rtl.less`. This is shorter and serves both directions, but it departs
  from how the rest of the theme is mirrored. Not tried.

What goes with it:

- Backport: the diff applies as it stands to 3.5, 3.4 and 3.3.
- The order of the numbers in a range is another fault, with its own
  report:
  [On Hebrew and Arabic pages, an article's page range in an issue's table of contents reads backwards](https://github.com/pkp/e2e/blob/main/docs/issues/U13-OJS18-rtl-toc-page-range-order.md).
  Its fix is in the same block of `rtl.less`, so the two diffs conflict:
  `git apply` refuses the second in either order. To take both, use
  [fix-both.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/fix-both.diff),
  which was tried on `main` too.
- A test: an issue page in a right-to-left language with one article
  without a cover and one with a cover, both with page numbers. The
  authors line up with the title, and the page numbers are at the entry's
  left edge and do not overlap the cover.
- Until it is fixed, a journal can put these rules in Settings ›
  "Website" › "Appearance" › "Advanced" › "Journal style sheet" (tried on
  `main` and 3.5, with and without a cover, with the same result as the
  fix; English pages keep their positions):

```css
@media (min-width: 768px) {
	body[dir="rtl"] .obj_article_summary { padding-left: 0; }
	body[dir="rtl"] .obj_article_summary .authors { padding-right: 0; padding-left: 5em; }
	body[dir="rtl"] .obj_article_summary .pages { right: auto; left: 0; }
}
```

Small: one block in one stylesheet.

## Evidence

- Kept script:
  `shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/walk.js`
  (helpers in `lib.js` beside it). It takes the Steps, with a picture it
  draws itself as the cover, and measures each entry. Modes that run alone
  after them: `neighbour` and `again` (read-only) and `sheet` (the style
  sheet).
  - main: `PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/walk.js [neighbour|again|sheet]`
    on an install freshly loaded from the default dataset; for 3.5, the
    same with `PKP_E2E_LINE=stable-3_5_0` in front.
  - Fix trial: `node bin/try-fix.js apply …/fix.diff ojs`, a reset, the
    walk, `neighbour`, `node bin/try-fix.js revert …/fix.diff ojs`,
    `again`, `neighbour`; then `fix-both.diff` applied, `again`, and
    reverted.
- Where it came from: a user of a journal running in Hebrew wrote to the
  PKP team, who passed it on directly on 2026-12-21. There is no GitHub
  issue.
- The walk also installs Persian, which it does not read. Persian pages
  were read by the script of the range's own report: the page numbers
  stand at x 1008 to 1040 there too.
- Walked on `main` and `stable-3_5_0`, in Chromium, on PostgreSQL (a
  database plays no part), from pkp/datasets 68c0a80 (2026-12-21). 3.5
  gave the same positions.
- Tips: OJS `main` dee1cf2291, `stable-3_5_0` 779e32b9e9, `stable-3_4_0`
  1f58386677, `stable-3_3_0` a75ac8122d.
- Code reads on 3.4 and 3.3: `rtl.less`, `article_summary.less` and
  `article_summary.tpl` have the same rules and markup, the cover's
  included. A dry run of `fix.diff`, and of `fix-both.diff`, applies on
  3.5, 3.4 and 3.3.
- Introduced: `git blame` of the `rtl.less` block gives afe2ceaec5. The
  rules it should have mirrored are older (a1a2888421, 2015-11-03).
- Upstream: pkp/pkp-lib, pkp/ojs and pkp/ui-library, issues and PRs, by
  "rtl", "right-to-left", "hebrew", "arabic", "persian", "page numbers",
  "rtl.less" and "article_summary". Read and not this fault:
  `pkp/pkp-lib#8699` (the search button's side), `pkp/pkp-lib#1906` (the
  right-to-left styles themselves).
- Not driven: 3.4 and 3.3, category pages, the home page's latest
  articles (`main`), OPS, and other themes. A theme that builds on the default
  theme's stylesheet inherits the fault (code).
