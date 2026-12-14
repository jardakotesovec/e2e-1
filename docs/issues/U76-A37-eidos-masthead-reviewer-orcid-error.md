# Under Eidos, "Editorial Masthead" is an empty error page once a reviewer it lists has a verified ORCID iD

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS
  - 3.5: none (code; no Eidos theme)
  - 3.4: none (code; no Eidos theme)
  - 3.3: none (code; no Eidos theme)
- **Introduced** `pkp/ojs#5784` for `pkp/pkp-lib#13242` · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-14)
- **Tracked in** spec U76 [A37](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a37)
- **Checked** 2026-12-14, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

On a journal that uses the Eidos theme and lists its reviewers on the
masthead, every visitor gets a server error and an empty page on
"Editorial Masthead". This happens once a reviewer listed under "Peer
Reviewers in Previous Year" has a verified ORCID iD. Reviewers are
listed there when they completed a review in the previous calendar
year.

The page stays down for every visitor until the list changes, and
nobody at the journal is told. The only way to get the page back is to
give up the reviewer list or the theme.

Eidos is new on `main` and is in no release yet, so no live journal
loses its masthead today. On a journal it needs the Eidos theme and
"Enable listing of reviewers on the masthead", which are both off on a
new journal. Under the Default Theme the same page shows the reviewer
with the ORCID icon.

## Impact

- **Lost:** the journal's public masthead: its editorial team and the
  thanks to last year's reviewers.
- **Who:** every visitor to "Editorial Masthead" (in the "About" menu).
  The list holds the same reviewers all year, so the page fails until
  the next calendar year brings a new list, and that list may hold such
  a reviewer too.
- **Way round:** a manager unticks the reviewer listing or switches back
  to the Default Theme.

Medium: once released, a public page fails for every visitor, but only
on a journal that turned on two settings that are off by default, and a
manager can get the page back on screen.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- Julie Janssen (`jjanssen`) has connected her ORCID iD through ORCID's
  sign-in. ORCID's own service creates that state. On a test install
  without it, this SQL (PostgreSQL) writes what the app stores when the
  sign-in from her profile completes:

  ```sql
  insert into user_settings (user_id, locale, setting_name, setting_value)
  select u.user_id, '', s.name, s.value from users u, (values
    ('orcid', 'https://sandbox.orcid.org/0000-0002-1825-0097'),
    ('orcidIsVerified', '1'),
    ('orcidAccessToken', 'an-access-token-from-orcid'),
    ('orcidAccessScope', '/authenticate'),
    ('orcidRefreshToken', 'a-refresh-token-from-orcid'),
    ('orcidAccessExpiresOn', '2046-10-03 12:00:00')
  ) as s(name, value) where u.username = 'jjanssen';
  ```

- Julie Janssen completed a review last calendar year. Her completed
  round 1 review of submission 13, "Hydrologic Connectivity in the
  Edwards Aquifer between San Marcos Springs and Barton Springs during
  2009 Drought Conditions", is an external review, as the list
  requires. But the dataset dates it on the day the dataset was built,
  and no screen changes a review's date. On an install a year old, any
  such reviewer will do. On the dataset, move that review to 1 July of
  last year:

  ```sql
  update review_assignments set date_completed = date_trunc('year', now()) - interval '6 months'
  where submission_id = 13 and reviewer_id = (select user_id from users where username = 'jjanssen');
  ```

Steps:

1. Sign in as `rvaca`. Open Settings › Website › "Plugins" and, under
   "Theme Plugins", tick "Eidos".
2. Open Settings › Website › "Appearance" › "Theme", choose "Eidos" in
   "Theme" and press "Save".
3. Open Settings › Website › "Appearance" › "Editorial Masthead", tick
   "Enable listing of reviewers on the masthead" and press "Save".
4. Sign out. Open the journal's "About" › "Editorial Masthead"
   (`/index.php/publicknowledge/en/about/editorialMasthead`).

**Expected**: the page "Editorial Masthead" lists the editorial team,
then "Peer Reviewers in Previous Year" with "The editors express their
appreciation of the reviewers for {last year} listed below.", where
{last year} is the year before the current one. Then comes "Julie
Janssen", with "Utrecht University" on the line below.

**Observed**: the request answers `500` with an empty body, and the
browser shows a blank page. The server log (PHP 8.3) reads:

```
PHP Fatal error:  Uncaught Error: Call to a member function getData() on string in …/cache/t_compile/58fc8c465756e660ca5baa91ae3ab95a.php:71
Next Illuminate\View\ViewException: Call to a member function getData() on string (View: …/plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade)
GET /index.php/publicknowledge/en/about/editorialMasthead [500]
```

Back on the "Default Theme", the same page shows Julie Janssen under
"Peer Reviewers in Previous Year", with the ORCID icon linking to her
iD. Under Eidos, without the ORCID rows, the page shows her too.

## Cause

Eidos's own masthead template,
`plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade`
(lines 50–54), builds each reviewer's `orcid` prop as:

```php
$reviewer->getData('orcid') && $reviewer->getData('orcidAccessToken')
    ? $reviewer->getData('orcid')->getData('orcid')
    : ''
```

