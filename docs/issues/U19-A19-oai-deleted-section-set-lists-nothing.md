# An OAI set left behind by a changed section abbreviation or a deleted section is listed but lists nothing

- **Severity** medium
- **Effort** medium
- **Kind** defect
- **Affects**
  - main: OJS, OPS, OMP (code)
  - 3.5: OJS, OPS, OMP (code)
  - 3.4: OJS, OPS, OMP (code)
  - 3.3: OJS, OPS (code)
- **Introduced** `pkp/ojs#1344` for `pkp/pkp-lib#2407` · [a9ad0fe883](https://github.com/pkp/ojs/commit/a9ad0fe8837f009182d01f2eddf4a38066ec2b1a) · 2017-03-31 · Alec Smecher (asmecher), by a code read; OPS was made from OJS with the query as it was
- **Upstream** none found (2026-12-18)
- **Tracked in** spec U19 [A19](https://github.com/pkp/e2e/blob/main/docs/specs/U19-oai-pmh.md#a19)
- **Checked** 2026-12-18, each branch's tip (the commits in Evidence)
- **Model** claude-opus-5-5

## Summary

When a section's "Abbreviation" is changed, the deleted records of
articles unpublished in it before the change can no longer be harvested
by section. ListSets names two sets for the section, the old one and
the new one. Asking for the old set answers "No matching records in
this repository", and the new set lists the section's published
articles without those deleted records. A section saved with an
abbreviation of signs only, such as "+", is named by its number, and
giving it a real abbreviation later has the same effect.

The same happens when a section is deleted after its unpublished
article was moved to another section: ListSets still names the deleted
section's set, asking for it lists nothing, and the deleted record is
not in the set of the section the article moved to either.

A service that harvests by section keeps the withdrawn article and is
not told. A press's series sets lose their deleted records the same
way, behind another fault that makes them list the press's other books.
The fix is one condition in one query per app.

## Impact

- **Lost:** the notice that an article was withdrawn, for a service
  that harvests one section's set: every article unpublished in a
  section before its abbreviation changed, or before it was deleted.
  Nothing stored is wrong.
- **Who:** harvesters that ask by section, on a journal or preprint
  server where a section's "Abbreviation" was changed, or a section
  deleted, after something in it was unpublished. Abbreviations are
  seldom changed. The old set then stays in ListSets until every
  article unpublished under it is published again.
- **Way round:** asking for the journal's set (`set=publicknowledge`)
  or for no set lists the deleted records. Nothing in the answers tells
  a harvester to do so.

Medium: a section's earlier deleted records silently stop reaching its
set, in a rarely met state, while the journal's set still carries them.
It would be high if the journal's set lost them too.

## Steps to reproduce

Preconditions:

- PKP's default test dataset, OJS `main` (OPS `main` for a preprint
  server). Submission 17 (OPS 19) is published in the section
  "Articles" (OPS "Preprints"), whose ID is 1.
- A new section, created in step 5. A section can be deleted only when
  no submission is in it, and every section of the dataset holds some
  (OJS has two sections, OPS one).

A section's abbreviation changed:

1. Sign in as `admin`.
2. Open submission 17, "Antimicrobial, heavy metal resistance and
   plasmid profile of coliforms isolated from nosocomial infections in a
   hospital in Isfahan, Iran" (OPS: submission 19, "Finocchiaro:
   Arguments About Arguments"). Press "Unpublish" (OPS "Unpost") and
   confirm.
3. Settings › Journal (OPS Server) › "Sections" › "Articles" (OPS
   "Preprints") › "Edit": change "Abbreviation" from "ART" to "ARTX"
   (OPS "PRE" to "PREX"). Press "Save".
4. Open `/index.php/publicknowledge/oai?verb=ListSets`, then
   `/index.php/publicknowledge/oai?verb=ListRecords&metadataPrefix=oai_dc&set=publicknowledge:ART`
   (OPS `:PRE`), then the same with `set=publicknowledge:ARTX` (OPS
   `:PREX`).

**Expected.** ListSets names `publicknowledge:ART`, and asking for it
lists the deleted record `article/17`, whose header carries that set.

**Observed.** ListSets names both sets under the same name (the old
set is listed from the deleted record, which is right):

```
setName  Articles    setSpec  publicknowledge:ARTX
setName  Articles    setSpec  publicknowledge:ART
```

`set=publicknowledge:ART` answers

```
Error Code   noRecordsMatch
No matching records in this repository
```

and `set=publicknowledge:ARTX` lists the section's one published
article and no deleted record. On OPS the same with `preprint/19`, `PRE`
and `PREX`, where `PREX` lists the section's 16 posted preprints.

A deleted section (continuing):

5. Settings › "Sections" › "Create Section": "Section title" "Notes
   u19a19", "Abbreviation" "U19A19" (OPS: also "Section URL Path"
   `u19a19`). Press "Save".
