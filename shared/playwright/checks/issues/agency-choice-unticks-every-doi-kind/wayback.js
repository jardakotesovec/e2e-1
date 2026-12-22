// Issue report docs/issues/U45-A19-agency-choice-unticks-every-doi-kind.md (U45 A19):
// which orders of ticking reach the fault, and which ways back on screen repair it. As the
// dataset's `dbarnes`, on a dataset fleet freshly reset before EACH case (a case may leave
// a state no screen repairs). CASE names one of the lists below for the app:
//   steps     the report's Steps, then (step 7's Setup reloaded) "Save" with only the prefix
//             changed; "None" and the agency again; DataCite and the agency again (OJS), and
//             the dropped kind ticked again and saved where it is offered
//   later     two saves with a reload between: galleys first, "Issues" added later; then the same ways back
//   ordinary  every box ticked top to bottom in one go; then the same ways back
//   noreload  the Steps, but Setup is read and saved without reloading after the agency's "Save"
//   first     OJS: "Articles" unticked, galleys, "Articles" again; damage only
//   repair    no reset: on the state walk.js left and with fix.diff applied, what the code fix alone
//             leaves broken, then "None" and Crossref again
//   datacite  OJS main: DataCite chosen with "Peer Review" ticked before "Issues"; damage only
// Run: PROBE_FEATURE=<feature> PROBE_AGENT=<agent> PROBE_RUN=<case> CASE=<case> node bin/probe.js <ojs|ops> <this file>
// Facts: .reports/<feature>/<agent>/wayback-facts-<run>-<app>.json
const {forEachApp, launch, signIn, screen, shot, record, idle, sql, serverLog} = require('../../../probe');

const T = 20_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CASE = process.env.CASE || 'steps';
const G = 'Article galleys, such as a published PDF';
const PG = 'Preprint galleys, such as a published PDF';

// Each case: a list of saves, each a list of boxes pressed in order.
const boxesFor = (app) => {
    if (CASE === 'repair') return [];
    const is35 = app.line === 'stable-3_5_0';
    if (app.name === 'ops') {
        return {steps: [['Preprints', PG, 'Preprints']], noreload: [['Preprints', PG, 'Preprints']], ordinary: [[PG]]}[CASE];
    }
    return {
        steps: [[G, is35 ? 'Issues' : 'Peer Review']],
        noreload: [[G, is35 ? 'Issues' : 'Peer Review']],
        later: [[G], ['Issues']],
        ordinary: [is35 ? ['Issues', G] : ['Issues', G, 'Peer Review']],
        first: [['Articles', G, 'Articles']],
        datacite: [['Peer Review', 'Issues']],
    }[CASE];
};

