# Hosted Journals' Settings Wizard and "Edit" use the site's language as the journal's, hiding its name boxes

- **Severity** medium
- **Effort** small
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code)
- **Introduced** `pkp/pkp-lib#3931` for `pkp/pkp-lib#3594` · [5f3be929e6](https://github.com/pkp/pkp-lib/commit/5f3be929e69f428774dfd0237f666c356859e2b3) · committed 2018-10-23, merged 2019-01-09 · Nate Wright (NateWr)
- **Upstream** pkp/pkp-lib#12537 (open), this report's origin; no pull request names it. pkp/pkp-lib#10908 (open), covering "Create Journal" accepting a new journal without values in its own language, which then shows in the wizard
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `pkp/pkp-lib#12537`; spec U59 [A14](https://github.com/pkp/e2e/blob/main/docs/specs/U59-hosted-journals.md#a14)
- **Checked** 2026-12-11, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A Site Administrator opens Administration › "Hosted Journals" and a
journal's "Settings wizard" or "Edit". When the journal's primary
language differs from the site's (a French journal on an English site),
these forms treat the site's language as the journal's. The language
bar shows the site's language as the fixed one, and "Save" checks the
required boxes in that language only, so it does not ask for initials
the journal lacks in its own language.

When the journal's manager has also taken the site's language off the
journal's form languages (Settings › Website › "Languages", "Forms"),
as a French-only journal on an English site would, the "Journal" tab
and the "Edit" window lose "Journal Title", "Journal Initials",
"Journal Abbreviation" and "Journal description". The "Search Indexing"
tab loses all its fields. Nothing says why.

No save from these forms blanks or overwrites a stored value, and the
journal's own Settings pages show its language and every box.

## Impact

- **Lost**: no stored value. A save neither blanks nor overwrites what
  the journal holds in any language; a required box already empty in
  the journal's own language stays empty, unasked for. What is lost is
  the administrator's access to those boxes from these screens.
- **Who**: Site Administrators of multilingual sites hosting a journal
  whose primary language is not the site's, each time they use the
  wizard or "Edit" for it, including the wizard that opens by itself
  after "Create Journal" makes such a journal.
- **Way round**: the journal's own Settings › Journal, Settings ›
  Website and Settings › Distribution › "Search Indexing", which show
  the journal's language and every box (the administrator can open
  them as the journal's manager).

Medium: the forms mislead or come up empty, with a way round. A save
that blanked or overwrote stored values would raise it.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main`, OJS (OMP and OPS the same, with
  "press" or "server" for "journal"), journal `publicknowledge`. The site
  has English (its primary language) and French; the journal has both as
  "UI" and "Forms" languages, English its primary. "Journal Title" is
  stored in both languages; "Journal Initials" ("JPKJPK") and "Journal
  Abbreviation" in English only. OMP's press form has no "Press
  Abbreviation".

The journal takes French as its primary language:

1. Sign in as `admin`.
2. Open the journal's Settings › Website › "Setup" › "Languages"
   (`/index.php/publicknowledge/en/management/settings/website#setup/languages`).
3. Under "Website Languages", select "Primary locale" on the
   "French/français" row. The notice reads "Locale settings saved."
4. Open Settings › Journal. The language bar above the form shows a
   button "English" and "French" as the fixed language.

The Settings Wizard, both languages enabled for forms:

5. Open Administration › "Hosted Journals", press the arrow beside
   "Journal of Public Knowledge" and then "Settings wizard". The
   "Journal" tab opens.
6. Look at the language bar above the form.
7. Press "Save" without changing anything.

The site's language not among the journal's form languages:

8. Open Settings › Website › "Setup" › "Languages" again and untick
   "Forms" on the "English/English" row. The notice reads "Locale
   settings saved."
9. Open "Hosted Journals" › arrow › "Settings wizard" again. Look at the
   "Journal" tab, then press "Search Indexing".
10. Open "Hosted Journals" › arrow › "Edit".
11. Open Settings › Journal.

**Expected**: at step 6 the bar shows "French" as the fixed language,
as at step 4. At step 7 the form asks for the journal's French
initials: "Please correct one error. Go to Journal Initials: This field
is required." At steps 9 and 10 the forms show "Journal Title",
"Journal Initials", "Journal Abbreviation" and "Journal description"
in French, as step 11 shows them (where the description is "Journal
Summary"). "Search Indexing" shows "Description" and "Custom Tags", as
the journal's Settings › Distribution › "Search Indexing" does.

**Observed**: at step 6 the bar shows a button "French" and "English"
as the fixed language, and only the English boxes. At step 7 the form
shows "Saved", with French "Journal Initials" still empty. At step 9 the
"Journal" tab has no language bar and shows only "Principal Contact
Name", "Principal Contact Email address", "Country", "Path" and
"Enable". "Search Indexing" shows its heading, its help text and
"Save", and no field. At step 10 the "Edit" window shows the same five
fields as step 9. No error is shown. The browser logs no script error;
its only error line is a 500 from the "Plugin Gallery" list, which the
test installs answer on Settings › Website and in the wizard (they
have no network access).

Control: step 11's Settings › Journal shows "Journal Title" with its
French value, and "Journal Initials" and "Journal Abbreviation" with
empty French boxes.

## Cause

`FormComponent::getConfig()` (`lib/pkp/classes/components/forms/FormComponent.php`,
lines 303–317 on `main`) sets every Vue form's `primaryLocale`, and the
first of its `visibleLocales`, from `Locale::getPrimaryLocale()`. That
method returns the request's context's primary locale, or the site's
when the request has none (`Locale::getPrimaryLocale()`,
`classes/i18n/Locale.php` line 204). A form's primary language should
be the primary language of the data it edits.

`AdminHandler::wizard()` and `ContextGridHandler::editContext()` run
at the site level (`index/admin/wizard/{id}`, the admin context grid),
so the request has no context. They build `ContextForm`, and the wizard
also `PKPThemeForm` and `PKPSearchIndexingForm`, for one journal, and
pass that journal's form languages
(`$context->getSupportedFormLocaleNames()`). The forms therefore get the
journal's languages but the site's primary language.

Step 7 saves because the only check that asks for the French initials
is the form's own: `Form.vue` `validateRequired()` requires
`field.value[this.primaryLocale]`, here English. The server does not
ask for them: `acronym` is not in `schemas/context.json`'s `required`,
and on an edit `ValidatorFactory::required()` flags a required field
only when its primary-locale value is sent empty.

The save stores nothing wrong. `Form.vue` `submitValues()` sends each
field's loaded values for the journal's form languages, and
`SchemaDAO::updateObject()` writes only the locales sent, so the
journal's values in every language stay as they were.

In ui-library, `Form.vue` requires and first shows the boxes of
`primaryLocale`, and shows only the boxes of `visibleLocales`. When the
site's language is not among the journal's form languages, each
multilingual field is drawn only in the journal's languages, none of
which is visible, and the language bar that would open them is drawn
only for two or more form languages. So the boxes are hidden with no
way to show them.

The line came with the Vue context forms and the wizard in
`5f3be929e6` (`pkp/pkp-lib#3594`), as
`AppLocale::getPrimaryLocale()`. `d4c4f718a4` (`pkp/pkp-lib#6328`)
only renamed the call.

Reach:

- Settings Wizard › "Journal" (`ContextForm`) and "Search Indexing"
  (`PKPSearchIndexingForm`): walked.
- Settings Wizard › "Appearance" (`PKPThemeForm`): the same config, its
  multilingual theme options affected (code).
- Hosted Journals › "Edit" (`ContextGridHandler::editContext()`):
  walked.
- With two or more journal form languages and the site's language not
  among them, `FormLocales.vue` reads `primaryLocale.label` from a
  locale it cannot find, so the bar's script fails (code, not walked:
  it needs a third language installed on the site).
- "Restrict Bulk Emails" has no multilingual field: not affected.
- The journal's own Settings pages run in the journal's context and are
  right (walked: step 4 and step 11). The "Create Journal" window has no
  journal yet, and the site's primary is right there; the wizard it
  opens after saving a journal in another language has this fault.
- `pkp/pkp-lib#10908` is the creation window accepting a new journal
  without values in its own language. Its later refused wizard save, on
  French boxes the wizard hides, is this fault; this fix shows and marks
  those boxes (code), and leaves the creation window to `#10908`.

## Proposed fix

Let a form carry the primary locale of the data it edits, and have the
three context forms set it from their context. `getConfig()` keeps
`Locale::getPrimaryLocale()` as the fallback, so every other form is
unchanged.
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/wizard-forms-site-primary-language/fix.diff))

