// Issue report docs/issues/pkp-lib-8628-crossref-settings-browser-fills-saved-login.md:
// the report's Steps to reproduce, walked through the screens on PKP's
// default test dataset (a dataset fleet, harness.md "Dataset fleets") as the
// dataset's `dbarnes`, in a full browser that holds dbarnes's saved login for
// the install (lib.js beside this file). BROWSER=chromium (default) or
// firefox; reset before each, since the steps save the settings.
//
//   1. sign in as dbarnes, whose login the browser has saved
//   2. Settings › Website › "Plugins": tick "Crossref Manager Plugin"
//   3. Settings › Distribution › "DOIs" › "Registration"
//   4. "Registration Agency": "Crossref"; read "Username" and "Password"
//   5. type "Depositor name" and "Depositor email", press "Save"
//   6. in a browser that holds no saved login (the kit's own), sign in, open
//      the tab and read "Username"
//   7. back in the first browser: empty both boxes, "Save", open the tab
//      again, read both
// WALK=datacite, OJS alone, in both browsers: steps 1 to 4 with "DataCite
// Manager Plugin" and "DataCite"; it saves no setting but the plugin's tick.
// OMP has no registration agency plugin, so no surface; skipped.
//
// WALK=nb, the neighbour check of the fix, runs alone and in both browsers:
// the sign-in page is still filled in (all apps); an agency account typed
// over the filled one is saved, and "Username" still reads it when the tab
// is opened again (OJS, OPS); and what the ORCID boxes show, the same pair
// of boxes in another settings form (all apps; nothing saved there).
//
// Reset first:  npm run fleet-prep -- --feature issues-lc3 --dataset 6 --reset
// Run (main):   PROBE_FEATURE=issues-lc3 PROBE_AGENT=lc3 BROWSER=firefox node bin/probe.js ojs shared/playwright/checks/issues/crossref-settings-browser-fills-saved-login/walk.js
// Run (3.5):    the same with PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 in front and the feature issues-lc3-3_5
// Facts: .reports/<feature>/lc3/<mode>-<browser>[-<run>]-<app>.json
const {forEachApp, launch, signIn, screen, record, idle, outFile} = require('../../../probe');
const {browsers, boxes} = require('./lib.js');

