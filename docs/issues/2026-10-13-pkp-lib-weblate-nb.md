# Norwegian (Bokmål) vanishes from a site after an update: its pages are "Not Found", its submissions cannot be finished or edited

- **Severity** high
- **Effort** medium
- **Kind** regression
- **Crash** server
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS (in the 3.5.0-6 and 3.5.0-7 packages, not in 3.5.0-5)
  - 3.4: none (code; no downloaded language list)
  - 3.3: none (code; no downloaded language list)
- **Introduced** `pkp/pkp-lib#10569` for `pkp/pkp-lib#9707` · [60c828b0c2](https://github.com/pkp/pkp-lib/commit/60c828b0c23b44b0b4534ce658c09eb2b1490198) · 2024-12-11 · Bozana Bokan (bozana); set off on 2026-09-30, without a PKP change, by Weblate's rename of the language's code ([1d5b84f67d](https://github.com/WeblateOrg/language-data/commit/1d5b84f67dbb977d889092b46568038bcccf28bd))
- **Upstream** none found (2026-12-22)
- **Tracked in** spec U57 [A14](https://github.com/pkp/e2e/blob/main/docs/specs/U57-languages-and-locales.md#a14) · ci-triage "Open regressions"
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

Update 2026-12-22: re-verified end to end. The fault is now in the
released packages 3.5.0-6 and 3.5.0-7. What lasts is not the server
errors on the settings pages, which end within an hour, but the loss of
the language and of the work on submissions written in it. The effort is
medium, not small: settings saved since need a repair.

## Summary

When a site that uses Norwegian Bokmål is updated, for example to
3.5.0-6 or 3.5.0-7, its Norwegian pages answer "Not Found", authors can
no longer choose Norwegian for a new submission, and a submission
already written in it ends in a server error, for the author who opens
it to finish it and for the editor who opens its title, abstract or
metadata. Nobody is told, and there is no way round on screen: Norwegian
Bokmål is also missing from the languages an administrator can install.
A journal whose main language is Norwegian opens in English. Published
Norwegian articles can still be read at the site's addresses in its
other languages, but a change to the languages of the site or of a
journal in the meantime removes Norwegian from the saved settings for
good.

## Impact

- **Lost**
  - Until the language is back: every address of the site's Norwegian
    pages, links from search engines and other sites included, and the
    work on every submission in Norwegian. Its texts are kept, but its
    author cannot finish it, and an editor can neither correct it nor
    change its language. A reviewer can still open and start the review,
    and the window that schedules it for an issue still opens;
    publishing it was not checked.
  - For good, when an administrator ticks or unticks "Enable" for any
    other language of the site: Norwegian goes from the saved languages
    of the site and of all its journals, and a journal whose primary
    language it was gets the site's primary language instead.
  - For good, when a manager presses "Save" in "Add/Remove Languages",
    whichever language they came to add: Norwegian goes from the
    languages that journal takes submissions and metadata in.
- **Who**: readers, authors, editors and managers of every journal,
  press or preprint server that uses Norwegian Bokmål, once it is
  updated to 3.5.0-6 or 3.5.0-7 (from 3.4 too), or runs from git and had
  `composer install` run on it since 2026-09-30. An update with the
  upgrade tool empties the cache. Where it was not run or the cache not
  emptied, every page behind the sign-in also answers with a server
  error, for up to an hour.
- **Way round**: none on screen. An administrator who can edit files on
  the server can open `lib/pkp/lib/weblateLanguages/languages.json`, the
  list of the languages the application accepts, change its one entry
  `"nb":` to `"nb_NO":`, and press "Delete Data Caches" in
  Administration. The Norwegian pages, Norwegian for new submissions and
  the submissions already written in it then work again, until the next
  update replaces the file. Where Norwegian has already gone from the
  saved settings, only the submissions already written in it come back;
  the administrator and the managers have to tick the language again. On
  a site that has meanwhile taken submissions in "[ nb ] Norwegian
  Bokmål", the edit makes those fail instead.

High: an ordinary update takes a language away from a site, for some
journals their main one, and submitting, editing and reading in it fail
with no way round on screen.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for OJS, OMP or OPS, `main` or
  `stable-3_5_0`, on code whose `composer install` ran on or after
  2026-09-30. The journal, press or server is `publicknowledge`.
- The older language list, for step 2: a copy of the install's
  `lib/pkp/lib/weblateLanguages/languages.json` with its one entry
  `"nb":` changed to `"nb_NO":`, the code it had until 2026-09-30.

A new site:

1. Sign in as `admin`. Open Administration › "Site Settings" › "Site
   Setup" › "Languages" and press "Install Locale". Look for Norwegian
   Bokmål, then close the window.

A site that uses the language:

2. Put the older `languages.json` in place of the current one. Open
   Administration and press "Delete Data Caches".
3. Press "Install Locale" again, tick "Norwegian Bokmål/norsk bokmål
   (nb_NO)" and press "Save".
4. Sign in as `rvaca`. Open Settings › Website › "Setup" ›
   "Languages". Under "Website Languages" tick "UI" for Norwegian
   Bokmål. Press "Add/Remove Languages", tick "[ nb_NO ] Norwegian
   Bokmål", press "Save", and tick "Submissions" on its new row under
   "Submission Languages".
5. Sign in as `ccorino` (OMP: `aclark`). Press "Start A New
   Submission", enter a title, choose "Norwegian Bokmål", fill in the
   other required fields and press "Begin Submission". Leave the
   submission unfinished.
6. Signed out, open `/index.php/publicknowledge/nb_NO`. The page opens
   in Norwegian ("Gå til hovedinnholdet").

The update:

7. Run `composer install` in `lib/pkp`, which downloads the current
   language list (or copy that file from the 3.5.0-7 package).
8. At once, sign in as `rvaca` and open the dashboard.
9. Wait an hour, or empty the folder `cache/opcache`. The upgrade tool
   empties that folder, so a site updated with it goes straight to
   step 10.
10. Signed out, open `/index.php/publicknowledge/nb_NO`.
11. Sign in as the author of step 5. In "My Submissions as Author" press
    "Complete submission" on the submission.
12. Press "Start A New Submission" and look at the languages offered.
13. Sign in as `admin` and open the "Languages" list of step 1. Untick
    "Enable" for French and press "OK".

A submission already with the editors, on a fresh dataset:

14. Do steps 2 to 4. Sign in as `dbarnes` and open a submission in
    production from "Active submissions": OJS "Genetic transformation of
    forest trees", OMP "How Canadians Communicate: Contexts of Canadian
    Popular Culture", OPS "The influence of lactation on the quantity
    and quality of cashmere production". In its menu open "Title &
    Abstract", press "Change" beside "Current Submission Language:
    English", choose "Norwegian Bokmål", fill in the title and, on OJS
    and OPS, the abstract (OMP's window asks for the title alone), and
    press "Confirm".
15. Do steps 7 and 9, and open the submission's "Title & Abstract"
    again, then its "Metadata", "Permissions & Disclosure" and (OJS 3.5)
    "Issue".

**Expected**: step 1 offers Norwegian Bokmål. After the update the
dashboard and the Norwegian home page open, the author can finish the
submission, Norwegian is offered for a new one, the site's list still
holds it, and the editor's pages of step 15 show their forms.

**Observed**:

- Step 1: Norwegian Bokmål is not in the list. OJS offers "Norwegian
  Nynorsk/norsk nynorsk (nn)", OMP and OPS no Norwegian at all.
- Step 8: a server error, as on Settings › Website, the user's profile
  and Administration. The server log (PHP 8.3; line 241 on 3.5):

  ```
  PHP Fatal error: Uncaught DomainException: Invalid locale "nb_NO" in lib/pkp/classes/i18n/LocaleMetadata.php:245
  ```

- Step 10: "404 Not Found". `/index.php/publicknowledge/en` opens.
- Step 11: a server error (line 199 on 3.5):

  ```
  PHP Warning: Undefined array key "nb_NO" in lib/pkp/classes/submission/PKPSubmission.php on line 209
  PHP Fatal error: Uncaught TypeError: PKP\pages\submission\PKPSubmissionHandler::PKP\pages\submission\{closure}(): Argument #1 ($name) must be of type string, null given in lib/pkp/pages/submission/PKPSubmissionHandler.php:205
  ```

- Step 12: only "English" and "French (Canada)".
- Step 13: the list holds English and French alone. After the change
  Norwegian is gone from the site's enabled languages and from the
  journal's website and submission languages, so putting the older list
  back no longer brings it back.
- Step 15: each of the pages stays empty under a window "Error" with the
  text "PKP\API\v1\submissions\PKPSubmissionController::PKP\API\v1\submissions\{closure}(): Argument #1 ($name) must be of type string, null given".
  The request behind it, such as
  `GET …/submissions/5/publications/6/_components/titleAbstract`, answers
  500, from `PKPSubmissionController.php:2393` (line 2186 on 3.5).

## Cause

`ComposerScript::weblateFilesDownload()` (`lib/pkp/classes/dev/ComposerScript.php:46`)
runs after every `composer install`, the one that builds a release
package included. It downloads Weblate's list of languages from the
`main` branch of WeblateOrg/language-data, so what a build contains
depends on the day it is made.

Since `pkp/pkp-lib#10569` that list decides which languages the app
accepts: `Locale::isLocaleValid()` looks a code up in it and in nothing
else. For 3.5 PKP took over the codes of that list. The folders were
renamed in the repositories, and the upgrade renames the stored codes
(`I9707_WeblateUILocales`), so Norwegian Bokmål, `nb` in 3.4, became
`nb_NO`. On 2026-09-30 Weblate renamed `nb_NO` to `nb`. The folders are
still `locale/nb_NO`, so the app rejects a language it ships.

What follows from the rejected code:

- `Locale::getLocales()` leaves the folder out, so "Install Locale" and
  the site's "Languages" list lose it (on screen).
- `Core::getLocalization()` no longer reads `nb_NO` in an address as a
  language, which gives the 404 (on screen). A browser that last showed
  the journal in Norwegian is sent there from the journal's own address
  too, because its session still holds `nb_NO` (on screen, 3.5 OJS).
- `Locale::getPrimaryLocale()` falls back to the `locale` of
  `config.inc.php`, so a journal in Norwegian opens in English (on
  screen, 3.5).
- `Locale::getSubmissionLocaleDisplayNames()` returns no name for
  `nb_NO`. `PKPSubmission::getPublicationLanguageNames()` reads it
  anyway and passes a null on. It stops the submission wizard, and
  `PKPSubmissionController::getPublicationFormLocales()`, which every
  form of the editor's publication pages is built with (on screen).
  The window that changes a submission's language is one of them, so an
  editor cannot move the submission to another language either (on
  screen, 3.5 OJS).
- `AdminLanguageGridHandler::_updateLocaleSupportState()` rebuilds the
  site's enabled languages from the rows the list shows.
  `_updateContextLocaleSettings()` then trims every journal's languages
  to them, and stores the site's primary language for a journal whose
  own is no longer among them (on screen).
- `AddLanguageForm::execute()` takes every added language that is not
  ticked in the window for a removed one. Its window cannot show
  `nb_NO`, so "Save" drops it from the journal's submission and metadata
  languages (on screen, 3.5 OJS).

The server errors of step 8 come from a stale cache. `getLocales()`
keeps its result for an hour under a key that does not include the
language list, so it still returns `nb_NO`, while `isLocaleValid()`
already reads the new list. `PKPTemplateManager` asks for the text
direction of each of the journal's languages on every back-office page,
and `LocaleMetadata::_parse()` throws on the rejected one.

Of all the languages the apps ship, `nb_NO` is the only one the rename
touched: it is the one code that differs between Weblate's release
2026.10 and its `main` today (checked in the code).

## Proposed fix

Read a fixed release of Weblate's list, and include the list in the
cache key of `getLocales()`, as `getWeblateLocaleNames()` beside it
already does. The full diff is
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/sync/weblate-nb/fix.diff);
its two working lines, in `lib/pkp`, are below. `_getWeblateLocalesFile()`
is a new private method in the full diff, which holds the path that
`getWeblateLocaleNames()` spelled out until now:

```diff
--- a/lib/pkp/classes/dev/ComposerScript.php
-            $urlCsv = 'https://raw.githubusercontent.com/WeblateOrg/language-data/main/languages.csv';
+            $urlCsv = 'https://raw.githubusercontent.com/WeblateOrg/language-data/2026.10/languages.csv';
--- a/lib/pkp/classes/i18n/Locale.php
-        $key = __METHOD__ . static::MAX_CACHE_LIFETIME . array_reduce(
+        $key = __METHOD__ . static::MAX_CACHE_LIFETIME . filemtime($this->_getWeblateLocalesFile()) . array_reduce(
```

2026.10 is the last release that lists `nb_NO`. A build then holds the
same list whenever it is made, and the team moves to a newer release
when the folders and the stored codes are ready for it. The second line
keeps such a move from failing the back office for an hour.

Tried on `main` on OJS, OMP and OPS: every step shows the Expected. The
languages offered in "Install Locale" and "Add/Remove Languages" are
otherwise the same with and without the fix, and the back office opens
when the list changes under a filled cache.

**Alternatives**

- Beside the fix: a fallback in
  `PKPSubmission::getPublicationLanguageNames()`, the code itself where
  the list has no name for it (`?? $l`). The submission wizard and the
  editor's forms would then open whatever the list lacks. Worth adding,
  but not enough alone, because the Norwegian pages and Norwegian for
  new submissions would still be gone. Not tried.
- Follow Weblate to `nb`: rename the folder in the apps, pkp-lib and
  every plugin, move the translation project, and migrate the stored
  codes. It returns to the code of 3.4, so the map of
  `I9707_WeblateUILocales`, which turns `nb` into `nb_NO`, has to change
  too. It can follow later; it is too large to restore the sites that
  are broken now.
- Translate `nb` back to `nb_NO` in the download script: it repairs this
  rename, and the next one breaks a language again.
- Accept every language folder the app ships as valid, whatever the list
  says: sites keep their language, but "Add/Remove Languages" would offer
  Norwegian Bokmål under two codes.

**What goes with it**

- A migration for settings saved with `nb` (not written, not tried).
  Since 3.5.0-6 "Add/Remove Languages" offers "[ nb ] Norwegian Bokmål",
  a code the app rejects again once the list says `nb_NO`. The
  submissions made in it need nothing new: the upgrade step
  `I13562_RepairWeblateUILocales` moves them to `nb_NO`, and one that
  failed as in step 11 opened again after it (tried on 3.5 OJS). It
  leaves `nb` in the journal's settings, so Norwegian is still not
  offered for a new submission. The new step has to:
  - rename `nb` alone, in `supportedAddedSubmissionLocales`,
    `supportedSubmissionLocales` and
    `supportedSubmissionMetadataLocales`.
    `I9707_WeblateUILocales::updateArrayLocale()` cannot be used as it
    stands: it rewrites every code of that migration, `bs` and `pt_PT`
    included, which are valid on 3.5 and may have been chosen there;
  - rename it in `supportedDefaultSubmissionLocale` as well, a plain
    string that `updateArrayLocale()` does not match and
    `I13562` does not repair while the journal's list holds `nb` too;
  - keep each code once, should a list hold both. "Add/Remove Languages"
    itself drops `nb_NO` when it saves `nb`, so this is a precaution;
  - run before `I13562` in the 3.5.0 block of `upgrade.xml`. That step
    compares the submissions with the journal's languages, and on a site
    upgraded from 3.4 it would log the ones just moved to `nb_NO` as
    having an unsupported language.
- A line in the release notes for sites whose settings have already lost
  `nb_NO` (Impact, "For good"). No migration can tell them from sites
  where someone switched the language off. The administrator ticks
  "Enable" for Norwegian Bokmål again, which is back on the site's list,
  unticked. The managers tick it again on their "Languages" tab, add it
  with "Add/Remove Languages" where it is missing, and make it the
  primary language again where it was.
- A backport to `stable-3_5_0` and a new 3.5.0 release, since the
  published packages carry the list. The change is the same; the
  `ComposerScript.php` part of the diff has to be applied by hand there,
  because a neighbouring line is quoted differently.
- A unit test in pkp-lib that `Locale::isLocaleValid()` accepts every
  folder under `locale/` and `lib/pkp/locale/`. It would have failed on
  the first CI build after the rename. OJS also has a folder
  `locale/fa_AF` that no version of the list names; the test has to
  leave it out, or the folder goes.

Medium: two lines in pkp-lib and a unit test, but also a migration for
the settings saved with `nb`.

## Evidence

- Kept script: `shared/playwright/checks/sync/weblate-nb/walk.js` (its
  helpers in `lib.js`), on a dataset fleet reset before each walk:
  `bin/app-lock.sh exclusive <app> -- env PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <app> shared/playwright/checks/sync/weblate-nb/walk.js`,
  for 3.5 with `PKP_E2E_LINE=stable-3_5_0` in front. Walked on OJS, OMP
  and OPS, on `main` and `stable-3_5_0`, PostgreSQL, PHP 8.3. The
  fault does not depend on the database.
- Where the walk differs from the text. The `steps` and `editor` walks
  also gave the entry its old name, "Norwegian Bokmål (Norway)", in step
  2's file; `restore` changed the code alone, as written here. The list
  in the 3.5.0-5 packages differs from that file otherwise only by
  lacking `sv-FI`, added since. Step 7 ran the
  part of `composer install` that downloads the list
  (`composer run-script weblateFilesDownload`). Step 9 emptied the
  cache folder; the hour was not waited out (`MAX_CACHE_LIFETIME` in
  `Locale.php`).
- The fix: `node bin/try-fix.js apply shared/playwright/checks/sync/weblate-nb/fix.diff <app>`,
  then the script's steps, its `editor` mode (steps 14 and 15), its
  `newer` mode (the list changed under a filled cache), and its
  `neighbour` mode with the fix in and out.
- The way round and the losses "for good": the script's `restore` mode,
  on 3.5 OJS. After the file was edited back and "Delete Data Caches"
  pressed, `/publicknowledge/nb_NO`, the unfinished submission, the
  languages offered and the editor's "Title & Abstract" and "Metadata"
  were as before the update. It was repeated after "Add/Remove
  Languages" was saved for German, and after French was disabled with
  Norwegian as the journal's primary language.
- The `adopted` mode on 3.5 OJS: `nb` added as a submission language on
  today's list, a submission started in it, the list with `nb_NO` put
  back (server error on the submission), `php tools/upgrade.php upgrade`
  (the submission stored as `nb_NO` and open again, the journal's lists
  still `nb`).
- The released packages, read from pkp.sfu.ca on 2026-12-22 for OJS, OMP
  and OPS: `languages.json` names `nb_NO` in 3.5.0-5 (2026-06-30) and
  `nb` in 3.5.0-6 (2026-10-31) and 3.5.0-7 (2026-12-04).
- One-off drives on 3.5, not in the kept script. A press with Norwegian
  as its primary language, and an OJS journal with no other language,
  both opened in English. The 3.4 OJS dataset with `nb` written into its
  site and journal languages by SQL, then upgraded to today's 3.5, held
  `nb_NO` everywhere and answered 404 on `/publicknowledge/nb_NO`.
- Introduced: `pkp/pkp-lib#9309` (2024-03-21) brought the download from
  `main`, but merged the app's own folders into the list, so a rename at
  Weblate could not drop one. `pkp/pkp-lib#10569` made the list alone
  decide.
- Tips: `main` OJS dee1cf2291 (pkp-lib 5e06408cbf), OMP 23029face0 and
  OPS 17927c3c95 (pkp-lib 9c2fa5dd11); `stable-3_5_0` OJS 779e32b9e9,
  OMP e2fe5daaea and OPS 64e0b29a16 (pkp-lib 9d0bd86381). 3.4
  and 3.3 were read in the code only (pkp-lib c0bff44f51 and
  1b0700cb7f): `isLocaleValid()` checks a code's shape or the app's own
  folders there, and `composer.json` downloads no list.
- On `main` OJS shows the "Issue" form under "Publication Settings",
  which was not opened; the code builds it the same way.
- The editor's other pages were not all opened: "Contributors" opens,
  with the language after "Current Submission Language:" blank.
- One-off drives of a Norwegian submission after the update, 3.5 OJS: a
  reviewer accepted the review and reached its form; "Change" beside the
  language gave the error window; "Schedule For Publication" led to
  "Title & Abstract" with the error window, and pressed again there it
  opened the choice of an issue, which was not saved. An article
  published in Norwegian (its language set by SQL) showed its title and
  abstract at `/publicknowledge/en`.
- Read in the code only: the default submission language, and the order
  of the new migration and `I13562`.
