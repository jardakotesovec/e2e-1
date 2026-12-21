# "Create Journal" refuses Serbian (Latin), Chinese and other script languages as the primary language

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code; Chinese, not Serbian)
  - 3.3: none (code; every language it ships fits its rule)
- **Introduced** `pkp/pkp-lib#10569` for `pkp/pkp-lib#9707` · [60c828b0c2](https://github.com/pkp/pkp-lib/commit/60c828b0c23b44b0b4534ce658c09eb2b1490198) · 2024-09-05 (merged 2024-12-11) · Bozana Bokan (bozana)
- **Upstream** pkp/pkp-lib#14074 (open), this report's origin; its fix in PR pkp/pkp-lib#14075 for `main` and PR pkp/pkp-lib#14076 for `stable-3_5_0`, both open, not merged. pkp/pkp-lib#11397 (closed), which widened the same rule for "Languages" only. Searched 2026-12-21
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14074`
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A Site Administrator creates a journal under Administration › "Hosted
Journals" › "Create Journal" with Serbian (Latin) as its "Primary
locale". "Save" is refused with "Languages must be specified using the
locale code" under "Primary locale", and no journal is created, although
the site has Serbian (Latin) installed and the window offers it.

The same refusal meets 15 of the 79 languages a site can install: those
whose code names a script or has a three-letter language code, among
them Serbian in either script, Chinese (Simplified and Traditional),
Bosnian, Uzbek (Latin) and Kurdish (Sorani). The way round is to create
the journal with another primary language and then choose the wanted
one under the journal's Settings › Website › "Setup" › "Languages",
which accepts it.

When one of these is the site's only enabled language, every new
journal is refused. The window then has no "Primary locale" field, so
the reason points to a field nobody can see; enabling a second site
language for the length of the creation gets round it.

## Impact

- **Lost**: the new journal, until the administrator finds the way
  round. Nothing typed is lost, and nothing needs entering again after
  the way round: the default texts are created for every language
  ticked under "Languages", whichever is primary (code; the walk did
  not read the journal's texts after the switch).
- **Who**: Site Administrators creating a journal, press or server in
  one of these languages, every time.
- **Way round**: another primary language first, then Setup ›
  "Languages"; on a site with one enabled language, a second one
  enabled first.

Medium: creating a journal, an occasional task, fails for 15 of the 79
languages with a message that calls a valid code invalid, and on a site
with one such enabled language it fails for every journal with no field
to correct. A way round exists on screen in both cases; it would be
high if it did not, and the one-enabled-language case stays medium
because that setup is rare and enabling a second language is an
ordinary administration step.

## Steps to reproduce

Preconditions:

- The default dataset for `main` (OJS, OMP or OPS): the site has English
  and French (Canada) installed and enabled, English primary.

In OMP and OPS read "Hosted Presses" / "Create Press" and "Hosted
Servers" / "Create Server".

A site with several languages:

1. Sign in as `admin`.
2. Administration › "Site Settings" › "Site Setup" › "Languages": press
   "Install Locale", tick "Serbian (Latin)/srpski (latinica) (sr_Latn)",
   press "Save". The list gains a Serbian row, its "Enable" box ticked.
3. Administration › "Hosted Journals" › "Create Journal".
4. Fill in the title "lt1221c Journal", the initials "LT1221C", the
   contact name and email, the country "Canada" and the path `lt1221c`.
   Under "Languages" tick "English" and "Serbian"; under "Primary
   locale" choose "Serbian".
5. Press "Save".

**Expected**: the journal is created, and its Settings wizard opens.

**Observed**: the window stays open with this reason under "Primary
locale", and no journal is created:

```
Languages must be specified using the locale code. Examples: en_US, fr_CA, sr_RS@cyrillic.
```

```
POST /index.php/index/api/v1/contexts  400
{"primaryLocale":["Languages must be specified using the locale code. Examples: en_US, fr_CA, sr_RS@cyrillic."]}
```

Control: in the same window, choosing "English" as "Primary locale" and
pressing "Save" creates the journal. In that journal, Settings ›
Website › "Setup" › "Languages", the "Primary Locale" radio on Serbian
shows "Locale settings saved.", and the journal's primary language is
then `sr_Latn`.

A site whose only enabled language is Serbian (Latin), continuing from step 2:

6. Site Settings › "Site Setup" › "Languages": choose the "Primary
   locale" radio on Serbian and answer "OK"; untick "Enable" on French
   and on English, answering "OK" to "Are you sure you want to disable
   this locale?" each time. The pages are now in Serbian.
7. Administration › "Hosted Journals" › "Create Journal" (the window is
   headed "Napravi časopis"). It has no "Languages" or "Primary locale"
   field.
8. Fill in the title, initials, contact, country and the path
   `lt1221cb`, and press "Sačuvaj" ("Save").

**Expected**: the journal is created with Serbian (Latin) as its
language.

**Observed**: the window stays open; no field carries a reason, and the
line above "Sačuvaj" reads:

```
Molimo ispravite jednu grešku. Idi na primaryLocale: Jezici moraju biti navedeni pomoću koda lokalizacije. Primeri: en_US, fr_CA, sr_RS@cyrillic.
```

The request answers 400 on `primaryLocale` as in step 5.

## Cause

`PKPContextService::validate()` builds its rules from
`lib/pkp/schemas/context.json`. There `primaryLocale` still carries
`regex:/^([a-z]{2})((_[A-Z]{2})?)(@[a-z]{0,})?$/` (line 744): a
two-letter language, an optional two-letter country, an optional
`@variant`. `sr_Latn` (a script), `zh_Hant` and `ckb` (a three-letter
language) do not fit it.

The rest of the application decides what a locale is by
`Locale::isLocaleValid()`, which on `main` and 3.5 looks the code up in
Weblate's list of languages (`lib/weblateLanguages/languages.json`).
`Locale::getLocales()` offers a locale folder only when that check
accepts it, so "Install Locale" offers `sr_Latn` and installs it, and
Setup › "Languages" accepts it as a journal's primary language
(`LanguageGridHandler::setContextPrimaryLocale()`, which saves through
`ContextDAO::updateObject()` without the schema's rules). Only the
create request goes through the schema.

`pkp/pkp-lib#9707` (PR `pkp/pkp-lib#10569`) renamed the interface
locales to Weblate's codes (`sr@latin` became `sr_Latn`, `uz@latin`
became `uz_Latn`, `bs` became `bs_Latn`) and made `isLocaleValid()` the
Weblate lookup in place of a regular expression, but left the schemas'
rule as it was. `pkp/pkp-lib#11397` (ef3fb1b29a, 2025-05-19) later gave
`supportedLocales` and `supportedFormLocales` in `context.json` a wider
expression, which is why "Languages" accepts Serbian and "Primary
locale" does not.

