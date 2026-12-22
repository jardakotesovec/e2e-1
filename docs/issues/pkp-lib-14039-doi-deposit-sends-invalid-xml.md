# "Deposit DOIs" sends the agency a record that the app's own schema check has already refused

- **Severity** low
- **Effort** medium
- **Kind** regression
- **Affects**
  - main: OJS (DataCite)
  - 3.5: OJS (DataCite, Crossref), OPS (Crossref)
  - 3.4: OJS (DataCite, Crossref), OPS (Crossref) (code)
  - 3.3: none (code; a failed check stops the tool and lists the errors)
- **Introduced** `pkp/ojs#3196` for `pkp/pkp-lib#7014` · [81664e1421](https://github.com/pkp/ojs/commit/81664e142122e18afc5333eb9602d3e1ea48b2a3) · 2022-02-15 · Erik Hanson (ewhanson)
- **Upstream** pkp/pkp-lib#14039 (open), this report's origin; it also covers what "Export DOIs" shows, which this report leaves out. The fix is in open pull requests, not yet merged: main pkp/pkp-lib#14049, pkp/ojs#6262, pkp/ops#1591, pkp/omp#2673, pkp/crossref-ojs#130, pkp/crossref-ops#87, pkp/medra#75; 3.5 pkp/pkp-lib#14040, pkp/ojs#6261, pkp/ops#1590, pkp/omp#2664, pkp/crossref-ojs#129, pkp/crossref-ops#86, pkp/medra#74; 3.4 pkp/pkp-lib#14048, pkp/ojs#6279, pkp/ops#1599, pkp/omp#2672, pkp/crossref-ojs#131, pkp/crossref-ops#88, pkp/medra#79; `ore` pkp/pkp-lib#14050, pkp/ojs#6263. pkp/pkp-lib#13507 (closed) made the Crossref plugins on `main` stop on a failed check, but the check itself is switched off there for now. pkp/medra#71 (closed) is the mEDRA case it began with
- **Tracked in** [`docs/tracking/pkp-lib-triage.md`](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), the row of `pkp/pkp-lib#14039`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An editor deposits a work's DOI from the DOIs page. Before sending, the
app checks the record against the registration agency's schema. When the
check refuses the record, the editor expects the deposit to stop and the
errors to be shown. Instead the app ignores the result and sends the
refused record to the agency.

The agency refuses the record in its turn, and the DOI ends as "Error".
"View Error" shows the agency's answer, never the app's own list of what
is wrong.

It happens when a work holds a value that the form accepts and the
agency's schema does not, such as a license address with square brackets
or a family name of more than 60 characters.

## Impact

- **Lost**: the app's own list of errors, which names each refused value.
  No wrong record is registered.
- **Who**: editors and managers of journals that use DataCite, and on
  3.5 and 3.4 also of journals and preprint servers that use Crossref.
- **Way round**: correct the value the agency's answer names and deposit
  again. On `main`, "Export DOIs" for the same work lists the app's
  errors. On 3.5 and 3.4 that export says only that it failed, so the
  agency's answer is all the editor has.

Low: the outcome is the same as if the app had stopped the deposit, and
the editor is told why by the agency. The open pull requests stop the
deposit on every branch.

The mEDRA plugin is not counted in this severity or under Affects. It is
installed separately, and its versions for `main`, 3.5 and 3.4 have the
same gap, read in the code only. There the DOI can read "Registered"
although mEDRA later fails to process the record. That would be medium.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main`.
- The server can reach schema.datacite.org, where the DataCite plugin
  gets the schema it checks against, and mds.test.datacite.org,
  DataCite's test system. For Crossref these are www.crossref.org and
  test.crossref.org.
- No account with the agency is needed. With a made-up login, the
  agency's answer under "View Error" shows that the record was sent.

1. Sign in as `dbarnes`.
2. Settings › Website › "Plugins": tick "DataCite Manager Plugin".
3. Settings › Distribution › "DOIs" › "Setup": "DOI Prefix" `10.1234`;
   "Save".
4. "Registration": "Registration Agency" "DataCite"; any "Username
   (symbol)" and "Password"; tick "Use the DataCite test system for DOI
   registration. …"; any "Test Username" and "Test Password"; "Test DOI
   Prefix" `10.5072`; "Save".
5. Open submission 17, "Antimicrobial, heavy metal resistance and
   plasmid profile of coliforms isolated from nosocomial infections in a
   hospital in Isfahan, Iran": "Unpublish", then "Unpublish" in the
   window.
6. Publication › "Permissions & Disclosure": "License URL"
   `https://example.org/license?tx_news[news]=12`; "Save". The form takes
   the address; DataCite's schema does not allow its square brackets.
7. "Schedule For Publication", then "Confirm" [3.5 has no "Confirm"
   step], then "Publish".
8. Side menu "DOIs" › "Articles": tick 17; Bulk Actions › "Assign DOIs",
   then "Assign DOIs".
9. Tick 17; Bulk Actions › "Deposit DOIs", then "Deposit DOIs". 17's
   badge turns "Submitted". Reload the page until it reads "Error".
10. Expand 17's row and press "View Error".

With Crossref, on 3.5 only. The changes hold for OJS and OPS unless they
name OPS:

- In steps 2 to 4 use "Crossref Manager Plugin" and "Crossref", with any
  depositor name, email, username and password and the test box ticked.
- In step 5 press "Unpost" on OPS.
- In step 6, instead of the license, open Publication › "Contributors",
  "Edit" Vajiheh Karbasizaed and set the English "Family Name" to
  `Karbasizaed for the Isfahan Nosocomial Infection Study Group lr1222a`
  (68 characters).
- In step 7 press "Post" on OPS; in step 8 open "Preprints".

**Expected**: nothing is sent to the agency. 17 reads "Error", and "View
Error" lists what the schema check found:

```
The deposit to DataCite failed. The details below explain the cause of the error:
The XML is not valid against the DataCite schema and was not deposited. Validation errors:
Element '{http://datacite.org/schema/kernel-4}rights', attribute 'rightsURI': 'https://example.org/license?tx_news[news]=12' is not a valid value of the atomic type 'xs:anyURI'.
```

**Observed**: the record is sent. 17 reads "Error", and "View Error"
holds only the agency's answer to the login:

```
The deposit to DataCite failed. The details below explain the cause of the error:
Bad credentials (401 Unauthorized)
```

With Crossref on 3.5, "View Error" likewise holds only the agency's
answer:

```
The following error was returned by Crossref and contains details about the cause of the error:
Test mode is enabled. Please check that your Crossref test API credentials are correct or disable test mode and try again. (401 Unauthorized)
```

The app does not show what it sent. A local stand-in for DataCite, set as
the server's proxy, received this request, with the refused value in its
body:

```
POST https://mds.test.datacite.org/metadata
<rights rightsURI="https://example.org/license?tx_news[news]=12"/>
```

The server log shows that the check had refused the record:

```
Exception: Filter output validation failed, expected "schema(http://schema.datacite.org/meta/kernel-4/metadata.xsd)"
```

## Cause

`DataciteExportPlugin::exportAndDeposit()`
(`plugins/generic/datacite/DataciteExportPlugin.php`, line 163) builds
the record with `exportXML()`, which checks it against the agency's
schema and hands the errors back in `$exportErrors`. Nothing reads that
array: the next lines write the file and call `depositXML()`.

Until 3.3, `PubObjectsExportPlugin::exportXML()` itself stopped on any
error: it called `displayXMLValidationErrors()`, which prints the errors
and ends the request. The move of deposits to the DOIs page and to
background jobs (`pkp/pkp-lib#7014`) added the `$outputErrors` argument
so that a job would not print. When a caller passes that argument,
`exportXML()` returns the errors instead of stopping. The deposit passes
it and does not look at what comes back.

`pkp/pkp-lib#13507` made the deposit in the Crossref plugins on `main`
look at the errors and stop. It has no effect there at present:
`CrossrefExportPlugin::exportXML()` passes `true` for `$noValidation`,
because libxml cannot read Crossref's 5.5.0 schema (XSD 1.1). So Crossref
deposits on `main` are sent unchecked.

Reach, all read in the code:

- "Deposit All" and "Enable automatic depositing" run the same jobs, so
  they send the record too. So do issue DOIs and galley DOIs.
- 3.5 and 3.4: `CrossrefExportPlugin::exportAndDeposit()` of
  `pkp/crossref-ojs` and `pkp/crossref-ops` has the same gap.
- mEDRA: `MedraExportPlugin::exportAndDeposit()` has the same gap, and
  `depositXML()` stores "Registered" as soon as mEDRA accepts the upload.
  In `pkp/medra#71` mEDRA says that such a record is accepted and fails
  later, in processing.
- `exportXML()` on 3.5 and 3.4 does not clear libxml's error list first.
  Once deposits read the errors, one work's errors would be counted
  against the next work in the same process.

## Proposed fix

The open pull requests listed under Upstream carry this change for every
branch and stop the deposit, so what is left is their review. The diffs
here are the same change cut to the deposit, to try it alone. They leave
out the "Download Invalid XML" link, the changes to "Export DOIs", the
Crossref plugins' move to the shared method on `main`, and on 3.5 a
change to the message kept from Crossref's answer.

After `exportXML()`, read the errors. When the schema refused the record,
store them as the DOI's error and go on to the next item without sending,
as the Crossref plugins on `main` are written to do. A new method in the
app's shared `PubObjectsExportPlugin` picks out the errors that mean the
record is invalid, so that every agency plugin can use it:

```diff
--- a/classes/plugins/PubObjectsExportPlugin.php
+use LibXMLError;
…
+    protected function getSchemaValidityErrorMessages(array $errors): array
+    {
+        $validityErrors = array_filter($errors, fn (LibXMLError $error) => $error->code >= 1800 && $error->code < 1900);
+        return array_unique(array_map(fn (LibXMLError $error) => trim($error->message), $validityErrors));
+    }
--- a/plugins/generic/datacite/DataciteExportPlugin.php
             $exportXml = $this->exportXML($object, $filter, $context, $noValidation, $exportErrors);
+            if ($messages = $this->getSchemaValidityErrorMessages($exportErrors)) {
+                $failedMsg = __('plugins.generic.datacite.export.error.validation') . PHP_EOL . implode(PHP_EOL, $messages);
+                $this->updateDepositStatus($object, Doi::STATUS_ERROR, $failedMsg);
+                $resultErrors[] = [['plugins.generic.datacite.export.error.validation']];
+                continue;
+            }
```

Only libxml's codes 1800 to 1899 mean that the record breaks the schema.
Other errors, such as a schema that could not be downloaded, must not
stop a deposit.

The whole diffs, with the new message:

- `main`: [fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-deposit-sends-invalid-xml/fix.diff)
- 3.5: [fix-3_5-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-deposit-sends-invalid-xml/fix-3_5-ojs.diff)
  and [fix-3_5-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-deposit-sends-invalid-xml/fix-3_5-ops.diff),
  which add the Crossref plugins and `libxml_clear_errors()` in
  `exportXML()`

Tried on `main` (OJS with DataCite) and on 3.5 (OJS with DataCite, OJS and
OPS with Crossref):

- Nothing reaches the agency, 17 reads "Error" and "View Error" lists the
  schema's errors. On 3.5 its opening line stays "The following error was
  returned by DataCite …" or "… by Crossref …".
- With the agency's test system off, a valid work deposited together with
  the refused one is still sent and reads "Registered".
- With the schema's site unreachable, the record is still sent, as before
  the fix.

**Alternatives**

- Stop inside `exportXML()` again, as 3.3 did. Not recommended: "Export
  DOIs" uses the same method and needs the errors returned to list them,
  and an exception in a deposit job would leave the DOI at "Submitted".

**What goes with it**

- The same check in the Crossref plugins on 3.5 and 3.4. OPS has its own
  `PubObjectsExportPlugin`, which needs the method too.
- The same check in the mEDRA plugin. A mEDRA release that calls the
  shared method fails on an app that does not have it. `pkp/medra#74`
  (3.5) and `pkp/medra#79` (3.4) therefore carry their own copy of the
  check. Only `pkp/medra#75`, for `main`, calls the shared method.
- On 3.5 and 3.4, the opening line of "View Error" needs `main`'s wording
  ("The deposit to … failed. …"), since the agency did not return these
  errors.
- No data repair: a DOI in "Error" is deposited again once its work is
  corrected.
- A unit test in `plugins/generic/datacite/tests/DataciteExportPluginTest.php`,
  which already mocks the HTTP client and `updateDepositStatus()` for
  `depositXML()`. The new test calls `exportAndDeposit()` with
  `exportXML()` stubbed to return a schema error, and expects no request
  and the status "Error".

Medium: the shared class, the DataCite plugin and its new message, and a
unit test, with the same check to follow in the plugin repositories.

## Evidence

- Kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/doi-deposit-sends-invalid-xml/walk.js);
  its header gives the commands (`AGENCY=datacite` or `crossref`; the
  argument `neighbour` runs the fix's neighbour check).
- The walks reached no agency. A local stand-in took the deposits, served
  the agencies' published schemas and answered as the agency does. The
  "Bad credentials (401 Unauthorized)" above is the stand-in's, worded
  from DataCite's public code and documentation.
- With the stand-in answering as for a known account, "View Error" read
  "DOI 10.5072/…: 'https://example.org/license?tx_news[news]=12' is not a
  valid value of the atomic type 'xs:anyURI'. at line 27, column 0 (422
  Unprocessable Entity)". The wording follows DataCite's public code
  (`datacite/poodle`, `datacite/lupo`), which checks a record against the
  same schema; it was not seen from DataCite itself.
- Crossref on 3.5, OJS and OPS: the record with the 68-character name
  reached the stand-in for test.crossref.org. The "401 Unauthorized"
  answer under Observed is the stand-in's; the sentence before it is the
  plugin's own.
- Tips: `main` OJS dee1cf2291, OPS 17927c3c95, OMP 23029face0; 3.5 OJS
  779e32b9e9 (crossref-ojs a29174297d), OPS 64e0b29a16 (crossref-ops
  ec3d24828f), OMP e2fe5daaea; 3.4 OJS 1f58386677 (crossref-ojs
  707c6854b6), OPS b3c5d13f50 (crossref-ops 488b2056d5); 3.3 OJS
  a75ac8122d, OPS 0d8ac417dd.
- Read in the code: 3.4 `exportAndDeposit()` of the DataCite plugin and
  of both Crossref plugins; 3.3 `PubObjectsExportPlugin::exportXML()` and
  the DataCite tool's `executeExportAction()`, which call
  `displayXMLValidationErrors()`. The 3.3 tools have a validation box: on
  by default for DataCite, off by default for Crossref, which then sends
  the record without checking it.
- The trace: the Crossref plugins lost the stop in `pkp/crossref-ojs`
  fc4ca0c7b5 (2021-04-28) and `pkp/crossref-ops` bda7549f5c
  (2022-01-14), by the same author for the same issue.
- OMP has neither plugin. The mEDRA plugin was read, not walked: it is
  not bundled. "Deposit All", automatic deposit, issue and galley DOIs
  were read, not walked. `ore` was not checked.
- PHP 8.3, PostgreSQL. MySQL not checked; nothing in the path depends on
  the database.