A user's `orcid` is stored and returned as a string, the iD's address
(`AuthorizeUserData::getOrcidOAuthAccessData()` writes it that way). The
`->getData('orcid')` called on that string is a fatal error whenever the
condition holds, which is when the reviewer has an iD and an access
token. Nothing between the Blade view and `PKPTemplateManager::display()`
catches the resulting `ViewException`, so PHP ends the request with a
fatal error and the server sends a 500 with an empty body.

The Default Theme's `lib/pkp/templates/frontend/pages/editorialMasthead.tpl`
uses the same condition and prints `$reviewer->getData('orcid')`, the
string itself.

Reach:

- This is the only `->getData('orcid')->` in the OJS code base (the
  app, lib/pkp and the bundled plugins, vendor code aside).
- The role holders on the same page, and "Editorial History", pass the
  stored iD as it is, with no method called on it, so a role holder
  with a verified iD does not make the page fail.
- OMP and OPS have no Eidos theme. Their Default Theme masthead is the
  shared template above.

## Proposed fix

Pass the stored iD itself, as the Default Theme does
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/fix.diff)):

```diff
--- a/plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade
+++ b/plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade
@@ -49,7 +49,7 @@
                                 name="{{ $reviewer->getFullName() }}"
                                 orcid="{{
                                     $reviewer->getData('orcid') && $reviewer->getData('orcidAccessToken')
-                                        ? $reviewer->getData('orcid')->getData('orcid')
+                                        ? $reviewer->getData('orcid')
                                         : ''
                                 }}"
                                 affiliation="{{ $reviewer->getLocalizedData('affiliation') }}"
```

This fix stops the crash and nothing more. It does not make the page
show the reviewer's own iD, and it does not bring back a check that the
iD was verified. `components/masthead-user.blade` overwrites whatever
`orcid` it receives with a placeholder (`$orcid = 'https://orcid.org/123454646'`),
so the value this line passes is thrown away.

We tried it. With the fix applied, the Steps show the page with "Peer
Reviewers in Previous Year" and Julie Janssen. With Julie Janssen's
ORCID rows left out, the Eidos page lists her the same with and without
the fix.

**Alternatives**

- Test `$reviewer->hasVerifiedOrcid()` instead of the access token.
  This is a product choice that differs from the Default Theme's
  reviewer list, and it is not needed to stop the error.
- Catch the error in the handler or the view. This would hide this
  template mistake and any later one.

**What goes with it**

- Even with the fix, each reviewer's line has an ORCID link with no
  icon, pointing to the placeholder iD and not their own. This is spec
  U76
  [A38](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a38),
  a separate fault.
- A second fault sits beside A38 in the same template: the role
  holders' `hasVerifiedOrcid="$mastheadUser['user']->hasVerifiedOrcid()"`
  (line 18) has no `:` prefix. Blade passes it as a literal, always
  non-empty string and never calls the method, so every role holder
  counts as verified.
- Guard: an e2e step in U76's "About pages" scenario that lists, under
  Eidos, a reviewer from last year with a verified iD and reads "Peer
  Reviewers in Previous Year".

Small: one expression in one template, plus the e2e step.

## Evidence

- The walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/walk.js)
  (helpers in `lib.js` beside it) takes the Steps, SQL included, and
  then the Default Theme control:
  `PROBE_FEATURE=<dataset fleet feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/walk.js`.
  Its `neighbour` argument walks the Steps without the ORCID rows. That
  run was made once with the fix applied and once without it.
- The ORCID SQL writes the fields and value shapes that
  `AuthorizeUserData::getOrcidOAuthAccessData()` (lib/pkp
  `classes/orcid/actions/AuthorizeUserData.php`) builds and its
  `profile` branch saves through `HasOrcid::setVerifiedOrcidOAuthData()`.
  The list is `PKP\submission\reviewAssignment\DAO::getExternalReviewerIdsByCompletedYear()`:
  `date_completed` in the previous year, `stage_id` external review.
- Walked 2026-12-14 on PHP 8.3 and PostgreSQL, the install freshly
  loaded from pkp/datasets 27ee8da6 (2026-12-13). MySQL not checked;
  the fault is in rendering.
- 3.5: the walk stops at step 1 there, because "Theme Plugins" lists
  "Default Theme" alone. 3.4 and 3.3 (code): `plugins/themes/` on
  `upstream/stable-3_4_0` and `upstream/stable-3_3_0` holds only
  `default`.
- Branch tips: main OJS a3434179fb (lib/pkp 8b5643375d); 3.5 OJS
  de74352074 (lib/pkp ce61febf00); 3.4 OJS 792fe5d38b (lib/pkp
  c0bff44f51); 3.3 OJS 8c435cf489 (lib/pkp 1b0700cb7f).
- Introduced: `git blame` on lines 48–56 names 7e31b4ebe5, the
  template's only commit, the squash merge of `pkp/ojs#5784`.
- Under Eidos the masthead page also logs
  `Undefined array key "dateEnd"` for each role holder. This is not
  part of this fault: without the ORCID rows the page answers 200.
