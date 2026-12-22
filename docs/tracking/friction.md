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
2026-12-21 · sync · regression reader rr13995a · two reruns of a seeding walk: `createSubmission({issue: {volume, number, year}})` on a scratch journal 400s unless `createContext` was given a matching `issues: [{…, published: true}]`, and `ProfilePage.js` exports `{ProfilePage}` (a named export) while the Probe kit section shows no page-object require · a line in patterns.md "Probe kit" (or the scenarios doc beside `issue`) naming both: the context needs its `issues[]`, page objects are named exports
2026-12-21 · plugin-review · plugin drive · the drive brief lists `snapshot`, `diff`, `logs`, `show`, `egress` and `php` as the drive's commands, while the read's checks ask for row counts of the plugin's tables; `sql` (read-only, as the app's role) was the only practical way, `php -r` with `lib/pkp/includes/bootstrap.php` dies on `INDEX_FILE_LOCATION`, and four screenshots needed retakes because `[role=dialog]` on the website settings page matches the whole page, not the modal · in the drive brief, name `sql` (reads only) among the drive's commands, and in harness.md "The plugin sandbox" give the confirmation modal's own selector for a crop
2026-12-21 · issues · issue reporter rtl1221 · one timed-out run of six 30 s waits: "How to Cite" is not on the dataset's article pages, since the default dataset has the "Citation Style Language" plugin off, which dataset.md does not say · a line in dataset.md: the generic plugins the dataset has on (JATS Template, Google Scholar, Dublin Core…) and that Citation Style Language is off
2026-12-21 · issues · issue reporter rtl1221 · one walk rerun on two versions and one mode rerun: a multilingual upload field ("Cover Image") has a hidden copy per form language, so `.last()` put the file in the French one, and `WebsiteSettings.open('advanced')` in `AppearancePages.js` waits for the default theme's typography option, so it times out while Eidos is chosen · in patterns.md, name the field by its id (`#issueEntry-coverImage-control-en`); let `WebsiteSettings` open "Advanced" without waiting on the "Theme" tab's default-theme options
2026-12-22 · issues · issue reporter lr1222a · about ten calls and one restarted trial: no shared helper stands in for a DOI agency on a deposit (DataCite's or Crossref's answers, the published schemas, a CA the server trusts), so it was built from `checks/sync/pkp-lib-13508/crossref-stub.js`; its port is one per slot, so a `main` and a 3.5 trial at once collide unless `STUB_PORT` is set · name `checks/issues/doi-deposit-sends-invalid-xml/lib.js` in patterns.md "Probe kit" as the one to copy, and derive its default port from the line as well as the slot
2026-12-22 · issues · issue reporter lr1222c · about four calls reading other reports' `lib.js` files: the default dataset has no assistant who reaches the review stage, so every Funding coordinator walk first gives `svogt` the role in the admin's "Settings wizard" and assigns them, and those helpers (`giveRoleAsAdmin`, `assignAs`) live only in issue folders that go with their reports · a line in dataset.md saying so and naming the steps, and the two helpers in `UsersManagementPages.js` and `StageParticipantsPages.js`
2026-12-22 · issues · issue reporter lr1222d · two trial reruns: harness.md's unit-test command ("Trying a fix") found no phpunit in the OJS and OPS checkouts (OMP's has it), and a test of code that calls `__()` dies on the absent `config.inc.php`, as one that reads `Config` does · in harness.md, say which checkout has phpunit, and that a subclass of the test outside the checkout whose `setUp()` calls `Config::setConfigFileName(getenv('PKP_CONFIG_FILE'))` after the parent's runs it
