# DataCite "Export DOIs" of several invalid works lists only the last ticked one's errors, naming no work

- **Severity** low
- **Effort** small
- **Kind** intention gap
- **Affects**
  - main: OJS
  - 3.5: none (the export lists no errors at all)
  - 3.4: none (code; the export lists no errors at all)
  - 3.3: none (code; the tool stops at the first invalid work and lists its errors)
- **Introduced** `pkp/pkp-lib#13508` and `pkp/ojs#5928` for `pkp/pkp-lib#13507` · [b17fadae59](https://github.com/pkp/pkp-lib/commit/b17fadae59156c99746754a740caf75b753e0aa1) and [c7545a873b](https://github.com/pkp/ojs/commit/c7545a873b64e4f7354ae56680cfab93ee1e9c59) · 2026-10-13 · Bozana Bokan (bozana)
- **Upstream** pkp/pkp-lib#14039 (open), this report's origin; fix in PR pkp/ojs#6262, not yet in main, which lists every work's errors under its DOI. The issue also covers the deposit of invalid records, a separate fault with a report of its own
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), the row of `pkp/pkp-lib#14039`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An editor of a journal that uses DataCite ticks several works on the
DOIs page and chooses "Export DOIs". When two or more of them hold a
value that DataCite's schema refuses, such as a license address with
square brackets, the "Error" window lists the errors of the last ticked
one only. It does not say which work they belong to.

No data is lost. The editor learns of the other works' errors only by
exporting again.

## Impact

- **Lost**: time. The editor has to find the work from the refused value,
  and meets the next invalid work only at the next export.
- **Who**: editors and managers of journals that use DataCite.
- **Way round**: export one work at a time. The window then lists that
  work's errors.

Low: nothing is stored or sent wrong, and the missing errors can be had
one work at a time. Selections that often hold many invalid works would
raise it.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- The server can reach schema.datacite.org, where the DataCite plugin
  gets the schema it checks against. No DataCite account is needed.
- `tar` under `[cli]` in `config.inc.php` names an executable program.
  Without one the DataCite export stops before the check.

1. Sign in as `dbarnes`.
2. Settings › Website › "Plugins": tick "DataCite Manager Plugin".
3. Settings › Distribution › "DOIs" › "Setup": "DOI Prefix" `10.1234`;
   "Save".
4. "Registration": "Registration Agency" "DataCite"; any "Username
   (symbol)" and "Password"; "Save".
5. Open submission 17, "Antimicrobial, heavy metal resistance and
   plasmid profile of coliforms isolated from nosocomial infections in a
   hospital in Isfahan, Iran": "Unpublish", then "Unpublish" in the
   window. Publication › "Permissions & Disclosure": "License URL"
   `https://example.org/license?tx_news[news]=17`; "Save". "Schedule For
   Publication", "Confirm", "Publish".
6. Open submission 1, "The Signalling Theory Dividends", which opens on
   its unpublished version 1.1: "License URL"
   `https://example.org/license?tx_news[news]=1`; "Save". "Publish",
   "Confirm", "Publish".
7. Side menu "DOIs" › "Articles": tick 1 and 17; Bulk Actions › "Assign
   DOIs", then "Assign DOIs".
8. Tick 1, then 17, in that order; Bulk Actions › "Export DOIs", then
   "Export DOIs".

**Expected**: the "Error" window lists both works' errors, and each line
says which work it is about.

**Observed**: the window lists one error, the one of submission 17, which
was ticked last:

```
An XML validation error occurred and the XML could not be exported.
Element '{http://datacite.org/schema/kernel-4}rights', attribute 'rightsURI': 'https://example.org/license?tx_news[news]=17' is not a valid value of the atomic type 'xs:anyURI'.
```

Control: exported alone, submission 1 is refused with its own error, the
address ending in `=1`.

## Cause

The page sends the works in the order they were ticked. DataCite takes
one file per DOI, so `DataciteExportPlugin::exportAsDownload()`
(`plugins/generic/datacite/DataciteExportPlugin.php`) calls `exportXML()`
once for each item and passes the same `$outputErrors` every time.

`PubObjectsExportPlugin::exportXML()` assigns its errors to that argument
(`$outputErrors = $errors`), so each invalid item replaces the errors of
the one before.

