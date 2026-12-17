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
- `crlprobe.php`: crossrefReferenceLinking's `extractDoi()` (3.5/3.4), lifted out of a plugin file verbatim:
  `php crlprobe.php <CrossrefReferenceLinkingPlugin.php at a ref> <cases.json>`, one JSON line per reference.
- `real-sici-dois.json`: the 151 DOIs holding a `<` among 1,500 sampled from Crossref on 2026-12-17
  (`/prefixes/<p>/works?sample=100`: 600 of 10.1002, 300 each of 10.1175, 10.1046, 10.1034); `real-sici-cases.json`
  puts each in a reference three ways (`doi:`, a link, an encoded link) for `probe.php` and `crlprobe.php`.
- `fix-sici-no-start-page.diff` (pkp-lib, round 2's item 1, with two PidExtractionTest cases), `fix-crl-3_5_0.diff`
  and `fix-crl-3_4_0.diff` (the plugin): the SICI group's part before the first colon made optional,
  `<(?:[a-z]?[0-9][\w-]*)?:[\w:-]*>`, for Wiley's `<::aid-…>`.
- Read 2026-12-17, head `49179ca875` against base `cf1c2c6008`: the issue's two references fixed; the drive
  identical otherwise; a SICI DOI written unencoded still cut at `<` (item 1), with the fix whole. Of 33 probe
  inputs, the head differs from the base only in square brackets, decoded links and the widened validation; no
  output of a citation's DOI renders it unescaped (article page, Crossref display and deposit, JATS, CSL, the
  citation manager, the OpenAlex lookup). A `doi.org` link with its slash encoded (`10.1002%2Fsim.4780`) gives no
  DOI and is saved as the URL, at the base and the head (question 2).
- Round 2, 2026-12-17: pkp-lib#14053 `4017343294` / #14054 `3a817693bb` (the same diff) and crossrefReferenceLinking#57
  `660f3d2e18` / #56 `ab8dea6ec4`. Round 1's SICI and `%2F` cases fixed; markup (`<o:p>`, `<jats:p>`) stays out. Of the
  151 real DOIs the head takes 149 whole when written as they are (`doi:` and link) and all 151 encoded, missing Wiley's two `<::aid-…>` (no start page; item 1
  narrowed), the fix all 151 (live drive too); the plugin at #56/#57 deposits 449 of 453 references as text only and
  4 with the cut DOI (the base cut 302), the fix none.
- Round 3, 2026-12-17: pkp-lib#14053 `9bf6e690c3` / #14054 `625f1287a8` and crossrefReferenceLinking#57 `4aeed13c77` /
  #56 `4a0ace399c` carry `fix-sici-no-start-page.diff`'s group (and the plugin diffs'): `probe.php` and `crlprobe.php`
  byte for byte the round-2 fix's, `drive.php` the same on OJS `main` and on the `ore` line (`625f1287a8`); unit tests
  52/13/13. Nothing outstanding.