6. Open submission 17 (OPS 19) › Publication › "Publication Settings"
   (OJS 3.5: "Issue"; OPS: "Preprint entry"): choose "Notes u19a19"
   under "Section" and press "Save".
7. Press "Schedule For Publication" (OPS "Post") and confirm; the
   article is published at once, in its issue. Then press "Unpublish"
   (OPS "Unpost") and confirm.
8. On the page of step 6 choose "Articles" (OPS "Preprints") under
   "Section" and press "Save". The unpublished article still counts as
   a submission of its section, so the section cannot be deleted before
   this.
9. Settings › "Sections" › "Notes u19a19" › "Delete", and answer "Are
   you sure you want to permanently delete this section?" with "OK".
10. Open `/index.php/publicknowledge/oai?verb=ListSets`, then
    `/index.php/publicknowledge/oai?verb=ListRecords&metadataPrefix=oai_dc&set=publicknowledge:U19A19`,
    then the same at the site-wide address `/index.php/index/oai`.

**Expected.** ListSets names `publicknowledge:U19A19`, and asking for
it lists the deleted record `article/17`.

**Observed.** ListSets names the set, "Notes u19a19",
`publicknowledge:U19A19`. Asking for it answers "No matching records in
this repository" at both addresses, for ListRecords and ListIdentifiers.

Control: `…?verb=ListRecords&metadataPrefix=oai_dc` without a set, and
with `set=publicknowledge`, list the record:

```
OAI Identifier   oai:ojs2.localhost:article/17
Datestamp        2026-12-18T14:37:53Z
setSpec          publicknowledge:U19A19
This record has been deleted.
```

After step 7, while the section still existed, `set=publicknowledge:U19A19`
listed that deleted record.

A section named by its number (continuing):

11. Settings › "Sections" › "Articles" (OPS "Preprints") › "Edit":
    change "Abbreviation" to "+" and press "Save". A set identifier
    cannot hold "+", so ListSets now names the section "Articles",
    `publicknowledge:section-1`.
12. Open submission 17 (OPS 19) on the page of step 6, press "Schedule
    For Publication" (OPS "Post") and confirm, then press "Unpublish"
    (OPS "Unpost") and confirm. `…&set=publicknowledge:section-1` now
    lists the deleted record `article/17`.
13. Edit the section as in step 11: "Abbreviation" "ARTZ" (OPS "PREZ"),
    "Save".
14. Open `/index.php/publicknowledge/oai?verb=ListSets`, then
    `/index.php/publicknowledge/oai?verb=ListRecords&metadataPrefix=oai_dc&set=publicknowledge:section-1`,
    then the same at the site-wide address.

**Expected.** Asking for `publicknowledge:section-1` lists the deleted
record `article/17`.

**Observed.** ListSets names "Articles" twice, `publicknowledge:ARTZ`
and `publicknowledge:section-1`. Asking for `publicknowledge:section-1`
answers "No matching records in this repository" at both addresses, for
ListRecords and ListIdentifiers, and `publicknowledge:ARTZ` lists the
section's published article without the deleted record. On OPS the
same with `preprint/19` and `PREZ` (16 posted preprints).

## Cause

`APP\oai\ojs\OAIDAO::getJournalSets()` names the set of every section,
then every set that deleted records carry and no section has
(`DataObjectTombstoneDAO::getSets()`). A deleted record keeps the set
identifier and name its section had when the article was unpublished.

When a list is asked for a set, `JournalOAI::setSpecToSectionId()` (OPS
`ServerOAI::setSpecToSectionId()`) calls
`OAIDAO::getSetJournalSectionId()` (OPS `getSetServerSectionId()`).
It compares the set with `OAIDAO::setSpec()` of each of the journal's
sections as they are now. That is `{path}:{abbreviation}`, or, since
`pkp/pkp-lib#13144`, `{path}:section-{id}` when the abbreviation has no
character a set identifier may hold. A deleted section, or a set no
section has any more, gives the journal's ID and section ID `0`.

`OAIDAO::getRecordsRecordSetQuery()` then joins the deleted records to
that section (OJS's lines; OPS chains the same conditions and has no
`(int)` cast):

```php
->when(isset($sectionId), function ($query) use ($sectionId) {
    return $query->join('data_object_tombstone_oai_set_objects AS tsos', function ($join) use ($sectionId) {
        …
        $join->where('tsos.assoc_id', '=', (int) $sectionId);
```

