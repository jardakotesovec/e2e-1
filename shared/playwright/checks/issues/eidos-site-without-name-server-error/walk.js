// Issue report docs/issues/U76-A47-eidos-site-without-name-server-error.md (U76 A47): with Eidos as
// the site's theme and no "Site Name" saved yet (a new install's state, and the default dataset's),
// the site's home page and search page answer a server error. Takes the report's Steps through the
// screens on PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"). OJS only
// (Eidos ships with OJS alone).
//   steps 1–4   as `admin`: Hosted Journals › "Create Journal" (u76ir1214e, enabled); Site Settings ›
//               Plugins › "Theme Plugins" › tick "Eidos"; Appearance › "Theme" › "Eidos", "Save"
//   steps 5–7   the site's home page, its search page, its login page
//   control     Site Setup › Settings › "Site Name" saved; the home and search pages again
//   `neighbour` as the script's argument, on a fresh reset (the fix's reach; read with the fix in
//   and out): steps 1–4, the site named first; the site's home, search and login pages show the
//   site's name; `publicknowledge` put on Eidos by `admin` shows its own name on its home page.
// A line without Eidos (3.5 and older) records the "Theme Plugins" rows and stops.
//
// Reset first:  npm run fleet-prep -- --feature issues-ir1214e --dataset 3 --reset
// Run (main):   PROBE_FEATURE=issues-ir1214e PROBE_AGENT=ir1214e node bin/probe.js ojs shared/playwright/checks/issues/eidos-site-without-name-server-error/walk.js [neighbour]
// Facts: .reports/<feature>/<agent>/a47-facts[-<run>]-ojs.json (a47-nb-facts for the neighbour)
const {forEachApp, launch, signIn, screen, shot, record} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv[2] === 'neighbour';
const TAG = 'u76ir1214e';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    if (app.name !== 'ojs') {
        console.log(`[a47] ${app.name}: no Eidos theme; skipped`);
        return;
    }
    const name = NEIGHBOUR ? 'a47-nb-facts' : 'a47-facts';
    const fact = (k, v) => { record(name, {[k]: v}, {merge: true}); console.log('[a47]', k, JSON.stringify(v).slice(0, 2500)); };
    const snap = async (page, key) => {
        record(`${name}-${key}`, await screen(page).catch((e) => ({url: page.url(), screenError: L.flat(e.message, 300)})));
        await shot(page, `${name}-${key}`).catch(() => {});
    };
    const step = async (key, fn) => {
        try {
            const v = await fn();
            fact(key, v);
            return v;
        } catch (e) {
            fact(key, {error: L.flat(e.message, 600)});
            return null;
        }
    };

    const {page, close} = await launch(app);
    const visitor = await launch(app);
    try {
        // 1. admin
        await step('1-sign-in', async () => { await signIn(page, 'admin'); return {url: L.rel(page.url())}; });
        // 2. a second journal, enabled
        await step('2-create-journal', async () => ({
            saveStatus: await L.createContext(page, app, {name: `${TAG} Journal`, initials: 'U76', path: TAG, email: `${TAG}@mailinator.com`}),
            url: L.rel(page.url()),
        }));
        // the site's "Site Name" as the steps start (read once the site's tabs are all there)
        await step('2a-site-name-before', () => L.siteName(page, app));
        if (NEIGHBOUR) await step('nb-site-name-saved', () => L.siteName(page, app, `${TAG} Site`));
        // 3. Site Settings › Plugins › tick Eidos
        const tick = await step('3-tick-eidos', () => L.tickSiteEidos(page, app));
        await snap(page, '3-site-plugins');
        if (!tick || !tick.listed) {
            fact('stop', 'no "Eidos" among the site\'s theme plugins on this line');
            return;
        }
        // 4. Appearance › Theme › Eidos, Save
        await step('4-site-theme-eidos', () => L.setSiteTheme(page, app, 'Eidos'));
        await snap(page, '4-site-theme');

        // 5–7, as a visitor
        const vp = visitor.page;
        await step('5-site-home', () => L.visit(vp, app, '/index.php/index'));
        await snap(vp, '5-site-home');
        await step('6-site-search', () => L.visit(vp, app, '/index.php/index/search/search?query=education'));
        await snap(vp, '6-site-search');
        await step('7-site-login', () => L.visit(vp, app, '/index.php/index/login'));
        await snap(vp, '7-site-login');

        if (NEIGHBOUR) {
            // publicknowledge on Eidos (admin is its Journal manager): Settings › Website › Plugins ›
            // tick "Eidos"; Appearance › "Theme" › "Eidos", "Save"; its home page shows its own name
            await step('nb-journal-tick-eidos', () => L.tickJournalEidos(page, app));
            await step('nb-journal-theme-eidos', () => L.setJournalTheme(page, app, 'Eidos'));
            await step('nb-journal-home', () => L.visit(vp, app, `/index.php/${app.contextPath}`));
            await snap(vp, 'nb-journal-home');
            return;
        }

        // control: a site name saved, the two pages again
        await step('8-site-name-saved', () => L.siteName(page, app, `${TAG} Site`));
        await step('9-site-home-named', () => L.visit(vp, app, '/index.php/index'));
        await snap(vp, '9-site-home-named');
        await step('9-site-search-named', () => L.visit(vp, app, '/index.php/index/search/search?query=education'));
        await snap(vp, '9-site-search-named');
    } finally {
        await visitor.close();
        await close();
    }
});