The replacing was harmless as long as libxml's own error list was never
emptied: each item's errors then included those of all the items before
it. `pkp/ojs#5928` empties the list before each item, so that an error is
not counted against the next one. Since then the earlier errors are lost.

The list in the "Error" window came the same day with `pkp/pkp-lib#13508`
(`PKPDoiController::getXmlExportFailedMessage()`). It prints the messages
it is given, and nothing before it notes which item a message came from.

Reach, read in the code:

- With galley DOIs on, each galley with a DOI is an item of its own after
  its article. One ticked article can then lose its own errors to a
  galley's.
- An export of several issues goes through the same method.
- The Crossref plugins are not touched. They build one file for the whole
  selection, and on `main` they skip the schema check, so they have no
  errors to list.

## Proposed fix

The open pull request `pkp/ojs#6262` fixes this fault, so what is left is
its review. It gives each item its own error array in
`exportAsDownload()` and adds the item's errors to the list under its
DOI:

```diff
--- a/plugins/generic/datacite/DataciteExportPlugin.php
         $fileManager = new TemporaryFileManager();
+        $outputErrors = [];
…
-                $exportXml = $this->exportXML($object, $filter, $context, $noValidation, $outputErrors);
+                $exportErrors = [];
+                $exportXml = $this->exportXML($object, $filter, $context, $noValidation, $exportErrors);
+                $doi = $object instanceof Submission ? $object->getCurrentPublication()->getDoi() : $object->getDoi();
+                foreach ($exportErrors as $error) {
+                    $outputErrors[] = $doi . ': ' . trim($error->message);
+                }
```

[fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-lists-last-work-errors/fix.diff)
is that pull request's change cut to this fault.

Tried on `main`: the window lists both errors, each after its work's DOI.
A valid work exported alone still downloads its file. A valid work
exported with an invalid one still brings up the invalid one's error
alone.

One gap is left, in the pull request too. With article and galley DOIs
both on, a work whose only DOI is on a galley can be exported, and the
article itself then has no DOI. Its line would start with ": " and name
no work. A fallback to the submission's ID closes it (not tried):

```diff
-                $doi = $object instanceof Submission ? $object->getCurrentPublication()->getDoi() : $object->getDoi();
+                $doi = $object instanceof Submission ? ($object->getCurrentPublication()->getDoi() ?: $object->getId()) : $object->getDoi();
```

**Alternatives**

- Append in `exportXML()` instead of assigning. Not recommended: it would
  list every error but still name no work, and it changes the method for
  every plugin.

**What goes with it**

- The refused export gives no file today. `pkp/pkp-lib#14049` and
  `pkp/ojs#6262` add a link to the invalid XML in the "Error" window.
- 3.5 and 3.4 need this fix once their export lists the schema's errors,
  together with `libxml_clear_errors()` in `exportXML()`. Without that
  call, one work's errors would also be listed under the next work's DOI.
- A unit test in `plugins/generic/datacite/tests/DataciteExportPluginTest.php`,
  which so far covers `depositXML()` only: `exportAsDownload()` with two
  invalid works, with `exportXML()` and `_checkForTar()` stubbed.

Small: a few lines in one method, and a unit test.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-lists-last-work-errors/walk.js);
  its header gives the commands (the argument `neighbour` runs the fix's
  neighbour check).
- 3.5, walked with the same steps: the "Error" window holds only "An XML
  validation error occurred and the XML could not be exported.", for both
  works and for each alone.
- Tips: `main` OJS dee1cf2291 (lib/pkp 5e06408cbf, ui-library
  2d8999b932); 3.5 OJS 779e32b9e9; 3.4 OJS 1f58386677; 3.3 OJS
  a75ac8122d.
- Read in the code: 3.4 `DataciteExportPlugin::exportAsDownload()` and
  the DOIs page's answer to a refused export; 3.3
  `DataciteExportPlugin::executeExportAction()`, whose `exportXML()`
  stops at the first invalid work.
- OMP and OPS have no DataCite plugin. The export of several issues was
  read, not walked. `ore` carries the same change (`pkp/ojs#5943`) and was
  not walked.
- PHP 8.3, PostgreSQL. MySQL not checked; nothing in the path depends on
  the database.
