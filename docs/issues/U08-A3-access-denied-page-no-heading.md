# The access-denied page a signed-in user gets has an empty heading and an unnamed browser tab

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: none
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** not traced; present since at least [325751be21](https://github.com/pkp/pkp-lib/commit/325751be218d1d6fcb53bd929a37f373e07e363b) (2016-02-03)
- **Upstream** none found (2026-12-15)
- **Tracked in** spec U08 [A3](https://github.com/pkp/e2e/blob/main/docs/specs/U08-navigation-menus-and-site-chrome.md#a3)
- **Checked** 2026-12-15, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-15: `main` no longer shows the fault. The Eidos theme's
change (`pkp/pkp-lib#13242`,
[7c9ea6c85a](https://github.com/pkp/pkp-lib/commit/7c9ea6c85aba499c192aa0b832123b7d3c431fda),
2026-12-01) moved the page to a new system message template and named
it "Error", in the heading, the breadcrumb and the tab. `stable-3_5_0`
does not have that change, and its page is still unnamed. Walked again
on both. The proposed fix now targets 3.5 and names the page "Error",
as `main` does; it was tried on `stable-3_5_0`. Affects, Steps, Cause and Proposed
fix are rewritten to match.

## Summary

A signed-in user who opens a page their role may not see gets the
access-denied page. Its heading is empty, its breadcrumb ends "Home /"
with nothing after it, and the browser tab shows only the journal's
name, or nothing at all on the site's own pages. Below that, the page
reads "The current role does not have access to this operation.".

The page has no name anywhere, so a screen reader announces a heading
with no text and a list of tabs shows a tab without a name.

A page refuses a signed-in user this way whenever their role may not
open it: a settings or administration address opened by a role without
access, an old bookmark, a link a colleague sent, a role that has since
been removed. A refused file download answers a bare "403 Forbidden"
instead, and a signed-out visitor is sent to Login.

## Impact

- **Lost.** The page's name, in the heading, the breadcrumb and the
  browser tab. The refusal itself is shown and is correct.
- **Who.** Any signed-in user refused a page, in any role, on the
  journal's, press's, server's or site's pages, now and then in
  ordinary use.
- **Way round.** None is needed: the sentence says what happened, and
  the header's menus and the breadcrumb's "Home" lead on.

Low: a page title is missing while the outcome is shown correctly. It
would be medium if the team rates every page that fails WCAG 2.4.2 Page
Titled at that level.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `stable-3_5_0`: OJS, OMP or OPS,
  context `publicknowledge`.

Steps:

1. Sign in as `dbuskins`, a section editor of the journal (a series
   editor on the press, a moderator on the preprint server). The role
   has no access to the context's settings or to the site's
   administration.
2. Type the address of the journal's settings,
   `/index.php/publicknowledge/en/management/settings/context` (the page
   a manager opens from Settings › "Journal").
3. Type the address of the site's administration,
   `/index.php/index/en/admin`.

**Expected.** In both steps, a page headed with its name, "Error" as
on `main`, under the breadcrumb "Home / Error", in a browser tab titled
"Error | Journal of Public Knowledge" (step 3: "Error"); then "The
current role does not have access to this operation.".

**Observed.** Both steps land on
`…/user/authorizationDenied?message=user.authorization.roleBasedAccessDenied`
(step 2 under `/index.php/publicknowledge/en/`, step 3 under
`/index.php/index/en/`), which answers 200 and shows:

```
Home /
The current role does not have access to this operation.
```

Its level-one heading is there but empty. The browser tab reads "|
Journal of Public Knowledge" in step 2 ("| Public Knowledge Press", "|
Public Knowledge Preprint Server") and is empty in step 3.

On `main`, the same steps give the Expected page, headed "Error".

## Cause

On `stable-3_5_0`, the generic message page,
`lib/pkp/templates/frontend/pages/message.tpl`, takes its name from the
template variable `pageTitle`, a locale key. It passes it to the
breadcrumb and prints it in the heading. For the tab,
`frontend/components/header.tpl` (line 23) translates it into
`$pageTitleTranslated` when that is not already set, and
`frontend/components/headerHead.tpl` prints that as the tab's title,
followed by " | " and the context's name on a context's pages:

```smarty
	{include file="frontend/components/breadcrumbs.tpl" currentTitleKey=$pageTitle}
	<h1>
		{translate key=$pageTitle}
	</h1>
```

`PKP\pages\user\PKPUserHandler::authorizationDenied()`
(`lib/pkp/pages/user/PKPUserHandler.php`, from line 59 on
`stable-3_5_0`) shows the refusal through that page and assigns only
the message, at line 73:

```php
        $this->setupTemplate($request);
        $templateMgr = TemplateManager::getManager($request);
        $templateMgr->assign('message', $authorizationMessage);
        return $templateMgr->display('frontend/pages/message.tpl');
```

With no `pageTitle`, the heading, the breadcrumb's last part and the
tab's title before " | " are empty. On the site's pages there is no
context name to follow the " | ", so the tab is empty. OJS, OMP and OPS
all route `user/authorizationDenied` to this method (`pages/user/index.php`);
none of their `UserHandler` subclasses overrides it.

The method has never assigned a title, since it came into pkp-lib in
2012, and its start before that is not traced. The empty title has
shown as an empty heading since at least 325751be21
(`pkp/pkp-lib#996`, the frontend redesign), whose `message.tpl` passed
`pageTitle` to the breadcrumb, which then held the page's `h1`. The
template's callers that ask for a password reset or wait for a new
account's validation assign a `pageTitle` key (`LoginHandler`, and
`RegistrationHandler::register()` for a registration pending
validation).

On `main`, 7c9ea6c85a (`pkp/pkp-lib#13242`, the Eidos theme) replaced
`message.tpl` with `frontend/pages/system-message.tpl` and gave
`PKPTemplateManager` a `displaySystemMessage()` whose `title` is a
required argument. `authorizationDenied()` now passes
`title: __('common.error')`, which the new template prints in the
heading, the breadcrumb and the tab, as the Eidos theme's own
`system-message.blade` does. That change is not on `stable-3_5_0`.

Reach, on `stable-3_5_0`:

- Every page refusal that goes through a handler's authorization
  policies. When `PKPRouter::_authorizeInitializeAndCallRequest()`
  finds a page handler's `authorize()` refusing,
  `PKPPageRouter::handleAuthorizationFailure()` (line 390) sends a
  signed-in user to `user/authorizationDenied` with the denying
  policy's message, and a signed-out visitor to Login. Checked on
  screen for the role-based refusal of a context page and of a site
  page, and for the refusal without a message of its own (Proposed
  fix); the other messages reach the same method, checked in the code.
- Not every refusal: a few handlers answer a bare "403 Forbidden"
  themselves and never reach this page (OJS `ArticleHandler`, line
  520, for a file download; pkp-lib `LibraryFileHandler`, line 52).
- A separate matter, not part of this fault: an address whose issue or
  book does not exist also gives a signed-in user this page rather than
  a "not found" page; the book side has its own report,
  [U69-A1-unknown-book-address-asks-sign-in.md](https://github.com/pkp/e2e/blob/main/docs/issues/U69-A1-unknown-book-address-asks-sign-in.md).
- Other pages that use `message.tpl` without a `pageTitle` on
  `stable-3_5_0`, not covered here (checked in the code):
  `RegistrationHandler::activateUser()` for an account already
  activated; the two API-token messages of OJS's
  `ArticleHandler::authorize()`; and the PayPal payment method's
  error pages in OJS and OMP. Each names its page differently, so each
  is its own fix; on `main` each now passes a title to
  `displaySystemMessage()`.

## Proposed fix

On `stable-3_5_0`, assign the page's name where the handler assigns
its message, with the title `main` now gives the page. This is a
proposal:
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/access-denied-page-no-heading/fix.diff),
one change in pkp-lib that covers the three apps.

```diff
         $this->setupTemplate($request);
         $templateMgr = TemplateManager::getManager($request);
-        $templateMgr->assign('message', $authorizationMessage);
+        $templateMgr->assign([
+            'pageTitle' => 'common.error',
+            'message' => $authorizationMessage,
+        ]);
         return $templateMgr->display('frontend/pages/message.tpl');
```

This follows how the template's other callers name their pages
(`LoginHandler` assigns `pageTitle` beside the message), and the page
then reads as it does on `main`. The key `common.error` ("Error")
exists in pkp-lib's `common.po`, translated in 53 of the 71 languages
`stable-3_5_0` ships.

Tried on `stable-3_5_0`, OJS, OMP and OPS: both steps' pages are headed
"Error" under "Home / Error", in a tab titled "Error | Journal of
Public Knowledge" (the press's and the server's names on the other
apps; "Error" alone on the site's page), with the refusal sentence
unchanged. A refusal without a message of its own (the site
administrator opening `/index.php/publicknowledge/en/admin`) reads
"Error", then "Access denied.". Signed out, the same address still
opens Login, and the "Reset Password" message page keeps its own
heading, breadcrumb and tab, with the fix in and out.

**Alternatives**

- Backport `main`'s `displaySystemMessage()` and `system-message.tpl`:
  the same page on screen, but it renames a template that themes and
  plugins on 3.5 may override, and comes out of a large theme change.
- Title the page "Access denied." (`user.authorization.accessDenied`),
  as this report first proposed: it names the refusal better, but 3.5
  would read differently from `main`, and a refusal without a message
  of its own would read "Access denied." twice.
- Leave the heading out of `message.tpl` when `pageTitle` is empty:
  that hides the empty heading on every such page, but the tab and the
  breadcrumb stay unnamed, and a caller that forgets its title is no
  longer noticed.

**What goes with it**

- `main` needs nothing.
- Backport: the diff applies to `stable-3_4_0` as it stands (dry run,
  33 lines lower). `stable-3_3_0` has the method in
  `PKPUserHandler.inc.php` with the same `assign` line and takes the
  same change by hand; `common.error` is in its `en_US` locale.
- The other `message.tpl` callers without a title on 3.5 (Cause, last
  bullet) are not covered.
- Guard: a Planned item in spec U08 on the access-denied page (Rule
  26a), reading its heading, breadcrumb and tab title.

Small: one assignment in one shared pkp-lib method, using a key that
is already translated, tried on all three apps, with no stored data
involved.

## Evidence

- A Playwright script that runs the Steps on installs loaded from PKP's
  default test dataset, all three apps in one run:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/access-denied-page-no-heading/walk.js),
  run with
  `PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=issues PROBE_AGENT=walk node bin/probe.js all shared/playwright/checks/issues/access-denied-page-no-heading/walk.js`
  (without `PKP_E2E_LINE` on `main`). It records each page's answer,
  tab title, level-one headings, breadcrumb and text. `neighbour` as
  the script's argument runs the neighbour checks alone: signed out,
  the step 2 address (Login); Login › "Forgot your password?" › "Reset
  Password" for `dbuskins@mailinator.com` (the "Reset Password" message
  page); and `admin` opening `/index.php/publicknowledge/en/admin`, the
  refusal without a message of its own.
