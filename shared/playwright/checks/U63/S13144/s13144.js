// U63 claim check, chunk S13144 (upstream sync of pkp/pkp-lib#13144, merged 2026-12-16 as ojs 2fa13d285b, pkp/ojs#6229,
// and ops f25ed30cfb, pkp/ops#1576): the Native XML import refuses the whole file when an article/preprint names a
// section the journal/server lacks or none; the OJS issue import refuses a new section without a title or an
// abbreviation; the export of a submission whose section has no abbreviation warns and writes section_ref="".
// Spec docs/specs/U63-import-export.md (render of 2026-12-16): Rules 10, 10a, 11, 12, 12a (198–256), 16, 16a
// (304–320), 18 (326–332), 20 (340–349), 20b (360–387), scenario 4 (998–1101), Coverage A9 lines, register A9;
// notes f, td18, f-a9, h, i, y, z, sc.
//
// One process per app and run, under the slot's lock, two runs each (PROBE_RUN=r1, r2):
//   PROBE_FEATURE=U63 PROBE_AGENT=ccS13144 PROBE_RUN=r1 PROBE_NOTES_FEATURE=U63 \
//     bin/app-lock.sh shared <ojs|ops|omp> -- node bin/probe.js <ojs|ops|omp> shared/playwright/checks/U63/S13144/s13144.js
// Phases (PHASES=seed,s4,own,sections,issues,exports,published,extra,fixabbrev,cli,omp; default all in order; OMP runs seed, own,
// exports, cli and omp only: it is the control of Rule 12a's series line and Rule 11). State: outFile('s14-state.json')
// (per run and app; delete it for a fresh seed); facts: outFile('s14.json') through record('s14', …, {merge}).
// The 3.5 file of Rule 11: F35_DIR, a folder holding a26-file-export-f35-out-<app>.xml (default
// .reports/issues-h21f/h21f/, the 2026-10-21 A26 walk's stable-3_5_0 exports); without it the step records "no 3.5 file".
// The PR review's kept checks beside it: shared/playwright/checks/sync/ojs-6229/{ojs,ops-native,issue-import}.js
// (each header says how it runs; no other env part needed).
//
// Per app, scratch tag u63s14…, contexts (manager {t}m; Ada Lovelace {t}al, the submitter, no Country):
//   A  the source. OJS/OPS sections ART "Articles" / PRE "Preprints" (each app's default, as B has it), NAB ("Nabbed Notes", its abbreviation rows deleted
//      after the seed: the state an upgrade or an older import leaves; the section form requires one), "0" ("Zero
//      Notes"). Okapi field notes (submitted, one file; the three statements), Puffin colony notes (Ada with an ORCID
//      iD, the organization Puffin Trust (Canada, no email) and an Anonymous contributor added as the manager through
//      the contributors API, the request "Add Contributor" sends), Heron (published; OJS in Vol. 7 No. 1 (2026)),
//      Nab (published in NAB), Zero (published in "0"), Axolotl (OJS/OMP: a file in a review round; OPS: a galley file
//      copied to the discussion file stage in the database, the state a file attached to a discussion leaves).
//      OJS issues: Vol. 7 No. 1 (2026) published (Heron, Nab, Zero), Vol. 8 No. 1 (2026) published (Ibex in ART),
//      Vol. 9 No. 1 (2026) unpublished. OMP: series "birds", Kestrel in it.
//   B  the import target of scenario 4 and the section matrix (OJS/OPS); E {OJS} the issue imports' target;
//   D  the command line's target; O {OMP} a press with the four ONIX details and a book with a format.
// No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, record, screen, shot, idle, tag, outFile, sql, serverLog, note, loc, cli} =
    require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const ALL = ['seed', 's4', 'own', 'sections', 'issues', 'exports', 'published', 'extra', 'fixabbrev', 'cli', 'omp'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const log = (...a) => console.log('[s14]', new Date().toISOString().slice(11, 19), ...a);
const ORCID = 'https://orcid.org/0000-0002-1825-0097';
const STATEMENT = '<p>Okapi <strong>notes</strong> <em>in the field</em>, see <a href="https://pkp.sfu.ca">PKP</a> &amp; more</p>';
const STATEMENTS = [
    ['Title & Abstract', 'titleAbstract-plainLanguageSummary-control-en'],
    ['Data', 'dataAvailability-dataAvailability-control-en'],
    ['Funding', 'fundingStatement-fundingStatement-control-en'],
];

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const {putPublication, addContributor, nativeWithIssue, nativeWithUnknownElement, nativeWithContributorsEdited, nativeWithSeries, authorsInFile} =
        require('../../../pages/ImportExportPages.js');
    const statePath = outFile('s14-state.json');
    const S = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('s14', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const {page, close} = await launch(app);
    page.setDefaultTimeout(20_000);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300)}); (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
    const srv = serverLog(app);
    const snap = async (name, extra = {}) => {
        const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message, 300)}));
        record(`s14-${name}`, {...s, ...extra});
        await shot(page, `s14-${name}`).catch(() => {});
        return s;
    };
    const step = async (o, name, fn) => {
        try { o[name] = await fn(); } catch (e) { o[name] = {error: flat(e.message, 500)}; log(`[${app.name}] ${name} ERROR ${flat(e.message, 300)}`); await snap(`error-${name}`).catch(() => {}); }
        return o[name];
    };
    const go = async (u) => { let r = null; try { r = await page.goto(app.url(u)); } catch (e) { r = null; } await idle(page).catch(() => {}); return r ? r.status() : 'no response'; };
    const cu = (ctx, p) => `/index.php/${ctx}${p}`;
    const as = async (user, ctx) => { await signIn(page, user, {contextPath: ctx}); await idle(page).catch(() => {}); };
    const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';
    const L = isOJS ? {exportTab: 'Export Articles', exportBtn: 'Export Articles', results: 'Import Results', entity: 'article', firstStage: 'Submission', defSection: 'Articles', sec0: 'ART'}
        : isOMP ? {exportTab: 'Export', exportBtn: 'Export Submissions', results: 'Results', entity: 'monograph', firstStage: 'Submission'}
            : {exportTab: 'Export Preprints', exportBtn: 'Export Preprints', results: 'Import Results', entity: 'preprint', firstStage: 'Production', defSection: 'Preprints', sec0: 'PRE'};
    const ctxId = (p) => Number(sql(app, `select ${app.contextTables.id} from ${app.contextTables.table} where path = '${p}'`));
    const subRows = (p) => sql(app, `select s.submission_id, s.stage_id, s.status, coalesce(s.current_publication_id::text,'<null>'), (select count(*) from publications x where x.submission_id = s.submission_id) from submissions s where s.context_id = ${ctxId(p)} order by 1`).split('\n').filter(Boolean);
    const subCount = (p) => subRows(p).length;
    const tabsNow = async () => page.locator('#importExportTabs [role="tab"]').evaluateAll((ts) => ts.map((x) => ({text: x.innerText.replace(/\s+/g, ' ').trim(), selected: x.getAttribute('aria-selected') === 'true'}))).catch(() => []);
    const tabList = async () => (await tabsNow()).map((x) => `${x.text}${x.selected ? '*' : ''}`);
    const panel = () => page.locator('#importExportTabs [role="tabpanel"]:visible').first();
    const panelText = async () => flat(await panel().innerText().catch(() => null), 4000);
    const panelLines = async () => (await panel().getByRole('listitem').allInnerTexts().catch(() => [])).map((x) => flat(x, 600));
    const openNative = async (ctx) => {
        const st = await go(cu(ctx, NATIVE));
        await page.locator('#importExportTabs').waitFor({timeout: 20_000}).catch(() => {});
        return {status: st, tabs: await tabList()};
    };
    const upload = async (file) => {
        const o = {file: path.basename(file)};
        const r0 = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000}).catch(() => null);
        await page.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
        const r = await r0;
        o.uploadStatus = r ? r.status() : 'no request';
        await idle(page).catch(() => {}); await sleep(400);
        o.box = flat(await page.locator('#importXmlForm').innerText().catch(() => null), 300);
        o.changeFile = await page.locator('#importXmlForm').getByRole('button', {name: 'Change File', exact: true}).count();
        return o;
    };
    const pressImport = async () => {
        const o = {};
        const before = await tabsNow();
        const resps = [];
        const onResp = (r) => { if (/NativeImportExportPlugin\/(importBounce|import)/.test(r.url())) resps.push({url: rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').slice(0, 160), status: r.status()}); };
        page.on('response', onResp);
        await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
        for (let i = 0; i < 120; i++) {
            await sleep(500);
            if ((await tabsNow()).length > before.length) {
                const txt = await panelText();
                if (txt && /completed|failed|Nothing was imported/i.test(txt)) break;
                if (i > 50) break;
            }
            if (i === 16 && (await tabsNow()).length === before.length) break;
        }
        await idle(page).catch(() => {}); await sleep(600);
        page.off('response', onResp);
        o.responses = resps;
        o.tabsAfter = await tabList();
        o.added = o.tabsAfter.length - before.length;
        o.panel = await panelText();
        o.lines = await panelLines();
        o.headings = (await panel().locator('h1,h2,h3,h4').allInnerTexts().catch(() => [])).map((x) => flat(x, 80));
        o.ids = [...(o.panel || '').matchAll(/"(\d+)" - "([^"]*)"/g)].map((x) => ({id: Number(x[1]), title: x[2]}));
        return o;
    };
    // one import on the Native page, the file chosen afresh: the context's submissions before and after
    const importFile = async (ctx, file, name, {fresh = true} = {}) => {
        const o = {};
        const from = srv.mark();
        const before = subRows(ctx);
        if (fresh) o.open = await openNative(ctx);
        else { await page.getByRole('tab', {name: 'Import', exact: true}).first().click().catch(() => {}); await sleep(500); }
        o.up = await upload(file);
        await snap(`${name}-chosen`, {facts: o.up});
        o.press = await pressImport();
        await snap(`${name}-results`, {facts: o.press});
        const after = subRows(ctx);
        o.submissionsBefore = before.length;
        o.submissionsAfter = after.length;
        o.newRows = after.filter((r) => !before.includes(r));
        o.serverLog = srv.since(from).filter((l) => !/\/index\.php\//.test(l) || l.includes(S.t)).slice(0, 8).map((l) => flat(l, 300));
        return o;
    };
    const exportList = async (ctx) => {
        await openNative(ctx);
        await page.getByRole('tab', {name: L.exportTab, exact: true}).first().click();
        const tab = page.locator('#exportSubmissions-tab');
        await tab.locator('.listPanel__item').first().waitFor({timeout: 20_000}).catch(() => {});
        await idle(page).catch(() => {}); await sleep(800);
        return tab;
    };
    // tick `titles` (substring of each line) on the export tab and press the export button; download the file
    const exportTitles = async (ctx, titles, name) => {
        const o = {};
        const tab = await exportList(ctx);
        const items = tab.locator('.listPanel__item');
        o.listCount = await items.count();
        o.list = (await items.allInnerTexts().catch(() => [])).map((x) => flat(x, 120));
        for (const t of titles) {
            const it = items.filter({hasText: t});
            o[`ticked ${t}`] = await it.count();
            if (await it.count()) await it.first().locator('input[type=checkbox]').check().catch(() => {});
        }
        await snap(`${name}-list`, {facts: {list: o.list}});
        const before = (await tabsNow()).length;
        const resps = [];
        const onResp = (r) => { if (/exportSubmissions/.test(r.url())) resps.push({url: rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').slice(0, 200), status: r.status()}); };
        page.on('response', onResp);
        await tab.getByRole('button', {name: L.exportBtn, exact: true}).click();
        for (let i = 0; i < 60; i++) { await sleep(500); if ((await tabsNow()).length > before && /Download|completed|failed/.test((await panelText()) || '')) break; if (i > 16 && (await tabsNow()).length > before) break; }
        await idle(page).catch(() => {}); await sleep(500);
        page.off('response', onResp);
        o.responses = resps;
        o.tabs = await tabList();
        o.panel = await panelText();
        o.lines = await panelLines();
        o.headings = (await panel().locator('h1,h2,h3,h4').allInnerTexts().catch(() => [])).map((x) => flat(x, 80));
        await snap(`${name}-results`, {facts: {panel: o.panel}});
        const btn = panel().getByRole('button', {name: 'Download Exported File', exact: true});
        o.downloadButtons = await btn.count();
        if (o.downloadButtons) {
            const dl = page.waitForEvent('download', {timeout: 30_000}).catch(() => null);
            await btn.first().click();
            const d = await dl;
            if (d) {
                const f = outFile(`s14-${name}.xml`);
                await d.saveAs(f);
                o.file = f;
                o.download = {name: d.suggestedFilename(), bytes: fs.statSync(f).size};
                const x = fs.readFileSync(f, 'utf8');
                o.sectionRefs = [...x.matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1]);
                o.root = (x.match(/<(\w+)[^>]*xmlns="http:\/\/pkp\.sfu\.ca"/) || [])[1];
            }
        }
        return o;
    };
    const dashboardSearch = async (ctx, text) => {
        const r = {};
        await go(cu(ctx, '/dashboard/editorial'));
        await sleep(800); await idle(page).catch(() => {});
        const nav = page.getByRole('navigation', {name: 'Site Navigation'});
        const gs = nav.getByRole('searchbox').first();
        r.searchBox = await gs.count();
        if (r.searchBox) { await gs.fill(text); await gs.press('Enter'); await sleep(1500); await idle(page).catch(() => {}); }
        r.url = rel(page.url());
        r.rows = await page.locator('main table tbody tr').allInnerTexts().then((a) => a.map((x) => flat(x, 300))).catch(() => []);
        return r;
    };
    const dashboardView = async (ctx, view) => {
        await go(cu(ctx, `/dashboard/editorial?currentViewId=${view}`));
        await sleep(1200); await idle(page).catch(() => {});
        return {url: rel(page.url()), heading: flat(await page.locator('main h1, main h2').first().innerText().catch(() => null), 80), rows: await page.locator('main table tbody tr').allInnerTexts().then((a) => a.map((x) => flat(x, 300))).catch(() => [])};
    };
    const openWorkflow = async (ctx, id) => { await go(cu(ctx, `/dashboard/editorial?workflowSubmissionId=${id}`)); await sleep(2000); await idle(page).catch(() => {}); };
    const navLink = (name) => page.getByRole('dialog').getByRole('link', {name, exact: true}).first();
    const crows = () => page.locator('.listPanel--contributor li.listPanel__item');
    const editDialog = () => page.getByRole('dialog', {name: 'Edit', exact: true});
    const readEdit = async (d) => ({
        type: await d.locator('input[type=radio]:checked').first().getAttribute('value').catch(() => null),
        givenName: await d.locator('input[name="givenName-en"]').inputValue().catch(() => '<no box>'),
        familyName: await d.locator('input[name="familyName-en"]').inputValue().catch(() => '<no box>'),
        organizationName: await d.locator('input[name="organizationName-en"]').inputValue().catch(() => '<no box>'),
        email: await d.locator('input[name="email"]').inputValue().catch(() => '<no box>'),
        country: await d.locator('select[name="country"] option:checked').innerText().catch(() => '<no box>'),
    });
    const newCtx = async (k, users, extra = {}) => {
        const p = `${S.t}${k}`;
        const r = await app.api.createContext({tag: p, context: {name: `U63 S13144 ${k.toUpperCase()} ${S.t}`, acronym: `S${k.toUpperCase()}`, contactName: 'S Contact', contactEmail: `${p}c@mail.test`, country: 'CA'}, users, ...extra});
        return {path: p, id: r.contextId};
    };
    const nativeCli = (args) => {
        const r = cli(app, 'tools/importExport.php', ['NativeImportExportPlugin', ...args]);
        const clean = (s) => s.replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter((l) => l.trim());
        return {code: r.code, stdout: clean(r.stdout).slice(0, 30), stderr: clean(r.stderr).filter((l) => !/tempnam/.test(l)).slice(0, 6)};
    };
    const eventUsers = (sid) => sql(app, `select distinct u.username from event_log e join users u on u.user_id = e.user_id where e.assoc_type = 1048585 and e.assoc_id = ${sid}`).split('\n').filter(Boolean);

    try {
        // ------------------------------------------------------------------ seed
        if (on('seed') && !S.A) {
            const t = (S.t = tag('u63s14'));
            const U = (u, roles, g, f) => ({username: u, roles, givenName: g, familyName: f, email: `${u}@mail.test`});
            S.mgr = `${t}m`;
            S.ada = `${t}al`;
            const metadata = {plainLanguageSummary: 'request', dataAvailability: 'request', fundingStatement: 'request'};
            const extra = {metadata};
            if (!isOMP) extra.sections = [{abbrev: L.sec0, title: L.defSection}, {abbrev: 'NAB', title: 'Nabbed Notes'}, {abbrev: '0', title: 'Zero Notes'}];
            if (isOJS) extra.issues = [{volume: 7, number: 1, year: 2026, published: true}, {volume: 8, number: 1, year: 2026, published: true}, {volume: 9, number: 1, year: 2026}];
            if (isOMP) extra.series = [{path: 'birds', title: 'Bird Series'}];
            const A = await newCtx('a', [U(S.mgr, ['manager'], 'Mona', 'Manager'), U(S.ada, ['author'], 'Ada', 'Lovelace')], extra);
            S.A = A.path;
            const sub = async (k, title, more) => {
                const r = await app.api.createSubmission({tag: `${S.A}${k}`, context: S.A, submitter: S.ada, title, ...more});
                return {submissionId: r.submissionId || r.id, publicationId: r.publicationId || Number(sql(app, `select current_publication_id from submissions where submission_id = ${r.submissionId || r.id}`)), title};
            };
            const file = isOPS ? {galleys: [{label: 'PDF', file: 'preprint.pdf'}]} : {files: [{file: 'article.pdf'}]};
            const pubIn = (section, issue) => (isOJS ? {decisions: ['skipExternalReview', 'sendToProduction'], galleys: [{label: 'PDF', file: 'article.pdf'}], published: true, issue, section}
                : isOMP ? {decisions: ['skipExternalReview', 'sendToProduction'], publicationFormats: [{name: 'PDF', file: 'article.pdf'}], published: true, series: 'birds'}
                    : {galleys: [{label: 'PDF', file: 'preprint.pdf'}], published: true, section});
            const i7 = {volume: 7, number: 1, year: 2026};
            S.subs = {};
            S.subs.okapi = await sub('ok', 'Okapi field notes', {...file, ...(isOMP ? {series: 'birds'} : {})});
            S.subs.puffin = await sub('pf', 'Puffin colony notes', {...file, author: {orcid: ORCID, orcidIsVerified: false}});
            S.subs.heron = await sub('hr', `Heron published ${t}`, {...(isOPS ? {} : file), ...pubIn(L.sec0, i7)});
            if (!isOMP) {
                S.subs.nab = await sub('nb', `Nab published ${t}`, {...(isOPS ? {} : file), ...pubIn('NAB', i7)});
                S.subs.zero = await sub('zr', `Zero published ${t}`, {...(isOPS ? {} : file), ...pubIn('0', i7)});
            }
            if (isOJS) S.subs.ibex = await sub('ib', `Ibex control ${t}`, {...file, ...pubIn('ART', {volume: 8, number: 1, year: 2026})});
            if (!isOPS) S.subs.axolotl = await sub('ax', `Axolotl review ${t}`, {...file, reviewRounds: [{files: [{file: 'article.pdf'}]}]});
            else {
                S.subs.axolotl = await sub('ax', `Axolotl discussion ${t}`, {galleys: [{label: 'PDF', file: 'preprint.pdf'}]});
                const sf = sql(app, `select submission_file_id from submission_files where submission_id = ${S.subs.axolotl.submissionId} order by 1 limit 1`);
                const nid = sql(app, `insert into submission_files (submission_id, file_id, genre_id, file_stage, viewable, created_at, updated_at, uploader_user_id) select submission_id, file_id, genre_id, 18, 0, now(), now(), uploader_user_id from submission_files where submission_file_id = ${sf} returning submission_file_id`).split('\n')[0];
                sql(app, `insert into submission_file_settings (submission_file_id, locale, setting_name, setting_value) select ${nid}, locale, setting_name, setting_value from submission_file_settings where submission_file_id = ${sf}`);
                S.opsQueryFile = Number(nid);
            }
            if (!isOMP) {
                S.nabSection = Number(sql(app, `select s.section_id from sections s join section_settings x on x.section_id = s.section_id and x.setting_name = 'abbrev' and x.setting_value = 'NAB' where s.${isOJS ? 'journal_id' : 'server_id'} = ${A.id}`));
                S.nabDeleted = sql(app, `delete from section_settings where section_id = ${S.nabSection} and setting_name = 'abbrev' returning locale`);
                S.sectionsA = sql(app, `select s.section_id, coalesce((select setting_value from section_settings x where x.section_id=s.section_id and x.setting_name='title' and x.locale='en'),'-'), coalesce((select string_agg(locale||'='||setting_value, ',') from section_settings x where x.section_id=s.section_id and x.setting_name='abbrev'),'<none>') from sections s where s.${isOJS ? 'journal_id' : 'server_id'} = ${A.id} order by 1`).split('\n');
            }
            S.B = (await newCtx('b', [U(S.mgr, ['manager'], 'Mona', 'Manager')], {metadata})).path;
            S.D = (await newCtx('d', [U(S.mgr, ['manager'], 'Mona', 'Manager')])).path;
            if (isOJS) S.E = (await newCtx('e', [U(S.mgr, ['manager'], 'Mona', 'Manager')])).path;
            if (isOMP) {
                S.O = (await newCtx('o', [U(S.mgr, ['manager'], 'Mona', 'Manager'), U(`${t}oau`, ['author'], 'Otto', 'Author')], {publisher: 'S Press', location: 'Vancouver', codeType: 'Proprietary (01)', codeValue: 'S13144'})).path;
                const r = await app.api.createSubmission({tag: `${S.O}w`, context: S.O, submitter: `${t}oau`, title: `Wren formatted ${t}`, files: [{file: 'article.pdf'}], decisions: ['skipExternalReview', 'sendToProduction'], publicationFormats: [{name: 'PDF', file: 'article.pdf'}], published: true});
                S.wren = r.submissionId || r.id;
            }
            save();
            // the three statements and Puffin's other contributors, as the manager (the spec's named workaround)
            await as(S.mgr, S.A);
            await openNative(S.A);
            S.seedCalls = {};
            if (!isOMP) {
                const put = await putPublication(page, S.A, S.subs.okapi, {plainLanguageSummary: {en: STATEMENT}, dataAvailability: {en: STATEMENT}, fundingStatement: {en: STATEMENT}});
                S.seedCalls.statements = put.status;
                for (const c of [{contributorType: 'ORGANIZATION', organizationName: {en: 'Puffin Trust'}, country: 'CA'}, {contributorType: 'ANONYMOUS'}]) {
                    const r = await addContributor(page, S.A, S.subs.puffin, c);
                    S.seedCalls[c.contributorType] = r.status;
                }
            }
            await signOut(page).catch(() => {});
            save();
            fact('seed', {t, A: S.A, B: S.B, D: S.D, E: S.E || null, O: S.O || null, subs: S.subs, sectionsA: S.sectionsA || null, nabDeleted: S.nabDeleted || null, opsQueryFile: S.opsQueryFile || null, seedCalls: S.seedCalls});
            note(`ccS13144 S13144 [${app.name}]: scratch tag ${t}: A ${S.A} (source${isOMP ? ', series birds' : ', sections ART, NAB (abbrev rows deleted), "0"'}), B ${S.B} (import target), D ${S.D} (CLI target)${S.E ? `, E ${S.E} (issue imports)` : ''}${S.O ? `, O ${S.O} (ONIX filled)` : ''}; manager ${S.mgr}`);
        }
        const t = S.t;
        S.files = S.files || {};

        // ------------------------------------------------------------------ s4: scenario 4 (OJS, OPS)
        if (on('s4') && !isOMP) {
            const o = {};
            const mailFrom = new Date();
            await as(S.mgr, S.A);
            o.exportOkapi = await step(o, 'exportOkapi', () => exportTitles(S.A, ['Okapi field notes'], 's4-a-okapi'));
            if (o.exportOkapi && o.exportOkapi.file) {
                S.files.okapi = o.exportOkapi.file;
                const x = fs.readFileSync(S.files.okapi, 'utf8');
                if (isOJS) { S.files.issue99 = outFile('s14-okapi-issue-99.xml'); fs.writeFileSync(S.files.issue99, nativeWithIssue(x, {volume: 99, number: 9, year: 2099})); }
                S.files.wombat = outFile('s14-wombat.xml');
                fs.writeFileSync(S.files.wombat, nativeWithUnknownElement(x, {element: L.entity, from: 'Okapi field notes', to: 'Wombat notes'}));
            }
            await step(o, 'exportPuffin', () => exportTitles(S.A, ['Puffin colony notes'], 's4-a-puffin'));
            if (o.exportPuffin && o.exportPuffin.file) {
                S.files.puffin = o.exportPuffin.file;
                S.files.kea = outFile('s14-kea.xml');
                fs.writeFileSync(S.files.kea, nativeWithContributorsEdited(fs.readFileSync(S.files.puffin, 'utf8'), {from: 'Puffin colony notes', to: 'Kea notes', edits: {PERSON: {names: {Ada: 'Kea', Lovelace: 'Moana'}, dropEmail: true}, ORGANIZATION: {names: {'Puffin Trust': 'Kea Trust'}, addOrcid: ORCID}, ANONYMOUS: {remove: true}}}));
                o.puffinFileAuthors = authorsInFile(fs.readFileSync(S.files.puffin, 'utf8')).map((a) => ({type: a.type, givenName: a.givenName, orcid: /<orcid>/.test(a.xml), email: /<email>/.test(a.xml), country: (a.xml.match(/<country>([^<]*)/) || [])[1] || null}));
            }
            save();
            await signOut(page).catch(() => {});
            await as(S.mgr, S.B);
            // Choosing the file and "Import" (Rules 8, 9, 10, 12)
            if (S.files.okapi) {
                await step(o, 'importOkapi', () => importFile(S.B, S.files.okapi, 's4-b-okapi'));
                const id = ((o.importOkapi.press || {}).ids || [])[0];
                S.okapiB = id ? id.id : null;
                await step(o, 'dashboardB', () => dashboardSearch(S.B, 'Okapi'));
                await snap('s4-b-dashboard-okapi', {facts: o.dashboardB});
                if (S.okapiB) {
                    await step(o, 'workflowOkapi', async () => {
                        await openWorkflow(S.B, S.okapiB);
                        const s = await snap('s4-b-okapi-workflow');
                        const r = {text: flat(s.text && s.text.dialog, 1500)};
                        if (isOPS) { await navLink('Galleys').click().catch(() => {}); await sleep(1500); await idle(page).catch(() => {}); r.galleys = flat((await snap('s4-b-okapi-galleys')).text.dialog, 800); }
                        return r;
                    });
                    await step(o, 'statements', async () => {
                        const r = {};
                        for (const [entry, id] of STATEMENTS) {
                            await navLink(entry).click().catch((e) => { r[`${entry} click`] = flat(e.message, 100); });
                            let v = null;
                            for (let i = 0; i < 30 && !v; i++) { await sleep(500); v = await page.evaluate((x) => window.tinymce?.get(x)?.getContent() || null, id).catch(() => null); }
                            r[entry] = v;
                            r[`${entry} same as A`] = v === STATEMENT;
                            await snap(`s4-b-okapi-${entry.replace(/\W+/g, '').toLowerCase()}`);
                        }
                        return r;
                    });
                }
            }
            // An unknown issue {OJS}
            if (isOJS && S.files.issue99) {
                await step(o, 'importIssue99', () => importFile(S.B, S.files.issue99, 's4-b-issue99'));
                await step(o, 'issuesB', async () => { await go(cu(S.B, '/manageIssues')); await sleep(1500); await idle(page).catch(() => {}); const s = await snap('s4-b-future-issues'); return {text: flat(s.text && s.text.main, 600), db: sql(app, `select volume, number, year, published from issues where journal_id = ${ctxId(S.B)}`).split('\n')}; });
            }
            // A file that does not match the format (Rule 11)
            if (S.files.wombat) {
                await step(o, 'importWombat', () => importFile(S.B, S.files.wombat, 's4-b-wombat'));
                await step(o, 'dashboardWombat', () => dashboardSearch(S.B, 'Wombat'));
                await snap('s4-b-dashboard-wombat', {facts: o.dashboardWombat});
            }
            // Contributors of three types (Rules 12b, 20c), A Person with no email (Rule 12b)
            for (const [k, f, title] of [['puffin', S.files.puffin, 'Puffin colony notes'], ['kea', S.files.kea, 'Kea notes']]) {
                if (!f) continue;
                const imp = await step(o, `import_${k}`, () => importFile(S.B, f, `s4-b-${k}`));
                const id = (((imp || {}).press || {}).ids || []).find((x) => x.title === title);
                if (!id) continue;
                S[`${k}B`] = id.id;
                await step(o, `contributors_${k}`, async () => {
                    await openWorkflow(S.B, id.id);
                    await navLink('Contributors').click().catch(() => {});
                    await sleep(1500); await idle(page).catch(() => {});
                    await snap(`s4-b-${k}-contributors`);
                    const r = {rows: (await crows().allInnerTexts().catch(() => [])).map((x) => flat(x, 120)), edits: []};
                    const n = await crows().count();
                    for (let i = 0; i < n; i++) {
                        await crows().nth(i).getByRole('button', {name: 'Edit', exact: true}).click().catch(() => {});
                        await editDialog().waitFor({timeout: 15_000}).catch(() => {});
                        await sleep(800);
                        await snap(`s4-b-${k}-edit${i}`);
                        const e = await readEdit(editDialog());
                        if (k === 'kea' && i === 0) {
                            const ans = page.waitForResponse((x) => /\/contributors\/\d+/.test(x.url()) && ['PUT', 'POST'].includes(x.request().method()), {timeout: 6000}).catch(() => null);
                            await editDialog().getByRole('button', {name: 'Save', exact: true}).click().catch(() => {});
                            const x = await ans;
                            await sleep(1000);
                            const s = await snap(`s4-b-${k}-edit${i}-save`);
                            e.save = {request: x ? x.status() : 'no request sent', open: await editDialog().isVisible().catch(() => false), errors: await editDialog().locator('.pkpFieldError').allInnerTexts().catch(() => []), notices: s.notices || null};
                        }
                        r.edits.push(e);
                        await editDialog().getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                        await sleep(900);
                    }
                    return r;
                });
            }
            // The copies exported (Rule 20c)
            await step(o, 'copiesExport', async () => {
                const r = await exportTitles(S.B, ['Puffin colony notes', 'Kea notes'], 's4-b-copies');
                if (r.file) r.authors = authorsInFile(fs.readFileSync(r.file, 'utf8')).map((a) => ({type: a.type, givenName: a.givenName, orcid: (a.xml.match(/<orcid>([^<]*)/) || [])[1] || null}));
                return r;
            });
            await signOut(page).catch(() => {});
            // Control: A's Dashboard
            await as(S.mgr, S.A);
            await step(o, 'dashboardA', () => dashboardSearch(S.A, 'Okapi'));
            await snap('s4-a-dashboard-okapi', {facts: o.dashboardA});
            await signOut(page).catch(() => {});
            await sleep(3000);
            o.mail = {ada: await app.mail.count({to: `${S.ada}@mail.test`, since: mailFrom}).catch((e) => flat(e.message, 100)), manager: await app.mail.count({to: `${S.mgr}@mail.test`, since: mailFrom}).catch((e) => flat(e.message, 100))};
            save();
            fact('s4', o);
        }

        // ------------------------------------------------------------------ own: Rule 10a's "only when imported into another" and OMP5
        if (on('own')) {
            const o = {};
            await as(S.mgr, S.A);
            const f = S.files.okapi || (await step(o, 'exportOkapi', () => exportTitles(S.A, ['Okapi field notes'], 'own-a-okapi'))).file;
            if (f) { S.files.okapi = S.files.okapi || f; await step(o, 'importOwn', () => importFile(S.A, f, 'own-a-okapi')); }
            await signOut(page).catch(() => {});
            save();
            fact('own', o);
        }

        // ------------------------------------------------------------------ sections: the change (Rules 11, 12a, 16; A9)
        if (on('sections') && !isOMP) {
            const o = {};
            await as(S.mgr, S.A);
            // the Sections grid with a section that has no abbreviation, and the "0" one's window
            await step(o, 'sectionsGrid', async () => {
                const {SectionsTab} = require('../../../pages/SectionsPages.js');
                const tab = new SectionsTab(page, S.A, {locale: 'en'});
                await tab.goto();
                const s = await snap('sections-a-grid');
                const r = {grid: flat(await tab.grid().innerText().catch(() => null), 800), text: flat(s.text && s.text.main, 600)};
                for (const title of ['Nabbed Notes', 'Zero Notes']) {
                    const win = await tab.openEdit(title).catch((e) => ({err: flat(e.message, 200)}));
                    if (win.err) { r[title] = win; continue; }
                    r[title] = {abbrev: await win.box('abbrev[en]').inputValue().catch(() => null)};
                    await snap(`sections-a-edit-${title.split(' ')[0].toLowerCase()}`);
                    if (title === 'Nabbed Notes') {
                        // Save with the box empty: the form's own refusal
                        const ans = page.waitForResponse((x) => /sections/.test(x.url()) && x.request().method() === 'POST', {timeout: 8000}).catch(() => null);
                        await page.locator('#sectionForm').getByRole('button', {name: 'Save', exact: true}).click().catch(() => {});
                        const x = await ans;
                        await sleep(1500);
                        const s2 = await snap('sections-a-edit-nabbed-save');
                        r[title].save = {status: x ? x.status() : 'no request', body: x ? flat(await x.text().catch(() => null), 300) : null, errors: await page.locator('#sectionForm .error:visible, #sectionForm label.error:visible').allInnerTexts().catch(() => []), notices: s2.notices || null};
                    }
                    // left with a change typed and unsaved
                    const d0 = dialogs.length;
                    await page.locator('#sectionForm input[name="abbrev[en]"]').fill('TYPED').catch(() => {});
                    await page.locator('#sectionForm input[name="abbrev[en]"]').blur().catch(() => {});
                    await page.locator('#sectionForm').getByRole('link', {name: 'Cancel', exact: true}).or(page.locator('#sectionForm').getByRole('button', {name: 'Cancel', exact: true})).first().click().catch(() => {});
                    await sleep(1500);
                    r[title].leave = {dialogs: dialogs.slice(d0), stillOpen: await page.locator('#sectionForm').isVisible().catch(() => false)};
                    if (r[title].leave.stillOpen) await page.locator('.pkp_modal_panel .close, [data-cy="dialog"] button').first().click().catch(() => {});
                    await sleep(500);
                }
                r.dbAfter = sql(app, `select section_id, setting_name, locale, setting_value from section_settings where section_id = ${S.nabSection} and setting_name in ('abbrev','title') order by 1,2`).split('\n');
                return r;
            });
            // exports: ART (control), NAB (no abbreviation), "0"
            for (const [k, title] of [['heron', 'Heron published'], ['nab', 'Nab published'], ['zero', 'Zero published']]) {
                const r = await step(o, `export_${k}`, () => exportTitles(S.A, [title], `sections-a-export-${k}`));
                if (r && r.file) S.files[k] = r.file;
            }
            // the CLI export of the NAB article: the warning on the command line too
            S.files.nabCli = outFile('s14-nab-cli.xml');
            if (fs.existsSync(S.files.nabCli)) fs.unlinkSync(S.files.nabCli);
            o.nabCliExport = nativeCli(['export', S.files.nabCli, S.A, L.entity, String(S.subs.nab.submissionId)]);
            o.nabCliExport.sectionRefs = fs.existsSync(S.files.nabCli) ? [...fs.readFileSync(S.files.nabCli, 'utf8').matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1]) : 'no file';
            await signOut(page).catch(() => {});
            // files for B: an unknown section, alone and after a good article; no section_ref attribute at all
            if (S.files.heron) {
                const x = fs.readFileSync(S.files.heron, 'utf8');
                const m = x.match(new RegExp(`<${L.entity}[\\s>][\\s\\S]*</${L.entity}>`));
                const head = x.slice(0, m.index).replace(/<\?xml[^>]*>\s*/, '');
                const open = (head.match(new RegExp(`<${L.entity}\\s[^>]*>`)) || [m[0].match(new RegExp(`<${L.entity}\\s[^>]*>`))[0]])[0];
                const nsAttrs = (open.match(/\sxmlns(:\w+)?="[^"]*"|\sxsi:schemaLocation="[^"]*"/g) || []).join('');
                const bodyOf = (b) => b.replace(/\sxmlns(:\w+)?="[^"]*"|\sxsi:schemaLocation="[^"]*"/g, '');
                const good = bodyOf(m[0]).split(`Heron published ${t}`).join(`Gecko good ${t}`);
                const bad = bodyOf(m[0]).split(`Heron published ${t}`).join(`Mink unknown ${t}`).replace(/section_ref="[^"]*"/g, 'section_ref="ZZZ"');
                const wrap = (...items) => `<?xml version="1.0" encoding="utf-8"?>\n<${L.entity}s${nsAttrs}>\n${items.join('\n')}\n</${L.entity}s>\n`;
                S.files.unknownAlone = outFile('s14-unknown-alone.xml'); fs.writeFileSync(S.files.unknownAlone, wrap(bad));
                S.files.unknownSecond = outFile('s14-unknown-second.xml'); fs.writeFileSync(S.files.unknownSecond, wrap(good, bad));
                S.files.goodAlone = outFile('s14-good-alone.xml'); fs.writeFileSync(S.files.goodAlone, wrap(good));
                S.files.noAttr = outFile('s14-no-section-attr.xml'); fs.writeFileSync(S.files.noAttr, x.split(`Heron published ${t}`).join(`Newt no attribute ${t}`).replace(/\ssection_ref="[^"]*"/g, ''));
            }
            save();
            await as(S.mgr, S.B);
            for (const [k, f] of [['heron', S.files.heron], ['nab', S.files.nab], ['zero', S.files.zero], ['unknownAlone', S.files.unknownAlone], ['unknownSecond', S.files.unknownSecond], ['noAttr', S.files.noAttr], ['goodAlone', S.files.goodAlone]]) {
                if (f) await step(o, `import_${k}`, () => importFile(S.B, f, `sections-b-${k}`));
            }
            // after the refusals: B's Dashboard (Active) and its export list
            await step(o, 'activeB', () => dashboardView(S.B, 'active'));
            await snap('sections-b-active', {facts: o.activeB});
            await step(o, 'searchMink', () => dashboardSearch(S.B, 'Mink'));
            await snap('sections-b-search-mink', {facts: o.searchMink});
            await step(o, 'searchGecko', () => dashboardSearch(S.B, 'Gecko'));
            await snap('sections-b-search-gecko', {facts: o.searchGecko});
            await step(o, 'exportListB', async () => {
                const tab = await exportList(S.B);
                const s = await snap('sections-b-export-list');
                return {items: await tab.locator('.listPanel__item').count(), text: flat(await tab.innerText().catch(() => null), 800)};
            });
            await signOut(page).catch(() => {});
            // the same files on the command line
            o.cli = {};
            for (const [k, f] of [['nab', S.files.nab], ['unknownSecond', S.files.unknownSecond], ['zero', S.files.zero]]) {
                if (!f) continue;
                const n0 = subCount(S.D);
                o.cli[k] = nativeCli(['import', f, S.D, '--user_name', S.mgr]);
                o.cli[k].added = subCount(S.D) - n0;
            }
            o.rowsB = subRows(S.B);
            save();
            fact('sections', o);
        }

        // ------------------------------------------------------------------ issues {OJS}: Rule 18, the issue import's new refusal
        if (on('issues') && isOJS) {
            const o = {};
            const {NativeXmlPage} = require('../../../pages/ImportExportPages.js');
            await as(S.mgr, S.A);
            // Export Issues: the list, nothing ticked, Vol. 7 (holding the NAB article), Vol. 8 (control)
            await openNative(S.A);
            const n = new NativeXmlPage(page, S.A, {exportTab: L.exportTab, exportButton: L.exportBtn, importResults: L.results});
            await step(o, 'issuesTab', async () => {
                await page.getByRole('tab', {name: 'Export Issues', exact: true}).first().click();
                await n.issues.expectLoaded();
                const s = await snap('issues-a-list');
                return {columns: await n.issues.columns().allInnerTexts(), rows: (await n.issues.rows().allInnerTexts()).map((x) => flat(x, 120)), text: flat(s.text && s.text.main, 600)};
            });
            const exportIssue = async (names, key) => {
                await openNative(S.A);
                await page.getByRole('tab', {name: 'Export Issues', exact: true}).first().click();
                await n.issues.expectLoaded();
                for (const nm of names) await n.issues.box(nm).check();
                const resps = [];
                const onResp = (r) => { if (/exportIssues/.test(r.url())) resps.push({url: rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').slice(0, 200), status: r.status()}); };
                page.on('response', onResp);
                const before = (await tabsNow()).length;
                await n.issues.exportButton().click();
                for (let i = 0; i < 60; i++) { await sleep(500); if ((await tabsNow()).length > before && /Download|completed|failed/.test((await panelText()) || '')) break; if (i > 16 && (await tabsNow()).length > before) break; }
                await idle(page).catch(() => {}); await sleep(500);
                page.off('response', onResp);
                const r = {responses: resps, tabs: await tabList(), panel: await panelText(), lines: await panelLines()};
                await snap(`issues-a-export-${key}`, {facts: r});
                const btn = panel().getByRole('button', {name: 'Download Exported File', exact: true});
                if (await btn.count()) {
                    const dl = page.waitForEvent('download', {timeout: 30_000}).catch(() => null);
                    await btn.first().click();
                    const d = await dl;
                    if (d) {
                        const f = outFile(`s14-issue-${key}.xml`);
                        await d.saveAs(f);
                        r.file = f;
                        const x = fs.readFileSync(f, 'utf8');
                        r.sectionsInFile = (x.match(/<section\s[\s\S]*?<\/section>/g) || []).map((s) => flat(s.replace(/<policy[\s\S]*?<\/policy>/g, ''), 300));
                        r.sectionRefs = [...x.matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1]);
                        r.articles = (x.match(/<article\s/g) || []).length;
                    }
                }
                return r;
            };
            await step(o, 'exportNothing', () => exportIssue([], 'nothing'));
            await step(o, 'exportVol7', () => exportIssue(['Vol. 7 No. 1 (2026)'], 'vol7'));
            await step(o, 'exportVol8', () => exportIssue(['Vol. 8 No. 1 (2026)'], 'vol8'));
            await signOut(page).catch(() => {});
            // the issue imports into E: the exported issues, then the five hand-made section cases
            const issueXml = (volume, inner) => `<?xml version="1.0" encoding="utf-8"?>\n<issues xmlns="http://pkp.sfu.ca" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n  <issue published="0" current="0" access_status="1">\n    <issue_identification>\n      <volume>${volume}</volume>\n      <number>1</number>\n      <year>2026</year>\n    </issue_identification>\n    <sections>\n      <section seq="3" editor_restricted="0" meta_indexed="1" meta_reviewed="1" abstracts_not_required="0" hide_title="0" hide_author="0" abstract_word_count="0">\n        ${inner}\n      </section>\n    </sections>\n    <articles/>\n  </issue>\n</issues>\n`;
            const CASES = [
                ['i91 title, no abbreviation', 91, `<title locale="en">Field Notes ${t}</title>`],
                ['i92 abbreviation "0"', 92, `<abbrev locale="en">0</abbrev>\n        <title locale="en">Zero Notes ${t}</title>`],
                ['i93 both (control)', 93, `<abbrev locale="en">NEW</abbrev>\n        <title locale="en">New Notes ${t}</title>`],
                ['i94 abbreviation, no title', 94, '<abbrev locale="en">NOT</abbrev>'],
                ['i95 existing title, no abbreviation', 95, '<title locale="en">Articles</title>'],
            ];
            const eState = () => ({issues: sql(app, `select volume||'/'||number||'/'||year||(case when published=1 then ' published' else '' end) from issues where journal_id = ${ctxId(S.E)} order by 1`).split('\n').filter(Boolean), sections: sql(app, `select s.section_id||'|'||coalesce(t.setting_value,'-')||'|'||coalesce(a.setting_value,'<none>') from sections s left join section_settings t on t.section_id=s.section_id and t.setting_name='title' and t.locale='en' left join section_settings a on a.section_id=s.section_id and a.setting_name='abbrev' and a.locale='en' where s.journal_id=${ctxId(S.E)} order by 1`).split('\n').filter(Boolean)});
            await as(S.mgr, S.E);
            o.imports = {};
            for (const [k, f] of [['vol7', (o.exportVol7 || {}).file], ['vol8', (o.exportVol8 || {}).file]]) {
                if (!f) continue;
                const before = eState();
                const r = await step(o.imports, k, () => importFile(S.E, f, `issues-e-${k}`));
                r.before = before; r.after = eState();
            }
            for (const [k, vol, inner] of CASES) {
                const f = outFile(`s14-issue-${vol}.xml`);
                fs.writeFileSync(f, issueXml(vol, inner));
                const before = eState();
                const r = await step(o.imports, k, () => importFile(S.E, f, `issues-e-${vol}`));
                r.before = before; r.after = eState();
            }
            await step(o, 'issuesE', async () => { await go(cu(S.E, '/manageIssues')); await sleep(1500); await idle(page).catch(() => {}); const s = await snap('issues-e-future'); return flat(s.text && s.text.main, 800); });
            await step(o, 'sectionsE', async () => {
                const {SectionsTab} = require('../../../pages/SectionsPages.js');
                const tab = new SectionsTab(page, S.E, {locale: 'en'});
                await tab.goto();
                await snap('issues-e-sections');
                return flat(await tab.grid().innerText().catch(() => null), 800);
            });
            await signOut(page).catch(() => {});
            // the same refused case on the command line
            o.cliI91 = nativeCli(['import', outFile('s14-issue-91.xml'), S.D, '--user_name', S.mgr]);
            fact('issues', o);
        }

        // ------------------------------------------------------------------ exports: Rule 16 (nothing ticked), 16a (a file left out)
        if (on('exports')) {
            const o = {};
            await as(S.mgr, S.A);
            await step(o, 'nothingTicked', () => exportTitles(S.A, [], 'exports-a-nothing'));
            await step(o, 'axolotl', () => exportTitles(S.A, [isOPS ? 'Axolotl discussion' : 'Axolotl review'], 'exports-a-axolotl'));
            if (o.axolotl && o.axolotl.file) o.axolotl.fileFiles = (fs.readFileSync(o.axolotl.file, 'utf8').match(/<submission_file\s[^>]*>/g) || []).map((x) => flat(x, 200));
            o.axolotlFilesDb = sql(app, `select submission_file_id, file_stage from submission_files where submission_id = ${S.subs.axolotl.submissionId} order by 1`).split('\n');
            if (isOMP) {
                await step(o, 'exportKestrel', () => exportTitles(S.A, ['Okapi field notes'], 'exports-a-okapi'));
                if (o.exportKestrel && o.exportKestrel.file) S.files.okapi = o.exportKestrel.file;
            }
            await signOut(page).catch(() => {});
            save();
            fact('exports', o);
        }

        // ------------------------------------------------------------------ published: Rule 10's published copy (A26)
        if (on('published') && !isOMP && S.files.heron) {
            const o = {};
            await as(S.mgr, S.B);
            const heronIds = sql(app, `select s.submission_id from submissions s join publications p on p.publication_id = s.current_publication_id join publication_settings ps on ps.publication_id = p.publication_id and ps.setting_name = 'title' where s.context_id = ${ctxId(S.B)} and ps.setting_value like 'Heron published%' order by 1`).split('\n').filter(Boolean);
            o.heronIds = heronIds;
            o.heronDb = heronIds.length ? sql(app, `select submission_id, stage_id, status from submissions where submission_id = ${heronIds[0]}`) : null;
            await step(o, 'search', () => dashboardSearch(S.B, 'Heron'));
            await snap('published-b-search', {facts: o.search});
            await step(o, 'publishedView', () => dashboardView(S.B, 'published'));
            await snap('published-b-published', {facts: o.publishedView});
            await step(o, 'activeView', () => dashboardView(S.B, 'active'));
            await snap('published-b-active', {facts: o.activeView});
            if (heronIds.length) {
                const p = isOJS ? `/article/view/${heronIds[0]}` : `/preprint/view/${heronIds[0]}`;
                o.public = {path: p, status: await go(cu(S.B, p))};
                await snap('published-b-public');
                o.public.h1 = flat(await page.locator('h1').first().innerText().catch(() => null), 200);
            }
            await signOut(page).catch(() => {});
            fact('published', o);
        }

        // ------------------------------------------------------------------ extra: Rule 12's organization line, Rule 20's prefix (A20)
        if (on('extra') && !isOMP) {
            const o = {};
            if (!S.subs.plover) {
                const r = await app.api.createSubmission({tag: `${S.A}pl`, context: S.A, submitter: S.ada, title: `Plover prefix ${t}`, ...(isOPS ? {galleys: [{label: 'PDF', file: 'preprint.pdf'}]} : {files: [{file: 'article.pdf'}]})});
                const sid = r.submissionId || r.id;
                const pid = Number(sql(app, `select current_publication_id from submissions where submission_id = ${sid}`));
                sql(app, `delete from publication_settings where publication_id = ${pid} and setting_name = 'prefix'`);
                sql(app, `insert into publication_settings (publication_id, locale, setting_name, setting_value) values (${pid}, 'en', 'prefix', 'The')`);
                S.subs.plover = {submissionId: sid, publicationId: pid, title: `Plover prefix ${t}`};
                save();
            }
            await as(S.mgr, S.A);
            await step(o, 'exportPlover', () => exportTitles(S.A, ['Plover prefix'], 'extra-a-plover'));
            await signOut(page).catch(() => {});
            if (o.exportPlover && o.exportPlover.file) o.ploverPrefixInFile = (fs.readFileSync(o.exportPlover.file, 'utf8').match(/<prefix[^>]*>[^<]*<\/prefix>/g) || []);
            if (S.files.puffin) {
                S.files.orgNoCountry = outFile('s14-org-no-country.xml');
                fs.writeFileSync(S.files.orgNoCountry, nativeWithContributorsEdited(fs.readFileSync(S.files.puffin, 'utf8'), {from: 'Puffin colony notes', to: 'Tern notes', edits: {ORGANIZATION: {names: {'Puffin Trust': 'Tern Trust'}}}}).replace(/(<author\s[^>]*contributor_type="ORGANIZATION"[\s\S]*?)\s*<country>[^<]*<\/country>/, '$1'));
            }
            await as(S.mgr, S.B);
            if (o.exportPlover && o.exportPlover.file) {
                const r = await step(o, 'importPlover', () => importFile(S.B, o.exportPlover.file, 'extra-b-plover'));
                const id = (((r || {}).press || {}).ids || [])[0];
                if (id) {
                    await openWorkflow(S.B, id.id);
                    const s = await snap('extra-b-plover-workflow');
                    o.ploverHeader = flat(s.text && s.text.dialog, 300);
                    o.ploverRows = sql(app, `select setting_name, setting_value from publication_settings where publication_id = (select current_publication_id from submissions where submission_id = ${id.id}) and setting_name in ('prefix','title') order by 1`).split('\n');
                }
            }
            if (S.files.orgNoCountry) await step(o, 'importOrgNoCountry', () => importFile(S.B, S.files.orgNoCountry, 'extra-b-org-no-country'));
            await signOut(page).catch(() => {});
            fact('extra', o);
        }

        // ------------------------------------------------------------------ fixabbrev: the export warning's advice followed (NAB given "NAB" again on screen)
        if (on('fixabbrev') && !isOMP && S.nabSection) {
            const o = {};
            await as(S.mgr, S.A);
            await step(o, 'setAbbrev', async () => {
                const {SectionsTab} = require('../../../pages/SectionsPages.js');
                const tab = new SectionsTab(page, S.A, {locale: 'en'});
                await tab.goto();
                const win = await tab.openEdit('Nabbed Notes');
                const before = await win.box('abbrev[en]').inputValue();
                await win.type('abbrev[en]', 'NAB');
                const r = await win.saveAndClose();
                await snap('fixabbrev-a-sections');
                return {before, status: r.status(), db: sql(app, `select locale, setting_value from section_settings where section_id = ${S.nabSection} and setting_name = 'abbrev'`).split('\n')};
            });
            await step(o, 'exportNab', () => exportTitles(S.A, ['Nab published'], 'fixabbrev-a-export-nab'));
            await signOut(page).catch(() => {});
            if (o.exportNab && o.exportNab.file) {
                await as(S.mgr, S.B);
                await step(o, 'importNab', () => importFile(S.B, o.exportNab.file, 'fixabbrev-b-nab'));
                await signOut(page).catch(() => {});
            }
            fact('fixabbrev', o);
        }

        // ------------------------------------------------------------------ cli: Rule 20b
        if (on('cli')) {
            const o = {};
            const src = isOMP ? S.subs.heron : S.subs.heron;
            const f = outFile('s14-cli-heron.xml');
            if (fs.existsSync(f)) fs.unlinkSync(f);
            o.exportHeron = nativeCli(['export', f, S.A, L.entity, String(src.submissionId)]);
            o.exportHeron.written = fs.existsSync(f) ? fs.statSync(f).size : 0;
            if (o.exportHeron.written) {
                for (const [k, args] of [['withUserName', ['--user_name', S.mgr]], ['bareName', [S.mgr]], ['none', []]]) {
                    const n0 = subRows(S.D);
                    o[k] = nativeCli(['import', f, S.D, ...args]);
                    const added = subRows(S.D).filter((r) => !n0.includes(r));
                    o[k].added = added;
                    o[k].eventUsers = added.length ? eventUsers(added[0].split('|')[0]) : null;
                }
            }
            if (S.files.wombat || S.files.okapi) {
                const w = S.files.wombat || outFile('s14-wombat.xml');
                if (!S.files.wombat) fs.writeFileSync(w, nativeWithUnknownElement(fs.readFileSync(S.files.okapi, 'utf8'), {element: L.entity, from: 'Okapi field notes', to: 'Wombat notes'}));
                const n0 = subCount(S.D);
                o.wombat = nativeCli(['import', w, S.D, '--user_name', S.mgr]);
                o.wombat.added = subCount(S.D) - n0;
            }
            if (isOMP && S.O) {
                const g = outFile('s14-cli-wren.xml');
                if (fs.existsSync(g)) fs.unlinkSync(g);
                o.wrenOnix = nativeCli(['export', g, S.O, L.entity, String(S.wren)]);
                o.wrenOnix.written = fs.existsSync(g) ? fs.statSync(g).size : 0;
            }
            o.dRows = subRows(S.D);
            fact('cli', o);
        }

        // ------------------------------------------------------------------ omp: Rule 12a's series line, Rule 11 (control)
        if (on('omp') && isOMP) {
            const o = {};
            const f = S.files.okapi;
            if (f) {
                const x = fs.readFileSync(f, 'utf8');
                S.files.zzz = outFile('s14-series-zzz.xml');
                fs.writeFileSync(S.files.zzz, nativeWithSeries(x, {from: 'Okapi field notes', to: 'Zed book', path: 'zzz', title: 'Zed Series'}));
                S.files.wombat = outFile('s14-wombat.xml');
                fs.writeFileSync(S.files.wombat, nativeWithUnknownElement(x, {element: L.entity, from: 'Okapi field notes', to: 'Wombat notes'}));
                save();
                await as(S.mgr, S.B);
                await step(o, 'importZzz', () => importFile(S.B, S.files.zzz, 'omp-b-zzz'));
                o.seriesDb = sql(app, `select s.series_id, s.path, (select setting_value from series_settings x where x.series_id = s.series_id and setting_name = 'title' limit 1) from series s where s.press_id = ${ctxId(S.B)}`).split('\n');
                await step(o, 'seriesGrid', async () => {
                    const {SectionsTab} = require('../../../pages/SectionsPages.js');
                    const tab = new SectionsTab(page, S.B, {tab: 'Series', addLabel: 'Add Series', locale: 'en'});
                    await tab.goto();
                    await snap('omp-b-series');
                    return flat(await tab.grid().innerText().catch(() => null), 600);
                });
                await step(o, 'importWombat', () => importFile(S.B, S.files.wombat, 'omp-b-wombat'));
                await step(o, 'f35', async () => {
                    const f35 = path.resolve(REPO, process.env.F35_DIR || '.reports/issues-h21f/h21f', `a26-file-export-f35-out-${app.name}.xml`);
                    return fs.existsSync(f35) ? importFile(S.B, f35, 'omp-b-f35') : 'no 3.5 file';
                });
                await step(o, 'tabs', async () => { await openNative(S.B); return await tabList(); });
                await signOut(page).catch(() => {});
            }
            fact('omp', o);
        }
        // Rule 11's 3.5 file on OJS and OPS too
        if (on('sections') && !isOMP) {
            const o = {};
            await as(S.mgr, S.B);
            await step(o, 'f35', async () => {
                const f35 = path.resolve(REPO, process.env.F35_DIR || '.reports/issues-h21f/h21f', `a26-file-export-f35-out-${app.name}.xml`);
                return fs.existsSync(f35) ? importFile(S.B, f35, 'sections-b-f35') : 'no 3.5 file';
            });
            await step(o, 'tabs', async () => { await openNative(S.B); return await tabList(); });
            await signOut(page).catch(() => {});
            fact('f35', o);
        }
    } catch (e) {
        fact('error', flat(e.stack, 1500));
        await snap('error').catch(() => {});
    } finally {
        fact('dialogs', dialogs);
        await close();
    }
});
