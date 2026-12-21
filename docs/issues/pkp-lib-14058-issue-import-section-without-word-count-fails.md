# Native XML Plugin refuses an issue file whose section has no abstract word count, with a PHP type error

- **Severity** medium
- **Effort** small
- **Kind** regression
- **Affects**
  - main: OJS
  - 3.5: OJS
  - 3.4: OJS (code)
  - 3.3: none (code; the setter takes any value and the database write stores it as a number)
- **Introduced** `pkp/ojs#3741` for `pkp/pkp-lib#7128` · [93375a8a49](https://github.com/pkp/ojs/commit/93375a8a496e1c9c21dc40986497bac0ae3cb94c) · 2023-02-07 (merged 2023-02-08) · Bozana Bokan (bozana)
- **Upstream** pkp/pkp-lib#14058 (open), this report's origin; fix in PR pkp/ojs#4424 (open), not yet in main, tried for this report and it fixes the Steps (Proposed fix). No other pkp issue found (searched 2026-12-21)
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14058`
- **Checked** 2026-12-21, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

A journal manager imports an issue file with Tools › Import/Export ›
"Native XML Plugin", and one of the file's sections has no
`abstract_word_count` attribute, which the plugin's schema allows. The
import is refused whole: "Import Results" reads "The process failed"
with a PHP type error, and nothing in the file is imported.

The message does not say what to change, and only an edit of the file
gets round it.

The journal's own export always writes the attribute, so the files
that meet this are made by hand or by other tools.

## Impact

- **Lost**: the import, whole: no issue, section or article of the
  file is added. The manager is told it failed, in a PHP message.
- **Who**: whoever imports such a file. The Tools pages are open to
  the Manager role and the site administrator, which in a default
  journal means the "Journal manager" and "Journal editor" groups;
  section editors do not reach them. The command-line import
  (`tools/importExport.php`) fails the same way.
- **Way round**: add `abstract_word_count="0"` (no limit) to every
  `<section>` in the file and import it again. Nothing gets worse with
  time.

Medium: the import fails for the whole file, but only for hand-made or
third-party files that leave out an optional attribute, and an edit of
the file gets round it. It would be high if a common migration tool
wrote such files; none is known.

## Steps to reproduce

Preconditions: PKP's default test dataset for `main`, OJS (journal
`publicknowledge`), freshly loaded; a text editor.

1. Sign in as `dbarnes`.
2. Open Tools › Import/Export › "Native XML Plugin"
   (`/index.php/publicknowledge/management/importexport/plugin/NativeImportExportPlugin`).
3. Open the tab "Export Issues", tick "Vol. 1 No. 2 (2014)" and press
   "Export Issues".
4. In the tab "Export Issues Results", press "Download Exported File".
5. In the downloaded file, delete `abstract_word_count="500"` from the
   `<section ref="ART" …>` element (the file's only section,
   "Articles") and save it.
6. Open the tab "Import", choose the edited file under "Upload XML file
   to import" and press "Import".

**Expected**: "Import Results" reads "The import completed
successfully." and lists the issue's two articles, as it does for the
file as downloaded. (Importing an issue the journal already holds adds
its articles as new submissions, with the warning "Existing issue with
id 1 matches the given issue identification … This issue will not be
modified, but articles will be added.") Under Settings › Journal ›
"Sections", the "Articles" row's "Edit" window still shows 500 in
"Word Count".

**Observed** (PHP 8.3): "Import Results" reads

```
The process failed. Check below for errors/warnings.
Warnings encountered:
Issue
Existing issue with id 1 matches the given issue identification "<issue_identification> <volume>1</volume> <number>2</number> <year>2014</year> </issue_identification>". This issue will not be modified, but articles will be added.
Errors occured:
Generic Items
APP\section\Section::setAbstractWordCount(): Argument #1 ($wordCount) must be of type int, string given, called in …/plugins/importexport/native/filter/NativeXmlIssueFilter.php on line 387
```

and nothing is imported: the journal still has 20 submissions. The
request answers 200 and the server logs no error.

Control: importing the file as downloaded (attribute kept) completes
and adds the two articles as submissions 21 and 22.

"Articles" is a section the journal already has; a file that brings a
new section fails the same way (read in the code, not walked; Cause).

## Cause

`NativeXmlIssueFilter::parseSection()`
(`plugins/importexport/native/filter/NativeXmlIssueFilter.php`, OJS
line 387) passes the attribute to the setter as it comes:

```php
$section->setAbstractWordCount($node->getAttribute('abstract_word_count'));
```

`DOMElement::getAttribute()` returns `''` for a missing attribute, and
`native.xsd` declares `abstract_word_count` without `use="required"`.
`Section::setAbstractWordCount(int $wordCount)` refuses `''`, so the
filter throws a `TypeError`. `PKPImportExportDeployment::import()`
catches it, rolls the transaction back and lists the message as the
import's error. Every other attribute in the method is cast (`(bool)`,
`(int) $reviewFormId`) except `seq`.

The line itself dates from before 3.4 and was harmless then: in 3.3
the setter took any value and `SectionDAO::insertObject()` stored
`(int) $section->getAbstractWordCount()`. `pkp/ojs#3741` (the
section's move to the Repository/DAO pattern) gave the setter its `int`
type and replaced the DAO, so the uncast `''` now fails at the setter.

Reach (each read in the code, not walked, unless it says otherwise):

- New and existing sections alike: the setter runs before
  `_sectionExist()` decides whether to add the section (the Steps use
  an existing one).
- The command-line import
  (`tools/importExport.php NativeImportExportPlugin import …`):
  `executeCLI()` runs the same `PKPImportExportDeployment::import()`
  and prints the same message among the import's problems; nothing is
  imported.
- `seq`, on the same method's line 380, has the same fault:
  `native.xsd` declares it optional, and
  `PKPSection::setSequence(float $sequence)` (typed by the same
  `pkp/pkp-lib#7128` work) refuses the `''` of a missing `seq` (PHP 8.3
  throws "must be of type float, string given" for `''`).
- No other Native XML filter of OJS or pkp-lib passes an attribute
  uncast to a typed setter; the issue setters `setPublished()` and
  `setAccessStatus()` are untyped.
- OMP and OPS have no issue import, so no section is read from a file
  there.

## Proposed fix

Cast the attribute like the method's other attributes, as PR
`pkp/ojs#4424` does
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/issue-import-section-without-word-count-fails/fix.diff)):