- No request in the walks answered an error and no page script failed.
- The fix, tried 2026-12-15 on the `stable-3_5_0` tips below:
  `PKP_E2E_LINE=stable-3_5_0 node bin/try-fix.js apply shared/playwright/checks/issues/access-denied-page-no-heading/fix.diff ojs omp ops`,
  then walk.js and walk.js `neighbour` with the same command, then
  `revert` and walk.js `neighbour` again.
- Walked 2026-12-15 on PostgreSQL, each install freshly loaded from
  pkp/datasets
  [27ee8da6](https://github.com/pkp/datasets/commit/27ee8da6aa7cbdaf59ac1bf0ff13c5769658e54a) (2026-12-13):
  - main: OJS 54fbd386bd, OMP 70c832a12, OPS 5706ab4a74 (lib/pkp
    97af0bead4 in each): the page reads "Error" on the three apps.
  - stable-3_5_0: OJS 0a7927900e, OMP f9910f58e, OPS d32fe2c0b1
    (lib/pkp ce61febf00 in each): the Observed above on the three apps.
- Code read on `main`: `PKPUserHandler::authorizationDenied()` calls
  `displaySystemMessage(title: __('common.error'), …)`;
  `PKPTemplateManager::displaySystemMessage()` assigns `title`;
  `lib/pkp/templates/frontend/pages/system-message.tpl` prints it as
  `pageTitleTranslated`, breadcrumb and `h1`; OJS's
  `plugins/themes/eidos/templates/frontend/pages/system-message.blade`
  passes it to the layout and the `h1`. `git log` on the handler names
  7c9ea6c85a as the change. The Eidos theme was read, not walked.
- 3.5, read beside the walk: the method and `message.tpl` as quoted in
  the Cause; `message.tpl` and `PKPUserHandler.php` are the same in the
  three apps' `lib/pkp`.
- 3.4, by code: OJS `stable-3_4_0` at 792fe5d38b, OMP at a8de4e90f, OPS
  at 145015da42, pkp-lib c0bff44f51. `PKPUserHandler::authorizationDenied()`
  assigns `message` alone (line 106), `message.tpl` prints `pageTitle`
  in its `h1`, and `PKPPageRouter` redirects a signed-in user there.
- 3.3, by code: OJS `stable-3_3_0` at 8c435cf489, OMP at d63a38982, OPS
  at 38428a2f62, pkp-lib 1b0700cb7f. `PKPUserHandler.inc.php` (line 91)
  and `PKPPageRouter.inc.php` do the same, with the same template.
- Introduced: the method has never assigned a title. `git blame` on the
  `assign` line gives the PSR-12 reformat e3f570bc37; behind it the line
  arrives with b6f1183375 (2012-12-06, "Reconcile User code"), which
  moved the method from OJS's `UserHandler` into pkp-lib, and it is
  unchanged since on the stable branches. The `message.tpl` of that
  time printed no title. 325751be21 (2016-02-03) gave `message.tpl` the
  breadcrumb with `currentTitleKey=$pageTitle`, and that breadcrumb then
  held the page's `h1`, so the empty title became an empty heading.
  0fafa678a7 (2019) later moved the `h1` out of the breadcrumb into
  `message.tpl` itself.
- Not driven: the refusals with other messages (a submission the user
  is not assigned to, an issue or book that does not exist); the page in
  another interface language.
- WCAG: the tab title does not describe the page (2.4.2) and the `h1`
  has no text (2.4.6).
- Upstream search 2026-12-15: pkp/pkp-lib by "authorizationDenied",
  "access denied" page title, "access denied" heading empty,
  "message.tpl pageTitle", "displaySystemMessage", "current role does
  not have access" and "PKPUserHandler"; pkp/ojs by "authorizationDenied"
  and "access denied" title; pkp/omp and pkp/ops by "access denied"
  title; pkp/ui-library by "access denied". `pkp/pkp-lib#6768` (closed)
  is about the Administration link refusing a journal manager,
  `pkp/pkp-lib#10670` and `pkp/pkp-lib#10771` (closed) only name the
  page as where a refused workflow address lands, and `pkp/pkp-lib#13242`
  is the Eidos theme, which fixed `main` in passing; none is about the
  page's heading, and none asks for the 3.5 page.
