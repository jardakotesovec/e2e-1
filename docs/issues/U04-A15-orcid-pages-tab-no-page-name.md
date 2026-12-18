# The "ORCID Authorization" page's browser tab shows only "| {journal name}"

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS (the "What is ORCID?" page too)
  - 3.4: OJS, OPS (code; the bundled ORCID Profile plugin, when enabled, both pages; OMP bundles none)
  - 3.3: OJS, OPS (code; the bundled ORCID Profile plugin, when enabled, both pages; OMP bundles none)
- **Introduced** not traced; in the ORCID Profile plugin since at least [0d4b7a6555](https://github.com/pkp/orcidProfile/commit/0d4b7a65552be2917dc468b61e9dcb7db9811f34) (2019-02-14). Moved into pkp-lib by [c79f538c51](https://github.com/pkp/pkp-lib/commit/c79f538c51e8300366732f993edcd84fa18a18ff) · `pkp/pkp-lib#9818` for `pkp/pkp-lib#9771` · 2023-10-06 · Erik Hanson (ewhanson)
- **Upstream** pkp/pkp-lib#13656 (merged into main 2026-12-16, not in 3.5, covering the "What is ORCID?" page only)
- **Tracked in** spec U04 [A15](https://github.com/pkp/e2e/blob/main/docs/specs/U04-orcid-integration.md#a15)
- **Checked** 2026-12-18, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A journal's public pages name themselves in the browser tab before the
journal's name: "About the Journal | Journal of Public Knowledge",
"What is ORCID? | Journal of Public Knowledge". The "ORCID
Authorization" page does not, signed in or out: its tab reads "| Journal
of Public Knowledge" ("| Public Knowledge Press" on a press, "| Public
Knowledge Preprint Server" on a preprint server), though the page's
heading shows its name.

ORCID sends the contributor back to "ORCID Authorization" after they
answer an authorization request. The page opens by its address on every
install, whether or not the journal has ORCID turned on, but nothing
links to it until it does.

The fix is one attribute in the page's template, the way the other
public pages already pass their title.

## Impact

- **Lost**: no work or data. The browser tab, the window title, the
  history and a bookmark's default name carry no page name and start
  with a stray "|". A screen reader announces that title when the page
  opens.
- **Who**: contributors to a journal, press or preprint server with
  ORCID turned on, when they come back from ORCID after authorizing or
  denying access. On 3.5, and on 3.4 and 3.3 where the bundled ORCID
  Profile plugin is enabled (OJS, OPS), also everyone who follows an
  ORCID email's "What is ORCID?" link.
- **Way round**: the page's own heading.

Low: the page title misleads while the page itself is right, and no
work or data is at stake.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (OJS). OMP and OPS are the same
  with their own names in brackets.
- `[general] sandbox = Off` in `config.inc.php` (the default). With it
  On, `OrcidHandler::verify()` and `updateScope()` return before
  rendering anything, so steps 3 and 5 give a blank page.
- The journal's own ORCID setting ("Enable ORCID functionality" under
  Settings › Users & Roles › "ORCID") stays as the dataset leaves it,
  unticked: the page opens by its address either way. Opened directly,
  without a link's token, "ORCID Authorization" shows the failure
  message a used or expired link shows.

Signed out:

1. Open `/index.php/publicknowledge/about` ("About" › "About the
   Journal" [OMP: "About the Press"; OPS: "About the Server"]) and read
   the browser tab.
2. Open `/index.php/publicknowledge/orcid/about` and read the heading
   and the browser tab.
3. Open `/index.php/publicknowledge/orcid/verify` and read the heading
   and the browser tab.

Signed in:

4. Press "Login" and sign in as `dbarnes`.
5. Open `/index.php/publicknowledge/orcid/verify` again and read the
   browser tab.

**Expected**: the browser tab names the page before the journal, as
steps 1 and 2 do: "ORCID Authorization | Journal of Public Knowledge"
at steps 3 and 5.

**Observed**: at steps 3 and 5 the browser tab reads the "|" separator
and the context's name alone:

```
| Journal of Public Knowledge             (OJS)
| Public Knowledge Press                  (OMP)
| Public Knowledge Preprint Server        (OPS)
```

The heading reads "ORCID Authorization", and the page "Your ORCID iD
could not be verified. The link is no longer valid."

Control: at step 1 the browser tab reads "About the Journal | Journal
of Public Knowledge" ("About the Press | Public Knowledge Press",
"About the Server | Public Knowledge Preprint Server"), and at step 2
"What is ORCID? | Journal of Public Knowledge" (the press's and the
server's names on OMP and OPS). [3.5: step 2's tab reads "| Journal of
Public Knowledge" too.]

## Cause

The frontend header builds the browser tab's title from the page title
its includer passes. `lib/pkp/templates/frontend/components/header.tpl`
line 23 translates `$pageTitle` into `$pageTitleTranslated` when the
includer gives no translated title, and `headerHead.tpl` prints
`{$pageTitleTranslated|strip_tags}`, then `| {context name}` on every
page but the home page.

`lib/pkp/templates/frontend/pages/orcidVerify.tpl` line 11 includes the
header with no `pageTitle`, and neither `OrcidHandler::verify()` nor
`updateScope()` (`lib/pkp/pages/orcid/OrcidHandler.php`), the two
methods that render it, assigns one, so `$pageTitleTranslated` is
empty. The template already has the page's name: it passes
`orcid.verify.title` to the breadcrumb (line 14) and prints it as the
heading (line 16).

The other public pages set their title one of two ways: in the include,
as `userLogin.tpl` does (`pageTitle="user.login"`), or in the handler,
as `RegistrationHandler` does for `userRegisterComplete.tpl`, and since
`93b3d05cb4` (`pkp/pkp-lib#13656`) `OrcidHandler::about()` for
`orcidAbout.tpl`. The ORCID templates came from the ORCID Profile
plugin, which did neither (Introduced).

Pages the fault reaches:

- "ORCID Authorization" from `orcid/verify`: checked on screen (the
  failure message). Its success message, with the ten-second return to
  the home page, renders the same template (checked in the code).
- "ORCID Authorization" from `orcid/updateScope`, the re-authorization
  link's landing, renders the same template (checked in the code).
- The site-level "ORCID Authorization" address fails on the server
  whether or not "Enable ORCID functionality site-wide" is ticked (spec
  U04
  [A31](https://github.com/pkp/e2e/blob/main/docs/specs/U04-orcid-integration.md#a31)),
  so its title is never reached.
- "What is ORCID?" (`orcid/about`): names itself on `main` (checked on
  screen); on 3.5, which lacks `93b3d05cb4`, its tab reads "| Journal
  of Public Knowledge" (checked on screen), and its site-level twin's
  tab is empty, since the header adds no name without a context
  (checked on screen 2026-12-01; the 3.5 handler and templates are
  unchanged since, checked in the code).
- Every other frontend page in pkp-lib, OJS, OMP and OPS passes or
  assigns `pageTitle` or `pageTitleTranslated`, except
  `userConfirmActivation.tpl`, whose header include passes no title
  and whose handler assigns none; it gives an unassigned `$pageTitle`
  to its breadcrumb (a separate report,
  [U02 A2](https://github.com/pkp/e2e/blob/main/docs/issues/U02-A2-activation-pages-no-heading.md)).
  The home pages, the site index and OJS's LOCKSS and CLOCKSS pages set
  `pageTitleTranslated` themselves (checked in the code).

## Proposed fix

Pass the page's heading key as its title in the template's header
include
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/orcid-pages-tab-no-page-name/fix.diff)):

```diff
--- a/lib/pkp/templates/frontend/pages/orcidVerify.tpl
+++ b/lib/pkp/templates/frontend/pages/orcidVerify.tpl
-{include file="frontend/components/header.tpl"}
+{include file="frontend/components/header.tpl" pageTitle="orcid.verify.title"}
```

The key is the one the page already gives its breadcrumb and heading,
so the tab, the breadcrumb trail and the heading read the same in every
language that translates them. One line covers both methods that
render the template, `verify()` and `updateScope()`, and any later path
that renders it. The template is shared by the three apps. The change
touches no API, no hook and no stored data.

A parameter on the include reaches a theme whose header is a Blade
view, the case `pkp/pkp-lib#13656` came from:
`PKP\core\blade\SmartyTemplate::_subTemplateRender()` (line 83) merges
an `{include}`'s parameters into the Blade view's data, so the header
gets `$pageTitle` either way (checked in the code; no theme shipped
with the apps has a Blade header).

The fix was tried on `main` on the three apps. At steps 3 and 5 the
browser tab read "ORCID Authorization | Journal of Public Knowledge"
("| Public Knowledge Press" and "| Public Knowledge Preprint Server"
after the name on OMP and OPS). The other public pages' titles,
"What is ORCID?" included, did not change.

**Alternatives**:

- Assigning `pageTitle` `orcid.verify.title` in `verify()` and
  `updateScope()`, as `93b3d05cb4` does in `about()`: the same result
  and the same style as `about()`, with two assignments for the one
  template the include line covers.
- A fallback in `headerHead.tpl` that drops the leading "|" when the
  title is empty: it hides the missing name instead of supplying it.

**What goes with it**:

- 3.5 has the same template, and the diff applies there as written.
  3.5 also needs `93b3d05cb4`'s one line in `about()` (the ORCID part
  of `pkp/pkp-lib#13656`), or the same attribute on `orcidAbout.tpl`'s
  include (`pageTitle="orcid.about.title"`), for "What is ORCID?".
- 3.4 and 3.3 carry the pages in the ORCID Profile plugin
  (pkp/orcidProfile `templates/orcidAbout.tpl` and `orcidVerify.tpl`),
  where the same change takes the plugin's keys
  `plugins.generic.orcidProfile.about.title` and
  `plugins.generic.orcidProfile.verify.title`.
- A check of the browser tab in the e2e tests of the ORCID pages (a
  **Planned** item in the spec).

This is a proposal; the team decides.

Small: one line in one shared template, tried on the three apps.

## Evidence

- The walk, a Playwright script that takes the Steps on an install
  loaded from PKP's default test dataset:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/orcid-pages-tab-no-page-name/walk.js)
  with its helper in `lib.js` beside it, run with
  `PROBE_FEATURE=<dataset fleet feature> PROBE_AGENT=<id> bin/app-lock.sh shared ojs,omp,ops -- node bin/probe.js all shared/playwright/checks/issues/orcid-pages-tab-no-page-name/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5). It records each
  page's address, HTTP status, browser tab, raw `<title>`, heading and
  breadcrumb trail. `MODE=nb` runs the neighbour check alone: signed
  out, the tabs of the journal's other public pages ("What is ORCID?"
  among them) and of the site's index and Login pages. Run with the fix
  in and out on the `main` tips below, each of the eleven pages had the
  same status, tab and heading both times, with no server log line
  (the Announcements page answers 404 both times, since the dataset
  leaves announcements off).
- `fix.diff` paths start at the app root (`a/lib/pkp/…`); in a pkp-lib
  clone apply it with `-p3`. It applies to the 3.5 template as written
  (`patch --dry-run`).
- Walked 2026-12-18 on PostgreSQL, each install freshly loaded from
  pkp/datasets
  [4442b7e](https://github.com/pkp/datasets/commit/4442b7e22a8fcf78af4b837e4c0b717fbd582242) (2026-12-08),
  on `main` and `stable-3_5_0`, OJS, OMP and OPS, with `sandbox = Off`
  and ORCID off in each journal. Server log: on `main` only the
  handler's own `OrcidHandler::verify = No author found with supplied token`
  at steps 3 and 5 (the tokenless address); on 3.5 only
  `Undefined array key "redirectContextId"` in `SiteDAO.php` line 130,
  from the dataset's site row (PHP 8.3; a separate report,
  [U60 A3](https://github.com/pkp/e2e/blob/main/docs/issues/U60-A3-site-settings-save-logs-redirect-warning.md)).
- Branch tips: main OJS 4c408499cf, OMP c0cae0ae94, OPS 514edca65c
  (lib/pkp 1053851c56); 3.5 OJS e674e90135, OMP 1cd9cfbb7e, OPS
  174984c98e (lib/pkp 9d0bd86381); read 2026-12-01: 3.4 OJS 5562ca3959,
  OMP 1234b7fed, OPS ae94f46ceb (lib/pkp 875733ba76); 3.3 OJS
  93dbc583ca, OMP b94ac30df, OPS 5489f8f980 (lib/pkp 6ef2dd2cdb).
- `main` (code): `OrcidHandler::about()` assigns `pageTitle`
  `orcid.about.title` (line 135, `93b3d05cb4`); `verify()` and
  `updateScope()` assign none; `orcidAbout.tpl` and `orcidVerify.tpl`
  still include the header without a title (line 11).
- 3.5 (code): `pkp/pkp-lib#13656` is not on `stable-3_5_0` (no
  backport in its log); `about()` assigns no title. Since 2026-12-01
  the ORCID handler, both templates, `header.tpl` and `headerHead.tpl`
  changed only in `484233fe68`, which escapes `$orcidAPIError` in
  `orcidVerify.tpl`.
- The Blade path (main, code): `PKPTemplateManager` sets
  `SmartyTemplate` as Smarty's template class (line 193), and its
  `_subTemplateRender()` renders an included template that resolves to
  a `.blade` view with `array_merge($this->getTemplateVars(), $data)`,
  `$data` being the include's parameters. pkp-lib, OJS, OMP and OPS
  ship no Blade header, so this was not driven. 3.5 has no
  `classes/core/blade/`.
- 3.4 and 3.3 (code, read 2026-12-01): lib/pkp has no ORCID pages and
  no site-wide ORCID setting; `header.tpl` and `headerHead.tpl` build
  the title the same way. OJS and OPS bundle the ORCID Profile plugin,
  pinned at f0c6c3d on `upstream/stable-3_4_0` (re-read 2026-12-18) and
  at 4a8e07c on `upstream/stable-3_3_0` (read 2026-12-01 at the earlier
  pin 496ca1af31, not re-read), the same commit in both apps. Its
  `templates/orcidAbout.tpl` and `orcidVerify.tpl` include the header
  without a title (line 11 at both commits), and its handler's
  `about()` and `orcidVerify()` assign none (`OrcidProfileHandler.php`
  on 3.4, `pages/OrcidHandler.inc.php` on 3.3). There the fault needs
  the plugin enabled. OMP bundles no ORCID plugin on 3.4 or 3.3.
- Introduced: in pkp/orcidProfile the templates' history on the
  default branch starts at 0d4b7a6555 ("port PR to stable-3_1_2"),
  which already includes the header without a title; older history was
  not read.
- Upstream: `pkp/pkp-lib#13656` (merged 2026-12-16 as `93b3d05cb4`)
  also changes `LoginHandler`; its ORCID part is the one line in
  `about()`. `pkp/pkp-lib#13754` (open) is about the "What is ORCID?"
  link on the profile form opening the authorization window, not the
  title. `pkp/pkp-lib#13283` (closed, a collector for ORCID fixes in
  3.5) does not cover the title. Searched again 2026-12-18 in
  pkp/pkp-lib and pkp/ojs for the "ORCID Authorization" title,
  `orcidVerify` and `OrcidHandler` `verify` with `pageTitle`: nothing
  else.
- Not driven: the "ORCID Authorization" page's success message and the
  `updateScope` landing (orcid.org is unreachable from the test
  installs); the site-level "What is ORCID?" on `main` after
  `93b3d05cb4` (read in the code: the handler line applies at the site
  level, and the header adds no name without a context); a theme with a
  Blade header; other languages; MySQL not checked (the fault is in a
  template).
