# With Eidos as the site's theme and no site name yet, the site's home and search pages are blank errors

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS
  - 3.5: none (no Eidos theme)
  - 3.4: none (code; no Eidos theme)
  - 3.3: none (code; no Eidos theme)
- **Introduced** `pkp/ojs#5784` for `pkp/pkp-lib#13242` · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U76 [A47](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a47)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

With Eidos as the site's theme, the site's home page and its search page
fail with a server error while "Site Name" is empty: every visitor gets
a blank page. A new install has no site name until the administrator
saves one. Login still opens, but reads "Sign in to your account at ."
with no name.

Nobody is told; the administrator finds out only by opening the site's
address. Saving a "Site Name" (Administration › "Site Settings" › "Site
Setup" › "Settings") ends it for good: the field is required, so it
cannot be emptied again.

It needs an administrator to choose Eidos for the site (a new install's
site theme is the Default Theme) before naming the site. The site's
theme can only be chosen while the install hosts no journal or more than
one. Each journal's own pages are not affected.

## Impact

- **Lost:** the site's home page and the search across all journals.
- **Who:** every visitor to the site's own address, on an install whose
  administrator picked Eidos for the site and has not named it yet.
- **Way round:** saving a "Site Name".

Medium: a public page fails for every visitor and nobody is told. It is
not low because the visitors lose the page; it is not high because it
needs an administrator to choose Eidos for the site, which a new install
does not do by itself, and lasts only until the site is named.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`. Its site has no "Site Name"
  (Administration › "Site Settings" › "Site Setup" › "Settings" shows the
  box empty), as on a new install. On an install where a name was saved,
  reload the dataset, or remove the name with
  `DELETE FROM site_settings WHERE setting_name = 'title';` (no screen
  can empty the field).
- A second enabled journal, created in step 2. With one journal the
  site's address opens that journal, and "Site Settings" has no
  "Appearance" or "Plugins" tab.

Steps:

1. Sign in as `admin`.
2. Open Administration › "Hosted Journals" › "Create Journal". Fill in
   "Journal title" `u76ir1214e Journal`, the initials, the contact's name
   and email, country "Canada" and "Path" `u76ir1214e`; tick English and
   "Enable this journal to appear publicly on the site"; press "Save".
3. Open Administration › "Site Settings" › "Plugins" and, under "Theme
   Plugins", tick "Eidos".
4. Open "Appearance" › "Theme", choose "Eidos" in "Theme" and press "Save".
5. Open the site's home page, `/index.php/index`.
6. Open the site's search page,
   `/index.php/index/search/search?query=education`.
7. Open the site's login page, `/index.php/index/login`.

**Expected**: steps 5 and 6 open the site's home page and search page
drawn by Eidos. While the site has no name, the pages name the
application instead, as the Default Theme does: its header shows the
"Open Journal Systems" logo and its page titles end in "Open Journal
Systems".

**Observed**: steps 5 and 6 answer `500` with an empty body, and the
browser shows a blank page. The server log (PHP 8.3) reads, for step 5:

```
Plugin APP\plugins\themes\eidos\EidosTheme failed to handle the hook TemplateManager::display
TypeError: APP\plugins\themes\eidos\EidosTheme::contextName(): Return value must be of type string, null returned in …/plugins/themes/eidos/EidosTheme.php:223
PHP Warning:  Undefined variable $getBlocks in …/cache/t_compile/268aaeb2546ccedf7ec165c05cfeaaec.php on line 2
Next Illuminate\View\ViewException: Value of type null is not callable (View: …/plugins/themes/eidos/templates/components/homepage-blocks/index.blade)
GET /index.php/index/en [500]
```

and for step 6 the same first two lines, then
`Uncaught TypeError: count(): Argument #1 ($value) must be of type Countable|array, null given`
in Eidos's `components/header/user-options.blade`. Step 7 opens the
login form, "Sign in to your account at .", with the page title
"Login |"; the log has the same first two lines, then warnings for the
undefined `$contextName` and `$eidosUrl`.

Saving "Site Name" `u76ir1214e Site` (Site Setup › "Settings") makes
both pages open, the name in the header, the footer and the page title.

## Cause

`EidosTheme::contextName()` (`plugins/themes/eidos/EidosTheme.php`,
lines 218–224) declares a `string` return and returns
`$this->request->getSite()->getLocalizedTitle()` on a site page. That
title is `?string` (`Site::getLocalizedTitle()`), and a new install has
none: `PKPInstall::createData()` applies the site schema's defaults, and
`title` in `lib/pkp/schemas/site.json` has no default (`contactName`
gets "Open Journal Systems" from its `defaultLocaleKey`). So on a site
page with no saved name the method throws a `TypeError`.

It is called from `EidosTheme::addTemplateData()`, the theme's
`TemplateManager::display` hook, on its second line, before the hook
shares `$contextName`, `$eidosUrl`, `$usesCustomFonts`, `$getBlocks` and
`$locales` with the views. `Hook::run()` catches a plugin's exception,
logs it ("failed to handle the hook", through
`PluginFailureHandler::logIfPluginFailure()`) and goes on, so the page
is still rendered, but without those variables. A view that calls or
counts one is fatal: `homepage-blocks/index.blade` calls `$getBlocks(…)`
and `header/user-options.blade`, in the header of every page drawn with
Eidos's full layout (`<x-layout>`), counts `$locales`. The login and
registration pages use Eidos's system layout, which only echoes the
missing variables, so they open with warnings.

The rule the Default Theme follows is to name the application when the
site has no name: `PKPTemplateManager::smartyTitle()` falls back to
`common.software` for the page title, and
`lib/pkp/templates/frontend/components/header.tpl` shows the
application's logo with "Open Journal Systems" as its text. Eidos has
no such fallback anywhere: besides `contextName()`, six of its
templates read the site title on their own (`header/mobile.blade`,
`footer/index.blade`, `indexSite.blade`, `userLogin.blade`,
`userRegister.blade`, `userRegisterComplete.blade`), which is why Login
reads "at .".

Reach:

- The site's other pages drawn with `<x-layout>` fail the same way
  while it has no name: its privacy statement (`/index/about/privacy`,
  when one is written), its announcements (when turned on for the site)
  and its custom pages from "Navigation Menus" (code).
- With no journal at all, a visitor to the site's address gets the same
  failure (the administrator is sent to "Hosted Journals" instead); with
  one journal, the site's search page still fails if Eidos was chosen
  before that journal was created (code).
- Journal pages are not reached: on them `contextName()` returns the
  journal's name, which is required (code; `publicknowledge` on Eidos
  walked with a named site).

