# The "Upgrade Guide" link on the browser upgrade page opens a "Not Found" page

- **Severity** low
- **Effort** small
- **Kind** intention gap
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code; another cause)
  - 3.3: none (code; the README and UPGRADE files its links name are there, so they open)
- **Introduced** `pkp/ojs#4704`, `pkp/omp#1867` and `pkp/ops#894` for `pkp/pkp-lib#11007` · [25eb423e4e](https://github.com/pkp/ojs/commit/25eb423e4e57159bc793e43cc6027eb49eb7813c) (OJS; the same change in OMP and OPS) · 2025-02-28 · Kaitlin Newson (kaitlinnewson)
- **Upstream** pkp/pkp-lib#14083 (open), this report's origin; it covers every markup slip in the translations, and this report only the link to the Upgrade Guide. The fix is in open pull requests, not yet merged: main pkp/ojs#6304, pkp/omp#2686, pkp/ops#1615; 3.5 pkp/ojs#6303, pkp/omp#2685, pkp/ops#1614. No open pull request repairs 3.4's links: the origin issue's 3.4 ones correct other markup. pkp/pkp-lib#11007 (closed) asked for working links on this page. Searched 2026-12-22
- **Tracked in** [docs/tracking/pkp-lib-triage.md](https://github.com/pkp/e2e/blob/main/docs/tracking/pkp-lib-triage.md), row `#14083`
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

An administrator who upgrades in the browser is told on the upgrade page
to read "the Upgrade Guide" before starting. The link has a stray ")" at
the end of its address, so PKP's documentation site answers "Not Found"
instead of showing the guide. The English page has the fault, and so do
the translations that copied its address.

The upgrade itself still works, and the administrator gets to the guide
by deleting the ")" from the address. An administrator who upgrades from
the command line never sees this page.

On 3.4 both links in that sentence, "README" and "UPGRADE", fail
instead, because they name files that version no longer has.

## Impact

- **Lost**: the page's link to the instructions, just before an upgrade
  starts. The "Not Found" page makes the failure plain.
- **Who**: administrators, during a browser upgrade only.
- **Way round**: correct the address by hand, or open the guide from
  <https://docs.pkp.sfu.ca>; on 3.4, only the second.

Low: no data or work is lost, and the guide is easy to find.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (OJS; OMP and OPS the same).
- `installed = Off` in the install's `config.inc.php`, section
  `[general]`. The upgrade page opens only in this state. Set it back to
  `On` afterwards, and do not press the "Upgrade" button.

1. Open the site's address. The "OJS Installation" page opens.
2. In the notice at the top, "If you are upgrading an existing
   installation of OJS, click here to proceed.", press "click here".
   "Upgrade Open Journal Systems" opens.
3. In the first paragraph, press "the Upgrade Guide".

**Expected**: PKP's guide "How to Upgrade" opens, at
`https://docs.pkp.sfu.ca/dev/upgrade-guide/`.

**Observed**: the link leads to
`https://docs.pkp.sfu.ca/dev/upgrade-guide)`, which answers 404:

```
Not Found
The requested URL was not found on this server.
```

On the English page "README", the link beside it, opens the install's
README.

## Cause

The upgrade page (`templates/install/upgrade.tpl` in pkp-lib) prints the
text `installer.upgradeInstructions`, which each app keeps in its own
`locale/en/locale.po` (line 1895 in OJS, 1104 in OMP, 365 in OPS). The
address in it ends in ")":

```
<a href=\"https://docs.pkp.sfu.ca/dev/upgrade-guide)\">the Upgrade Guide</a>
```

Before `pkp/pkp-lib#11007` the link named `docs/UPGRADE.md`, a file
removed before 3.4.0 (`pkp/pkp-lib#7466`). That change pointed it at the
documentation site instead, with the ")" in the address.

Reach:

- Translations that copied the English address have the same ")": on
  `main` 22 languages in OJS, 7 in OMP and 6 in OPS (code). German in OJS
  and OPS and Danish in OMP were walked and lead to the same 404.
- Canadian French in OJS, one of those 22, has also lost the link's text
  and its `</a>`. The page reads "veuillez lire les fichiers README et
  inclus avec ce logiciel", without naming the guide, and the words from
  "inclus" to "le site Web" are the link (walked).
- Translations nobody updated after the files in `docs/` were removed
  have dead links of another kind, on `main` too. The guide link still
  names `docs/UPGRADE.md` or `docs/UPGRADE` in 32 languages in OJS, 18 in
  OMP and 3 in OPS, and the README link `docs/README.md` or `docs/README`
  in 34, 20 and 3 (code). French in OJS and OMP and Czech in OPS were
  walked: both links answer 404.
- pkp-lib's error text "Upgrade unsupported. See the Upgrade Guide
  (https://docs.pkp.sfu.ca/dev/upgrade-guide) for details." is right: the
  brackets there are punctuation (code).

## Proposed fix

A proposal; the team decides. Take the ")" out of the address, in the
English text and in every translation that copied it. In OJS's English
file:

```diff
-"{$baseUrl}/README.md\">README</a> and <a href=\"https://docs.pkp.sfu.ca/dev/upgrade-guide)\">the Upgrade Guide</a>. "
+"{$baseUrl}/README.md\">README</a> and <a href=\"https://docs.pkp.sfu.ca/dev/upgrade-guide\">the Upgrade Guide</a>. "
```

Canadian French in OJS needs its link text and `</a>` back as well. The
text was "UPGRADE" before it was lost:

```diff
-"upgrade-guide)\">inclus avec ce logiciel. Pour en savoir plus sur le Public "
+"upgrade-guide\">UPGRADE</a> inclus avec ce logiciel. Pour en savoir plus sur le Public "
```

The open pull requests listed under Upstream make the first edit in every
language but Canadian French. There `pkp/ojs#6304`, and `pkp/ojs#6303` for
3.5, delete the link instead. The page would then still read "les
fichiers README et inclus avec ce logiciel", a broken sentence with no
way to the guide. That line is the one to change in them before they
merge.

The diffs for
[OJS](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/upgrade-page-guide-link-404/fix-ojs.diff),
[OMP](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/upgrade-page-guide-link-404/fix-omp.diff) and
[OPS](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/upgrade-page-guide-link-404/fix-ops.diff)
hold only these edits: the pull requests' own lines, except the Canadian
French one. They were tried on `main`. The link then leads to "How to
Upgrade" on the English, German (OJS, OPS), Danish (OMP) and Canadian
French (OJS) pages, and the last reads "les fichiers README et UPGRADE
inclus avec ce logiciel". In English and German, the text and every other
link of the install and upgrade pages stay as they were.

**Alternatives**:

- English alone: the translations hold the address themselves, so each
  would stay broken until a translator corrects it.
- The address as a parameter that the page fills in: one place to change
  next time, but every translation has to be edited to use it.

**What goes with it**:

- The translations that still name files in `docs/` are not covered,
  Canadian French's README link among them. They need a different edit:
  both addresses replaced, with `{$baseUrl}/README.md` and the
  documentation site's. A script can do it without a translator, but it
  has to read whole `.po` entries, because an address often wraps over
  two lines. Not tried.
- 3.5: the same edits, with German in OMP added. The OJS and OPS diffs
  apply there as they are; the OMP one fails on its Bulgarian part.
- 3.4 needs a change of its own, the one `pkp/pkp-lib#11007` made on
  `main`: `docs/README.md` becomes `{$baseUrl}/README.md`, which 3.4 has,
  and `docs/UPGRADE.md` becomes
  `https://docs.pkp.sfu.ca/dev/upgrade-guide`. The install page's text,
  `installer.installationInstructions`, has the same dead
  `docs/README.md` link there (code).
- Test: none proposed for a single address. Searching the `.po` files
  for `upgrade-guide)\"` finds every copy.

Small: only address text in the `.po` files changes, and no code.

## Evidence

- The kept script:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/upgrade-page-guide-link-404/walk.js).
  Run:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/upgrade-page-guide-link-404/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front for 3.5; `neighbour` after the
  script's name for the comparison of the two pages' text and links).
- How the 404 was read: docs.pkp.sfu.ca refuses the walk's automated
  browser ("Access Denied", from its bot protection), so the "Not Found"
  page was not seen in a browser. The walk presses the link and records
  the address the browser asks for; the site's answer to that address was
  read with `curl`. Without the ")" the address redirects to
  `/dev/upgrade-guide/`, "How to Upgrade".
- The fix was tried per app with
  `node bin/try-fix.js apply shared/playwright/checks/issues/upgrade-page-guide-link-404/fix-<app>.diff <app>`.
  The steps ran with the fix applied. The comparison ran with it and
  without it.
- Walked on `main` and 3.5 on the three apps, PHP 8.3 and PostgreSQL,
  each on a freshly loaded default dataset (pkp/datasets 68c0a808,
  2026-12-21), with the same result. The text comes from a file, not the
  database. The upgrade itself was not run.
- Branch tips. `main`: OJS dee1cf2291 (pkp-lib 5e06408cbf), OMP
  23029face and OPS 17927c3c95 (pkp-lib 9c2fa5dd11). 3.5: OJS
  779e32b9e9, OMP e2fe5daae, OPS 64e0b29a16; pkp-lib 9d0bd86381. 3.4:
  OJS 1f58386677, OMP f6cea876e, OPS b3c5d13f50; pkp-lib c0bff44f51.
  3.3: OJS a75ac8122d, OMP b987e7ef1, OPS 0d8ac417dd; pkp-lib
  1b0700cb7f.
- Code reads of 3.4 and 3.3: `installer.upgradeInstructions` in each
  app's English `locale.po`, pkp-lib's `upgrade.tpl` that prints it, and
  the `docs/` folder. 3.4 lost the files in 42c14eb5c0 (OJS), fe44c95a3
  (OMP) and 472994e215 (OPS), all in 3.4.0-0. On 3.3 the files each
  English text names are there: `docs/README.md` and `docs/UPGRADE.md` in
  OJS and OPS, `docs/README` and `docs/UPGRADE` in OMP.
- Introduced: blame on the line gives 25eb423e4e (OJS), a8d2bf361 (OMP)
  and 66bad15fb8 (OPS), all in 3.5.0-0. Kind is "intention gap" because
  the link was already broken in 3.4. The Canadian French line lost its
  link text later, in a translation update merged in 51a3a5f4aa
  (2025-04-29).
- The languages were counted by parsing `installer.upgradeInstructions`
  in every `locale/*/locale.po` at the tips above. On 3.5 the ")" is in
  22 translations in OJS, 8 in OMP and 6 in OPS, and the counts for
  `docs/` differ only in OMP (17 and 19). Hindi in OJS is counted among
  the `docs/` ones; its two addresses are garbled besides. In the other
  languages the README links were walked on `main` only.
- Upstream search (2026-12-22): pkp/pkp-lib, the app repos and
  pkp/ui-library, by the symptom's words, `upgradeInstructions` and `upgrade-guide)`.
