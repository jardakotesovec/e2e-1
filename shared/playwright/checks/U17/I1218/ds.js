// U17 claim check, chunk I1218: does an upgrade leave a section with no "Abbreviation"? Driven on a dataset fleet
// loaded from PKP's stable-3_4_0 dataset and upgraded to the checkout (OJS, OPS main).
//
// Prepare (dataset fleet 5 of feature U17-cci1218; the reset reloads and upgrades it):
//   PKP_E2E_DATASET_BRANCH=stable-3_4_0 npm run fleet-prep -- --feature U17-cci1218 --dataset 5 --reset --apps ojs,ops --notes U17
// Run (reset again before r2: the run saves the windows):
//   PROBE_RUN=r1 PROBE_FEATURE=U17-cci1218 PROBE_AGENT=cci1218k node bin/probe.js ojs shared/playwright/checks/U17/I1218/ds.js
//   (the same with ops). Outputs: .reports/U17-cci1218/cci1218k/.
// As `rvaca` (the dataset's Journal / Preprint Server manager): the stored abbrev and title rows of every section (SQL
// read), Settings › Journal (Server) › "Sections", each section's "Edit" window recorded with its boxes and saved
// unchanged ("Save"), then the rows again; ListSets read signed out. No assertions.
const {forEachApp, launch, signIn, screen, record, idle, sql} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const {parseOai} = require('../../../pages/OaiPages.js');
    const ctxT = app.name === 'ojs' ? 'journals j on j.journal_id=s.journal_id' : 'servers j on j.server_id=s.server_id';
    const rows = () => sql(app, `select s.section_id, string_agg(ss.setting_name||'['||ss.locale||']='||coalesce(ss.setting_value,''), ' | ' order by ss.setting_name, ss.locale)
        from sections s join ${ctxT} join section_settings ss on ss.section_id=s.section_id
        where j.path='publicknowledge' and ss.setting_name in ('abbrev','title') group by s.section_id order by s.section_id`).split('\n').filter(Boolean);
    const F = {app: app.name, dataset: app.dataset, version: sql(app, `select major||'.'||minor||'.'||revision||'.'||build from versions where current=1 and product_type='core'`), before: rows(),
        primary: sql(app, `select primary_locale from ${app.name === 'ojs' ? 'journals' : 'servers'} where path='publicknowledge'`), windows: []};
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    let sent = 0;
    page.on('request', (r) => { if (r.method() === 'POST' && /section-grid\/update-section/.test(r.url())) sent += 1; });
    try {
        await signIn(page, 'rvaca', {contextPath: 'publicknowledge'});
        const tab = new SectionsTab(page, 'publicknowledge', {locale: 'en'});
        await tab.goto();
        record('ds-tab', await screen(page));
        const titles = (await tab.titleCells().allInnerTexts()).map((x) => flat(x));
        F.titles = titles;
        for (const t of titles) {
            await tab.goto();
            const win = await tab.openEdit(t);
            const boxes = {};
            for (const n of ['title[en]', 'title[fr_CA]', 'abbrev[en]', 'abbrev[fr_CA]']) boxes[n] = await win.box(n).inputValue().catch(() => '<no box>');
            record(`ds-window-${t.replace(/[^a-z0-9]+/gi, '-')}`, await screen(page));
            sent = 0;
            await win.saveButton().click();
            await sleep(2500);
            await idle(page).catch(() => {});
            const s = await screen(page);
            record(`ds-save-${t.replace(/[^a-z0-9]+/gi, '-')}`, s);
            const open = await win.form().isVisible().catch(() => false);
            F.windows.push({title: t, boxes, pressed: 'Save', sent, open, errors: (await win.visibleErrors().allInnerTexts().catch(() => [])).map((x) => flat(x)), notices: s.notices});
            if (open) await win.cancel().catch(() => {});
        }
        F.after = rows();
        const r = await page.context().request.get(app.url('/index.php/publicknowledge/oai?verb=ListSets'));
        const p = parseOai(await r.text());
        F.listSets = {status: r.status(), sets: (p.sets || []).map((x) => `${x.spec} = ${x.name}`)};
    } catch (e) {
        F.error = flat(e.message);
        try { record('ds-error', await screen(page)); } catch (x) { /* none */ }
    } finally {
        record('ds-facts', F);
        console.log('[ds]', JSON.stringify(F, null, 1).slice(0, 4000));
        await close();
    }
});
