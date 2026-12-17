# PR review of pkp/pkp-lib#14051 (pkp-lib#14053 `main`, #14054 `ore`)

DOIs in square brackets or percent-encoded links extracted from references.

- `drive.php` + `cases.json`: saves each reference as a publication's references (`Repo::publication()->edit()` with
  `citationsRaw`, metadata lookup off, so `ExtractPidsHelper` runs in the request) and prints the stored DOI and
  URL. Run from `checkouts/ojs` on a freshly reset dataset fleet 1 (`npm run reset:ojs -- --dataset`):
  `PKP_CONFIG_FILE=$PWD/config.test.ds1.inc.php php <this dir>/drive.php $PWD publicknowledge <this dir>/cases.json`.
  Reset after.
- `probe.php` + `probe-cases.json`: the same extraction without a database, on a copy of `classes/pid/*.php` and
  `classes/citation/pid/ExtractPidsHelper.php` exported from a ref (`<dir>/pid/`, `<dir>/cpid/`):
  `php probe.php <dir> probe-cases.json`, base and head compared line by line; plus the data-citation parse and
  `Doi::isValid()`.
- `fix-sici-in-text.diff`: item 1's fix (the extraction regex takes a SICI's `<…:…>` group) with four
  PidExtractionTest cases.
- Read 2026-12-17, head `49179ca875` against base `cf1c2c6008`: the issue's two references fixed; the drive
  identical otherwise; a SICI DOI written unencoded still cut at `<` (item 1), with the fix whole. Of 33 probe
  inputs, the head differs from the base only in square brackets, decoded links and the widened validation; no
  output of a citation's DOI renders it unescaped (article page, Crossref display and deposit, JATS, CSL, the
  citation manager, the OpenAlex lookup). A `doi.org` link with its slash encoded (`10.1002%2Fsim.4780`) gives no
  DOI and is saved as the URL, at the base and the head (question 2).