```diff
-        $section->setAbstractWordCount($node->getAttribute('abstract_word_count'));
+        $section->setAbstractWordCount((int) $node->getAttribute('abstract_word_count'));
```

A missing attribute becomes 0. Both 0 and NULL mean "no limit" in
OJS: NULL is what a journal's default section holds
(`ContextService::afterAddContext()` sets no word count; the column,
the `?int` getter and `schemas/section.json` allow it), and 0 is what
the section form saves whenever a manager saves a section with the box
empty (`SectionForm::execute()` saves `(int) $this->getData('wordCount')`,
under the label "0 for no limit"). The export writes NULL as 0
(`IssueNativeXmlFilter::addSections()` casts with `(int)`), so a
section that goes through an export and an import already arrives as
0 today. The submission check (`Submission\Repository::validateSubmit()`
tests the value's truth) and the workflow's limit (`WorkflowHandler`
casts it) treat the two alike. We recommend the cast: one line, no
setter change, and a value the app already writes for the same
meaning.

Tried on `main`: with the change in, the edited file of the Steps
imports ("The import completed successfully.", submissions 21 and 22)
and "Articles" keeps "Word Count" 500. A file with a new section and no
attribute creates the section with "Word Count" 0. To check that the
change reaches no further, a file whose new section carries
`abstract_word_count="250"` was imported with the change in and out:
both times the section was created with "Word Count" 250.

**Alternatives**:

- Store NULL for a missing attribute, with `setAbstractWordCount(?int)`
  (the origin issue's suggestion). It keeps "not given" apart from "0"
  where the two show differently: the REST API's `wordCount` (`null`
  against `0`) and the section form's box (empty against "0"). It
  changes the setter's signature (OPS's `Section` has the same typed
  setter), and the round trip would still turn NULL into 0 unless the
  export also leaves the attribute out for NULL. A fair choice if the
  team wants imports to keep "not set"; it changes nothing a user
  meets.
- Mark the attribute required in `native.xsd`: refuses the same files
  earlier, with a schema message, instead of importing them.

**What goes with it**:

- `seq` (line 380) belongs in the same pull request, since a file
  without it is refused the same way, but not as a cast: `(float) ''`
  is 0, which puts the new section at the top of the journal's
  sections (sequence 0). A missing `seq` should put
  the section last, as "Create Section" does (`SectionForm::execute()`
  sets `REALLY_BIG_NUMBER`, then `Repo::section()->resequence()`). For
  an existing section the value is never stored, so either way is
  harmless there. Not tried.
- No data repair: the failed imports stored nothing.
- Branches: `main` and `stable-3_5_0`, and `stable-3_4_0` if PKP still
  patches 3.4; the diff applies to all three as written.
- The guard: an e2e scenario in this repository's import and export
  spec (U63, Rule 18a, importing an issue with a new section): an
  issue file whose section has no `abstract_word_count` imports.

Small: one cast in one OJS method, the `seq` default beside it, and a
scenario.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/issue-import-section-without-word-count-fails/walk.js)
  with its
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/issue-import-section-without-word-count-fails/lib.js),
  on an install freshly loaded from PKP's default test dataset
  (pkp/datasets `80d7524`, 2026-12-20), PostgreSQL, PHP 8.3, as
  `dbarnes`. It takes the Steps and the control (`MODE=walk`); `MODE=fix`
  adds the new section without the attribute; `MODE=nb` is the neighbour
  check. Each mode after a reload of the dataset. Run:
  `MODE=walk PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/issue-import-section-without-word-count-fails/walk.js`.
- `main`: OJS `66a863333d`, lib/pkp `9ad78fb9db`, ui-library
  `ca5a92e5`. Walked as in the Steps; the submission count read 20
  before and after the refused import, 22 after the control. No request
  answered 400 or more and no page script failed.
- 3.5: OJS `e674e90135`, lib/pkp `9d0bd86381`, ui-library `71c96fb7`,
  on the `stable-3_5_0` dataset (same pkp/datasets commit). Walked with
  the same script: the same message, at line 348; the same counts.
  Code: `Section::setAbstractWordCount(int)` and the uncast call as on
  `main`.
- 3.4 (code): OJS `upstream/stable-3_4_0` `56a16de500`, lib/pkp
  `c0bff44f51`. `93375a8a49` is on the branch;
  `Section::setAbstractWordCount(int $wordCount)` (line 165) and the
  uncast call (`NativeXmlIssueFilter.php` line 347) as on `main`.
- 3.3 (code): OJS `upstream/stable-3_3_0` `470a578c08`, lib/pkp
  `1b0700cb7f`. `classes/journal/Section.inc.php`
  `setAbstractWordCount($wordCount)` is untyped, and
  `SectionDAO::insertObject()` writes
  `(int) $section->getAbstractWordCount()`, so a missing attribute
  stores 0; `PKPSection::setSequence()` is untyped too.
- Introduced: `git blame` on line 387 gives `665ed1f925` (2021-04-20,
  `pkp/pkp-lib#5678`'s PSR-12 reformatting; the call is older and
  unchanged since, as 3.3 shows); the setter's `int` type
  is `93375a8a49` (`git log -S'function setAbstractWordCount'`), whose
  parent `c5b014ab89` had removed the untyped setter and the old DAO's
  cast; the GitHub API's `commits/<sha>/pulls` gives `pkp/ojs#3741`
  for both.
- The fix trial: `fix.diff` (PR `pkp/ojs#4424`'s change, its only line)
  applied to the `main` OJS checkout; `MODE=fix` with it in, `MODE=nb`
  with it in and again after it was taken out, each after a reload of
  the dataset.
- Other code reads, `main`: `ContextService::afterAddContext()` (the
  default section, no word count); `PKPToolsHandler`'s role assignment
  (Manager, site administrator) and OJS's `registry/userGroups.xml`
  ("Journal editor" has the Manager role); `PKPNativeImportExportPlugin::executeCLI()`
  (the command-line import); `SectionForm::execute()` (the word count's
  cast, a new section's sequence); `lib/pkp/api/v1/sections/SectionController.php`
  and `schemas/section.json` (`wordCount` in the REST API, nullable).
- Not driven: the command-line import, a file whose new section lacks
  the attribute on unpatched code, a file without `seq` (code and a PHP
  8.3 one-liner only), MySQL (the failure is in PHP before any query,
  so the database plays no part).