forEachApp(async (app) => {
    const saves = boxesFor(app);
    if (!saves) return;
    if (!app.dataset) throw new Error('wayback.js runs on a dataset fleet');
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const {expect} = require('@playwright/test');
    const {table, id, settings: settingsTable} = app.contextTables;
    const cid = sql(app, `select ${id} from ${table} where path='${app.contextPath}'`);
    const get = (n) => sql(app, `select setting_value from ${settingsTable} where ${id}=${cid} and setting_name='${n}'`);
    const stored = () => get('enabledDoiTypes');
    const facts = {app: app.name, line: app.line || 'main', case: CASE};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${CASE} ${k}: ${JSON.stringify(v).slice(0, 900)}`);
    };
    const slog = serverLog(app);
    const from = slog.mark();
    const {page, close} = await launch(app);
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().split('\n')[0].slice(0, 200)));
    page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 200)}`));
    const s = new DoiSettings(page, app.contextPath);
    const ticked = async () => (await s.kinds()).map((k) => `${k.checked ? '[x]' : '[ ]'} ${k.label}`);

    const doisPage = async () => {
        errors.length = 0;
        await page.goto('about:blank');
        await page.goto(`/index.php/${app.contextPath}/dois`);
        await expect(page.locator('h1.app__pageHeading')).toBeVisible({timeout: T});
        await idle(page);
        await sleep(1500);
        return {items: await page.locator('main .listPanel__item--doi').count(), errors: [...errors]};
    };
    // "Save" on Setup as it stands: what was posted for the kinds, the answer, what is stored
    const saveSetup = async () => {
        let posted = null;
        const watch = (r) => {
            if (/\/api\/v1\/contexts\/\d+$/.test(r.url()) && r.method() !== 'GET') posted = decodeURIComponent(r.postData() || '').split('&').filter((p) => /enabledDoiTypes|doiPrefix/.test(p));
        };
        page.on('request', watch);
        const r = await s.pressSave(s.setup);
        await sleep(1500);
        page.off('request', watch);
        return {status: r.status(), posted, saved: await s.savedStatus(s.setup).count(), prefix: get('doiPrefix'), stored: stored()};
    };
    // Registration: choose, "Save"; Setup read before and after a reload; the DOIs page
    const choose = async (agency, {reload = true} = {}) => {
        await s.goto('Registration');
        errors.length = 0;
        await s.chooseAgency(agency);
        if (agency === 'Crossref') {
            await expect(s.field('depositorName')).toBeVisible({timeout: T});
            await s.field('depositorName').fill('Public Knowledge Project');
            await s.field('depositorEmail').fill('dbarnes@mailinator.com');
        }
        const r = await s.pressSave(s.registration);
        await sleep(1500);
        const out = {status: r.status(), saved: await s.savedStatus(s.registration).count(), agency: get('registrationAgency'), stored: stored(), errors: [...errors]};
        await s.openSideTab('Setup');
        out.boxesNoReload = await ticked();
        if (!reload) return out;
        await s.goto('Setup');
        await idle(page);
        out.boxes = await ticked();
        record(`wayback-${agency}`, await screen(page));
        out.dois = await doisPage();
        return out;
    };

    try {
        await signIn(page, 'dbarnes');
        if (CASE === 'repair') {
            await s.goto('Setup');
            await idle(page);
            fact('1 with the fix, nothing saved yet', {stored: stored(), boxes: await ticked(), dois: await doisPage()});
            fact('2 None', await choose('None'));
            fact('2 Crossref again', await choose('Crossref'));
            return;
        }
        await s.gotoPlugins('crossrefplugin');
        await s.setPluginEnabled('crossrefplugin', true);
        fact('0 stored', stored());
        for (const boxes of saves) {
            await s.goto('Setup');
            for (const label of boxes) await s.kindBox(label).click();
            await s.prefixBox().fill('10.1234');
            fact(`1 save ${boxes.join(' + ')}`, await saveSetup());
        }
        if (CASE === 'datacite') {
            await s.gotoPlugins('dataciteplugin');
            await s.setPluginEnabled('dataciteplugin', true);
            fact('2 DataCite', await choose('DataCite'));
            await shot(page, 'datacite-dois').catch(() => {});
            return;
        }
        if (CASE === 'noreload') {
            fact('2 Crossref, no reload', await choose('Crossref', {reload: false}));
            await shot(page, 'noreload-setup').catch(() => {});
            fact('3 Setup "Save" without a reload', await saveSetup());
            await s.goto('Setup');
            fact('3 boxes after a reload', await ticked());
            fact('3 DOIs page', await doisPage());
            return;
        }
        fact('2 Crossref', await choose('Crossref'));
        if (CASE === 'first') return;
        // the way back: a Setup "Save" that touches no box
        await s.goto('Setup');
        await s.prefixBox().fill('10.5678');
        fact('3 Setup "Save", only the prefix changed', await saveSetup());
        await s.goto('Setup');
        fact('3 boxes after a reload', await ticked());
        // "None", then the agency again
        fact('4 None', await choose('None'));
        fact('4 Crossref again', await choose('Crossref'));
        if (app.name !== 'ojs') return;
        await s.gotoPlugins('dataciteplugin');
        await s.setPluginEnabled('dataciteplugin', true);
        fact('5 DataCite', await choose('DataCite'));
        fact('5 Crossref again', await choose('Crossref'));
        await s.goto('Setup');
        const box = s.kindBox('Peer Review');
        if ((await box.count()) && !(await box.isChecked())) {
            await box.click();
            fact('6 "Peer Review" ticked', await ticked());
            fact('6 save', await saveSetup());
            await s.goto('Setup');
            fact('6 boxes after a reload', await ticked());
            fact('6 DOIs page', await doisPage());
        }
    } finally {
        fact('server log', slog.since(from).filter((l) => /Error|failed to handle|Warning/.test(l)).map((l) => l.slice(0, 220)).slice(0, 8));
        record('wayback-facts', facts);
        await close();
    }
});
