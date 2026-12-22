# pkp-lib#14083: the HTML in the translations

A static read of the `.po` files the issue's 16 PRs change, run in a
checkout that has fetched each PR's head (`git fetch <remote>
pull/<n>/head:pr-<n>`); nothing is driven.

```sh
export OUT=/tmp/pkp-lib-14083; mkdir -p $OUT
python3 -I pocheck.py <repo dir> <base sha> <head sha> <label>   # writes $OUT/<label>.json, prints counts
python3 -I vsen.py <repo dir> <head sha> <label>                 # an edit that drops a link or a placeholder the English string has
python3 -I textdiff.py <label> …                                 # the visible text an edit changes
python3 -I vsen_skeleton.py <repo dir> <head sha> <label>       # each changed string's tag structure against the English one
PREV=<earlier round's OUT> python3 -I rounddiff.py <label> …     # each edit between two rounds' heads, as [[old=>new]] spans
```

`pocheck.py` parses every `.po` file at the head and, for each string
the PR changes, records the markup errors before and after (unclosed or
stray tags, spaces inside tags, broken quotes), the visible text with the
tags stripped, the `{$…}` placeholders and the `href`/`src` values. A
string the PR leaves alone is listed under `remaining` when it still
shows a markup error. `plugins.importexport.native.cliUsage` (command
line text with `<article>` as a placeholder) is a false positive.

Round 1, 2026-12-21: no changed string left malformed, no msgid
changed, one link lost (fr_CA `installer.upgradeInstructions`, said in
the PR). On OJS `main` the tip has 206 flagged strings and the head 54,
53 of them the CLI usage text.

Round 3, 2026-12-21: `rounddiff.py` against round 2's output: 69
distinct edits, each inside an `href` (a broken placeholder in a link's
target now the English string's); each repaired target checked to be one
of the English string's `href`s.

After the merge, 2026-12-22: `python3 -I leftover.py <repo dir> <ref> <label>`
reads every translated string at a ref, not only a PR's changed ones,
and lists the links whose address holds a broken placeholder, a name the
English string lacks, or stray characters. Rounds 1 to 3 had not looked
there; what it found is what the follow-up PRs (pkp-lib#14106 to #14109) fixed.

Round 4, 2026-12-22 (the follow-up PRs): `scan.py <repo dir> <ref> <label>`
looks at every string for stray backslashes, typographic quotes round an
attribute and attributes unlike the English ones, which the other scripts
do not see.

Round 6, 2026-12-22 (the third set, "placeholders printed as code"):

- `codes.py` takes each PR's changed strings apart: an edit that only
  puts the English text's `{$name}` where a broken one stood is judged by
  the script, `--read` prints the rest for a reader.
- The rounds before compared translations with English, so a wrong name
  in English itself stayed unseen. Three scripts compare with the code:
  `enfilled.js` (the English names nothing near a use of the text fills),
  `strict.js` (the calls that name their values in place, and an app's own
  copy of a pkp-lib text) and `mailvars.php` with `mailcheck.js` (every
  email text against what its mailables declare, 3.4 on). All three give
  hints: texts a page's script fills later show up too, and each row left
  was read in the code.
- `names.py` writes the fix of what they found; `round6/<app>-<line>.diff`
  is its result on the PR heads. With it in, the app printed no code in
  any of those texts (`Locale::get()` with the values the code passes, in
  en, de, da and fi; main, 3.5 and 3.4).
