# PR review of pkp/pkp-lib#13913 (2026-12-17)

What a Crossref deposit carries of an article's references, and the reference DOI on the 3.5/3.4 article page:
crossref-ojs#127 with the pointer bumps ojs#6136 (`main`) and ojs#6280 (`ore`); crossrefReferenceLinking#54 (3.5)
and #55 (3.4), the plugin-gallery plugin, which no app bundles. bozana.

- `drive.php` (`main`) stores ten references on OJS 17's current version, one per case, as the import, the OpenAlex
  lookup or the structured edit form leave them (raw text only; a written DOI; a full record; an organisation as
  first author; a record without authors; a book with no identifier; typed fields: an ISSN `1234 5678`, a volume of
  44 characters with an issue `Suppl. 1 & 2`, an ISSN `0000-000x` with a 32-character volume; markup in the text),
  builds the Crossref XML with the plugin's export and writes each file. `run.sh <label>` resets dataset fleet 1 and
  validates every file against crossref5.5.0.xsd with the XSD 1.1 check of `../crossref-ojs-111/validate.py`
  (`XSD11`, `XSD11_SCHEMAS` as its header says).
- `drive35.php` / `run35.sh <line> <clone> <ref> <label>` (3.5 or 3.4): resets the line's dataset fleet 1, copies
  the plugin at `<ref>` into the line's checkout (removed at exit), registers it, stores twelve references (four
  with a Crossref DOI), exports the Crossref XML (validated with `validate.php`, libxml: 5.4.0 on 3.5, 5.3.1 on 3.4)
  and reads the article page's references from the fleet's server (`refs.py`).
- `fix-crossref-ojs.diff` (item 1) and `fix-crossrefReferenceLinking.diff` (items 2 and 3, the same lines on #54 and
  #55); `display-regex.php` lists the written forms item 3's match hides; `contains-doi.php` the same for round 2's
  `containsDoi()` as the PRs have it.
- Read 2026-12-17. `main`: base (crossref `4705b41`) every file valid; head (`1a1ccf2`) seven valid, m07, m08 and m10
  refused (`issn` pattern, `volume` length), and the `&` of m08's issue dropped; with the fix all ten valid, the
  seven others byte for byte the head's. 3.5 (`d02c59a` → `fb77237`) and 3.4 (`4c537e6` → `6d228b9`): every
  deposit valid at base, head and fix; at the head a Crossref DOI goes with the text, a written DOI is deposited when
  Crossref found none, the same DOI written in the reference is no longer shown twice; r06 (Crossref's DOI a prefix of
  the written one) hidden, r09 `]` kept and r10 deposited percent-encoded; the fix corrects these three and leaves
  the other references as at the head.
- Round 2, 2026-12-17: crossref-ojs#127 `8a7a2cb` (ojs#6136 `aab837bcb3`, ojs#6280 `adbfa873a2`) builds the ten files
  of the round-1 fix byte for byte, all valid; its `tests/CitationFieldsTest.php` 13/13. crossrefReferenceLinking#54
  `38856ca` and #55 `b192c96`: the twelve deposits the round-1 fix's, all valid, the article pages the same;
  `contains-doi.php` hides the same DOI in every written form, an encoded link included, and shows every longer one.
