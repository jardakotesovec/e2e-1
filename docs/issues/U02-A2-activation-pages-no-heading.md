# A new user activating their account sees a confirmation page with no heading, then no Login link

- **Severity** low
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS (the thank-you page has no heading either)
  - 3.4: OJS, OMP, OPS (code; only the thank-you page: no confirmation page there)
  - 3.3: OJS, OMP, OPS (code; only the thank-you page: no confirmation page there)
- **Introduced** Both faults are as old as their pages.
  - Confirmation page: `pkp/pkp-lib#11880` (issue `pkp/pkp-lib#11690`) · [87a1270c72](https://github.com/pkp/pkp-lib/commit/87a1270c7273f6e5eb9efc97647b4478c67d67d2) · 2025-09-30 · Touhidur Rahman (touhidurabir), which added the page without one.
  - Thank-you page: no title nor link since at least [ef67dc76c4](https://github.com/pkp/pkp-lib/commit/ef67dc76c41912bed280a098fc643111e4f39a59) (2013-06-27, when the code moved into pkp-lib) · Alec Smecher (asmecher). On `main`, `pkp/pkp-lib#13242` ([7c9ea6c85a](https://github.com/pkp/pkp-lib/commit/7c9ea6c85aba499c192aa0b832123b7d3c431fda), 2026-12-01, Nate Wright (NateWr)) gave it the title "Completed", without the link.
  - Eidos's confirmation page (OJS): `pkp/ojs#5784` (issue `pkp/pkp-lib#13242`) · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr), whose `userConfirmActivation.blade` reads the `$pageTitle` nobody assigns.
- **Upstream** none found (2026-12-15)
- **Tracked in** spec U02 [A2](https://github.com/pkp/e2e/blob/main/docs/specs/U02-registration-and-account-validation.md#a2)
- **Checked** 2026-12-15, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-15: `pkp/pkp-lib#13242` (the Eidos theme, merged 2026-12-01)
moved the thank-you page onto a new system-message template with the
heading "Completed" on `main`, so that page is named there now; it still
has no Login link. The confirmation page is unchanged. The new Eidos
theme (OJS) shows the same two faults: its confirmation page has an
empty heading, and its thank-you page has no link of any kind. Title,
Summary, Impact, Steps, Cause, Proposed fix (now one assignment in the
controller that covers both themes) and its trial are redone; 3.5 is
unchanged.

## Summary

The page the emailed activation link opens ("Confirm and activate your
account") has no heading. Its title area and current breadcrumb are
empty, and the browser tab shows only the journal's name, where the
other one-message pages (such as "Reset Password" or "Registration
awaiting verification") carry a title. The page after "Activate
Account" says the user "may now log in" but offers no Login link.

With the default theme the header's "Login" link is the way on. With
the Eidos theme, which is on OJS's `main` only and in no release yet,
that second page has no link at all, since Eidos's account pages have
no site header, and the user must type the journal's address. That is
the same missing Login link, and adding it fixes both themes.

It happens only where an administrator has turned on email validation
for new accounts (`require_validation` in the install's configuration
file, off by default), on every journal, press or server of that
install.

## Impact

- **Lost.** Nothing done is lost: the account is activated. What is
  missing is the first page's name and the next step after the second.
- **Who.** Every newcomer who registers there, once, at their first
  contact with the journal; most of all screen-reader users, who rely
  on the page title and heading to know where they are.
- **Way round.** With the default theme, the header's "Login" link
  opens the Login page, and signing in there works. With Eidos, typing
  the journal's address and following its Login link.

Low: one page lacks its title and the other its link while the outcome
is right. It would be medium if the team rates every page that fails
WCAG 2.4.2 Page Titled at that level.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (or `stable-3_5_0`): OJS, OMP or OPS, context
  `publicknowledge`. The journal has a technical support contact
  (Ramiro Vaca), who sends the validation email.
- The install's `config.inc.php` reads `require_validation = On` under
  `[email]` (the dataset's own file has it Off), and its mail reaches a
  mailbox you can read.

Default theme:

1. Signed out, open the journal's "Register" page. Type "u02ir1" in
   "Given Name", "Reader" in "Family Name" and "Affiliation", choose
   "Canada" in "Country", type `u02ir1reader@mailinator.com` in
   "Email", `u02ir1reader` in "Username" and `u02ir1readeru02ir1reader`
   in "Password" and "Repeat password", tick the privacy consent box
   and press "Register".
2. Open the email "Validate Your Account" sent to
   `u02ir1reader@mailinator.com` and follow its link.
3. Press "Activate Account".

The Eidos theme (OJS on `main`; 3.5 has no Eidos):

4. Sign in as `dbarnes`. In Settings › Website › Plugins, tick "Eidos"
   under "Theme Plugins". In Appearance › Theme, choose "Eidos" in
   "Theme" and press "Save". Log out.
5. Take steps 1 to 3 again with "Eidos" as "Family Name" and
   "Affiliation", `u02ir1eidos@mailinator.com` as "Email",
   `u02ir1eidos` as "Username" and `u02ir1eidosu02ir1eidos` as
   "Password" and "Repeat password".

**Expected.** The page the link opens is named in its heading, its
breadcrumb and the browser tab, such as "Activate Account", "Home /
Activate Account" and "Activate Account | Journal of Public
Knowledge". The page after "Activate Account" shows the thank-you
sentence and a "Login" link under it, as the "Reset Password" page does
after a password reset request (with Eidos, a "Login" button).

**Observed.** Step 1 lands on a page headed "Registration awaiting
verification", with the same breadcrumb and tab. Step 2's page,
`/index.php/publicknowledge/en/invitation/accept?id=…&key=…`, answers
200 and shows:

```
Home /
Confirm and activate your account
Activate Account
```

It has no level-one heading, and the browser tab reads "| Journal of
Public Knowledge" ("| Public Knowledge Press", "| Public Knowledge
Preprint Server"). Step 3's page,
`/index.php/publicknowledge/en/user/activateUser/u02ir1reader?invitationId=…&invitationKey=…`,
answers 200 and shows:

```
Home / Completed
Completed
Thank you for activating your account. You may now log in using the credentials you supplied when you created your account.
```

Its tab reads "Completed | Journal of Public Knowledge", and the page
body holds no link. The header still offers "Register" and "Login".
On 3.5 the same page also has no title: the breadcrumb reads "Home /",
the level-one heading is empty and the tab reads "| Journal of Public
Knowledge".

With Eidos, step 2's page has a level-one heading with no text above
"Confirm and activate your account" and the same tab title. Step 3's
page is headed "Completed" over the same sentence and holds no link at
all: Eidos's account pages have no site header.

## Cause

The confirmation page's title is the template variable `pageTitle`,
which every theme's template reads and nobody assigns. The thank-you
page's handler gives no back link.

The page the link opens is shown by
`PKP\invitation\invitations\registrationAccess\handlers\RegistrationAccessInviteRedirectController::acceptHandle()`,
which assigns only `activationUrl` before it displays
`frontend/pages/userConfirmActivation.tpl`:

```php
        $templateManager = TemplateManager::getManager();
        $templateManager->assign([
            'activationUrl' => $url,
        ]);
        $templateManager->display('frontend/pages/userConfirmActivation.tpl');
```

Both templates of that page expect a `pageTitle`. The default theme's
(`lib/pkp/templates/frontend/pages/userConfirmActivation.tpl`) passes
it to the breadcrumb, and `frontend/components/header.tpl` builds the
tab's title from it; the template has no `<h1>`. Eidos's
(`plugins/themes/eidos/templates/frontend/pages/userConfirmActivation.blade`,
OJS) prints `{{ __($pageTitle) }}` in the tab's title and in its
`<h1>`, so both come out empty, and the server log carries
`PHP Warning: Undefined variable $pageTitle` (PHP 8.3) three times per
view: Blade compiles the layout component's `title` attribute into two
statements (the component's data and its `withAttributes()`), and the
`<h1>` is the third.
The page and its controller code came with 87a1270c72
(`pkp/pkp-lib#11690`), so that a mail client's link scanner opening the
emailed link no longer activates the account by itself.

The page after "Activate Account" comes from
`PKP\pages\user\RegistrationHandler::activateUser()`
(`lib/pkp/pages/user/RegistrationHandler.php` on `main`, the method from
line 156, its `displaySystemMessage()` call at line 189):

```php
            if ($user->getDateValidated() != null) { // The user is activated
                $templateMgr = TemplateManager::getManager($request);
                return $templateMgr->displaySystemMessage(
                    title: __('common.completed'),
                    message: __('user.login.activated'),
                );
            }
```

`system-message.tpl` (and Eidos's `system-message.blade`) prints a link
under the message only when `backLink` is given. Two of the three other
calls in the same class, for a disabled account and for closed
registration, pass
`backLink: $request->url(null, 'login')` and
`backLinkLabel: __('user.login')`, and `LoginHandler`'s password-reset pages pass a
Login link the same way.

Reach:

- The journal's Register page: checked on screen on OJS, OMP and OPS
  with the default theme, and on OJS with Eidos.
- The site's Register page: the email links to the same two pages under
  `/index.php/index/`, through the same controller, handler and
  templates (checked in the code). There the confirmation page's tab
  title is empty altogether: `frontend/components/headerHead.tpl` adds
  " | " and the context's name only when there is a context, so the
  browser shows the page's address instead.
- An activation link in the older form `user/activateUser/{username}/{key}`
  (sent before invitations handled activation) reaches the same
  confirmation page through `activateUser()`'s first branch, which calls
  `acceptHandle()` (checked in the code).
- 3.5 has neither the system-message template nor Eidos: its
  `activateUser()` displays `frontend/pages/message.tpl` with `message`
  alone, so the thank-you page there has an empty heading, an empty
  current breadcrumb and a tab without the page's name, besides the
  missing link (checked on screen).
- 3.4 and 3.3 have no confirmation page: the emailed link activates the
  account at once and shows the thank-you page through the same
  `assign('message', 'user.login.activated')` (checked in the code).
- Another one-message page without a title has a report of its own:
  [U08-A3-access-denied-page-no-heading.md](https://github.com/pkp/e2e/blob/main/docs/issues/U08-A3-access-denied-page-no-heading.md).

## Proposed fix

Name the confirmation page where it is displayed, with the existing key
`user.login.activate` ("Activate Account"), give the default theme's
template the `<h1>` it lacks, and give the thank-you page the Login link
the handler's other messages have. This is a proposal:
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/activation-pages-no-heading/fix.diff),
three files in pkp-lib that cover the three apps and both themes.

```diff
--- a/lib/pkp/classes/invitation/invitations/registrationAccess/handlers/RegistrationAccessInviteRedirectController.php
+++ b/lib/pkp/classes/invitation/invitations/registrationAccess/handlers/RegistrationAccessInviteRedirectController.php
         $templateManager->assign([
             'activationUrl' => $url,
+            'pageTitle' => 'user.login.activate',
         ]);
--- a/lib/pkp/pages/user/RegistrationHandler.php
+++ b/lib/pkp/pages/user/RegistrationHandler.php
                 return $templateMgr->displaySystemMessage(
                     title: __('common.completed'),
                     message: __('user.login.activated'),
+                    backLink: $request->url(null, 'login'),
+                    backLinkLabel: __('user.login'),
                 );
--- a/lib/pkp/templates/frontend/pages/userConfirmActivation.tpl
+++ b/lib/pkp/templates/frontend/pages/userConfirmActivation.tpl
      {include file="frontend/components/breadcrumbs.tpl" currentTitleKey=$pageTitle}
+     <h1>
+         {translate key=$pageTitle}
+     </h1>
```

Assigning `pageTitle` in the controller fills what both templates
already read: the default theme's breadcrumb and tab title, and Eidos's
tab title and heading, which need no change. A title written into each
template instead would leave every theme to name the page by itself.
The handler change copies two of the three other
`displaySystemMessage()` calls of `RegistrationHandler`, those for a
disabled account and for closed registration; the third, "Registration
awaiting verification", rightly has no Login link, since the account
cannot sign in until it is activated. The key `user.login.activate` is already
translated in 53 of the 71 languages pkp-lib ships. The confirmation
step that `pkp/pkp-lib#11690` added stays as it is.

Tried on `main`, OJS, OMP and OPS. The confirmation page is headed
"Activate Account" under "Home / Activate Account", in a tab titled
"Activate Account | Journal of Public Knowledge" (the press's and the
server's names on the other apps), and the Eidos page has the same
heading and tab with no warning in the server log. The thank-you page
ends with a "Login" link (Eidos: a "Login" button), which opens the
Login page, and signing in there works. The "Reset Password" page and
the access-denied page read the same with the fix in and out.

**Alternatives**

- Write the title into each template (`pageTitle="user.login.activate"`
  in the default theme's header include, a literal key in Eidos's
  Blade file): it works, but it is two changes where one serves.
- "Activate Account" as the thank-you page's title instead of
  "Completed": `pkp/pkp-lib#13242` chose "Completed", which names the
  page, so the fix leaves it.
- Leave the empty `<h1>` out of Eidos's template when `pageTitle` is
  empty: that hides the empty heading, but the tab stays unnamed.

**What goes with it**

- Backport: 3.5 has neither `displaySystemMessage()` nor Eidos. There
  the controller hunk applies as it stands, the template hunk takes the
  same lines by hand (the template differs in indentation only), and
  `activateUser()` takes the older form of the same change: `assign()`
  of `pageTitle` = `common.completed`, `backLink` and `backLinkLabel` =
  `user.login` beside `message`, which also gives its `message.tpl` page
  the heading it lacks. 3.4 and 3.3 have no confirmation page; their
  `activateUser()` (`RegistrationHandler.inc.php` on 3.3) takes the
  same `assign()` by hand, and the key is there on both.
- Guard: a Planned item in spec U02 (Rule 13), reading the confirmation
  page's heading, breadcrumb and tab title and the thank-you page's
  Login link, on the default theme and on Eidos.

Small: one line in a controller, two in a handler and three in a
template of pkp-lib, using keys that are already translated, tried on
all three apps, with no stored data involved.

## Evidence

- A Playwright script that runs the Steps on installs loaded from PKP's
  default test dataset, all three apps in one run (the Eidos steps on
  OJS where the theme is listed):
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/activation-pages-no-heading/walk.js)
  (helpers in [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/activation-pages-no-heading/lib.js)),
  run with
  `PROBE_FEATURE=issues PROBE_AGENT=walk node bin/probe.js all shared/playwright/checks/issues/activation-pages-no-heading/walk.js`.
  It serves the install with `require_validation = On` from a copy of
  its configuration file on a port of its own (`validationServer()` in
  lib.js), reads the email's link from the mailbox, and records each
  page's answer, tab title, level-one headings, breadcrumb, text and
  links, and the server log's warnings. `neighbour` as the script's
  argument runs the neighbour checks alone: signed out, Login › "Forgot
  your password?" for `dbarnes@mailinator.com` ("Reset Password", with
  its Login link), and `dbuskins` typing the journal's settings address
  (the access-denied page).
- Where the walk differs from the Steps: after step 3 it opens Login from the page's own
  "Login" link when there is one, else from the header, else by typing
  the Login address (Eidos), and signs in as the new user.
- No request in the walks answered an error and no page script failed.
  Besides the `$pageTitle` warnings (Cause), the Eidos walk's server log
  carries `Undefined array key "privacyConsent"` (the Register page) and
  `Undefined variable $description` and `$head` (Eidos's system layout);
  they are not this report's.
- The fix, tried 2026-12-15 on the `main` tips below:
  `node bin/try-fix.js apply shared/playwright/checks/issues/activation-pages-no-heading/fix.diff ojs omp ops`,
  then walk.js and walk.js `neighbour` with the same command, then
  `revert` and walk.js `neighbour` again. On OJS the fix-in neighbour was walked under Eidos (the theme
  the walk leaves selected) and again on the default theme: "Reset
  Password" kept its title and Login link, and the access-denied page
  its "Error" title, on both themes.
- Walked 2026-12-15 on PostgreSQL, each install freshly loaded from
  pkp/datasets
  [27ee8da](https://github.com/pkp/datasets/commit/27ee8da6aa7cbdaf59ac1bf0ff13c5769658e54a) (2026-12-13):
  - main: OJS 54fbd386bd, OMP 70c832a12, OPS 5706ab4a74 (lib/pkp
    97af0bead4 on all three). OJS's Eidos theme came with ojs
    7e31b4ebe5 (`pkp/pkp-lib#13242`); its `userConfirmActivation.blade`
    and `system-message.blade` were read.
  - stable-3_5_0: OJS 0a7927900e, OMP f9910f58e, OPS d32fe2c0b1
    (lib/pkp ce61febf00 on all three): both pages without a title and no
    Login link, on the three apps; no Eidos theme listed. `acceptHandle()`
    reads as on `main`, the template differs in indentation only (it
    came as 1da516b65c, the backport of 87a1270c72), and
    `activateUser()` displays `message.tpl` with `message` alone.
- 3.4, by code: OJS `stable-3_4_0` at 792fe5d38b, OMP at a8de4e90f, OPS
  at 145015da42, pkp-lib c0bff44f51. The validation email
  (`ValidateRegisteredEmail`) links to `user/activateUser/{username}/{key}`;
  each app routes it to pkp-lib's `RegistrationHandler`, whose
  `activateUser()` enables the account and shows `message.tpl` with
  `message` alone. The template prints `pageTitle` in its `h1`.
- 3.3, by code: OJS `stable-3_3_0` at 8c435cf489, OMP at d63a38982, OPS
  at 38428a2f62, pkp-lib 1b0700cb7f. `RegistrationHandler.inc.php`'s
  `activateUser()` does the same, with the same template.
- Introduced: `git log` on `userConfirmActivation.tpl` gives its one
  commit, 87a1270c72, merged through `pkp/pkp-lib#11880`, and
  `git blame` on `acceptHandle()`'s `assign(['activationUrl' => $url])`
  gives the same commit. `git blame`
  on `activateUser()`'s `displaySystemMessage()` call gives 7c9ea6c85a
  (`pkp/pkp-lib#13242`), which replaced
  `assign('message', 'user.login.activated')` and `message.tpl`;
  before it, `git log -S` traces that line to ef67dc76c4 (2013-06-27,
  "Move registration to PKP lib"), and it never assigned a title or a
  back link.
- Not driven: the site's Register page, the older form of the
  activation link, and the pages in another interface language.
- WCAG: the confirmation page's tab title does not describe the page
  (2.4.2), and under Eidos its `h1` has no text (2.4.6).
- Upstream search 2026-12-15: pkp/pkp-lib by "activate account page
  title", "activation page heading", "Confirm and activate your
  account", "Thank you for activating your account", "activateUser
  login link", "account activated login link", "eidos activation",
  "userConfirmActivation", "RegistrationAccessInviteRedirectController",
  "displaySystemMessage" and "system-message pageTitle"; pkp/ojs by
  "activate account eidos" and "activation heading"; pkp/omp, pkp/ops and
  pkp/ui-library by "activate account". `pkp/pkp-lib#11151` (closed) is
  about the invitation's accept and decline addresses answering 404,
  `pkp/pkp-lib#12608` (closed) about a reviewer's one-click link
  expiring, and `pkp/pkp-lib#12684` (closed) about Blade templates of an
  inactive theme; none is about these pages' title or link.
