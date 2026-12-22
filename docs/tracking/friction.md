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
2026-12-22 · issues · lc3 · three exploration runs: the kit's `launch()` has no browser with a password manager, and in full Chromium with a saved login mouse presses stop reaching the tab a sign-in happened in, which reads like a dead checkbox · a line in patterns.md "Probe kit": `checks/issues/crossref-settings-browser-fills-saved-login/lib.js` opens full Chromium and Firefox with a saved login; take a new tab after the sign-in
2026-12-22 · sync · verification probe sec · one extra run: subresources of a made-up host answered with `page.route()` were stopped by Chromium's Local Network Access checks before they reached the fleet, which reads like the app refusing them · a line in patterns.md "Probe kit": such a page needs `launch(app, {args: ['--disable-features=LocalNetworkAccessChecks']})`
2026-12-22 · plugin-review · drive · one access script run twice: drive-guard.js says to post to the localized URL, but a component address (`$$$call$$$`) with the language in it answers 404; it takes none · a line in the header of sandbox/drive-guard.js that component addresses go without the language, page addresses with it
2026-12-22 · U59 · test author tojsU59 · one red run: scenario 8 has the Settings Wizard show the new journal's name in Serbian, a claim docs/issues/pkp-lib-12537-wizard-forms-site-primary-language.md already disproves, but no spec carries that report (U59 has no register entry for it) · a filed issue report on a screen gets its register entry in the spec that owns the screen, or the scenario writer greps docs/issues/ for the screens it writes about
2026-12-22 · U63 · harness hU63 · one extra OJS parity run: Control+B pressed between typed words in a TinyMCE box ("Competing Interests") moved the caret and saved the words out of order ("cme Foods.Fees from A") · a line in patterns.md "Locator pitfalls": type the whole text first, then select the part (Shift+ArrowLeft) and press Control+B
2026-12-22 · issues · issue reporter lc1 · one fix trial leg on OPS walked twice: a decision helper written on `DecisionWizardPage` (OJS and OMP `DecisionWizardPages.js`) threw on OPS, whose class is `DecisionPage` in `DecisionPage.js` · a line in patterns.md "Probe kit" naming the class per app, or one shared `recordDecision` helper in the kit