`PKPContextController::add()` fills in `primaryLocale` with the site's
primary language when the site has one enabled language (the form then
shows no locale fields and sends none), so the same rule refuses every
new journal there. The reason belongs to a field the window leaves out,
so the error line names the property (`primaryLocale`) and "Go to"
leads nowhere.

Reach:

- On `main`, 15 of the 79 locale folders `getLocales()` offers fail the
  rule: `sr_Latn`, `sr_Cyrl`, `bs_Latn`, `uz_Latn`, `zh_Hans`,
  `zh_Hant`, `ckb`, `cnr`, `dsb`, `hsb`, `kab`, `lol`, `rue`, `sid` and
  `und` (code: each folder tested against `isLocaleValid()`'s list and
  the rule).
- Editing a journal in Hosted Journals does not meet the rule: its
  "Edit" window has no locale fields, and `validate()` checks only the
  properties a request sends. A REST client that sends `primaryLocale`
  on an edit is refused the same way (code).
- `AdminLanguageGridHandler::_updateContextLocaleSettings()`, run after
  a site language is installed, removed, enabled or disabled, validates
  a journal's new primary language (the site's) with the same rule,
  ignores the errors (an `assert()`) and saves anyway (code); step 6,
  which takes this path for `publicknowledge`, answered without a
  message.
