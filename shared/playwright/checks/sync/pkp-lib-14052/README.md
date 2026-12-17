# PR review of pkp/pkp-lib#14052 (2026-12-17)

The Crossref file no longer puts line breaks and spaces inside a title, subtitle, abstract paragraph, list item or
review statement that holds no plain text of its own (pkp-e2e#1259, U45 A33): crossref-ojs#134 / crossref-ops#91
(`main`, pointers ojs#6283, ops#1602; `ore` ojs#6284), #133 / #90 (3.5, ojs#6282, ops#1601), #132 / #89 (3.4,
ojs#6281, ops#1600). bozana. An empty text node is appended to the element (`main`: `HtmlConverter::appendSegments()`;
3.5 and 3.4: the filters' `appendFaceMarkup()`), so libxml's `formatOutput` leaves its children unindented.

- `run.sh <main|ore|stable-3_5_0|stable-3_4_0> <ojs|ops> <base>` resets the line's dataset fleet 1, builds the file at
  the PR head and, on the same database, with `plugins/generic/crossref` at `<base>`: titles and subtitles
  (`titles.php`, ../pkp-lib-13807/drive.php keeping the whitespace; OJS works 1 and 17 in two passes, the only ones in
  an issue in the 3.5 and 3.4 datasets; OPS preprints 3, 8, 2), and on `main`/`ore` the abstracts and statements of
  `drive.php` (../pkp-lib-13912/drive.php plus a13-a15 and c06-c07, the cases wholly in formatting) and its `--sweep`.
  `compare.py <.reports/pr14052> <line>-<app>` prints, per title and file, whether the head is the base but for
  whitespace-only text, and whether the head still indents inside an element that holds text.
- `edges.php` feeds the filter's own `appendFaceMarkup()` (and on `main` `appendJatsContent()`) edge inputs under
  `formatOutput` (`&nbsp;` padding, nested and empty formats, a `<br>` between formats, a span around an italic word).
- The PRs' own unit tests (`TitleFaceMarkupTest`, `AbstractJatsTest`, `PeerReviewCompetingInterestTest`) ran from each
  checkout with `lib/pkp/lib/vendor/bin/phpunit --configuration lib/pkp/tests/phpunit.xml`, `config.inc.php` linked to
  the dataset config for the run.
- The issue's own steps through the screens: `walk.js` with `lib.js`, pkp-e2e#1259's walk (moved here from
  `../crossref-ojs-128/` at the merge, its report and `fix.diff` deleted), on dataset fleet 3 (`PROBE_RUN=head` at the PR
  heads, `PROBE_RUN=merged` at the merged tips); its header has the commands.
- Read 2026-12-17. Unit tests green on every line under PHP 8.3 and 8.2 (`main` 25+29+9, 3.5 and 3.4 13; 3.4 OPS
  after its dataset fleet was reset). Walk at the heads: OJS `<title><i>The Signalling Theory Dividends Version 2</i></title>`
  and `<jats:p><jats:italic>a<jats:bold>b</jats:bold></jats:italic><jats:bold>c</jats:bold></jats:p>` each on one
  line, OPS the same. `compare.py`: every title, abstract and statement the base's but for whitespace, none indented
  inside text at the head (`main` OJS 22 cases + 2 sweep, OPS 15 + 17, `ore` OJS 22 + 2; titles on every line);
  at the base 17 of 22 OJS cases indented. Every `main`/`ore` file valid against crossref5.5.0.xsd under XSD 1.1
  (`../crossref-ojs-111/validate.py`, xmlschema 4.3.2, Crossref's schema repository; 24/24, 32/32, 24/24, base and head).
  `edges.php`: every input on one line; on 3.5 and 3.4 titles keep their stored spaces and empty tags (`<b/>`), as at
  the base. A `<jats:p>` that only wraps a list is still indented at base and head alike (whitespace around the list,
  no text split; `compare.py` leaves it out). libxml 2.15.2.
- `run.sh` switches the Crossref plugin off in the database before each drive: on a journal an enabled plugin fails to
  register on the command line (U45 OJS17, pre-existing), and each drive switches it on itself.
- Merged 2026-12-17 as reviewed (each app PR a merge commit of the reviewed head on the reviewed base, the trees the
  heads'): the walk at OJS `main` `5fec455272` and OPS `main` `032b7c1403` gives the issue's Expected on both.