const LOGIN = {username: 'dbarnes', password: 'dbarnesdbarnes'};
const MODE = process.env.WALK || 'steps';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet');
    if (MODE === 'datacite' && app.name !== 'ojs') {
        console.log(`[walk] ${app.name}: no DataCite plugin, no surface; skipped`);
        return;
    }
    if (MODE === 'steps' && app.name === 'omp') {
        console.log('[walk] omp: no registration agency plugin, no surface; skipped');
        return;
    }
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const {expect} = require('@playwright/test');

    const run = async (browser) => {
        const facts = {app: app.name, line: app.line || 'main', mode: MODE};
        const fact = (k, v) => {
            facts[k] = v;
            console.log(`[fact] ${app.name} ${browser} ${k}: ${JSON.stringify(v)}`);
        };
        const {context, page: first, close, version} = await browsers[browser](app, LOGIN);
        context.setDefaultTimeout(30_000);
        fact('browser', version);
        // Each screen in a tab of its own: after a sign-in with a saved login
        // Chromium stops passing mouse presses to the tab it happened in.
        let page = first;
        const tab = async () => {
            const old = page;
            page = await context.newPage();
            await old.close();
            return new DoiSettings(page, app.contextPath);
        };
        // What a box shows, in words: the saved login's own values are named,
        // never written out for the password. 3.5 can draw an agency's boxes
        // twice, so of two boxes with one name the first is read.
        const read = async (names) => {
            await page.waitForTimeout(1500); // the browser fills after the boxes appear
            return Object.fromEntries((await boxes(page, names)).reverse().map((b) => [b.name, {
                shows: b.value === '' ? 'empty' : b.type === 'password' || b.value === LOGIN.password
                    ? (b.value === LOGIN.password ? "the saved login's password" : 'another password')
                    : b.value,
                filledByBrowser: b.filledByBrowser,
                autocomplete: b.autocomplete,
            }]));
        };
        const enable = async (settings, id) => {
            await settings.gotoPlugins(id);
            if (!(await settings.pluginBox(id).isChecked())) await settings.setPluginEnabled(id, true);
        };
        const CROSSREF = ['depositorName', 'depositorEmail', 'username', 'password'];
        const fillDepositor = async (settings) => {
            await settings.field('depositorName').fill('Daniel Barnes ulc3');
            await settings.field('depositorEmail').fill('dbarnes@mailinator.com');
        };
        const save = async (settings) => {
            const answer = await settings.pressSave(settings.registration);
            await expect(settings.savedStatus(settings.registration)).toBeVisible();
            return {status: answer.status(), username: new URLSearchParams(answer.request().postData() || '').get('username')};
        };
        try {
            await page.goto(`/index.php/${app.contextPath}/en/login`);
            await idle(page);
            fact('1 sign-in page', await read(['username', 'password']));
            await signIn(page, LOGIN.username);

            if (MODE === 'datacite') {
                let settings = await tab();
                await enable(settings, 'dataciteplugin');
                settings = await tab();
                await settings.goto('Registration');
                await settings.chooseAgency('DataCite');
                await expect(settings.field('testUsername')).toBeVisible();
                fact('4 DataCite chosen', await read(['username', 'password', 'testUsername', 'testPassword']));
            } else if (app.name !== 'omp') {
                let settings = await tab();
                await enable(settings, 'crossrefplugin');
                settings = await tab();
                await settings.goto('Registration');
                await settings.chooseAgency('Crossref');
                await expect(settings.field('username')).toBeVisible();
                fact('4 Crossref chosen', await read(CROSSREF));

                if (MODE === 'steps') {
                    record(`steps-${browser}-crossref`, {main: (await screen(page)).text.main});
                    await settings.field('username').scrollIntoViewIfNeeded();
                    await page.screenshot({path: outFile(`steps-${browser}-crossref.png`)});
                    await fillDepositor(settings);
                    fact('5 save', await save(settings));
                    const other = await launch(app);
                    try {
                        await signIn(other.page, LOGIN.username);
                        const there = new DoiSettings(other.page, app.contextPath);
                        await there.goto('Registration');
                        await expect(there.field('username')).toBeVisible();
                        await other.page.waitForTimeout(1500);
                        fact('6 "Username" in a browser without the saved login', await there.field('username').inputValue());
                    } finally {
                        await other.close();
                    }
                    settings = await tab();
                    await settings.goto('Registration');
                    await expect(settings.field('username')).toBeVisible();
                    await settings.field('username').fill('');
                    await settings.field('password').fill('');
                    fact('7 save, both emptied', await save(settings));
                    settings = await tab();
                    await settings.goto('Registration');
                    await expect(settings.field('username')).toBeVisible();
                    fact('7 opened again', await read(['username', 'password']));
                } else {
                    await fillDepositor(settings);
                    await settings.field('username').fill('agencyulc3');
                    await settings.field('password').fill('agencypass1');
                    fact('nb save, an account typed in', await save(settings));
                    settings = await tab();
                    await settings.goto('Registration');
                    await expect(settings.field('username')).toBeVisible();
                    fact('nb opened again', {username: (await read(['username'])).username});
                    // left as the next browser needs it: nothing entered
                    await settings.field('username').fill('');
                    await settings.field('password').fill('');
                    await save(settings);
                }
            }
            if (MODE === 'nb') {
                await tab();
                await page.goto(`/index.php/${app.contextPath}/en/management/settings/access#orcidSettings`);
                const on = page.locator('input[name="orcidEnabled"]').first();
                await expect(on).toBeVisible();
                if (!(await on.isChecked())) await on.click();
                await expect(page.locator('input[name="orcidClientId"]')).toBeVisible();
                fact('nb ORCID boxes', await read(['orcidClientId', 'orcidClientSecret']));
            }
        } finally {
            record(`${MODE}-${browser}`, facts);
            await close();
        }
    };
    for (const browser of MODE === 'steps' ? [process.env.BROWSER || 'chromium'] : ['chromium', 'firefox']) await run(browser);
});