- `site.json` (`installedLocales`, `primaryLocale`, `supportedLocales`)
  and `user.json` (`locales`) carry the same rule. No screen reaches
  them: `PKPSiteService::validate()` checks only what a request sends,
  and no Site Settings form sends those properties (the language list
  saves through `SiteDAO`); nothing validates user properties against
  the schema. A REST client's site edit naming such a language would be
  refused (code).

## Proposed fix

Take PR pkp/pkp-lib#14075: it replaces the old rule on its five lines
(`context.json` `primaryLocale`; `site.json` `installedLocales`,
`primaryLocale`, `supportedLocales`; `user.json` `locales`) with the
expression `context.json` already uses for `supportedLocales`. Cut to
its schema lines it is
[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/create-journal-script-locale-primary-refused/fix.diff):

```diff
 		"primaryLocale": {
 			"type": "string",
 			"validation": [
-				"regex:/^([a-z]{2})((_[A-Z]{2})?)(@[a-z]{0,})?$/"
+				"regex:/^([A-Za-z]{2,4})(?<sc>[_-]([A-Za-z]{4,5}|[0-9]{4}))?([_-]([A-Za-z]{2}|[0-9]{3}))?(@[a-z]{2,30}(?&sc)?)?$/"
 			]
 		},
```

Tried on `main` in all three apps, it shows the Expected of both groups
of steps. The neighbour check, a "Primary locale" not ticked under
"Languages", is still refused with "The primary locale must be one of
the journal's supported locales.", with the fix in and out.

The new expression is a shape check, looser than what the screens
accept: it takes any language of two to four letters, so `xyz` passes
it although `isLocaleValid()` refuses it. That does not reach the
screens, which offer only installed locales, and the create request
still refuses a language the site has not enabled. The rule lives in
the shared schemas, so every caller is covered, and it is the
expression of the other locale properties of `context.json`,
`submission.json` and `ror.json`.

**Alternatives**:

- A `locale` validation rule calling `Locale::isLocaleValid()` would
  make Weblate's list the single source for every schema instead of a
  regular expression repeated in each; it is a new rule in
  `ValidatorFactory`, more than this fault needs.
- Changing `primaryLocale` alone fixes the screen but leaves the same
  trap in `site.json` and `user.json`.

**What goes with it**:

- No stored data is wrong: the way round already stores `sr_Latn`.
- The PR leaves the message `validator.localeKey` as it is, with the
  examples "en_US, fr_CA, sr_RS@cyrillic" that are not codes on `main`.
  After the fix no screen sends a code the rule refuses, so no
  administrator reads it; a REST client still does, and the examples
  could read "en, fr_CA, sr_Latn".
- The diff applies as it stands to `stable-3_5_0`. A 3.4 backport needs
  3.4's own locale codes and its other context rules, which are
  narrower there.
- The guard: the PR's unit test (`LocaleSchemaValidationTest`), plus an
  e2e scenario creating a journal with a script language as its primary
  language.

Small: five lines in three schema files of pkp-lib, following an
expression the same schema already uses, and a unit test.

## Evidence

- The kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/create-journal-script-locale-primary-refused/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/create-journal-script-locale-primary-refused/lib.js).
  It takes steps 1–8 on a freshly loaded default dataset, the control
  included; the argument `nb` runs the neighbour check alone. Run:
  `bin/app-lock.sh shared ojs,omp,ops -- env PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/create-journal-script-locale-primary-refused/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5). The fix trial:
  `node bin/try-fix.js apply shared/playwright/checks/issues/create-journal-script-locale-primary-refused/fix.diff ojs omp ops`,
  the walk and the `nb` walk with the fix in, `revert`, the `nb` walk
  again, each after a reset of the dataset.
- Walked 2026-12-21 on PHP 8.3 and PostgreSQL, on the default datasets
  (pkp/datasets 80d7524, 2026-12-20), OJS, OMP and OPS on each line.
  MySQL not checked; the fault does not touch the database.
  - `main`: OJS 66a863333d (lib/pkp 9ad78fb9db), OMP 085e01ca7 and OPS
    58e50592eb (lib/pkp 9c2fa5dd11). Observed as written on all three.
  - `stable-3_5_0`: OJS e674e90135, OMP 1cd9cfbb7, OPS 174984c98e,
    lib/pkp 9d0bd86381. Observed as written on all three; the rule is at
    `schemas/context.json` line 706.
- Where the walk differs from the text: in the "Create Journal" window
  the language options read "Serbian", not "Serbian (Latin)". On the
  Serbian-only site OMP and OPS head the window
  `##admin.contexts.create##` (the key has no Serbian (Latin)
  translation in those apps), OJS "Napravi časopis". The script fills
  the boxes at once rather than key by key.