## Proposed fix

Give `contextName()` the Default Theme's fallback, the application's
name, and let the six templates use the shared `$contextName` instead
of reading the site title themselves
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/eidos-site-without-name-server-error/fix.diff)):

```diff
     public function contextName(): string
     {
         $context = $this->request->getContext();
-        return $context
+        $name = $context
             ? $context->getLocalizedName()
             : $this->request->getSite()->getLocalizedTitle();
+        return $name ?: __('common.software');
     }
```

and in `header/mobile.blade`, `footer/index.blade`, `userLogin.blade`,
`userRegister.blade` and `userRegisterComplete.blade`:

```diff
-    $siteName = $currentContext ? $currentContext->getLocalizedName() : $site->getLocalizedTitle();
+    $siteName = $contextName;
```

(the three page templates spread the same expression over three lines),
and `indexSite.blade` prints `{{ $contextName }}` for the page's title
and its hidden heading instead of the site title.

This keeps the method's `string` contract, which the views rely on
(`$getStringSize($contextName)`, the page titles), and names the site the
way `PKPTemplateManager::smartyTitle()` and the Default Theme's header
already do. One name for the site, computed once, also means the header,
footer, page title and Login agree.

Tried on `main`: with the fix in, steps 5 and 6 open, the header,
footer and page titles naming "Open Journal Systems", and Login reads
"Sign in to your account at Open Journal Systems."; the hook failure is
gone from the log. A named site, and `publicknowledge` on Eidos, show
the same names with the fix in and out.

**Alternatives:**