```diff
 // FormComponent.php
+    /** @var ?string The primary locale of the data this form edits. Null for the request's primary locale (the context's, or the site's when there is no context). */
+    public ?string $primaryLocale = null;
 …
+        $primaryLocale = $this->primaryLocale ?? Locale::getPrimaryLocale();
         $visibleLocales = [Locale::getLocale()];
-        if (Locale::getLocale() !== Locale::getPrimaryLocale()) {
-            array_unshift($visibleLocales, Locale::getPrimaryLocale());
+        if (Locale::getLocale() !== $primaryLocale) {
+            array_unshift($visibleLocales, $primaryLocale);
         }
 …
-            'primaryLocale' => Locale::getPrimaryLocale(),
+            'primaryLocale' => $primaryLocale,

 // PKPContextForm::__construct(), PKPThemeForm::__construct()
+        $this->primaryLocale = $context?->getPrimaryLocale();
 // PKPSearchIndexingForm::__construct()
+        $this->primaryLocale = $context->getPrimaryLocale();
```

The rule belongs to the forms, which are given the journal, not to the
two site-level handlers: both handlers are fixed without being touched,
and any other code that builds these forms for a journal gets the
journal's language too. Where the code base already fixes a form's primary
language, it does so with the data's own value
(`PKPWorkflowHandler` and `PKPSubmissionHandler` set
`$config['primaryLocale']` to the submission's locale). A search for
other context forms built outside their context found only these two
handlers; `AdminHandler::settings()` builds `PKPThemeForm` for the site
with no context, which the fallback keeps on the site's language.

Tried on `main`, all three apps: with the fix the walk shows the
Expected at steps 6, 7, 9 and 10. The neighbour check, with the fix in
and out, showed the same: "Create Journal" keeps the site's English as
the fixed language, and the journal's Settings › Journal keeps French.

**Alternatives**:

- Set `$config['primaryLocale']` and `visibleLocales` after
  `getConfig()` in `AdminHandler::wizard()` and
  `ContextGridHandler::editContext()`, the handlers' pattern for
  submissions: it works, but leaves the forms wrong for any other caller
  and repeats the visible-locale logic in two places.
- Remove the wizard's duplicated forms, as the issue's comments
  suggest: a product decision, and "Edit" and the redirect after
  "Create Journal" still need the fix.
- Guard `FormLocales.vue` against a primary locale it cannot find: it
  stops the script failure but leaves the wrong language and the hidden
  boxes.

**What goes with it**:

- No data repair: the fix changes what the forms show and check, not
  what is stored. A box a wizard save left empty is asked for by the
  journal's own forms.
- A forms language changed in the wizard's own "Languages" tab still
  reaches the open forms without a new primary language until a reload,
  as on the journal's Settings pages; left out.
- Backport: applies to 3.5 with reduced context (`patch`, or
  `git apply -C1`; plain `git apply` fails on the `FormComponent.php`
  property hunk, whose context 3.5 lacks). 3.4 needs the same
  lines at its own offsets. 3.3 supports PHP 7.3, so it needs
  `$context ? $context->getPrimaryLocale() : null` and an untyped
  property.
- Guard: a unit test that `getConfig()` of a `PKPContextForm` built for
  a context returns the context's primary locale in a request without
  one; and an e2e step in Hosted Journals' spec opening the wizard for
  a journal whose primary language is not the site's.

Small: nine added lines in four pkp-lib form classes, no API or data change,
and a unit test.

## Evidence

- **Kept script**:
  https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/wizard-forms-site-primary-language/walk.js
  (helpers in `lib.js` beside it), the Steps through the screens; its
  `neighbour` mode makes French the journal's primary (steps 1–4), then
  reads "Create Journal", Administration › "Site Settings" and the
  journal's Settings › Journal. Run:
  `node bin/probe.js all <walk.js> [neighbour]`.
- **Runs** (2026-12-11), on installs loaded from PKP's default dataset
  (pkp/datasets `3369007d`, 2026-12-10), PostgreSQL, PHP 8.3: the Steps
  on OJS, OMP and OPS at `main` and `stable-3_5_0`. `fix.diff` applied
  to the three `main` installs: the Steps with the fix in, then
  `neighbour` with the fix in and after the revert (its Site Settings
  read reached no multilingual form; "Create Journal" and Settings ›
  Journal are the check).
- The 500 in the browser's log is the "Plugin Gallery" list
  (`PluginGalleryDAO.php` line 129, no network access), unrelated.
- What a save sends and stores: read in `Form.vue` `submitValues()`,
  `FormComponent::getFieldConfig()` and `SchemaDAO::updateObject()` on
  `main`; the walk saw the edit request answer 200.
- **Tips**: OJS `main` `8e9a4c06ac`, OMP `6a5931fa9`, OPS `6971e67294`,
  with lib/pkp `6d030f98dd` and ui-library `964319d1`; OJS
  `stable-3_5_0` `de74352074`, OMP `f9910f58e`, OPS `d32fe2c0b1`, with
  lib/pkp `ce61febf00` and ui-library `da8eeb50`. The 3.5 code is the
  same as `main`'s in `FormComponent::getConfig()`,
  `AdminHandler::wizard()`, `ContextGridHandler::editContext()`,
  `Form.vue` and `FormLocales.vue`.
- **3.4** (code): pkp-lib `stable-3_4_0` `c0bff44f51`, ui-library
  `ab1cff85`, OJS `792fe5d38b`. `FormComponent.php` lines 296–308 use
  `Locale::getPrimaryLocale()`, which falls back to the site (line
  160); `AdminHandler::wizard()` (line 280) and
  `ContextGridHandler::editContext()` pass the journal's form locales;
  `Form.vue` draws the bar for two or more locales and `FormLocales.vue`
  reads `this.primaryLocale.label`.
- **3.3** (code): pkp-lib `stable-3_3_0` `1b0700cb7f`, ui-library
  `b24e5beb`, OJS `8c435cf489`. `FormComponent.inc.php` lines 259–270
  use `\AppLocale::getPrimaryLocale()` (context, else site;
  `PKPLocale.inc.php` line 202); `AdminHandler::wizard()` (line 251)
  and `ContextGridHandler::editContext()` pass the journal's form
  locales; the wizard template has the same tabs; the journal's
  Languages list has "Primary locale" and "Forms".
- **Upstream** searched 2026-12-11: pkp/pkp-lib, the three apps and
  pkp/ui-library, by the symptom's words and by `FormComponent`
  `getPrimaryLocale` and `FormLocales` `primaryLocale`.
- MySQL not checked (nothing here depends on the database).
