# TinyMCE 8 output harness (3.3 / 3.4 feasibility, 2026-12-18)

Runs stored rich-text values and user actions through each field's
TinyMCE configuration, on the old editor and on 8.12.0, in headless
Chromium. No app or database is involved, and the test lock is not
taken. The results and the commands are in
`docs/reports/dep-update/2026-12-18-tinymce-8-stable-3_3-3_4-feasibility.md`.

- `configs.js`: the configurations, copied from each line's code.
- `corpus-crafted.js`, `extract.py`: the corpus (written cases plus the
  datasets' distinct HTML shapes).
- `run.js` and `compare.js`: load and save every value, then compare.
- `edits.js` and `run-lib.js`: typing and pasting.
- `leak.js`: 3.5's shared-options pattern and the license key.
- `make-wordfilter.py`: wraps 5.10.9's Word filter as a paste hook.
