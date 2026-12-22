# A one-language journal logs an error for every request of a visitor who chose another language elsewhere

- **Severity** low
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: none (code; it drops such a language silently)
- **Introduced** `pkp/pkp-lib#7336` for `pkp/pkp-lib#6328` · [a320d65b2f](https://github.com/pkp/pkp-lib/commit/a320d65b2f0f650973d6137c6cb1d01c824e40e1) · committed 2021-11-24, merged 2022-02-18 · Jonas Raoni Soares da Silva (jonasraoni)
- **Upstream** pkp/pkp-lib#13839 (open), the team's own issue for the same fault: milestone 3.5.0-8, assigned to bozana, no pull request linked yet (2026-12-22)
- **Tracked in** spec U57 [A19](https://github.com/pkp/e2e/blob/main/docs/specs/U57-languages-and-locales.md#a19)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

A visitor reads one journal of a site in French, then opens another
journal of the site that has English as its only language. The page
opens in English, as it should, but the server writes an error with its
stack trace to the PHP error log. It does so for every request of the
visit: each page, each of its style sheets, and each request an
editorial screen sends in the background.

The visitor loses nothing and sees nothing wrong. The site's
administrator gets a log that fills with errors behind pages that
worked, and real faults are harder to find among them.

The errors repeat on a journal with one interface language, when the
visitor's browser remembers another, usually from another journal of the
same site. A site with a single journal meets it when the journal is cut
down to one language and visitors had chosen the other.

From 3.5 on, a journal with two or more languages, none of them the
remembered one, logs the error only once per visit: its addresses carry
a language, and that replaces the remembered one.

## Impact

- **Lost**: the error log's usefulness. Each request adds one false
  error of about 26 lines (3 KB). A public page opened for the first
  time is three requests, so three errors; the submissions dashboard is
  five.
- **Who**: administrators who read the PHP error log or are alerted from
  it, on sites whose journals differ in their languages. Readers and
  signed-in users alike cause it.
- **Way round**: none for the administrator short of turning off PHP's
  error log, real errors included. A visitor stops their own errors by
  choosing English on another journal of the site, or by opening an
  address of the English-only journal with its language in it, such as
  `/index.php/u57j/en/about`. Either way, the other journals that offer
  English then open in English for them too.

Low: only the log is affected, and every page is right. The severity
would be higher for a site that sends an alert for each logged error.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, OJS (OMP and OPS alike). Its
  journal, `publicknowledge`, offers English and French.
- A second journal with one language, which the dataset lacks. As
  `admin`, Administration › "Hosted Journals" › "Create Journal"
  ("Hosted Presses" › "Create Press", "Hosted Servers" › "Create
  Server"): title "u57j Journal", initials "U57J", any contact name and
  email, country "Canada", path `u57j`; under "Languages" tick English
  only, under "Primary locale" choose English, tick the box that makes
  the journal appear publicly, "Save".
- The server's PHP error log is open.

As a visitor:

1. In a new private window, open the first journal's French home page,
   `/index.php/publicknowledge/fr_CA`.
2. In the same window, open the second journal,
   `/index.php/u57j`.
3. Open its page `/index.php/u57j/about`.
4. Read the error log.

Signed in:

5. Close every private window, since open ones share what they
   remember. In a new one, sign in as `admin` and open
   `/index.php/publicknowledge/en/dashboard/editorial`.
6. In the initials menu, under "Change Language", choose "français".
7. Open `/index.php/u57j/dashboard/editorial` and read the error log.

**Expected**: the second journal's pages open in English, and nothing is
written to the error log.

**Observed**: the pages open in English, and each request writes one
error. Step 2 writes three: the page and its two style sheets. Step 3
writes three again, or one when the browser takes the style sheets from
its cache. Step 7 writes five: the page, a style sheet, the interface
texts and the two requests that fill the list. Each is this error, followed by its stack
trace (PHP 8.3):

```
InvalidArgumentException: Invalid/unsupported locale "fr_CA", default locale restored in …/lib/pkp/classes/i18n/Locale.php:179
Stack trace:
#0 …/lib/pkp/classes/i18n/Locale.php(151): PKP\i18n\Locale->setLocale()
#1 …/lib/pkp/classes/i18n/Locale.php(510): PKP\i18n\Locale->getLocale()
#2 …/lib/pkp/classes/i18n/Locale.php(115): PKP\i18n\Locale->translate()
…
```

Control: close every private window, open a new one and go straight to
`/index.php/u57j`. Nothing is written.

## Cause

The language a visitor chose is kept in the session and in the
`currentLocale` cookie, and both are shared by all journals of the site.
A remembered language that the current journal does not offer is
therefore an ordinary state, not an error.

`Locale::getLocale()` (`lib/pkp/classes/i18n/Locale.php`) takes the
language from the address, then the session, then the cookie, then the
browser's preference. It checks the address's language with
`isSupported()`, but hands the session's and the cookie's to
`setLocale()` unchecked. `setLocale()` treats a language the journal does
not offer as a caller's mistake: it logs an `InvalidArgumentException`
and falls back to the primary language.

Nothing replaces the remembered value afterwards. On a journal with one
language a correct address carries no language, so
`PKPPageRouter::_setLocale()` returns before it stores one, and the next
request logs again.

Up to 3.3 `AppLocale::getLocale()` compared the remembered language with
the journal's and dropped it silently. The rewrite of the localization
classes first kept that check, then lost it in a320d65b2f.

Reach:

- Every kind of request that translates a text: pages, style sheets, the
  REST API and an OAI request (checked on screen).
- One journal alone (checked on screen): once the manager unticks "UI"
  for French on Settings › Website › "Setup" › "Languages", a visitor who
  had read the journal in French and comes back to
  `/index.php/publicknowledge` causes the same errors.
- A journal with two or more languages, none of them the remembered one,
  logs one error when it is opened by an address without a language. The
  page then forwards to an address with one, which replaces the
  remembered language (checked on screen on `main`). On 3.4 addresses
  carry no language, so there such a journal logs an error for every
  request too (checked in the code).

## Proposed fix

Pass over a remembered language the current journal does not offer, in
`Locale::getLocale()`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/remembered-language-logs-error-every-request/fix.diff)).
This is the fix `pkp/pkp-lib#13839` proposes:

```diff
             ?: $this->_getUrlLocale()
-            ?: $request->getSession()->get('currentLocale')
-            ?: $request->getCookieVar('currentLocale')
+            ?: $this->_getRememberedLocale()
             ?: $this->getPreferredLocale();
```

```php
private function _getRememberedLocale(): ?string
{
    $request = $this->_getRequest();
    foreach ([$request->getSession()->get('currentLocale'), $request->getCookieVar('currentLocale')] as $locale) {
        if ($locale && $this->isSupported($locale)) {
            return $locale;
        }
    }
    return null;
}
```

The new method checks the remembered language with `isSupported()`, as
`_getUrlLocale()` does for the address's language and
`PKPPageRouter::_setLocale()` for the session's. `getLocale()` is the only
place that hands `setLocale()` a remembered language, so every request is
covered. `setLocale()` keeps logging, for a caller that really passes a
wrong language. The visitor's choice stays stored for the journals that
offer it.

Tried on `main`, OJS, OMP and OPS: with the fix in, the steps show the
same pages in the same languages and the log stays empty. These were the
same with the fix in and out: French is still the visitor's language on
the first journal after a visit to the second, a new visitor reads the
language their browser prefers, and an address with a language the
journal does not offer opens the page in one it does.

One thing changes. On a journal with two or more languages that does not
offer the remembered one, the visitor's browser now decides the language
before the journal's primary language does, as for a visitor who never
chose. A French browser that remembered Spanish opened the
English and French journal in English without the fix, and in French
with it.

`pkp/pkp-lib#13839` proposes this same fall-through to the browser's
preferred language. Spec U57 [A20](https://github.com/pkp/e2e/blob/main/docs/specs/U57-languages-and-locales.md#a20)
holds the question for the team. If the answer is no, `getLocale()` goes
to `getPrimaryLocale()` instead of `getPreferredLocale()` whenever a
remembered language was passed over (not tried).

**Alternatives**:

- Store the journal's own language in `PKPPageRouter::_setLocale()` when
  a one-language journal is opened: the first request still logs, and
  the visit overwrites the visitor's choice for the other journals.
- Remove the logging from `setLocale()`: it would also hide the calls
  that pass a wrong language by mistake.

**What goes with it**: no data to repair. The diff applies as it stands
to 3.5; 3.4 needs the same check in its own `getLocale()`, which has no
language in the address and no browser preference. An e2e scenario here
(a **Planned** item in the spec) would guard it: French chosen on a
two-language journal, an English-only journal opened, no such line in the
log.

Small: a few lines in one pkp-lib class, following a check already
there.

## Evidence

- The kept script walks the Steps, then an OAI request, the address that
  stops the errors (`/index.php/u57j/en/about`), a settings page and the
  new window:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/remembered-language-logs-error-every-request/walk.js),
  with its helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/remembered-language-logs-error-every-request/lib.js).
  On an install freshly loaded from the default dataset, from a pkp-e2e
  checkout (`<feature>` names the set of test installs, `<id>` the output
  folder):
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/remembered-language-logs-error-every-request/walk.js`,
  with `PKP_E2E_LINE=stable-3_5_0` in front for 3.5. `offlang` after the
  path walks the journal that stops offering French, `neighbour` the
  fix's check. The fix:
  `node bin/try-fix.js apply shared/playwright/checks/issues/remembered-language-logs-error-every-request/fix.diff ojs omp ops`.
- The walks ran in Chromium on PostgreSQL and PHP 8.3. Datasets:
  pkp/datasets 68c0a808 (2026-12-21). The counts were the same on the
  three apps, on `main` and 3.5; the error's text is about 2.8 KB on
  `main` and 3.1 KB on 3.5, and grows with the length of the install's
  path.
- `offlang` and `neighbour` were walked on `main` only. `neighbour`
  installs Spanish on the site and reads the site's home page in it.
- Branch tips. `main`: OJS dee1cf2291, OMP 23029face, OPS 17927c3c95;
  pkp-lib 5e06408cbf (OJS) and 9c2fa5dd11 (OMP, OPS). 3.5: OJS
  779e32b9e9, OMP e2fe5daae, OPS 64e0b29a16; pkp-lib 9d0bd86381. 3.4: OJS
  1f58386677, OMP f6cea876e, OPS b3c5d13f50, pkp-lib c0bff44f51. 3.3: OJS
  a75ac8122d, OMP b987e7ef1, OPS 0d8ac417dd, pkp-lib 1b0700cb7f.
- Code reads. `main` and 3.5: `Locale::getLocale()`, `_getUrlLocale()`,
  `setLocale()` and `getPreferredLocale()`, `PKPPageRouter::_setLocale()`,
  and the callers of `Locale::setLocale()` in pkp-lib and the app. 3.4:
  `Locale::getLocale()` hands the session's and the cookie's language to
  a `setLocale()` that logs the same line, and
  `DefaultThemePlugin::init()` translates a text on every page; its
  addresses carry no language, so step 1 there is a choice in the
  "Language" block, and only choosing a language stops the errors. 3.3: `PKPLocale.inc.php`, `AppLocale::getLocale()`
  unsets a language the journal does not list and logs nothing.
- Introduced: `git blame` on the logging and on the call in `getLocale()`
  gives a320d65b2f. Its forerunner 8f9d32a8ed, in the same pull request,
  added the logging but still checked the remembered language first.
- Upstream: `pkp/pkp-lib#13839` was read on GitHub on 2026-12-22. It
  grew out of a log quoted in a comment on `pkp/pkp-lib#13779`.
- Not driven: 3.4 and 3.3 (code only); MySQL (nothing here depends on the
  database); a web server other than PHP's own.
