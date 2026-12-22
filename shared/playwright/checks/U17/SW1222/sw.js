// U17 claim check, chunk SW1222 (revision 2026-12-22, the drift sweep of the whole spec): what no kept script records.
// Spec: docs/specs/U17-sections.md, Rules 4c and 5 (a press), register A9, A10, OPS5 (its control, OJS's issue archive).
//
// Run (campaign fleet, OJS and OMP, one process per app; r1 then r2, about a minute each):
//   PROBE_RUN=r1 PROBE_FEATURE=U17 PROBE_AGENT=ccSW1222 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U17/SW1222/sw.js
//   (the same with omp)
// Facts: .reports/U17/ccSW1222/sw-facts-<run>-<app>.json
// OJS   GET only: publicknowledge is read. The issue archive past its last page; the site's address; A9 in two languages.
// OMP   Rules 4c, 5: a scratch press with the series "One", "Two", "Three", a published book in each, "Show Series" on
//       and the "Browse" block shown. As its manager the last row is dragged to the top ("Order", "Done") and "One" made
//       inactive; the catalog's "Series:" links and the block's "Series" links are read signed out before and after each.
//
// The rest of the sweep is these kept scripts, each with its own header (r1 and r2, PROBE_FEATURE=U17 unless said):
//   checks/U17/K1…K6, I1218/i1218.js, I09/i09.js   the runner's list of that morning
//   checks/U17/K7/k7.js                            Rule 17, A4, A5, A9, A10 (OJS, OMP, OPS); PROBE_AGENT=swK7-<run>
//   checks/issues/export-list-repeats-submissions-across-pages/walk.js reader   Rule 14d, OPS7: OPS on a dataset
//                                                  fleet; the second run finds the first one's copies and imports nothing
//   the register's walks (checks/issues/…), I03C, I1218/ds.js and I09's dataset rows on a dataset fleet
// No assertions: the script records, the reader judges.
const {forEachApp, launch, signIn, signOut, screen, record, tag} = require('../../../probe');

const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

async function press(app) {
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const t = tag('u17sw');
    const mg = `${t}mg`;
    const facts = {press: t};
    await app.api.createContext({
        tag: t, context: {name: `U17 SW press ${t}`},
        users: [{username: mg, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'}, {username: `${t}au`, roles: ['author'], givenName: 'Ada', familyName: 'Author'}],
        themeOptions: {showCatalogSeriesListing: true}, sidebar: ['browseblockplugin'],
        series: [{path: 'one', title: 'One'}, {path: 'two', title: 'Two'}, {path: 'three', title: 'Three'}],
    });
    for (const k of ['one', 'two', 'three']) {
        await app.api.createSubmission({tag: `${t}${k}`, context: t, submitter: `${t}au`, title: `SW Book ${k}`, series: k, submitted: true, published: true});
    }
    const staff = await launch(app);
    const visitor = await launch(app);
    const read = async (key) => {
        await visitor.page.goto(app.url(`/index.php/${t}/catalog`));
        const s = await screen(visitor.page);
        record(`omp-${key}-catalog`, s);
        const links = await visitor.page.locator('a[href*="/catalog/series/"]').evaluateAll((as) => as.map((a) => ({text: a.innerText.trim(), inBlock: !!a.closest('.block_browse')})));
        facts[key] = {seriesLine: links.filter((l) => !l.inBlock).map((l) => l.text), browseBlock: links.filter((l) => l.inBlock).map((l) => l.text)};
        console.log(`[sw] ${key}`, JSON.stringify(facts[key]));
    };
    try {
        const page = staff.page;
        await signIn(page, mg, {contextPath: t});
        const tab = new SectionsTab(page, t, {tab: 'Series', addLabel: 'Add Series'});
        const rows = async () => (await tab.titleCells().allInnerTexts()).map((x) => flat(x));
        await tab.goto();
        facts.tableBefore = await rows();
        await read('before');
        const all = facts.tableBefore;
        await tab.startOrdering();
        await tab.drag(all[all.length - 1], all[0]);
        await tab.done();
        await tab.reload();
        facts.tableOrdered = await rows();
        record('omp-table-ordered', await screen(page));
        await read('ordered');
        const confirm = await tab.pressInactive('One');
        record('omp-deactivate-question', await screen(page));
        await tab.confirm(confirm);
        await tab.reload();
        facts.oneInactive = await tab.inactiveBox('One').isChecked();
        await read('inactive');
    } catch (e) {
        facts.error = flat(e.stack, 800);
        console.log('[sw] error', facts.error);
    } finally {
        record('sw-facts', facts);
        await staff.close();
        await visitor.close();
    }
}

forEachApp(async (app) => {
    if (app.name === 'omp') return press(app);
    if (app.name !== 'ojs') return;
    const facts = {};
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    const visit = async (key, path) => {
        const r = await page.goto(app.url(path));
        const s = await screen(page);
        record(key, s);
        const body = /json/.test(r.headers()['content-type'] || '') ? await r.text() : null;
        facts[key] = {path, status: r.status(), body: flat(body), title: await page.title(), h1: flat(await page.locator('h1').first().innerText({timeout: 2000}).catch(() => null)), text: body ? undefined : flat(await page.locator('main, body').first().innerText().catch(() => ''), 300)};
        console.log(`[sw] ${key}`, JSON.stringify(facts[key]));
    };
    try {
        // OPS5's control: the journal's issue archive, its first page and one past the last, signed out.
        await visit('archive-1', '/index.php/publicknowledge/issue/archive');
        await visit('archive-99', '/index.php/publicknowledge/issue/archive/99');
        // A10: the site's address, as the Site Administrator, beside the other endpoints that need a journal.
        await signIn(page, 'admin');
        for (const e of ['sections', 'userGroups', 'genres', 'categories', 'contributorRoles', 'comments', 'users', 'submissions', 'issues', 'emailTemplates', 'institutions', 'dois', 'mailables', '_submissions', 'stats/publications', 'stats/users']) {
            await visit(`site-${e.replace('/', '-')}`, `/index.php/index/api/v1/${e}`);
        }
        // A9: the refusals with the interface in English, then in French (no French text exists for them).
        await visit('en-999', '/index.php/publicknowledge/api/v1/sections/999999');
        await visit('fr-page', '/index.php/publicknowledge/fr_CA/about');
        await visit('fr-999', '/index.php/publicknowledge/api/v1/sections/999999');
        await visit('fr-address-999', '/index.php/publicknowledge/fr_CA/api/v1/sections/999999');
        await visit('en-page', '/index.php/publicknowledge/en/about');
        await signOut(page);
    } catch (e) {
        facts.error = flat(e.stack, 800);
        console.log('[sw] error', facts.error);
    } finally {
        record('sw-facts', facts);
        await close();
    }
});