- `return $name ?? '';`: ends the crash, but leaves an unnamed site with
  an empty header and footer, a home page titled "|" and Login's "at .",
  where the Default Theme names the application. Tried first; it worked
  for the crash only.
- Make `contextName()` return `?string`: moves the failure into
  `getStringSize(string $str)` and the views that concatenate it.
- Give `title` a `defaultLocaleKey` of `common.software` in
  `site.json`, as `contactName` has: new installs would get a name, but
  an existing unnamed install stays broken and Eidos keeps a typed method
  that trusts nullable data. Worth doing beside the fix, not instead.

**What goes with it:**

- No stored data to repair.
- The guard: a Planned scenario in U76 opening the site's home page under
  Eidos before a site name is saved. The plugin has no unit tests, and
  `contextName()` reads `$this->request`, so a unit test would need the
  request mocked; the e2e scenario is the cheaper guard.

Small: a fallback in one method and the same one-line change in six
templates of one plugin, with no data or API change.

## Evidence

- Kept script: [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/eidos-site-without-name-server-error/walk.js)
  with its helpers in `lib.js` beside it, taking Steps 1–7 and the
  control (the "Site Name" saved, both pages again) through the screens,
  as `admin`, on OJS: reset with
  `npm run fleet-prep -- --feature issues-ir1214e --dataset 3 --reset`,
  then
  `PROBE_FEATURE=issues-ir1214e PROBE_AGENT=ir1214e node bin/probe.js ojs shared/playwright/checks/issues/eidos-site-without-name-server-error/walk.js`
  (`neighbour` as its argument for the neighbour check). Walked on PHP
  8.3 and PostgreSQL; the fault does not depend on the database.
- Fix trial: `node bin/try-fix.js apply shared/playwright/checks/issues/eidos-site-without-name-server-error/fix.diff ojs`,
  then the walk and the neighbour check (`neighbour`) on a fresh dataset
  each, `node bin/try-fix.js revert … ojs`, and the neighbour check again
  on the reverted code. Two earlier versions were tried the same way:
  `?? ''` (steps 5 and 6 opened with an empty name, the home page titled
  "|"), then the fallback without `indexSite.blade` (the home page titled
  "| Open Journal Systems", its hidden heading empty). With the fix in,
  the unnamed site's home page is titled "Open Journal Systems | Open
  Journal Systems", as a named site's repeats its name (spec U76 A53, a
  separate fault in `layout/index.blade`).
- Tips: OJS `main` `a3434179fb` (lib/pkp `8b5643375d`, the Eidos plugin
  is part of the OJS repository); OJS `stable-3_5_0` `de74352074` (lib/pkp
  `ce61febf00`); `upstream/stable-3_4_0` `792fe5d38b`,
  `upstream/stable-3_3_0` `8c435cf489`; the default dataset at
  pkp/datasets `27ee8da6`.
- 3.5: the same script walked on the `stable-3_5_0` install of the
  default dataset (`PKP_E2E_LINE=stable-3_5_0`, `PROBE_RUN=r35`): "Theme
  Plugins" lists only "Default Theme", so the steps stop at step 3; its
  `plugins/themes/` holds only `default`. 3.4 and 3.3 read in the code:
  `git ls-tree upstream/stable-3_4_0 plugins/themes/` (and 3.3) lists only
  `default`.
- Introduced: `git blame` on `EidosTheme.php` lines 218–224 gives
  `7e31b4ebe5`, the squashed first commit of the theme ("pkp/pkp-lib#13242
  Eidos theme initial (#5784)"); the file has no earlier history.
- Upstream search (2026-12-14): pkp/pkp-lib, pkp/ojs and pkp/ui-library
  for "eidos site name", "eidos site title", "eidos contextName", "eidos
  site homepage error", "eidos theme error" and the TypeError's text; no
  issue or PR about this fault (pkp/pkp-lib#12684 and #13144 are other
  faults).
- Unverified: the registration page was not walked; the code gives it
  the login page's system layout and the same site-name read. The site's
  privacy, announcement and custom pages, the no-journal case and the
  one-journal search case are read in the code, not walked.
