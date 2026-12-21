# Under Eidos, "Editorial Masthead" is an empty error page once a reviewer it lists has a verified ORCID iD

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Crash** server
- **Affects**
  - main: OJS (OMP and OPS have no Eidos theme)
  - 3.5: none (code; no Eidos theme)
  - 3.4: none (code; no Eidos theme)
  - 3.3: none (code; no Eidos theme)
- **Introduced** `pkp/ojs#5784` for `pkp/pkp-lib#13242` · [7e31b4ebe5](https://github.com/pkp/ojs/commit/7e31b4ebe52e90f37e6f1eef1cb4c6d9a1dc5295) · 2026-12-01 · Nate Wright (NateWr)
- **Upstream** none found (2026-12-21)
- **Tracked in** spec U76 [A37](https://github.com/pkp/e2e/blob/main/docs/specs/U76-the-eidos-theme.md#a37)
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

Update 2026-12-21: under Eidos, "Editorial Masthead" still answers a
server error on today's `main`; 3.5 still has no Eidos theme.

## Summary

On a journal that uses the Eidos theme and lists its reviewers on the
masthead, every visitor gets a server error and an empty page on
"Editorial Masthead". This happens once a reviewer listed under "Peer
Reviewers in Previous Year" has a verified ORCID iD. Reviewers are
listed there when they completed a review in the previous calendar
year.

Nobody at the journal is told that the page is down.

Eidos is new on `main` and is in no release yet, so no live journal
loses its masthead today. The fault needs a journal that has turned on
both the Eidos theme and "Enable listing of reviewers on the
masthead", and both are off on a new journal.

## Impact

- **Lost:** the journal's public masthead: its editorial team and the
  thanks to last year's reviewers.
- **Who:** every visitor to "Editorial Masthead" (in the "About" menu),
  until 1 January at the earliest. The list keeps the same reviewers
  all year, and next year's list may again hold one with a verified iD.
- **Way round:** a manager unticks the reviewer listing or switches back
  to the Default Theme.

Medium: a public page fails for every visitor, but both settings are
off by default and a manager can turn either off again. If the open
`pkp/ojs#6278` ("Make Eidos the default theme") merges, the theme is on
for every new journal, and the severity should be weighed again.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- Julie Janssen (`jjanssen`) has connected her ORCID iD through ORCID's
  sign-in. ORCID's own service creates that state. On a test install
  without it, this SQL writes what the app stores when the sign-in from
  her profile completes. On PostgreSQL, which the dataset uses:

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

  On MySQL or MariaDB:

  ```sql
  insert into user_settings (user_id, locale, setting_name, setting_value)
  select u.user_id, '', s.name, s.value from users u, (
    select 'orcid' as name, 'https://sandbox.orcid.org/0000-0002-1825-0097' as value
    union all select 'orcidIsVerified', '1'
    union all select 'orcidAccessToken', 'an-access-token-from-orcid'
    union all select 'orcidAccessScope', '/authenticate'
    union all select 'orcidRefreshToken', 'a-refresh-token-from-orcid'
    union all select 'orcidAccessExpiresOn', '2046-10-03 12:00:00'
  ) s where u.username = 'jjanssen';
  ```

- Julie Janssen completed a review last calendar year. Her completed
  round 1 review of submission 13, "Hydrologic Connectivity in the
  Edwards Aquifer between San Marcos Springs and Barton Springs during
  2009 Drought Conditions", is an external review, as the list
  requires. But the dataset dates it on the day the dataset was built,
  and no screen changes a review's date. On an install a year old, any
  such reviewer will do. On the dataset, move that review to 1 July of
  last year (PostgreSQL):

  ```sql
  update review_assignments set date_completed = date_trunc('year', now()) - interval '6 months'
  where submission_id = 13 and reviewer_id = (select user_id from users where username = 'jjanssen');
  ```

  On MySQL or MariaDB:

  ```sql
  update review_assignments set date_completed = makedate(year(now()) - 1, 1) + interval 6 month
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
PHP Fatal error: Uncaught Error: Call to a member function getData() on string in …/cache/t_compile/24f7b8e390a4a2dc5eec4e484d116560_87d82c9090420d6f8017537fea568dab.php:71
Next Illuminate\View\ViewException: Call to a member function getData() on string (View: …/plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade)
GET /index.php/publicknowledge/en/about/editorialMasthead [500]
```

Back on the "Default Theme", the same page shows Julie Janssen under
"Peer Reviewers in Previous Year", with the ORCID icon linking to her
iD. Under Eidos, when Julie Janssen has no ORCID settings (the first
precondition left out), the page lists her too.

## Cause

Eidos's own masthead template,
`plugins/themes/eidos/templates/frontend/pages/editorialMasthead.blade`
(lines 50–54), builds each reviewer's `orcid` prop as:

```php
$reviewer->getData('orcid') && $reviewer->getData('orcidAccessToken')
    ? $reviewer->getData('orcid')->getData('orcid')
    : ''
```

A user's `orcid` is stored and returned as a string, the iD's address:
`AuthorizeUserData::getOrcidOAuthAccessData()` builds it that way, and
`execute()`'s `profile` branch saves it through
`HasOrcid::setVerifiedOrcidOAuthData()`. The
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
Reviewers in Previous Year" and Julie Janssen. When Julie Janssen has
no ORCID settings, the Eidos page lists her the same with and without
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
- Also part of A38: the role holders'
  `hasVerifiedOrcid="$mastheadUser['user']->hasVerifiedOrcid()"` has no
  `:` prefix, in `editorialMasthead.blade` (line 18) and in
  `frontend/pages/editorialHistory.blade` (line 22). Blade passes it as
  a literal, always non-empty string and never calls the method, so
  every role holder and former member counts as verified. Both lines
  belong in A38's fix, not this one.
- Guard: an e2e test that lists, under Eidos, a reviewer from last year
  with a verified iD and reads "Peer Reviewers in Previous Year".

Small: no data, API or schema change.

## Evidence

- The walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/walk.js)
  (helpers in `lib.js` beside it) takes the Steps, SQL included, and
  then the Default Theme control:
  `PROBE_FEATURE=<dataset fleet feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/eidos-masthead-reviewer-orcid-error/walk.js`.
  Run with the argument `neighbour`, it takes the Steps without the
  first precondition (Julie Janssen has no ORCID settings); that run is
  the fix trial's check of the fix's reach (2026-12-14). The fix diff
  still applies to today's `main`.
- The ORCID SQL writes the fields and value shapes that
  `AuthorizeUserData::getOrcidOAuthAccessData()` (lib/pkp
  `classes/orcid/actions/AuthorizeUserData.php`) builds and its
  `profile` branch saves through `HasOrcid::setVerifiedOrcidOAuthData()`.
  The list is `PKP\submission\reviewAssignment\DAO::getExternalReviewerIdsByCompletedYear()`:
  `date_completed` in the previous year, `stage_id` external review.
- Walked 2026-12-21 on PHP 8.3 and PostgreSQL, the install freshly
  loaded from pkp/datasets 80d7524e (2026-12-20); the fix trial of
  2026-12-14 ran on pkp/datasets 27ee8da6 (2026-12-13). The Steps were
  not walked on MySQL or MariaDB; the fault is in rendering. The
  MySQL/MariaDB forms of the two precondition statements were run on
  MySQL 8.0.46 and MariaDB 10.11.19 against a fresh OJS `main` install's
  tables, in a transaction rolled back, with `admin` in place of
  `jjanssen` (that install has no dataset): the insert wrote the six
  rows, and the date expression gives 1 July of last year.
- 3.5: the walk stops at step 1 there, because "Theme Plugins" lists
  "Default Theme" alone, and `plugins/themes/` on the 3.5 branch holds
  only `default`. 3.4 and 3.3 (code): `plugins/themes/` on
  `upstream/stable-3_4_0` and `upstream/stable-3_3_0` holds only
  `default`.
- Branch tips: main OJS 66a863333d (lib/pkp 9ad78fb9db); 3.5 OJS
  e674e90135 (lib/pkp 9d0bd86381); 3.4 OJS 56a16de500 (lib/pkp
  c0bff44f51); 3.3 OJS 470a578c08 (lib/pkp 1b0700cb7f). `git blame`
  on `editorialMasthead.blade` lines 48–56 names 7e31b4ebe5, the
  template's only commit.
- Under Eidos the masthead page also logs
  `Undefined array key "dateEnd"`, twice for each role holder listed
  (`frontend/pages/editorialMasthead.blade`): eight warnings before the
  fatal error on the Steps' page, which lists four. These warnings are
  a separate matter: when Julie Janssen has no ORCID settings, the page
  logs them and answers 200. (Until 2026-12-21 this bullet said "for
  each role holder".)
