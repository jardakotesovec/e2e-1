# Regression metrics — the weekly count for the team

One row per week (Monday to Sunday, by commit date), newest first, written by
`npm run regressions -- --week <a day of the week> --write` (MAINTENANCE
"Weekly regression count"). It counts the regressions the sync filed as
issues, the reports in `docs/issues/` whose names open with a date, and the
write-ups in `docs/reports/`: the
`.md` files, not their `.patch` and script attachments or `img/`. A report
counts as a regression by its REPORT.md "Kind" (or, in the older reports,
the header paragraph opening "Regression."). Unlike the other tracking
files, rows are kept: the table is the history of the count, and a closed
regression's deleting commit says where it went (what fixed it, or the
ruling that retired it), so a report deleted from its folder can still be
traced. "All reports" is open / closed / new over every kind (defects,
intention gaps, PR-review verdicts, research notes).

| Week | Regressions open at the week's end | Regressions closed | Regressions new | All reports (open / closed / new) | Closed regressions (deleting commit, date) |
|------|------------------------------------|--------------------|-----------------|-----------------------------------|---------------------------------------------|
| 2026-12-14 – 2026-12-20 | 25 | 5 | 5 | 33 / 5 / 5 | `2026-12-15-pkp-lib-14030-ore` (3d11706aa, 2026-12-15), `2026-11-25-pkp-lib-10076` (6d54f64fb, 2026-12-15), `2026-12-17-crossref-ojs-128` (b37fe8893, 2026-12-17), `2026-09-26-webfeed-rss2-empty-feed-fails` (3f11d0716, 2026-12-18), `2026-12-18-pkp-lib-54fe299d4f` (3f1368d5c, 2026-12-18) |
| 2026-12-07 – 2026-12-13 | 25 | 4 | 0 | 33 / 4 / 0 | `2026-10-01-pkp-lib-13414` (c30e4f7d, 2026-12-07), `2026-12-01-pkp-lib-13910-ore` (1015729b, 2026-12-07), `2026-12-04-pkp-lib-13905` (de088108, 2026-12-08), `2026-09-04-omp-ops-discussion-save-missing-notification-class` (65a108ce, 2026-12-09) |
| 2026-11-30 – 2026-12-06 | 27 | 2 | 5 | 37 / 2 / 5 | `2026-12-04-pkp-lib-8920-category-page` (cdb8ee03, 2026-12-04), `2026-09-26-ojs-sitemap-lists-no-article` (15113133, 2026-12-04) |
| 2026-11-23 – 2026-11-29 | 20 | 0 | 1 | 29 / 0 / 1 | none |
| 2026-11-09 – 2026-11-15 | 19 | 0 | 0 | 28 / 1 / 3 | none |
| 2026-11-02 – 2026-11-08 | 19 | 2 | 0 | 26 / 2 / 0 | `2026-10-23-pkp-lib-13538-stable-3_5_0` (9682de4f, 2026-11-02), `2026-09-26-webfeed-terms-read-array` (e5ff799c, 2026-11-04) |
| 2026-10-26 – 2026-11-01 | 21 | 4 | 5 | 28 / 7 / 7 | `2026-10-26-omp-38bf23300c` (bc449981, 2026-10-26), `2026-10-26-pdfJsViewer-8ae9739` (bc449981, 2026-10-26), `2026-10-13-pkp-lib-13508` (336bc6d2, 2026-10-29), `2026-10-07-pkp-lib-12780` (b998b772, 2026-11-01) |
| 2026-10-19 – 2026-10-25 | 20 | 1 | 6 | 34 / 5 / 9 | `2026-10-19-pkp-lib-10268-stable-3_5_0` (bba31384, 2026-10-22) |
| 2026-10-12 – 2026-10-18 | 15 | 1 | 3 | 30 / 2 / 9 | `2026-09-22-ojs-5813` (84d3fc21, 2026-10-12) |
| 2026-10-05 – 2026-10-11 | 13 | 6 | 5 | 23 / 18 / 20 | `2026-10-01-pkp-lib-12915` (bb517dca, 2026-10-05), `2026-10-02-pkp-lib-12915` (e7c4f075, 2026-10-05), `2026-09-25-ops-oai-empty-abstract` (486c1d74, 2026-10-05), `2026-10-06-ui-library-982` (73928761, 2026-10-07), `2026-10-06-pkp-lib-13318` (91dccc51, 2026-10-07), `2026-10-01-pkp-lib-12994` (d6048c7a, 2026-10-07) |
| 2026-09-28 – 2026-10-04 | 13 | 2 | 3 | 21 / 6 / 8 | `2026-09-25-ojs-5827-stable-3_5_0` (b5029000, 2026-09-30), `2026-09-29-pkp-lib-13390` (df0f1cc1, 2026-10-01) |
| 2026-09-21 – 2026-09-27 | 12 | 3 | 13 | 19 / 5 / 18 | `2026-09-23-ui-library-853` (847407a0, 2026-09-24), `2026-09-23-ui-library-853-publish` (c270f304, 2026-09-24), `2026-09-24-pkp-lib-13263` (c020b56f, 2026-09-24) |
| 2026-09-14 – 2026-09-20 | 1 | 0 | 0 | 6 / 1 / 6 | none |
| 2026-09-07 – 2026-09-13 | 0 | 0 | 0 | 1 / 1 / 1 | none |
| 2026-08-31 – 2026-09-06 | 0 | 1 | 1 | 1 / 3 / 4 | `2026-09-01-author-getaffiliations-null-regression` (3e6a9817, 2026-09-03) |
