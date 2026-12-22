# In over fifty languages, texts and emails show a code such as "{$jaar}" where a date, name or number belongs

- **Severity** medium
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code; some of the Steps' texts are right there, others are wrong)
- **Introduced** not traced to one change, since each translator's text has its own mistake; present since at least [49a91d565b](https://github.com/pkp/pkp-lib/commit/49a91d565b2e60da4d3ba1044e102d9c8bfb0f04) (2019-10-23, the French (Canada) text of step 1)
- **Upstream** pkp/pkp-lib#8081 (open), covering a general check of the translation files, variables included; pkp/pkp-lib#14083 (two sets of pull requests, both merged 2026-12-22 on main, 3.5, 3.4 and 3.3), covering only codes inside link addresses, seven of the texts here with the first set and more with the second
- **Tracked in** spec U57 [A18](https://github.com/pkp/e2e/blob/main/docs/specs/U57-languages-and-locales.md#a18)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

In 56 languages, some translated texts print a code in braces where the
English text shows a value. A reviewer invited in Lithuanian gets an
email with "{$submissionTitle" for the submission's title,
"{$responseDueDate" for the date to reply by and "{$parašas}" for the
editor's name. The translator dropped a closing bracket or translated
the code itself. A preprint server read in German lists every preprint
as "Eingereicht {$eingereicht} - Veröffentlicht {$veröffentlicht}"
instead of its two dates.

Nothing warns the person who sends such an email. An email can be
corrected by hand, before it is sent or in its template; a page can only
be read in another language, where the site offers one.

The applications show about 540 texts with the fault, counting each
language's text once: some 120 are emails and discussion messages, 55
are on public pages, and the rest are on screens behind the sign-in, in
the installer or on the command line. French (Canada) and Dutch have 12
each, French 10 and German 5; Uzbek (Latin), Lithuanian and Vietnamese
have the most.

## Impact

- **Lost**: a date, name, title or count in the text. In 12 texts the
  address of a link is lost, so the link is dead: the privacy statement's
  in Azerbaijani, the editorial workflow's in Galician. In Lithuanian the
  email to a reviewer an editor has just registered leaves out the
  password. Submissions, dates and accounts themselves are right.
- **Who**: whoever reads or sends a text in one of these languages. In
  French (Canada), the notice after any refused settings form prints a
  code instead of the number of errors.
- **Way round**: switch the page to English, if the site offers it.
  Correct the email in the form before sending it, or its template under
  Settings › Workflow › "Emails". Reminders to reviewers, subscription
  notices and the monthly statistics report go out with nobody seeing
  them first. The reviewer without a password can use "Forgot your
  password?".

Medium: what is lost can be read elsewhere or asked for, and no task
stops. The lost password is the worst single case, but it is one email
in one language with a way round on the login page. A core task failing
in a widely used language would raise this to high.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`. Every password but `admin`'s is
  the username twice.
- OJS: Lithuanian installed and offered. As `admin` (password `admin`):
  Administration › "Site Settings" › "Site Setup" › "Languages" ›
  "Install Locale", tick "Lithuanian/lietuvių (lt)", "Save". Then
  Settings › Website › "Setup" › "Languages": tick "UI" in its row.
- OPS: the same with "German/Deutsch (de)".
- OMP: nothing. French (Canada) is in the dataset in all three apps.

A refused form, in French (Canada), on each app:

1. Sign in as `rvaca` and open
   `/index.php/publicknowledge/fr_CA/management/settings/context`, the
   "Coordonnées" ("Contact") tab [OJS and OPS: "Personne-ressource"].
2. Type `nowhere` in both email boxes and press "Enregistrer" ("Save").
   Read the notice.

An invitation to review, in Lithuanian, on OJS:

3. Sign in as `dbarnes` and open
   `/index.php/publicknowledge/lt/dashboard/editorial?workflowSubmissionId=12`.
4. Press "Pridėti recenzentą" ("Add Reviewer"), choose Aisla McCrae and
   read the letter.
5. Press the form's own "Pridėti recenzentą" and read the email
   `amccrae@mailinator.com` gets.

The activity log, in French (Canada), on OMP:

6. Sign in as `dbarnes`, open
   `/index.php/publicknowledge/fr_CA/dashboard/editorial?workflowSubmissionId=12`
   and press "Journal d'événements" ("Activity Log"). Read the line saying
   Paul Hudson accepted.

The public list of preprints, in German, on OPS:

7. Signed out, open `/index.php/publicknowledge/de`. Read the line under
   a preprint's title.

**Expected:** each text carries its value: two errors (step 2), the
submission's title, the date to reply by and the editor's name (steps 4
and 5), submission 12 (step 6), two dates (step 7).

**Observed:**

```
2  Le formulaire n'a pas été enregistré car {$ count} erreurs ont été rencontrées. …
4  {$submissionTitle  …  iki {$responseDueDate.  …  Pagarbiai, {$parašas}
5  the same three codes in the email
6  Paul Hudson a accepté la 1e série de révisions de la soumission {$monographId}.
7  Eingereicht {$eingereicht} - Veröffentlicht {$veröffentlicht}
```

In English the same screens read "The form was not saved because 2
error(s) were encountered.", the title and the editor's name in the
letter, "The round 1 review assigned to Paul Hudson for submission 12
has been accepted." and "Submitted 2026-12-21 - Posted 2026-12-21".

## Cause

The code passes the right values. `LocaleBundle::_format()` (lib/pkp
`classes/i18n/translation/LocaleBundle.php`, line 174) replaces the exact
text `{$name}` for each value it is given and prints everything else as
written. `replaceLocaleParams()` (ui-library `src/utils/i18n.js`) does
the same in the browser. An email's body is filled the same way.

The translations write something else. Each of the 538 texts has one of
these mistakes:

| Mistake | Texts | Example |
|---|---|---|
| a space or a bracket wrong | 261 | `{$ count}`, `{$submissionTitle`, `{$affiliation)` |
| another name in plain letters: an older one, another email's, a mistyped or a translated one | 206 | `{$monographId}`, `{$signature}` for `{$contextSignature}` |
| a translated name with accents or in another alphabet | 44 | `{$veröffentlicht}`, `{$parašas}` |
| capitals | 27 | `{$ContextName}` |

Nothing compares a translation's placeholders with the English text's:
no unit test or GitHub workflow in the apps does, so a broken text
reaches a release unseen.

Reach (by a script that compares every translated text with the English
one, so the figures are estimates):

- `main`: 538 texts under 297 keys, 243 of them in lib/pkp, 174 in OJS,
  66 in OMP, 6 in OPS and 49 in bundled plugins. An OJS install can show
  449 of them, OMP 312, OPS 236.
- `stable-3_5_0`: 567 texts, 120 of them emails.
- The default emails are copied into the database when a language is
  installed (`email_templates_default_data`), and a journal's edited
  copies are kept in `email_templates_settings`. On `main`,
  `registry/taskTemplates.xml` puts 27 of the texts, such as the
  copyediting and layout requests, in the templates a discussion starts
  from, stored in `edit_task_template_settings`.
  Correcting a translation file therefore does not reach an install that
  already has the language.
- In 12 texts the code is a link's address. The open pull requests of
  `pkp/pkp-lib#14083` correct seven of them. This fix corrects the code
  in all 12; in a Hindi and a Kazakh text the link's tag is garbled as
  well and needs a translator.
- Three other issue reports in this repository describe single cases of
  this fault, and the fix below corrects the codes they name:
  [U07-A14](https://github.com/pkp/e2e/blob/main/docs/issues/U07-A14-software-page-version-placeholder-raw.md),
  [U51-A31](https://github.com/pkp/e2e/blob/main/docs/issues/U51-A31-uzbek-subscription-texts-placeholders-raw.md)
  and
  [U56-OMP3](https://github.com/pkp/e2e/blob/main/docs/issues/U56-OMP3-press-french-editorial-reminder-journal-placeholder.md). The
  two dead links U07-A14 also names (Kazakh and Turkish) stay as they are.

## Proposed fix

Correct the placeholders in the translation files in one commit per
repository, repair the emails already stored with an upgrade step, and
add a unit test that keeps new ones out. One diff per app root, lib/pkp
included:
[fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/translated-texts-print-placeholder-codes/fix-ojs.diff),
[fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/translated-texts-print-placeholder-codes/fix-omp.diff),
[fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/translated-texts-print-placeholder-codes/fix-ops.diff).

**1. The translation files.** The diffs correct 834 texts in 62
languages and change no translated word. 536 are among the 538 above;
the others are copies of an English typing error (under "What goes with
it") and texts no screen shows today:

```diff
-"Le formulaire n'a pas été enregistré car {$ count} erreurs ont été "
+"Le formulaire n'a pas été enregistré car {$count} erreurs ont été "
-msgstr "Eingereicht {$eingereicht} - Veröffentlicht {$veröffentlicht}"
+msgstr "Eingereicht {$submitted} - Veröffentlicht {$published}"
```

23 texts, two of them on screen today, need a translator, because the
sentence was written for an older English text. The diffs mark those
`#, fuzzy`, which shows them on Weblate as "Needs editing" and changes
nothing on screen.

**2. The stored emails.** A migration, `I00000_RepairEmailPlaceholders`
(the number stands for the pkp-lib issue's), corrects the same codes in
the subject and body of both email tables, for the named email and
language only. It follows `I13128_FixEmailUrlLinks`, which repaired
links in stored emails for `pkp/pkp-lib#13128`.

On `main` it also holds the corrections of the emails only 3.5 has, and
it runs before `I12593_EmailToTaskTemplates`, which moves some of the
stored emails into the discussion templates. An install upgraded from
3.5 therefore gets both right. A development install already
on `main` runs no upgrade step, so its stored discussion templates stay
wrong until the language is removed and installed again.

**3. The check.** `LocalePlaceholdersTest`, beside pkp-lib's
`LocaleTest`, compares every translation with the English text. It fails
when a placeholder is malformed, or when a text has a name English lacks
and also lacks one English has; either alone passes. An email or a
discussion template may also use any variable the application describes
for it. Fuzzy texts are skipped. On today's files it fails for 56 of
OJS's 83 languages, 48 of OMP's 71 and 43 of OPS's 71. With the diffs in
it passes on all three, in under four seconds.

Tried on `main` on the three apps: with the fix in, every step showed
the Expected. Lithuanian had been installed before the fix, so its
letter came from the repaired database, and an edited copy of a template
was repaired too. The upgrade step changed only the emails it names, 16
Lithuanian ones on OJS and one French one on OMP.

OMP's 3.5 dataset was also upgraded to `main`, with and without the fix.
With it, the French "Editorial Reminder" and the French indexing message
in the discussion templates came out right, and every other stored email
was the same.

**How it reaches the branches and Weblate.** Each branch needs its own
pull requests, since the texts and the migration's list differ.
`pkp/pkp-lib#13472` corrected translated texts that way: PR
`pkp/pkp-lib#13474` on `stable-3_5_0` and `pkp/pkp-lib#13473` on `main`.
Weblate translates `stable-3_5_0` and takes its files from the
repository, so that branch's correction is the one translators see.
Weblate's pending changes should be committed first, so that no
translator's open edit conflicts.

Weblate can also stop the mistake where it is made. Its "Unformatted
placeholders" check runs when a component's translation flags hold
`placeholders:r"\{\$\w+\}"`, and "Enforced checks" then marks a failing
translation "Needs editing". The apps show such a text all the same, so
this helps translators and does not replace the unit test.

**Alternatives**

- Let `_format()` accept spaces: it mends part of the first group and
  none of the renamed or cut codes, and the browser and the emails need
  the same change.
- Correct the texts on Weblate only: some 830 edits by hand in 62
  languages, and stored emails stay wrong.

**What goes with it**

- The test sits in lib/pkp but reads the app's translations and those of
  every plugin in the `plugins/` folder, a developer's own included. The
  lib/pkp change stays red until the app's files and the plugins kept in
  their own repositories (`pkp/tinymce`, `pkp/crossref-ojs`) are
  corrected too, so they land together.
- A decision for the team: with the test in, a translator's next broken
  placeholder fails the unit tests until someone corrects it. Running it
  only on merges from Weblate would keep it out of other work.
- The pull requests of `pkp/pkp-lib#14083` change some of the same
  files. Whichever goes second needs a rebase;
  [correct.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/translated-texts-print-placeholder-codes/correct.js)
  rebuilds the diffs from the current files.
- The English text of `log.review.reviewerResendRequest` has a wrong
  placeholder itself, which most translations copied
  ([U27-A37](https://github.com/pkp/e2e/blob/main/docs/issues/U27-A37-resend-request-log-raw-submission-placeholder.md)).
  The diffs correct it, because the test needs the English text right.
- Backport: the diffs do not apply to `stable-3_5_0` as they stand.
  `correct.js stable-3_5_0` writes a set that does (checked with
  `patch --dry-run`); it leaves 17 texts in use to translators.

Medium: pkp-lib, three apps and two plugins, with an upgrade step and a
test; the corrections themselves are ready.

## Evidence

- Kept scripts, in
  [translated-texts-print-placeholder-codes/](https://github.com/pkp/e2e/tree/main/shared/playwright/checks/issues/translated-texts-print-placeholder-codes):
  - `walk.js` takes the Steps through the screens:
    `node bin/probe.js <app|all> <walk.js>` from a pkp-e2e checkout, on
    an install loaded from the default dataset (pkp/datasets 68c0a808,
    2026-12-21, PostgreSQL). `MODE=neighbour` reads the screens the fix
    must leave alone, `MODE=cleanup` removes the language.
  - `list.js [main|stable-3_5_0] [--texts]` lists every text; it needs no
    browser.
  - `correct.js [main|stable-3_5_0]` builds the diffs; `names.js` holds
    the names it cannot tell by their spelling, and `files/` the test and
    the migration.
- Tips: `main` OJS dee1cf2291 (lib/pkp 5e06408cbf), OMP 23029face and OPS
  17927c3c95 (lib/pkp 9c2fa5dd11); `stable-3_5_0` OJS 779e32b9e9, OMP
  e2fe5daae, OPS 64e0b29a16 (lib/pkp 9d0bd86381); `stable-3_4_0` OJS
  1f58386677, OMP f6cea876e, OPS b3c5d13f50 (lib/pkp c0bff44f51);
  `stable-3_3_0` OJS a75ac8122d, OMP b987e7ef1, OPS 0d8ac417dd (lib/pkp
  1b0700cb7f).
- 3.5: all the Steps walked, with the same codes in the same places.
- 3.4, read in the files: step 1's French text, step 6's and step 7's are
  the same. There is no Lithuanian translation of OJS's emails.
- 3.3, read in the files: step 6's text is the same. French (Canada) has
  `{$count}` right. OJS's French (Canada) `emails.reviewReinstate.body`
  has `{$ contextName}`, and OPS's Spanish `emails.submissionAck.body`
  has `{$ authorName}`. `LocaleFile` replaces the exact text there too.
- The figures count a text when its key stands in the app's code, in a
  list of email templates or in `taskTemplates.xml`, and no code near it
  fills the odd name. "Public pages" means the key stands in a reader
  template, a theme, a block or a reader page's code, so that split is
  the roughest figure. 35 of the 538 are already marked fuzzy, and some
  are in Norwegian Bokmål (`nb_NO`), which "Install Locale" no longer
  offers.
- The migration ran inside the full upgrade on OMP only; on the three apps
  it also ran by itself, with `lib/pkp/tools/migration.php`. The edited
  template copy was put in the database with SQL.
- The dead links `pkp/pkp-lib#14083` corrects: counted by applying its
  diffs for `main` to copies of the translation files, 2026-12-22.
- The unit test ran in a copy of each app with the diff applied. It was
  not run on `stable-3_5_0`.
- PKP's Weblate was not read (it answers automated clients with a bot
  check), so whether a placeholder flag is already set there is not
  known. The flag's form is from Weblate's documentation for 4.18, the
  version the translation files name.
- MySQL not checked; the migration uses the query builder and compares
  the text in PHP.
