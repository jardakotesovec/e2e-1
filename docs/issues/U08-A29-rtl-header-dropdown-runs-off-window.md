# In a right-to-left language the header menu's lists open rightwards, and the first item's list runs off the window

- **Severity** low
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** `pkp/ojs#1835` and `pkp/omp#500` for `pkp/pkp-lib#3374` · [9dae4c9431](https://github.com/pkp/ojs/commit/9dae4c9431f469f455d016fe8649bb100fcee842) (OJS, inherited by OPS), [25588f9e63](https://github.com/pkp/omp/commit/25588f9e633ed48ee549c02d7fe31935fbcac2dc) (OMP) · 2018-02-13 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-17)
- **Tracked in** spec U08 [A29](https://github.com/pkp/e2e/blob/main/docs/specs/U08-navigation-menus-and-site-chrome.md#a29)
- **Checked** 2026-12-17, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

On a journal, press or preprint server read in a right-to-left
language such as Arabic, the default theme's header menu runs from the
right of the screen, but an item's list still opens from the item's
left edge and runs rightwards.

When a manager has moved "About", the only item with a list, to the
top of the menu order, it is drawn rightmost, and pointing at it shows
its list running past the window's right edge. The list's box runs off
the screen and its entries' text sits at that box's right side, so
every entry is cut short and "Contact", the list's last entry, does not
show at all. The page cannot be scrolled sideways to bring them back.
Opened from the keyboard, the list lands in the same place.

Nothing is lost: a click on "About" opens the list inside the window,
and Tab reaches each entry. In the menu as shipped, with "About" last
in the order and so drawn leftmost, the list opens on the wrong side,
over the neighbouring items, and stays readable.

## Impact

- **Lost.** Nothing. A visitor who only points at the rightmost item,
  or a sighted keyboard user, cannot read its entries; each entry still
  opens its page when clicked or reached with Tab and Enter.
- **Who.** Visitors to a site whose interface language is written from
  right to left (Arabic, Persian, Hebrew and others), in a browser
  viewport from 993 to about 1,430 pixels wide (most laptops), once a
  manager has put "About" (or another item with a list) first in the
  "Primary Navigation Menu". The upper bound depends on the first
  item's label, not on the number of items. In the default order only
  the list's side, the spacing and the highlight bar are wrong.
- **Way round.** Click the item rather than only pointing at it, which
  opens the whole list inside the window. Or widen the window, zoom the
  page out, or read the site in a left-to-right language.

Low: nothing is lost and every entry can still be opened; a team that
counts a list read by pointing alone as the task would rate it medium.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`: OJS, OMP or OPS, context
  `publicknowledge` (English and French (Canada)).
- Arabic installed and offered on the context, which the dataset lacks:
  - signed in as `admin`, Administration › "Site Settings" › "Site
    Setup" › "Languages" › "Install Locale", tick "Arabic/العربية
    (ar)", "Save";
  - signed in as `rvaca` (manager), Settings › "Website" › "Setup" ›
    "Languages", tick "UI" on the Arabic row.
- A browser viewport 1280 × 900 pixels, wide enough for the desktop
  menu (more than 992 pixels). The positions below are those of a
  1280-pixel viewport; a 1280-pixel window with a vertical scrollbar
  gives a narrower one.

On the Arabic pages the page's own texts are in Arabic, but the menu's
items keep their English names: from the right of the screen, "Home",
"Current", "Archives", "About" on OJS ("Home", "Catalog", "About" on
OMP; "Home", "Archives", "About" on OPS). "About" is the item with a
small triangle before it.

The menu as shipped ("About" last in the order, so leftmost on screen):

1. Signed out, open `/index.php/publicknowledge/ar`. The page runs from
   right to left.
2. Point at "About", then at the list's first entry ("About the
   Journal", "About the Press", "About the Server").
3. Open the page again and move the pointer off the header, onto the
   page's lower half. Press Tab until "About" has focus, then Enter,
   then the Down arrow.

"About" first in the order (rightmost on screen):

4. Signed in as `rvaca`, Settings › "Website" › "Setup" › "Navigation",
   press "Primary Navigation Menu". In "Assigned Menu Items", drag
   "About" by its handle to the top of the list, at the top level, and
   "Save". Before saving, check that "About" is the first line, level
   with the items below it (not indented under "Home"), with its five
   entries indented under it.
5. Signed out, open `/index.php/publicknowledge/ar` again. "About" is
   now the rightmost item. Point at it, then at the list's first entry.
6. As step 3.

[On 3.5 the dataset's menu has no "Home" item, and the menu window of
step 4 is the older one, with the same names.]

**Expected:** each list opens under its item with its right edge at the
item's right edge and runs leftwards, the mirror of English, where it
opens at the item's left edge and runs rightwards. No list leaves the
viewport. The items are evenly spaced, and the first item's text lines
up with the right edge of the site's name above it. The entry pointed
at shows its highlight bar at its right edge, where its text starts.

**Observed** (main; the same pointed at and from the keyboard):

- Steps 2 and 3: the list's left edge sits at the item's left edge
  (x 928 on OJS) and the list runs rightwards to x 1138, under
  "Archives" and "Current".
- Steps 5 and 6: the list runs from x 1144 to x 1354 on OJS and OPS
  (1151 to 1361 on OMP), 74 pixels (OMP 81) past the viewport's right
  edge. Each entry's text ends at x 1344, 64 pixels (OMP 71) past the
  edge: "Contact" (x 1293 to 1344) does not show at all and
  "Submissions" shows only its first 21 pixels ("Sub"). The page is
  exactly 1280 pixels wide, so it cannot be scrolled sideways.
- Spacing, counted in menu order: on OJS and OPS the space between the
  first two items and the space between the last two are 4 pixels,
  where English has 18 (OJS's middle space stays 18). On OMP the space
  between the first two items is 25 pixels and between the last two 4.
- The highlight bar of the entry pointed at is on its left edge (a
  4-pixel `border-left`, no `border-right`).

With the list of step 5 open, the entries still work: a press on the
part of the "Contact" row still on screen (blank) opens the "Contact"
page, and from the keyboard Tab moves through the five entries, with
focus on "Contact" off the screen, and Enter opens it. Clicking "About"
while pointing at it opens the list at x 1065 to 1275, inside the
viewport.

On 3.5 the same steps give the same positions. On OMP and OPS, whose
3.5 menu has two items, the list of step 2 already runs 5 and 13 pixels
past the viewport.

## Cause

The default theme places an item's list in two ways, both written for
left to right, and its right-to-left stylesheet mirrors neither.

Pointed at, the list is placed by `plugins/themes/default/styles/head.less`
(main lines 381–393): `.pkp_navigation_primary > li:hover ul` sets
`left: 0` and `transform: translate3d(7px, 40px, 0px)`, and the first
item `translate3d(-7px, 40px, 0px)`, which puts the list's left edge at
the toggle's left edge ("Reproduce positioning of dropdown menu from
Popper.js").

Opened from the keyboard or by a click, the list is placed by
Bootstrap 4's dropdown with Popper.js
(`plugins/themes/default/js/lib/bootstrap/dropdown.js`). Its
`_getPlacement()` uses `bottom-start`, the toggle's left edge, unless
the list carries the class `dropdown-menu-right`, which gives
`bottom-end`. `toggleDropdowns()` in `plugins/themes/default/js/main.js`
adds `dropdown-menu` to each list and never `dropdown-menu-right`, so
Popper opens it from the left in every language.

`plugins/themes/default/styles/rtl.less`, which applies under
`body[dir="rtl"]`, has only `ul { text-align: right; }` for the primary
menu. That right-aligns each entry's text, so the text sits in the part
of the list that is off the screen. It also leaves head.less's other
left-to-right rules as they are: the first toggle's
`margin-left: -0.5em` and the last's `margin-right: -0.5em`
(lines 366–378), which make the 4-pixel spaces, and the entries'
`border-left` highlight bar (`.pkp_nav_list ul a`, line 296). OMP's
rtl.less replaces the first item's margins with
`margin-left: 1em; margin-right: 0`, which makes its 25-pixel space between the first two
items, and, since `pkp/pkp-lib#13008`, gives its hovered first list
`translate3d(14px, 40px, 0px)`: both still anchor the list at the left.

The anchoring was lost with the move to Bootstrap dropdowns
(`pkp/pkp-lib#2085`, 2017). Before it, rtl.less anchored an opened
list at the right
(`[aria-expanded="true"] > ul { right: 0; left: auto; }`).
After it, lists did not show at all in Arabic, and `pkp/pkp-lib#3374`
removed those rules so that they would. That made them show, from the
left, and nothing told Popper to place them from the right.

Reach:

- Every item with a list in the primary menu, on every page that uses
  the default theme's header (checked on screen for "About", at both
  ends of the menu).
- The user menu (the username's list, signed in): rtl.less puts it at
  the window's left, and its list opens rightwards from there, inside
  the window (checked on screen in Arabic). Only its highlight bar is
  on the left.
- A narrow window (992 pixels or less) shows every list open inside the
  folded menu and is not affected (checked on screen).
- Other themes, OJS's `eidos` among them, were not checked. Themes
  that load the default theme's stylesheet as their parent inherit the
  fault (code).

## Proposed fix

Mirror the menu in `rtl.less`, and tell Bootstrap to place the primary
menu's lists from the right in a right-to-left page. The theme ships in
each app, so the change goes to OJS, OMP and OPS:
[fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/fix-ojs.diff),
[fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/fix-omp.diff),
[fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/fix-ops.diff).

In `js/main.js`, `toggleDropdowns()`:

```diff
 		var $nav = $('#navigationPrimary, #navigationUser'),
-		$submenus = $('ul', $nav);
+		$submenus = $('ul', $nav),
+		isRtl = $('body').attr('dir') === 'rtl';
 ...
 					$submenu
 						.addClass('dropdown-menu')
 						.attr('aria-labelledby', id);
 
+					// In a right-to-left language, open the primary menu's
+					// dropdowns from the toggle's right edge ("bottom-end")
+					if (isRtl && $submenu.closest('#navigationPrimary').length) {
+						$submenu.addClass('dropdown-menu-right');
+					}
 ...
-						.removeClass('dropdown-menu')
+						.removeClass('dropdown-menu dropdown-menu-right')
```

In `styles/rtl.less`, under `body[dir="rtl"]`, a block for wide windows
that mirrors head.less's:

- the entries' highlight bar and padding on the right;
- the first toggle's negative margin on its right side and the last
  toggle's on its left side (an only item keeps both);
- the hovered list opened from the toggle's right edge.

OMP's own first-item rules are replaced by the same block. The hovered
list sets only `left` and `transform`:

```less
			> li:hover ul {
				left: 100%;
				transform: translate3d(calc(~"-100% - 7px"), 40px, 0px);
			}

			// The first toggle has a negative margin instead
			> li:first-child:hover ul {
				transform: translate3d(calc(~"-100% + 7px"), 40px, 0px);
			}
```

`left: 100%` is the item's right edge, and `-100%` in the transform is
the list's own width, so the list's right edge meets the toggle's. Only
these two properties are set because Popper sets both inline on a list
it has opened, and this Bootstrap build leaves them there when the list
closes (it removes only `.show`; `destroy()` runs on `dispose()` alone).
A rule with `right: 0` would meet that leftover inline `left: 0`; the
box is then over-constrained, the browser drops `left` in a
right-to-left box, and Popper's offset lands from the wrong edge. An
earlier version of this fix did that: opened from the keyboard, closed,
then pointed at, the list sat at x 876 to 1086 instead of under its
item. With `left` and `transform` only, the inline values and the
stylesheet agree, since both now place the list at the toggle's right
edge.

Tried on main in OJS, OMP and OPS. With the fix in, steps 2 to 6 show
the Expected: each list's right edge at its toggle's right edge
(x 1017 to 1227 under the first item), inside the viewport, pointed at
and from the keyboard, 18 pixels between all items, the bar on the
right. In one page load, opening "About" from the keyboard, closing it
with Escape or with Enter, then pointing at it, and clicking "About"
while pointing at it, all give the same place. English pages, the user
menu's position and the narrow-window menu read the same with the fix
in and out. Only the user menu's highlight bar moves to the right in
Arabic.

Alternatives:

- `right: 0; left: auto` for the hovered list, with or without
  `:not(.show)`: misplaced after a keyboard open and close, as above.
- Removing Popper's inline styles or disposing of its instance on
  `hidden.bs.dropdown`: more script around Bootstrap's lifecycle, and
  the stylesheet alone is enough.
- Logical properties in head.less (`inset-inline-start`,
  `margin-inline-start`) instead of overrides: it rewrites the
  left-to-right stylesheet, and the `translate3d` offsets have no
  logical form.
- Popper's `preventOverflow` with the viewport as boundary: it would
  pull the first list back into the window, still on the wrong side,
  and do nothing for the other items.

What goes with it:

- Backport: on 3.5, 3.4 and 3.3 `toggleDropdowns()` works on `$(this)`
  and turns the item's link into the toggle; it has no `$submenu`, so
  the main.js hunk is rewritten there (`isRtl` included), not moved.
  The rtl.less block applies as it stands on 3.5 and 3.4. On 3.3 the
  hovered list is placed with `left: 0.5em` (the first item's
  `-0.5em`) rather than a transform, so the mirror there is
  `left: auto; right: 0.5em` (the first item's `right: -0.5em`), and
  the leftover-inline case above needs checking on that branch.
- A test: an Arabic page with a list on the first item, its list inside
  the window and aligned at its toggle's right edge, pointed at, from
  the keyboard, and after a keyboard open and close.

Medium: two files in each of three app repositories.

## Evidence

- Kept script: `shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/walk.js`
  (helpers in `lib.js` beside it). It takes the Steps through the
  screens and measures the header with each list open. Two more modes
  run alone: `neighbour` reads, changing nothing, English with "About"
  first, the user menu in English and Arabic, and the narrow window in
  Arabic; `sequences` runs, in Arabic with "About" first, the keyboard
  open and close then pointing, a click while pointing, Tab to
  "Contact" and Enter, and a press on the on-screen part of the
  "Contact" row.
  - main: `npm run fleet-prep -- --feature issues-rtl1 --dataset 3 --reset`, then
    `PROBE_FEATURE=issues-rtl1 PROBE_AGENT=rtl1 bin/app-lock.sh exclusive <app> -- node bin/probe.js <app> shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/walk.js [neighbour|sequences]`
  - 3.5: `PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-rtl1-3_5 --dataset 3 --reset`, then
    `PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-rtl1-3_5 PROBE_AGENT=rtl1 node bin/probe.js <app> shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/walk.js`
  - Fix trial, one app at a time under the exclusive lock: reset,
    `node bin/try-fix.js apply …/fix-<app>.diff <app>`, the walk
    (`PROBE_RUN=fix`), `neighbour` (`nb-in`), `sequences` (`seq-in`),
    `node bin/try-fix.js revert …/fix-<app>.diff <app>`, `neighbour`
    (`nb-out`), `sequences` (`seq-out`), reset; status clean before and
    after. The `neighbour` screenshots of English, the user menu in
    English and the narrow window were byte-identical with the fix in
    and out. The first version of the fix (`right: 0` under
    `:not(.show)`) was tried the same way and failed `sequences` on OJS
    (x 876 to 1086 after a keyboard open, Escape and pointing).
- Tips walked: main OJS `a64787c2a0`, OMP `adc2134af`, OPS `88b113710e`
  (each with the `pkp/pkp-lib#13008` merge); 3.5 OJS `343262868b`, OMP
  `224ade7e2`, OPS `55a1768b13` (the same). Walks in Chromium on the
  test installs' PostgreSQL; the fault is in the stylesheet and the
  theme's script.
- 3.4 and 3.3 read in the code, on pkp's branches after the
  `pkp/pkp-lib#13008` merge (raw files from GitHub at OJS `037fcfda38` /
  `bb6dab84e3`, OMP `7fb5587d1d` / `a6a40552c9`, OPS `035593997e` /
  `ebf8adaaca`): `rtl.less` has only `text-align: right` for the
  primary menu (OMP also its left first-item rule), `head.less` anchors
  the hovered list at the left (3.4 `left: 0` and the `7px` / `-7px`
  transforms; 3.3 `left: 0.5em` / `-0.5em`), and `main.js` never adds
  `dropdown-menu-right`.
- Introduced: `git log` of `rtl.less` in OJS and OMP; `9dae4c9431` and
  `25588f9e63` removed the `[aria-expanded="true"] > ul { right: 0 }`
  rules; the Bootstrap switch is OJS `06651fb450` (`pkp/pkp-lib#2085`,
  2017-08-30). `pkp/pkp-lib#3374` and `pkp/ojs#1831` (read on GitHub)
  report the lists not showing in Arabic in OJS 3.1. Whether 3.0 opened
  a pointed-at list at the right in Arabic was not checked, hence
  "defect".
- Upstream search 2026-12-17 in pkp/pkp-lib, pkp/ojs, pkp/omp, pkp/ops
  and pkp/ui-library: `pkp/pkp-lib#3374` (closed 2018, the lists not
  showing), `pkp/pkp-lib#7733` (Manuscript theme's user menu over the
  title) and `pkp/pkp-lib#8699` (the search link's side) are other
  faults.
- The width range in Impact is computed, not walked. The list is
  15em (210 pixels) wide and starts at the first toggle's left edge;
  with "About" (a 69-pixel toggle) its right edge is 134 pixels right of
  the content's right edge. The content is 952 pixels wide from 992
  pixels and 1,160 from 1,200, centred, so the list leaves the viewport
  below 1,160 + 2 × 134 ≈ 1,428 pixels. A longer first label lowers
  that bound.
- The menu's English names on the Arabic pages: the dataset's items
  carry `titleLocaleKey`, and `PKPNavigationMenuService::setAllNMILocalizedTitles()`
  sets titles for the context's form languages only (English and
  French), Arabic being offered for the interface alone; not looked at
  further.
- Unverified: why a click on "About" while pointing at it opens the
  list inside the window and a keypress does not (a guess: Popper's
  `preventOverflow` can measure the list only when the hover rule
  already shows it); right-to-left languages other than Arabic (they
  set the same `dir="rtl"`); themes other than the default; the 3.3
  backport.
