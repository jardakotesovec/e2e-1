// Issue report docs/issues/pkp-lib-14074-create-journal-script-locale-primary-refused.md
// (pkp/pkp-lib#14074): the report's Steps to reproduce, walked through the screens on PKP's
// default test dataset (a dataset fleet, harness.md "Dataset fleets"). The kit builds nothing.
//   steps (default)  1–5: as `admin`, Serbian (Latin) installed; Create Journal with English
//                    and Serbian (Latin) under "Languages", Serbian (Latin) "Primary locale",
//                    "Save"; the control: the way round (English primary, then Setup › Languages).
//                    6–8: Serbian (Latin) made the site's only language; Create Journal.
//   nb               the fix's neighbour, alone: on the two-language site with Serbian (Latin)
//                    installed, "Languages" English only, "Primary locale" French (Canada),
//                    "Save"; then "Primary locale" Serbian (Latin), "Save". Nothing is created.
//
// Reset first:  npm run fleet-prep -- --feature issues-lt1221c --dataset 3 --reset
// Run (main):   PROBE_FEATURE=issues-lt1221c PROBE_AGENT=lt1221c node bin/probe.js all shared/playwright/checks/issues/create-journal-script-locale-primary-refused/walk.js [nb]
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-lt1221c-3_5 --dataset 3 --reset
//               PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-lt1221c-3_5 PROBE_AGENT=lt1221c node bin/probe.js all shared/playwright/checks/issues/create-journal-script-locale-primary-refused/walk.js
// Facts: .reports/<feature>/lt1221c/facts[-<run>]-<app>.json
const {forEachApp, launch, signIn, screen, shot, record, idle, sql} = require('../../../probe');
const L = require('./lib');

const MODE = process.argv[2] === 'nb' ? 'nb' : 'steps';
const SR = 'sr_Latn';

forEachApp(async (app) => {
    const {SiteLanguagesList, JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
    const fact = (k, v) => {
        record(MODE === 'nb' ? 'nb-facts' : 'facts', {[k]: v}, {merge: true});
        console.log(`[${MODE}]`, app.name, k, JSON.stringify(v).slice(0, 1200));
    };
    const snap = async (page, name) => {
        record(name, await screen(page));
        await shot(page, name).catch(() => {});
    };
    const hosted = async (page) => {
        await page.goto(app.url('/index.php/index/admin/contexts'));
        await page.locator('#contextGridContainer tbody tr.gridRow').first().waitFor({timeout: L.T});
        await idle(page);
    };
    const {page} = await launch(app);
    const site = new SiteLanguagesList(page);

    // 1. Sign in as admin.
    await signIn(page, 'admin');

    // 2. Site Settings › Site Setup › Languages › "Install Locale": Serbian (Latin), "Save".
    await site.goto();
    if (!(await site.row(SR).count())) {
        fact('step2-install', await L.installLocale(page, [SR]));
    } else {
        fact('step2-install', {already: true});
    }

    if (MODE === 'nb') {
        await hosted(page);
        const win = await L.openCreate(page);
        await L.fillBasics(win, 'en', {name: 'lt1221c Neighbour', initials: 'LT1221CN', path: 'lt1221cn'});
        for (const c of ['fr_CA', SR]) await win.setBox(win.languageBox(c), false);
        await win.setBox(win.languageBox('en'), true);
        await win.setBox(win.primaryChoice('fr_CA'), true);
        fact('nb-french-primary-not-ticked', await win.save());
        await win.setBox(win.primaryChoice(SR), true);
        fact('nb-serbian-primary-not-ticked', await win.save());
        await snap(page, 'nb-window');
        return;
    }

    // 3. Hosted Journals › "Create Journal".
    await hosted(page);
    let win = await L.openCreate(page);
    fact('step3-window', {
        heading: await win.heading(),
        languages: await win.optionLabels(win.languageBoxes),
        primary: await win.optionLabels(win.primaryChoices),
    });

    // 4. The boxes; "Languages" English and Serbian (Latin); "Primary locale" Serbian (Latin).
    await L.fillBasics(win, 'en', {name: `lt1221c ${L.WORDS[app.name].noun}`, initials: 'LT1221C', path: 'lt1221c'});
    await win.setBox(win.languageBox('en'), true);
    await win.setBox(win.languageBox(SR), true);
    await win.setBox(win.primaryChoice(SR), true);

    // 5. "Save".
    const step5 = await win.save();
    fact('step5-save', step5);
    await snap(page, 'step5');

    if (step5.status >= 400) {
        // Control: same window, "Primary locale" English, "Save".
        await win.setBox(win.primaryChoice('en'), true);
        const step6 = await win.save();
        fact('step6-save-english-primary', step6);
        // Control: the new journal's Settings › Website › Setup › Languages: "Primary Locale" on Serbian (Latin).
        if (step6.status === 200) {
            const tab = new JournalLanguagesTab(page, 'lt1221c', {locale: 'en'});
            await tab.goto();
            const r = await tab.pressWebsite(SR, 'contextPrimary');
            const notices = (await screen(page)).notices;
            await page.reload();
            await tab.openTab();
            fact('step7-setup-primary', {
                status: r.response && r.response.status(),
                alerts: r.alerts,
                notices,
                checkedAfterReload: await tab.website.cell(SR, 'contextPrimary').isChecked(),
                stored: (await sql(app, `select primary_locale from ${app.contextTables.table} where path='lt1221c'`)) || null,
            });
            await snap(page, 'step7');
        }
    }

    // 6. Site Settings › Languages: Serbian (Latin) primary, French (Canada) and English not enabled.
    await site.goto();
    fact('step8-primary', await L.makeSitePrimary(site, SR));
    fact('step8-disable-fr', await L.setEnabled(site, 'fr_CA', false));
    fact('step8-disable-en', await L.setEnabled(site, 'en', false, {reload: false}));

    // 7. Hosted Journals › "Create Journal" (now in Serbian).
    await hosted(page);
    win = await L.openCreate(page);
    fact('step9-window', {
        url: page.url().replace(app.baseURL, ''),
        heading: await win.heading(),
        languageFields: await win.languageBoxes.count(),
        primaryFields: await win.primaryChoices.count(),
    });

    // 8. The boxes in Serbian, "Save".
    await L.fillBasics(win, SR, {name: `lt1221c B`, initials: 'LT1221CB', path: 'lt1221cb'});
    fact('step10-save', await win.save());
    await snap(page, 'step10');
});