- On the one-language site the window's own script fails at each change
  of a box, six times a walk on `main` and eleven on 3.5:
  `TypeError: Cannot read properties of undefined (reading 'includes')`.
  That is
  [U57-A7-create-journal-one-language-script-error.md](https://github.com/pkp/e2e/blob/main/docs/issues/U57-A7-create-journal-one-language-script-error.md),
  a different fault, and it showed with the fix in and out.
- 3.4 (code): pkp-lib `origin/stable-3_4_0` c0bff44f51 (apps
  `upstream/stable-3_4_0`: OJS 56a16de500, OMP 9518b946a, OPS
  b664458f8e). `schemas/context.json` carries the old rule on
  `primaryLocale` and also on `supportedFormLocales`,
  `supportedLocales` and `supportedSubmissionLocales`; the create
  handler (`api/v1/contexts/PKPContextHandler.php`) validates the same
  way. 3.4's `LOCALE_EXPRESSION` accepts `zh_Hans` and `zh_Hant`
  (lib/pkp `locale/`; on 3.4 `isLocaleValid()` is a `preg_match()` of
  that expression, and "Install Locale" lists every locale folder of
  app and library that passes it), and the schema refuses them even
  under "Languages". Serbian is `sr@latin` there and passes; `ckb` and
  the other three-letter codes fail 3.4's own expression and cannot be
  installed.
- 3.3 (code): pkp-lib `origin/stable-3_3_0` 1b0700cb7f (apps OJS
  470a578c08, OMP 50f5608ac, OPS 0d8ac417dd). The rule is
  `^[a-z]{2}_[A-Z]{2}(@[a-z]{0,})?$` and every locale 3.3 ships
  (`sr_RS@latin`, `zh_TW` …) fits it.
- Introduced: `git blame` on line 744 names 3fb9c4fd18
  (`pkp/pkp-lib#8327`, 2022), which wrote the rule for 3.4's two-letter
  codes, when no shipped code had a script. The rule went wrong when
  60c828b0c2 and f383a139e5 ("locales renamed"), both in PR
  `pkp/pkp-lib#10569`, brought in the script codes and made
  `isLocaleValid()` a lookup in Weblate's list. Chinese (`zh_Hans`, `zh_Hant`) already fails on
  3.4, so for Chinese the fault is older than the rename; Kurdish `ckb`
  became installable only with the rename. Kind says
  regression because Serbian, Uzbek and Bosnian, which passed on 3.4,
  broke with the rename.
- Upstream search 2026-12-21 in pkp/pkp-lib, pkp/ojs, pkp/omp and
  pkp/ui-library, by the symptom's words and by `primaryLocale`: nothing
  beyond the origin, its two PRs and `pkp/pkp-lib#11397`.
- The locale counts: the 81 folders of `checkouts/ojs/locale` and
  `lib/pkp/locale` on `main`, 79 of them in Weblate's list (`fa_AF` and
  `nb_NO` are not); the new expression accepts all 79, and of Weblate's
  799 codes refuses eight (`my@Zawgyi`, `sco-ulster` and six `nan_…`
  variants), none of which the apps ship.
- Unverified: the PR's unit test was not run here (the trial applied the
  schema lines alone); the created journal's stored primary language
  with the fix in was read from the request sent and the opened wizard,
  not from the database.
