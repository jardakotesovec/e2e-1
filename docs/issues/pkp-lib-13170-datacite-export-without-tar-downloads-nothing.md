# A DataCite journal's "Export DOIs" says "Items successfully exported" and downloads nothing when no tar program is configured

- **Severity** medium
- **Effort** medium
- **Kind** regression
- **Crash** server
- **Affects**
  - main: OJS
  - 3.5: OJS (the browser leaves the DOIs page for a page of error text)
  - 3.4: OJS (code; the page is left for a not-found page)
  - 3.3: none (code; the export is refused with "The tar command is not
    available")
- **Introduced** `pkp/ojs#3196` for `pkp/pkp-lib#7014` · [81664e1421](https://github.com/pkp/ojs/commit/81664e142122e18afc5333eb9602d3e1ea48b2a3) · 2022-02-15 · Erik Hanson (ewhanson)
- **Upstream** pkp/pkp-lib#13170 (open), this report's origin; no pull request names it; pkp/pkp-lib#7083 (open), wider: fewer calls to outside programs, this tar among them (2026-12-09)
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#13170`; spec U45 [OJS16](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#ojs16)
- **Checked** 2026-12-09, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

On a journal that registers DOIs with DataCite, "Export DOIs" downloads
nothing when the server's configuration names no tar program. The DOIs
page still reports "Items successfully exported", while the file request
behind it fails on the server. A Journal Manager or editor expects the
DataCite file of the ticked articles, for one article as for several.

Nobody is told why, so the manager may believe the file was saved, and
the server's log names only the failed address, not the missing
program.

It needs `[cli] tar` in `config.inc.php` to be empty or to name a path
where PHP cannot run a program; the shipped configuration names
`/bin/tar`.

## Impact

- **Lost**: the export file, every time, with a success message in its
  place. Nothing stored changes: the DOIs keep their status.
- **Who**: Journal Managers and editors of a DataCite journal, on every
  export from the "Articles" tab (walked) and an issue's (walked on
  `main`). An install keeps the template's `/bin/tar` unless someone
  changes it, and PHP cannot run that path on a Windows server, on macOS
  (tar is at `/usr/bin/tar` only), or where `open_basedir` leaves out
  `/bin`, a limit some shared hosts set; how many installs that is, is
  not known. A host that disables `exec()` passes the check, and its
  exports of several items fail with a server error instead (code).
- **Way round**: "Deposit DOIs" sends the records to DataCite without a
  file, but only with the journal's own DataCite account; a journal that
  hands the file to someone else to register has none but setting `tar`
  to the program's path in `config.inc.php`. Nothing on screen points to
  either.

Medium: a silent false success sits one level above the same failure
shown as an error, and the setup it needs is uncommon. It would rise if
installs without a runnable `/bin/tar` turned out to be common.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (or `stable-3_5_0`): journal
  `publicknowledge`; its two published articles, submission 1
  "Signalling Theory Dividends" and submission 17 "Antimicrobial, heavy
  metal resistance and plasmid profile of coliforms isolated from
  nosocomial infections in a hospital in Isfahan, Iran". DOIs are on for
  "Articles" only.
- In `config.inc.php`, under `[cli]`, the line reads `tar =` (no
  program configured; the shipped file reads `tar = /bin/tar`).
- The DataCite credentials below are made up: an export builds the file
  on the server and never connects to DataCite.

Setup, as `dbarnes`:

1. Settings › Distribution › "DOIs" › "Setup": "DOI Prefix" `10.1234`.
   "Save".
2. Settings › Website › "Plugins": tick "DataCite Manager Plugin".
3. Settings › Distribution › "DOIs" › "Registration": "Registration
   Agency" "DataCite"; "Username (symbol)" `lr14x.user`, "Password"
   `lr14x-pass`; tick "Use the DataCite test system for DOI
   registration…"; "Test Username" `lr14x.test`, "Test Password"
   `lr14x-testpass`, "Test DOI Prefix" `10.5072`. "Save".
4. "DOIs" in the side menu, "Articles" tab: tick submissions 1 and 17,
   "Bulk Actions" › "Assign DOIs", confirm "Assign DOIs".

One article:

5. Tick submission 17, "Bulk Actions" › "Export DOIs", confirm "Export
   DOIs".

Two articles:

6. Tick submissions 1 and 17, "Bulk Actions" › "Export DOIs", confirm
   "Export DOIs".

**Expected**: step 5 downloads the article's DataCite file
(`dataciteplugin-<date>-<time>-articles-17-1.xml`), which needs no
archive; step 6
downloads one `.tar.gz` holding both files, or, if the server cannot
pack them, says so and reports no success.

**Observed** (both steps the same): the window closes and the page
shows "Items successfully exported"; no file downloads. The export
request answers `200` with no file:

```
PUT /index.php/publicknowledge/api/v1/dois/submissions/export
200 {"temporaryFileIds":[null]}
```

The page then asks for `GET /index.php/publicknowledge/api/v1/dois/exports/null`,
which answers `500`. The PHP error log, where an administrator would
look, gets this line, which names the address but not tar:

```
production.ERROR: The route publicknowledge/api/v1/dois/exports/null could not be found.
{"exception":"[object] (Symfony\\Component\\HttpKernel\\Exception\\NotFoundHttpException(code: 0): ...
```

[3.5: no success message; the browser leaves the DOIs page for a page
reading `{"error":"The route publicknowledge\/api\/v1\/dois\/exports\/null could not be found."}`.
3.4 (code): the browser leaves the DOIs page the same way, for the API's
not-found answer.]

Control: with `tar = /bin/tar` the same steps go on to build the file.
An install that can reach `schema.datacite.org` then downloads it with
"Items successfully exported" (read in the code, not seen: the test
install cannot reach that site, so its steps end in the "Error" window
"An XML validation error occurred and the XML could not be exported.
Failed to locate the main schema resource at
'http://schema.datacite.org/meta/kernel-4/metadata.xsd'.").

## Cause

`DataciteExportPlugin::exportAsDownload()` (ojs
`plugins/generic/datacite/DataciteExportPlugin.php`, line 206) calls
`_checkForTar()` before anything else. When `Config::getVar('cli', 'tar')`
is empty or not executable, that returns
`[['manager.plugins.tarCommandNotFound']]`, and `exportAsDownload()`
skips the whole export and returns `null` (line 251; 249 on 3.5).

That is two faults. Tar is checked even for one file, though only the
branch for several files uses it (`_tarFiles()`). And the refusal is
dropped: `$outputErrors`, the method's only way to report an error to
its caller, stays empty.

The callers take the `null` for a file id. `DatacitePlugin::exportSubmissions()`
returns it as `temporaryFileId`, lib/pkp
`PKPDoiController::exportSubmissions()` answers `200` with
`{"temporaryFileIds":[null]}`, and ui-library `DoiListPanel.vue`
`openBulkExport()` opens `…/dois/exports/null` and announces
`manager.dois.notification.exportSuccess`. That address matches no
route (`exports/{fileId}` takes a number), which the API answers with a
500.

Even a returned message would show as a raw key: lib/pkp
[b0bf4d766f](https://github.com/pkp/pkp-lib/commit/b0bf4d766f66cf24516d4bdd635d2b7a52872dfa)
(`pkp/pkp-lib#6092`, 2021) moved the plugin upload to PHP's `PharData`
and deleted `manager.plugins.tarCommandNotFound` from every locale, so
no 3.4 or later locale file holds it.

On 3.3 the DataCite import/export plugin's `executeExportAction()` ran
the same check and turned its message into an error notification.
`pkp/pkp-lib#7014` (ojs 81664e1421) made DataCite a generic plugin
behind the DOI API and wrote `exportAsDownload()` to return `null`
instead.

Reach:

- "Articles" tab, one item and several: walked on `main` and 3.5.
- "Issues" tab: `DatacitePlugin::exportIssues()` calls the same method,
  and ojs `DoiController::exportIssues()` answers `200`
  `{"temporaryFileId":null}` (walked on `main`). On `main` the page then
  stops with a script error of its own, "e.temporaryFileIds is not
  iterable", whatever the tar setting, a separate fault this fix does
  not touch.
- Galley DOIs ("Article galleys" ticked) go into the same method (code).
- "Deposit DOIs", "Deposit All" and the automatic deposit run
  `exportAndDeposit()`, which writes one file per item and never needs
  tar: not affected (code).
- Crossref's `CrossrefExportPlugin::exportAsDownload()` writes one file
  for all items and uses no tar: not affected (code).
- lib/pkp `FileArchive::create()` also reads `[cli] tar`, but only when
  the zip extension is missing, and throws when neither works: not
  silent, left out (code).

## Proposed fix

A proposal; the team decides. Build the archive with PHP's `PharData` in
`DataciteExportPlugin::_tarFiles()`, and drop the tar check and the
`null` return from `exportAsDownload()`
([fix.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/fix.diff)).
The core of it:

```php
public function _tarFiles($targetPath, $targetFile, $sourceFiles)
{
    $tarFile = preg_replace('/\.gz$/', '', $targetFile);
    $files = [];
    foreach ($sourceFiles as $sourceFile) {
        if (dirname($sourceFile) . '/' !== $targetPath) {
            continue;
        }
        $files[basename($sourceFile)] = $sourceFile;
    }
    // Replace an archive of the same name, as the tar program did
    foreach ([$tarFile, $targetFile] as $staleFile) {
        if (file_exists($staleFile)) {
            unlink($staleFile);
        }
    }
    $archive = new PharData($tarFile);
    $archive->buildFromIterator(new \ArrayIterator($files));
    $archive->compress(\Phar::GZ); // writes $targetFile
    unset($archive);
    unlink($tarFile);
}
```

`exportAsDownload()` then always returns a file id (its return type
becomes `int`), and `_checkForTar()` goes, having no other caller. With
no export needing a tar program, there is no refusal to report. Nothing
in ojs or lib/pkp writes an archive with `PharData` yet: pkp-lib only
reads `.tar.gz` files with it (`PluginHelper`, since b0bf4d766f), so the
writer is new code to review. `PharData` ships with PHP, and writing a
tar with it works whatever `phar.readonly` says. The archive keeps what
the tar program gave it: bare file names and owner `0/0`.

Two behaviours of `PharData` needed handling or a note:

- Two exports of several items in the same second, ending on the same
  item, share one `.tar.gz` name (the name has one-second resolution and
  the files stay in `files_dir/temp/`). The tar program overwrote the
  first archive. `PharData` would add the second export's files to the
  leftover `.tar` and refuse to write over the `.tar.gz`
  (`BadMethodCallException`, seen in a scratch run), so the fix deletes
  both first. As before, the first export's download then gets the
  second's archive.
- The archive's entries are dated 1970-01-01, where the tar program
  wrote the export's time; `PharData` offers no way to set it. The files'
  contents do not change, so DataCite and anyone reading the XML are
  unaffected; only someone sorting the unpacked files by date would
  notice.

Tried on `main`, with `tar =` empty and with `tar = /bin/tar`. Run
directly with validation off, the export returns the `.xml` for one
article and a `.tar.gz` of both files for two; without the fix and with
`tar =` empty it returns no file. On screen, the test install's
exports with the fix stop at its schema "Error" window, as the control
does, so no download was seen there. From the code, an install that
reaches DataCite's schema then downloads the `.xml` for one article and
the `.tar.gz` for several, with "Items successfully exported", or shows
the schema's own errors in the "Error" window when a record fails the
check. With `tar = /bin/tar` the screens end the same with the fix in
and out.

**Alternatives**:

- As the issue words it: check for tar only when there is more than one
  file, and return the refusal through `$outputErrors`. The DOIs page
  would show it under "An XML validation error occurred and the XML
  could not be exported." (`PKPDoiController::getXmlExportFailedMessage()`),
  a wrong heading; the message must come back into every locale; and an
  install without tar still cannot export several items.
- pkp-lib's `FileArchive::create()`, the one archive writer the code
  base has: it writes a `.zip` (the tar program only without the zip
  extension). It follows existing code, but changes every DataCite
  export of several items from `.tar.gz` to `.zip`.
- Refusing a `null` file id in `PKPDoiController::exportSubmissions()`
  and in ojs `DoiController::exportIssues()`: it would end the false
  success for any agency that gives up, but cannot say why. Worth having
  beside the fix, not instead of it.

**What goes with it**:

- A test in the existing
  `plugins/generic/datacite/tests/DataciteExportPluginTest.php`, which
  already tests this class with Mockery: `_tarFiles()` over two files in
  a temporary folder gives a `.tar.gz` with their bare names, also when
  one of that name exists. It needs no database and no mocks. A test of
  `exportAsDownload()` itself would need `exportXML()` stubbed on a
  partial mock, `TemporaryFileDAO` mocked (`getMockedDAOs()`) and a user
  on the mocked request, or the database.
- Backport: the diff applies to `stable-3_5_0` but for one line in its
  context (an `assert()` where `main` throws); `stable-3_4_0` has the
  same method.

Medium: one file in the DataCite plugin, but the archive writer is the
first of its kind in the code base, with its behaviours (a name used
twice, entry dates) to review and test, and `exportAsDownload()`'s
return type and the public `_checkForTar()` change for any plugin that
extends the class.

## Evidence

- Kept walk:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/walk.js)
  with
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/lib.js),
  on PKP's default test dataset (PostgreSQL, PHP 8.3). It sets
  `[cli] tar` in the install's config itself (empty, or `/bin/tar` for
  `WALK=nb`), then takes Steps 1–6 as `dbarnes`; `WALK=issue` takes the
  "Issues" tab's export. Run:
  `PROBE_FEATURE=<feature> node bin/probe.js ojs shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5), after a reset of the
  dataset install.
- [export.php](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/export.php)
  runs `DataciteExportPlugin::exportAsDownload()` for given articles
  with validation off, as `dbarnes`, and lists the file it returns:
  the test installs cannot fetch DataCite's schema, so no export
  finishes on their screens, with or without tar.
- What the file holds was read with export.php under
  `PKP_CONFIG_FILE=<the install's config> php export.php <app root> publicknowledge 17`
  (and `1,17`): unpatched, `tar =` empty gives `"fileId":null` for one
  and for two articles (`main` and 3.5); `tar = /bin/tar` gives the
  `.xml` and a `.tar.gz` of `dataciteplugin-…-articles-1-1.xml` and
  `…-articles-17-1.xml` (owner root/root, the export's time).
- The fix trial, on `main`:
  `node bin/try-fix.js apply shared/playwright/checks/issues/datacite-export-without-tar-downloads-nothing/fix.diff ojs`,
  then walk.js (`WALK=steps`, `WALK=nb`, `WALK=issue`) and export.php
  with `tar =` empty and `/bin/tar`, then `revert` and `WALK=nb` again
  without the fix. With the fix: Steps 5 and 6 and the issue export
  answer `400` with the schema "Error" window; export.php gives the
  `.xml` for one article and a `.tar.gz` of the two files (owner `0/0`,
  dated 1970-01-01) for both settings. Without it, `WALK=nb` ends in the
  same schema window. The walks ran on the diff before its stale-file
  lines were added; those lines act only after the schema check, which
  no walk passes, and export.php was run again on the final diff.
- The name used twice: two PHP processes writing the same `.tar.gz`
  with `PharData`, without and with the deletion (a scratch script of
  the method's body): without it the second throws
  `BadMethodCallException` ("phar … exists and must be unlinked prior to conversion"),
  and with it the second succeeds.
- 3.4's not-found answer: lib/pkp `origin/stable-3_4_0`
  `APIHandler` routes with Slim and sets no not-found handler of its
  own, so the browser shows Slim's default not-found answer (not seen).
- Code reads: `main` and 3.5 `plugins/generic/datacite/DataciteExportPlugin.php`
  and `DatacitePlugin.php`, lib/pkp `api/v1/dois/PKPDoiController.php`,
  ojs `api/v1/dois/DoiController.php`, ui-library
  `src/components/ListPanel/doi/DoiListPanel.vue` (3.5: the anchor has
  no `download` attribute, hence the page change). 3.4:
  `upstream/stable-3_4_0:plugins/generic/datacite/DataciteExportPlugin.php`
  (the same `_checkForTar()` gate and `return null`), lib/pkp
  `origin/stable-3_4_0:api/v1/dois/PKPDoiHandler.php` (`200` with
  `temporaryFileId` null; `exports/{fileId:\d+}`) and ui-library
  `DoiListPanel.vue` (the same success message and page change). 3.3:
  `upstream/stable-3_3_0:plugins/importexport/datacite/DataciteExportPlugin.inc.php`
  `executeExportAction()` (the error notification), and lib/pkp
  `origin/stable-3_3_0:locale/en_US/manager.po` (the message exists).
- Introduced: `git blame` on `main`'s `return null;` and the
  `_checkForTar()` gate in `exportAsDownload()` gives 81664e1421
  ("pkp/pkp-lib#7014 Major refactor to DOI management", Erik Hanson,
  2022-02-15). GitHub links the commit to no pull request: `pkp/ojs#3196`
  (ewhanson, branch `i7014_dois`) is closed unmerged, and its branch came
  into `main` by the merge commit 0cddbae158.
- Tips: `main` ojs a57f39a5c9, lib/pkp ec9b4fe8c2, ui-library 33d2f897;
  `stable-3_5_0` ojs de74352074, lib/pkp ce61febf00, ui-library
  da8eeb50; `stable-3_4_0` ojs 792fe5d38b, lib/pkp c0bff44f51,
  ui-library ab1cff85; `stable-3_3_0` ojs 8c435cf489, lib/pkp
  1b0700cb7f.
- Not driven: 3.4 and 3.3 (code only); OMP and OPS ship no DataCite
  plugin. Unverified: how many hosts run without a tar program at
  `/bin/tar` (an `open_basedir` that leaves out `/bin` would make
  `is_executable()` fail too, not tried); the `exec()`-disabled case
  (code only); MySQL not checked (the fault does not touch the
  database).
