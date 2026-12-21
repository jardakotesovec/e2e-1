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
2026-12-21 · issues · issue reporter lt1221b · the OJS and OPS contributor page objects export different classes (`ContributorsPanel` in apps/ojs, `ContributorsScreen` in apps/ops, with other method names), so a role edit written against one failed on OPS and its neighbour trial ran twice; and the shared publish loop copied from the U16/U20 libs takes `getByRole('dialog').last()`, which on 3.5 OJS is the workflow dialog (the asking window comes first in the page) and pressing the header right after "Assign to Issue" saves opens nothing, which cost two 3.5 walks and a debug script · one ContributorsPanel API for the apps with contributor roles, and a kit `publishItem(page, app, id, issue)` for main and 3.5 that picks the window without the workflow controls and waits for the issue window to close
2026-12-21 · issues · issue reporter lt1221a · the VM's `tail` is uutils coreutils 0.10, which refuses the `tail -2` short form ("unexpected argument '-2'"), so a `… | tail -2` inside a walk chain and at its end turned two finished walks into "failed" background tasks that had to be checked by hand; and pressing Ctrl+I between parts typed into the TinyMCE "Title" moved the caret to the start, which scrambled the title and cost one walk · a line in harness.md (or patterns.md "Gotchas") that the VM's tail needs `-n N`, and a page-object helper that types a rich-text title with an italic word (type, then select the word and press Ctrl+I), as the articles-report lib does
2026-12-21 · issues · issue reporter lt1221d · `WorkflowPage.roundLink(n)` matches "Review Round n" anywhere in the menu, and on a press the menu holds it under both "Internal Review" and "External Review", so the OMP `main` walk opened the internal round when the steps needed the external one and that screen had to rest on the recorded API answer and the 3.5 walk; a `roundLink(n, {stage})` scoped to the stage entry would have saved it
2026-12-21 · issues · issue reporter lt1221c · `ContextFormWindow` (HostedJournalsPages.js) finds the "Create Journal" window by its English heading and its "Save" button by name, and `SiteLanguagesList.openTab()` presses "Site Setup" › "Languages" by their words, so a walk whose site language changes mid-way (a Serbian-only site) needed its own window helper in lib.js and an ordering that disables English last · locale-independent locators there (the create link's id and the form's footer button, the tabs' `#…-button` ids), as `JournalLanguagesTab.openTab()` already does