`isset(0)` is true, so the inner join asks for section 0, which no
deleted record carries, and the half of the query that lists deleted
records is empty. The filter on the stored set identifier that follows
(`dot.set_spec = $set`, or a set beginning with it) should select the
set's records, but the join has dropped every row before it applies.

The join became an inner join in
[a9ad0fe883](https://github.com/pkp/ojs/commit/a9ad0fe8837f009182d01f2eddf4a38066ec2b1a)
(`pkp/pkp-lib#2407`), which rewrote the query as a UNION. Before it the
deleted records were LEFT JOINed to their section, and the row was kept
on `dot.data_object_id IS NOT NULL`, so a section 0 dropped nothing.
That older query had other faults in the same joins.

Reach:

- ListRecords and ListIdentifiers, at the journal's address and the
  site-wide one (walked, OJS and OPS). GetRecord takes no set and is
  right.
- A section named by its number, later given an abbreviation (walked):
  its `{path}:section-{id}` set becomes an old set like any other.
- Deleted records stored before `pkp/pkp-lib#13144` (code, not driven):
  for a section whose abbreviation has no allowed character, the
  record's set is `{path}:`, which the old `setSpec()` wrote and the old
  `getSetJournalSectionId()` matched. The section is now
  `{path}:section-{id}`, so on a site that upgrades, those records are
  left in a set no section has.
- A section whose abbreviation differs by language (code, not driven):
  the deleted record stores the abbreviation in the language of the
  editor who unpublished, so a request in another language lists that
  set from the deleted records and finds no section for it.
- OMP (code, not driven): `APP\oai\omp\OAIDAO` joins the deleted
  records to series 0 the same way when a series was removed or given
  another path. Today the press's answer for that set is wrong first:
  its published records' filter skips series 0 and lists every book of
  the press ([pkp-e2e#299](https://github.com/pkp/e2e/issues/299)).
  Its deleted records are missing either way.

## Proposed fix

Recommended, tried on OJS and OPS: skip the section join for deleted
records when the set's journal was found and its section was not, and
let the stored set identifier select them. In OJS,
`classes/oai/ojs/OAIDAO.php`
([fix-ojs.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/fix-ojs.diff)):

```diff
-            ->when(isset($sectionId), function ($query) use ($sectionId) {
+            ->when(isset($sectionId) && ($sectionId || !$journalId), function ($query) use ($sectionId) {
                 return $query->join('data_object_tombstone_oai_set_objects AS tsos', function ($join) use ($sectionId) {
```

The same line in OPS, `classes/oai/ops/OAIDAO.php`, takes `$serverId`
([fix-ops.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/fix-ops.diff)),
and in OMP, `classes/oai/omp/OAIDAO.php`, `$seriesId` and `$pressId`.
Only the deleted records' join changes. The published records' filters
keep `isset($sectionId)`, so a set no section has still lists no
published record.

The `!$journalId` half is kept although `pkp/pkp-lib#13566` made it
unnecessary today. `getSetJournalSectionId()` answers `[0, 0]` for a set
of another journal or an unknown one; with the condition, the section
join on 0 still empties that request, so it does not rest on the
journal join alone, the join that bound journal 1 to every request
until `pkp/pkp-lib#13566`. It is also the form tried, alone and with the
A20 fix. The shorter form is under Alternatives.

On `main`, OJS and OPS, with the fix in:

- The Steps show the Expected in all three groups, at both addresses,
  for ListRecords and ListIdentifiers.
- Unchanged: a set nobody has (`publicknowledge:NOPE`,
  `publicknowledge:section-999999`, `nosuchset`, a three-part set)
  answers "No matching records in this repository"; the section's
  present set lists its published records only; the journal's set and
  the list without a set are as before.
- At a second journal created on screen (path `u19a19b`), the first
  journal's sets (`publicknowledge:U19A19`, `publicknowledge:ART`,
  `publicknowledge:section-1`, `publicknowledge`) answer "No matching
  records in this repository", with and without the fix.
- Dates: with this fix alone, `set=publicknowledge:U19A19&from=2030-01-01`
  lists the deleted record, because the set filter this fix relies on
  lets an exact match pass the dates (the A20 report's fault). With the
  A20 fix in too, `from=2030-01-01` and `until=2020-01-01` answered "No
  matching records in this repository" and `from` today listed the
  record.

OMP's line is not tried: until pkp-e2e#299's fix is in, the removed
series' set lists the press's other books, so no walk can show the
Expected there. It belongs with that fix.

**Alternatives**

- Skip the join whenever the section is 0 (`!empty($sectionId)`):
  shorter, and since `pkp/pkp-lib#13566` as right on `main`, 3.5 and
  3.4, where a set of no journal is kept empty by the journal join on
  ID 0. Not tried.
- Look the section's ID up from the deleted records when no section
  matches (in `getSetJournalSectionId()`): more code, and after a
  changed abbreviation it would hand the published records' filter the
  live section, listing its articles under the old set.
- Stop naming sets in ListSets that no section has: the deleted records
  would then be reachable by no section set at all.

**What goes with it**

- The A20 report's fix, in the same change: without it the sets this
  fix brings back ignore `from` and `until` for their deleted records.
  The open pull requests for `pkp/pkp-lib#13903` (`pkp/ojs#6264` to
  `pkp/ojs#6267`, `pkp/ops#1592` to `pkp/ops#1594`) carry it.
  Until they merge,
  [fix-ojs-with-a20.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/fix-ojs-with-a20.diff)
  and
  [fix-ops-with-a20.diff](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/fix-ops-with-a20.diff)
  hold the two together, as tried. They touch other lines than this
  fix's one.
- No data repair. A harvester sees the old sets' deleted records the
  next time it asks for them, those a site stored under `{path}:`
  before `pkp/pkp-lib#13144` included: the stored set filter matches
  them.
- Backport: the OPS diff applies as it is to `stable-3_5_0` and
  `stable-3_4_0` (dry run, 2026-12-18). OJS has the same line there at
  another indentation, so the change is made by hand. On
  `stable-3_3_0` the query is an SQL string in
  `classes/oai/ojs/OAIDAO.inc.php` (OPS has the file under the same
  path), and three places in the deleted records' half take the
  condition together: the second `$sectionId` parameter pushed (OJS
  line 229, OPS 198), the `tsos.assoc_id` select column (262, OPS
  228) and the `tsos` join (269, OPS 234). A select column without
  its join is an SQL error.
- Guard: OJS `main` has `tests/classes/oai/OAIDAOTest.php`, a
  `DatabaseTestCase` that calls `getRecordsRecordSetQuery()` on journal
  1 (`pkp/pkp-lib#13547`). A new case there: a tombstone whose set
  objects name journal 1 and a section ID no section has, asked for
  with `[1, 0]` and its set (listed) and with `[0, 0]` (not listed).
  OPS and OMP have no OAI DAO test, and neither has OJS on 3.5; there
  the guard is the e2e scenario (a Planned item of the spec).

Medium: one line in each of three repos (OJS, OPS, OMP) and one test
case in OJS's existing OAI DAO test; it should travel with the A20 fix,
and OMP's line with pkp-e2e#299's fix.

## Evidence

- Kept script that takes the Steps through the screens on an install
  loaded from PKP's default test dataset:
  [walk.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/walk.js)
  with its helpers in
  [lib.js](https://github.com/pkp/e2e/blob/main/shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/lib.js),
  run after `npm run fleet-prep -- --feature issues --dataset 1 --reset` with
  `PROBE_FEATURE=issues PROBE_AGENT=walk node bin/probe.js ojs,ops shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/walk.js`
  (`PKP_E2E_LINE=stable-3_5_0` in front of both for 3.5). It reads each
  OAI address as a harvester does, without a session, and records the
  browser view of steps 4, 10 and 14. Between steps 10 and 11 it reads
  the deleted section's set with `from` and `until`, creates the second
  journal (server) on Administration › "Hosted Journals" as `admin` and
  reads the first journal's sets at its address.
- The fix, tried 2026-12-18 on the `main` tips below, per app as one
  command: `node bin/try-fix.js apply shared/playwright/checks/issues/oai-deleted-section-set-lists-nothing/fix-ojs.diff ojs`,
  the dataset reloaded, walk.js, `node bin/try-fix.js revert …`, the
  dataset reloaded, walk.js again (the walk without the fix, which is
  also the neighbour check with the fix out); the same with
  `fix-ops.diff` on OPS. The two walks differed only in the Expected
  reads and the A20 date reads listed under Proposed fix. On OPS
  `until=2020-01-01` answered 500 with and without the fix (U19 OPS1,
  [pkp-e2e#252](https://github.com/pkp/e2e/issues/252)). The
  `…-with-a20.diff` pair was tried 2026-10-01, with this walk and the
  A20 report's, and applies to today's `main` (dry run).
- Walked 2026-12-18 on PostgreSQL, each install freshly loaded from
  pkp/datasets [4442b7e2](https://github.com/pkp/datasets/commit/4442b7e2)
  (`<app>/main/pgsql` and `<app>/stable-3_5_0/pgsql`), no upgrade
  needed. MySQL not checked; the fault is in PHP, before the query
  reaches the database.
  - main: OJS 4c408499cf, OPS 514edca65c (lib/pkp 1053851c56 in both).
    Code read: `classes/oai/ojs/OAIDAO.php` line 448 and
    `classes/oai/ops/OAIDAO.php` line 274, the join;
    `getSetJournalSectionId()` and `getSetServerSectionId()` as
    `pkp/pkp-lib#13144` left them (ojs `2fa13d285b`, ops `f25ed30cfb`).
  - stable-3_5_0: OJS e674e90135, OPS 174984c98e (lib/pkp 9d0bd86381),
    all three groups as on `main`. Code read: `classes/oai/ojs/OAIDAO.php`
    line 319 and `classes/oai/ops/OAIDAO.php` line 280, the same join;
    `pkp/pkp-lib#13144` is there too (ojs `6e92d22ad3`, ops
    `be4e3f76fb`), and so is `pkp/pkp-lib#13566` (ojs `0b1ae35f04`).
  - 3.4 (code): OJS `upstream/stable-3_4_0` 56a16de500, OPS 145015da42:
    the same `when(isset($sectionId), …)` join in the deleted records'
    half, `getSetJournalSectionId()` / `getSetServerSectionId()`
    comparing the abbreviation and returning section 0, and the sets of
    deleted records listed by `getSets()`. `pkp/pkp-lib#13144` is not
    on the branch, so no section is named by its number there.
  - 3.3 (code): OJS 470a578c08, OPS 38428a2f62,
    `classes/oai/ojs/OAIDAO.inc.php` in both: the deleted records' half
    joins `tsos` on `isset($sectionId)`, `getSetJournalSectionId()`
    returns 0 when `getByAbbrev()` finds no section, and
    `getJournalSets()` lists the deleted records' sets.
- Introduced: a9ad0fe883 is where the deleted records' join
  `LEFT JOIN data_object_tombstone_oai_set_objects tsos` becomes
  `JOIN`; its first release is OJS 3.1.0. There a section 0 also left
  the join's parameter unbound (`if ($sectionId) $params[] = …`); `c39ec8385e`
  (`pkp/pkp-lib#2569`, 2017-06-06) pushed the parameter on
  `isset($sectionId)` and gave the join today's form. The join itself
  dates from
  [cefffecc85](https://github.com/pkp/ojs/commit/cefffecc858d1f7795206cbf2544e1f5e6e4a212)
  (2012), as a LEFT JOIN. No version before a9ad0fe883 was driven.
- Upstream search 2026-10-01 and again 2026-12-18, pkp/pkp-lib,
  pkp/ojs and pkp/ops, issues and PRs, open and closed: "oai set deleted
  section", "oai tombstone set", "oai section abbreviation set",
  "ListSets deleted", "oai setSpec noRecordsMatch", "oai ListSets old
  set", "getSetJournalSectionId", "getSetServerSectionId". Read and set
  aside: `pkp/pkp-lib#13144` (ListSets failed when a section had no
  abbreviation; its fix brought the numbered sets),
  `pkp/pkp-lib#13903` (dates in `from` and `until`, the team's copy of
  the A20 report and others; its pull requests leave the section join
  as it is), `pkp/pkp-lib#2566` (a journal's address listed every
  journal's deleted records; a comment there on deleted records "not
  displayed if a section or journal is missing" means a request without
  a set, which `c39ec8385e` fixed), `pkp/pkp-lib#13566` (the journal
  join), `pkp/pkp-lib#7901` and `pkp/pkp-lib#6625` (a record listed both
  as deleted and as published), `pkp/pkp-lib#4235` (the characters of a
  set identifier).
- OMP (code, not driven): `classes/oai/omp/OAIDAO.php` on `main`
  (c0cae0ae94, lines 224 and 257), `stable-3_5_0` (1cd9cfbb7e, lines
  238 and 271) and `upstream/stable-3_4_0` (a8de4e90f7, lines 242 and
  275): `getSetPressSeriesId()` answers series 0 for a series path no
  series has, the published records' half filters on a truthy
  `when($seriesId, …)` (pkp-e2e#299) and the deleted records' half joins
  `tsos` on `isset($seriesId)`. 3.3 (d63a389821,
  `classes/oai/omp/OAIDAO.inc.php`) LEFT JOINs the series and pushes its
  parameter only for a non-zero ID, so a removed series' request is
  wrong in another way there, and OMP is left out of the 3.3 sub-item.
- Not driven: a list long enough to continue with a resumption token.
