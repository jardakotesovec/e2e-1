# The custom DOI pattern boxes accept spaces and "&", and every DOI made from them is invalid

- **Severity** medium
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS, OMP, OPS
  - 3.5: OJS, OMP, OPS
  - 3.4: OJS, OMP, OPS (code)
  - 3.3: OJS, OMP, OPS (code; the DOI plugin's settings)
- **Introduced** not traced to one change; present since at least [a818dc2436](https://github.com/pkp/ojs/commit/a818dc24361a1670e700938542a1ddea09ade0e0) (2008-10-16), which added the pattern box
- **Upstream** pkp/pkp-lib#3317 (closed in 2021), covering part of it: it reported two kinds of bad DOI and was closed when the first, a DOI still holding a pattern symbol such as `%x`, was solved. The second, a DOI with spaces and commas, is this fault
- **Tracked in** spec U45 [A32](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#a32)
- **Checked** 2026-12-22, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-6

## Summary

A manager who chooses "Custom pattern" as the "DOI Format" can type any
character in the pattern boxes, and "Save" accepts it. "Assign DOIs"
then reports success and gives every work a DOI holding those
characters, such as `10.1234/jpkjpk no. 17`. The DOIs page refuses the
same DOI when it is typed by hand, because a DOI may hold only letters,
digits and `-._;()/`.

Nobody is told, and the work's public page shows the DOI to readers.
Those letters, digits and signs are also the only ones Crossref lists
for new DOIs. The manager can correct the pattern, but must then type
over each DOI already made.

The same happens under a correct pattern when a value it fills in holds
such a character, for example page numbers typed with a long dash
("12–34").

## Impact

- **Lost**: a valid public identifier for every work assigned a DOI
  this way.
- **Who**: readers who follow or cite those DOIs, on a journal, press or
  preprint server that uses "Custom pattern - (not recommended)". It
  happens when the pattern itself holds a space, "&" or the like, and
  also when the pattern is correct but a work's page numbers, issue
  number or Publisher ID holds such a character. The default format
  never makes such a DOI.
- **Way round**: type over each wrong DOI on the DOIs page. To stop new
  ones, correct the pattern on the "Setup" tab; when the pattern is
  correct, correct the value ("12-34" with a hyphen) before the work
  gets its DOI. No screen points to either.

No deposit was tried, since a test install has no agency account. The app
does not stop one: "Export DOIs" wrote such a DOI into the Crossref file
without a warning, and Crossref's published schema, which the app checks
the file against, allows any character there. Whether Crossref then
registers or refuses the DOI is not known.

Medium: under a correct pattern, page numbers typed with a long dash are
enough to publish a wrong DOI that nobody is told about, but only in a
format the form advises against, and each DOI can be corrected by hand.
The rating does not depend on Crossref's answer: a refused DOI leads
readers nowhere, and a registered one works but keeps the character for
good. It would be high if the default format made such DOIs.

## Steps to reproduce

Preconditions:

- PKP's default test dataset for `main` (OJS, OMP or OPS), freshly
  loaded. DOIs are on, with no prefix, and no work has a DOI.

| App | Work | "Submissions" pattern | Second box and its pattern |
|---|---|---|---|
| OJS | 17 "Antimicrobial, heavy metal resistance and plasmid profile…" | `%j no. %a` | "Article Galleys": `%j&%a.g%g` |
| OMP | 14 "From Bricks to Brains…" | `%p no. %m` | "Publication Formats": `%p&%m.f%f` |
| OPS | 2 "The Facets Of Job Satisfaction…" | `%j no. %a` | "Preprint Galleys": `%j&%a.g%g` |

A character typed in the pattern:

1. Sign in as `dbarnes`.
2. Open Settings › Distribution › "DOIs" › "Setup". Under "Items with
   DOIs" also tick "Article galleys, such as a published PDF" (OMP
   "Publication Formats", OPS "Preprint galleys, such as a published
   PDF"). Type `10.1234` in "DOI Prefix". Under "DOI Format" choose
   "Custom pattern - (not recommended)" and type the two patterns above.
   Press "Save".
3. Reload the page and read the two boxes.
4. Open "DOIs" in the side menu. Tick the work, choose "Bulk Actions" ›
   "Assign DOIs" and press "Assign DOIs" in the window. Expand the
   work's row and read its DOIs.
5. Open the work's public page
   (`/index.php/publicknowledge/article/view/17`,
   `…/catalog/book/14`, `…/preprint/view/2`) and read its "DOI" line.
6. Back on "DOIs", expand the row, press "Edit", type
   `10.1234/jpkjpk no. 99` (OMP `10.1234/jpk no. 99`, OPS
   `10.1234/jpkpkp no. 99`) in the work's box and press "Save".

A character in a value the pattern fills in (OJS):

7. Open submission 15, "Yam diseases and its management in Nigeria", ›
   Publication › "Publication Settings". Choose "Don't Assign To An
   Issue", type `12–34` in "Pages" with an en dash (U+2013), and press
   "Save". [3.5: the page is called "Issue" and needs no choice.]
8. On the "Setup" tab, type `%j.%p` in "Submissions" and `%j.%a.g%g` in
   "Article Galleys", and press "Save".
9. On "DOIs", assign a DOI to submission 15 as in step 4 and read it.

**Expected.** Step 2 is refused, with a message under each box, as step
6 is refused for a typed DOI. Step 9 gives no DOI and says why.

**Observed.** Step 2 shows "Saved", and after the reload the boxes hold
the patterns as typed. Step 4 shows "Items successfully assigned new
DOIs", and the row lists these DOIs as "Unregistered" [3.5: the expanded
row shows no status]:

```
OJS  10.1234/jpkjpk no. 17   10.1234/jpkjpk&17.g3
OMP  10.1234/jpk no. 14      10.1234/jpk&14.f3
OPS  10.1234/jpkpkp no. 2    10.1234/jpkpkp&2.g2
```

The work's page links the DOI:

```
https://doi.org/10.1234/jpkjpk%20no.%2017
```

Step 6 is refused with "Some DOI(s) could not be updated". The server's
answer gives the reason, which the page does not show (a separate fault,
[U45 A3](https://github.com/pkp/e2e/blob/main/docs/specs/U45-dois.md#a3)):

```
400 {"doi":["The DOI contains invalid characters."]}
```

Step 9 shows "Items successfully assigned new DOIs" and gives
`10.1234/jpkjpk.12–34`.

## Cause

The rule on a DOI's characters sits inside pkp-lib
`PKP\doi\Repository::validate()` (`classes/doi/Repository.php`, line 176
on `main`): it refuses anything that matches `/[^-._;()\/A-Za-z0-9]/`, a
pattern a plugin can change through the `Doi::suffixValidation` hook.
Only the DOI REST API calls `validate()`, so only a DOI typed on the
DOIs page (or sent to that API) meets the rule. The pattern and the DOIs
made from it do not:

- **The pattern boxes.** `PKPContextService::validate()` (lines 465–504)
  checks only that the box of a ticked kind is not empty. OJS's and
  OMP's `ContextService::validateContext()` do the same for their own
  boxes. The settings are free text in the `context.json` schemas.
- **The made DOI.** `Repository::mintAndStoreDoi()` (line 480) joins the
  prefix and the suffix and stores them with `add()`, without calling
  `validate()`. The suffix comes from each app's
  `PubIdPlugin::generateCustomPattern()`, which strips such characters
  from the journal's initials but puts every other value in as typed.

The rule came with `pkp/pkp-lib#8381` for `pkp/pkp-lib#8231` (2022,
3.4), which added it to `validate()` alone. Up to 3.3 the DOI plugin had
no such rule for a typed DOI either.

Reach:

- Every pattern box saves "&", seen on screen: "Submissions" and the
  galley or format box on the three apps, "Issues" (OJS), "Chapters" and
  "Files" (OMP).
- Every DOI made from a pattern goes through `mintAndStoreDoi()`:
  - "Assign DOIs" on the DOIs page (seen on screen);
  - the automatic assignment (code): a decision that moves the work to
    copyediting or production, the submission itself on OPS, a new
    version of a work already that far, and publication;
  - the publication of an issue (OJS, code).
- The native XML import stores the DOI in the file with `add()` too, so
  it skips the rule as well (code): `NativeXmlPKPPublicationFilter`,
  `NativeXmlRepresentationFilter`, `NativeXmlSubmissionFileFilter`, OJS
  `NativeXmlIssueFilter` and OMP `NativeXmlChapterFilter`. The fix leaves
  it alone, for the reason under "What goes with it".
- Values filled in as typed (code; "Pages" seen on screen): on OJS the
  page numbers (`%p`) and the issue's number (`%i`), and on all three
  apps the Publisher ID (`%x`).
- Crossref (OJS, seen on screen): with Crossref as the agency, "Export
  DOIs" writes `<doi>10.1234/jpkjpk no. 17</doi>` in its file without a
  warning. Crossref's schema accepts any character after "/", so the
  app's own check of the file does not stop it (read in the schema).
- A journal's issue page sends the link of an issue DOI holding "&" to
  another address, a separate fault in the page's template
  ([U50 A24](https://github.com/pkp/e2e/blob/main/docs/specs/U50-issues.md#a24)).

## Proposed fix

A proposal: give the rule one method in `PKP\doi\Repository` and ask it
in the two places that skip it. A pattern is refused when it is saved,
where the manager can correct it. A made DOI is refused before it is
stored, because the save cannot know the values a work will fill in.

In pkp-lib's `classes/doi/Repository.php`:

```php
public function hasInvalidCharacters(string $doi): bool
{
    $validRegexPattern = '/[^-._;()\/A-Za-z0-9]/';

    Hook::call('Doi::suffixValidation', [&$validRegexPattern]);

    return (bool) preg_match($validRegexPattern, $doi);
}

public function patternHasInvalidCharacters(?string $pattern): bool
{
    return $this->hasInvalidCharacters(preg_replace('/%[A-Za-z]/', '', $pattern ?? ''));
}
```

- `validate()` calls `hasInvalidCharacters()` in place of its own copy
  of the rule, so a plugin's `Doi::suffixValidation` counts everywhere.
- `mintAndStoreDoi()` calls `hasInvalidCharacters()` on the suffix and
  throws a `DoiException` when it fails. Every caller already handles
  that exception, as it does for a missing prefix.
- `PKPContextService::validate()`, and OJS's and OMP's
  `validateContext()`, call `patternHasInvalidCharacters()` beside the "A
  DOI suffix pattern is required." check, under the same condition:
  "Custom pattern" chosen and the kind ticked. The message under the box
  is the existing "The DOI contains invalid characters."

"DOI Updates Failed" lists only the messages, so the refusal has to name
the item, as the missing-issue messages do. Each app's `mint…Doi()`
method therefore passes the item's title to `mintAndStoreDoi()`, and
`DoiException` gets one new text:

```
Could not create a DOI for the following item: {$itemTitle}. The DOI would be "{$doi}", but a DOI may hold only letters, digits and -._;()/
```

The whole change, per app:
[fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/fix-ojs.diff),
[fix-omp.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/fix-omp.diff),
[fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/fix-ops.diff)
(the pkp-lib part is the same in all three).

Tried on `main` on the three apps. "Save" is refused with the message
under each box, and nothing is stored. A pattern that saves but gives a
wrong DOI is refused at "Assign DOIs": "DOI Updates Failed" names each
item (the work, its galley or format, OMP's chapter and file, OJS's
issue) and shows the DOI it would have got, and the row stays "Needs
DOI". On OJS step 9 is refused this way. These still work as before:

- a pattern using every allowed character (`%j-v_1;(%a)/x.Y`);
- "Pages" with a hyphen (`12-34`, OJS);
- a DOI typed by hand, valid and invalid;
- "&" left in the box of an unticked kind;
- the default format.

**Alternatives:**

- A `regex` rule on the settings in the `context.json` schemas, as
  "DOI Prefix" has: shorter, but it ignores the plugin hook, and it
  would refuse a save under another format because of an old pattern in
  a box that is not on screen.
- Checking only at the save: it leaves the filled-in values, and
  patterns saved before the fix, still making wrong DOIs.
- Stripping the characters silently, as is done for the initials: two
  works could then get the same DOI, and the manager would not learn
  that the pattern is wrong.

**What goes with it:**

- Works under a pattern that already holds such a character get no new
  DOI until a manager corrects it. "Assign DOIs" says so; the automatic
  assignment does not, as with a missing prefix today. A journal whose
  agency accepts more characters (":" for example) needs the hook, or a
  wider rule. This is the team's call.
- DOIs already made stay as they are. Which of them to replace is for
  each manager, since some may be registered.
- The native XML import is left as it is: its file brings DOIs the works
  already have, and one registered long ago may hold such a character
  rightly. Refusing it would drop a working DOI.
- [pkp-e2e#213](https://github.com/pkp/e2e/issues/213) (unfinished DOIs,
  such as `10.1234/` or `10.1234/jpkjpk.%p`) proposes a check at the same
  place. If #213 lands first, an article without page numbers under
  `%j.%p` gets no DOI and #213's message about the missing value; if this
  fix lands first, it gets no DOI and the message above, showing the
  "%p" left in it. #213 is still needed for the empty suffix.
- Backport: on 3.5 the hunk at the head of `mintAndStoreDoi()` needs
  fitting by hand, and the rest applies. On 3.4 so do the two hunks
  around `validate()`, because the rule is read there with
  `PKPString::regexp_match()`.
- Guard: a unit test of `patternHasInvalidCharacters()` with `%j.%a`,
  `%j no. %a` and `%j&%a`, and an e2e check that the "Setup" tab refuses
  the second.

Medium: a few lines each in pkp-lib and the three apps, and a change that
journals with such a pattern will notice.

## Evidence

- Kept script:
  [`shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/walk.js`](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/walk.js)
  (helpers in `lib.js` beside it), run on an install freshly loaded from
  PKP's default test dataset:
  `PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/walk.js`
  (3.5: `PKP_E2E_LINE=stable-3_5_0` in front). It takes steps 1 to 9.
  `WALK=boxes` in front ticks every kind and saves "&" in every pattern
  box; `WALK=leftover` assigns DOIs to every kind of item under a pattern
  nothing fills, to read the refusals; `WALK=neighbour` runs the fix's
  controls; `WALK=export` (OJS) chooses Crossref and reads the file
  "Export DOIs" gives.
- The fix, tried with `bin/try-fix.js` on `main`: the Steps,
  `WALK=boxes` and `WALK=leftover` with it in, `WALK=neighbour` with it in
  and out.
- Tips walked: main OJS
  [dee1cf2291](https://github.com/pkp/ojs/commit/dee1cf2291333ad3d030935c15999537160619ae)
  (lib/pkp 5e06408cbf), OMP
  [23029face0](https://github.com/pkp/omp/commit/23029face0c221b450e7132fe6e4d96c72dc9ebc)
  and OPS
  [17927c3c95](https://github.com/pkp/ops/commit/17927c3c95bc09f71308e9f085fa977759bd5d5f)
  (lib/pkp 9c2fa5dd11); 3.5 OJS
  [779e32b9e9](https://github.com/pkp/ojs/commit/779e32b9e9ee23e6676c1d110148a4d2630ef543),
  OMP
  [e2fe5daaea](https://github.com/pkp/omp/commit/e2fe5daaea82fca052224b4fc87a9c3826b8042a),
  OPS
  [64e0b29a16](https://github.com/pkp/ops/commit/64e0b29a162af75cd18ca3b45b6dd2576d3db5f8)
  (lib/pkp 9d0bd86381). Dataset pkp/datasets 68c0a808 (2026-12-21),
  PostgreSQL, PHP 8.3.
- 3.5: steps 1 to 9 and `WALK=boxes` gave the same results on the three
  apps.
- 3.4, read at OJS
  [1f58386677](https://github.com/pkp/ojs/commit/1f58386677fd61260940c38ed4e21e02297bba64),
  OMP
  [f6cea876ef](https://github.com/pkp/omp/commit/f6cea876efecf165c85e14fcd168b13cfb243ae6),
  OPS
  [b3c5d13f50](https://github.com/pkp/ops/commit/b3c5d13f504fa6bea02bde6209aff0bb4e7c6604)
  (pkp-lib c0bff44f51): the rule is in `validate()` only,
  `mintAndStoreDoi()` stores without it, the pattern settings are only
  `nullable`, and `PKPContextService::validate()` checks only for an
  empty box.
- 3.3, read at OJS
  [a75ac8122d](https://github.com/pkp/ojs/commit/a75ac8122d7b7a2b1e9101085170219338206506),
  OMP
  [b987e7ef19](https://github.com/pkp/omp/commit/b987e7ef192e4e6e68b10dc4a0d8c2613976f113),
  OPS
  [0d8ac417dd](https://github.com/pkp/ops/commit/0d8ac417dd571205e26931100fec2631a5ae6166)
  (pkp-lib 1b0700cb7f): the DOI plugin's `DOISettingsForm` checks the
  pattern boxes only for being empty, `PubIdPlugin::getPubId()` fills the
  pattern with values as typed, and `canBeAssigned()` refuses only an
  empty suffix or a "%". A typed DOI is checked for its prefix and
  uniqueness, not its characters.
- Introduced: `git log -S'doiSuffixPattern'` in OJS finds a818dc2436,
  which added the box to the journal setup with no check on it. The
  character rule is
  [d734253074](https://github.com/pkp/pkp-lib/commit/d7342530748a89ff994f9c6f2c37bc791515809e),
  and the empty-box check
  [4490934dc6](https://github.com/pkp/pkp-lib/commit/4490934dc6b2ae79838911ff06dffda33c1fa0d1)
  for `pkp/pkp-lib#12637` (2026).
- Crossref's schema: `doi_t` in `common5.5.0.xsd` is
  `10\.[0-9]{4,9}/.{1,200}`. The export ran with the schema's address out
  of reach, so the file was not checked against it there.
- Crossref's allowed characters: its documentation page
  [Constructing your DOIs](https://www.crossref.org/documentation/member-setup/constructing-your-dois/),
  read 2026-12-22, which lists letters, digits and
  hyphen, period, underscore, semicolon, parentheses and forward slash,
  and names the en dash as not approved.
- Not driven: the automatic assignment and the native XML import; an issue
  number or a Publisher ID holding such a character.
- Unverified: what Crossref or DataCite answers to such a deposit (a
  test install has no agency account).
