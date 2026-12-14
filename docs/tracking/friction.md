# Friction — what made an agent's task harder than it needed to be

What cost a screen-driving agent calls, time or retries that a better
brief, doc, kit, seed or fixture would have saved; that agent appends a row
at the end of its task. The housekeeping session folds the rows and
deletes them under MAINTENANCE "The housekeeping session".

One line per entry, appended at the end, in this shape:

`YYYY-MM-DD · U<nn>, sync or issues · <role and agent id> · <what cost you calls, time or retries> · <what would have helped>`

Facts only, the same quarantine as everywhere else (nothing
security-shaped, no credentials).

## Entries
2026-12-14 · issues · reporter ir1214d (U76 A37, the masthead's "Peer Reviewers in Previous Year") · dataset.md says the dataset's dates follow its build day but not that every completed review is dated this year, so a step needing a reviewer credited for the previous calendar year (`getExternalReviewerIdsByCompletedYear`) needs a backdating SQL found only by reading the DAO; and the main walk waited 15 min in the slot's app lock behind five runs · a line in dataset.md naming the backdating SQL for last year's reviewers (the masthead credit) beside the other date notes
2026-12-14 · U57 · claim checker ccI1 (incidentals rows I1, Rule 21b readers and cnr/lol names) · the "Install Locale" window's close is a legacy window whose button only the page objects name (by its English "Close"), and `[data-cy="sidemodal-header"]` (the Vue side windows' header) does not match it, so a drive in another interface language lost its first OPS run's close and needed a second exclusive install round · a language-independent close locator for legacy windows in `support/legacy.js` (or a note in patterns.md pitfall 4) that page objects and probes share
2026-12-14 · issues · issue reporter ir1214b (U30 A15, A16) · during the coordinator's revision round my dataset fleet 8 was re-prepared for issues-ir1214d (19 min before my next walk), so a whole exclusive-lock trial (15 min queued) ran with every reset and walk refused, and the revision had to move to fleet 5 · a fleet handed on while its reporter is still in a revision round could be refused by fleet-prep, or the brief's revision message could name the fleet the reporter now holds
2026-12-14 · U63 · claim checker ccI1 (incidentals row I1, the PubMed tool's command line) · scenarios.md lists `onlineIssn` under `POST scenarios/context` beside the `context` block's keys, and nothing says it is a top-level key, so the first run sent it inside `context` (400 "Unsupported spec key context.onlineIssn") and left half a seed behind; and the row's evidence folder (`.reports/sync/rr6208a/`) was already gone · a line in scenarios.md "### `context`" saying the per-key sections below it are top-level keys of the request, not `context` keys
2026-12-14 · U57 · test author tomp (OMP suite, S2 revision) · the brief and harness.md "Running" say how to run the `@solo` file but not that its site-wide language installs reach every agent on the same fleet (the U62 and U63 checkers held omp shared), so taking `bin/app-lock.sh exclusive omp` around the solo command was inferred from the U57 I1 kept check's header · a line in the test-author brief (or harness.md "Running") that a `@solo` test which changes the site's languages or settings runs under `bin/app-lock.sh exclusive <app>` when other agents share the fleet
