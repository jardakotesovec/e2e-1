// U45 claim check, incidentals chunk I1 (2026-12-14): Settings › "DOIs" page, "Issues" tab, "Export DOIs" on a chosen
// issue (incidentals row dated 2026-12-09, pkp/pkp-lib#13170's walks: "e.temporaryFileIds is not iterable").
// Spec: docs/specs/U45-dois.md Rule 24 (534–552, "Bulk Actions", A22), Rule 29 "Export DOIs" (597–632, f-a13, q51,
// f-ojs2, OJS5, OJS13), Rule 29b (705–733, the Crossref file).
//
// OJS (issues have DOIs only there): a scratch journal (tag prefix u45i1d14 + the run) with a published issue
// holding a published article and an unpublished issue; as its Journal Manager on screen: DOIs Setup ("Articles" and
// "Issues" ticked, prefix), both agency plugins ticked, then per agency (Crossref, then DataCite) the Registration
// block saved and, with the fleet's `[cli] tar` at both ends ('/bin/tar' as shipped, then empty), "Export DOIs" on the
// "Issues" tab (published issue; unpublished issue; nothing ticked) and on the "Articles" tab (the positive control).
// A sweep: "Select All" / "Select None" / "Expand all" / "Collapse all", A22's held press, the export window left
// stuck by a script error ("Cancel", the button again, a reload), the Registration tab left with an unsaved change.
// Each export records the window, the request and its answer, downloads, notices, page errors, every visible window
// after, the server log, and the agency file the server built in the files dir's temp/ (kept with outFile()).
// OMP and OPS: read-only controls on the dataset's own press / server (the DOIs page's tabs, "Bulk Actions").
//
// The dataset fleet (harness.md "Dataset fleets"); the run edits the fleet's config file (`[cli] tar`) and puts it
// back to its value at start in `finally`; a fleet reset writes it afresh. Run each PROBE_RUN alone (the tar line is
// fleet-wide):
//   npm run fleet-prep -- --feature U45-ds4 --dataset 4 --reset --notes U45      (or --take when the number is held)
//   PROBE_FEATURE=U45-ds4 PROBE_NOTES_FEATURE=U45 PROBE_AGENT=ccI1 PROBE_RUN=r1 \
//     bin/app-lock.sh shared ojs,omp,ops -- node bin/probe.js all shared/playwright/checks/U45/I1/i1.js
//   then PROBE_RUN=r2. Outputs: .reports/U45-ds4/ccI1/ (i1-facts-<run>-<app>.json, i1-NNN-* snapshots, run record).
// PART=extra (a second pair of runs, x1 and x2): on a fresh scratch journal, Rule 24's six actions with nothing ticked on
// the "Issues" tab (Crossref), then DataCite and the work's "Article" DOI cleared on the DOIs page, exported with tar at
// both ends. The galley kind ticked at Setup is unticked by the Crossref save (Rule 35, A6), so the galley carries no DOI:
// this drives Rule 29's "published work whose DOI was cleared and whose galleys carry none", not OJS5. Same run line with PART=extra PROBE_RUN=x1.
// No other script or env part is needed. No assertions: the script records, the report reads the records.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, sql, serverLog, outFile} = require('../../../probe');

const T = 30_000;
const RUN = process.env.PROBE_RUN || 'r0';
const T0 = Date.now();
const REPO = path.resolve(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const strip = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
const PART = process.env.PART || 'main';
const TITLE = 'hkrb forest trees &amp; <i>shrubs</i>';
const SUBTITLE = 'rocks &amp; sand';

/** The fleet config's `[cli] tar` line: read, or set ('' leaves it empty). The app reads the config per request. */
function tarLine(app, value) {
    const file = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
    const text = fs.readFileSync(file, 'utf8');
    const re = /^(\[cli\][\s\S]*?^)(tar\s*=.*)$/m;
    const m = text.match(re);
    if (!m) throw new Error(`no [cli] tar line in ${file}`);
    if (value === undefined) return m[2];
    fs.writeFileSync(file, text.replace(re, `$1${value}`));
    return value;
}
function filesDir(app) {
    const file = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
    return (fs.readFileSync(file, 'utf8').match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
}
/** Agency files (crossrefplugin-*, dataciteplugin-*) the server wrote in temp/ at or after `since` (ms). */
function builtFiles(app, since) {
    const dir = path.join(filesDir(app), 'temp');
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => /^(crossref|datacite)(plugin)?-/.test(f))
        .map((f) => ({f: path.join(dir, f), m: fs.statSync(path.join(dir, f)).mtimeMs}))
        .filter((x) => x.m >= since - 1000).sort((a, b) => a.m - b.m).map((x) => x.f);
}

forEachApp(async (app) => {
    const log = (...a) => console.log(`[i1 ${app.name} ${RUN} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
    const fact = (k, v) => { record('i1-facts', {[k]: v}, {merge: true}); log(k, JSON.stringify(v).slice(0, 1500)); };
    const {DoisPage, DoiSettings, recordNotices} = require(path.join(__dirname, '../../../pages/DoisPages.js'));
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    await recordNotices(page);
    const bad = [], pageErrors = [], consoleErr = [], dialogs = [], downloads = [];
    page.on('response', (r) => { if (r.status() >= 400) bad.push({at: Date.now(), status: r.status(), m: r.request().method(), url: strip(r.url()).slice(0, 220)}); });
    page.on('pageerror', (e) => pageErrors.push({at: Date.now(), text: flat(e.message, 300)}));
    page.on('console', (m) => { if (m.type() === 'error') consoleErr.push({at: Date.now(), text: flat(m.text(), 300)}); });
    page.on('dialog', async (dg) => { dialogs.push({at: Date.now(), type: dg.type(), message: flat(dg.message(), 200)}); await dg.accept().catch(() => {}); });
    page.on('download', (dl) => downloads.push({at: Date.now(), dl}));
    const since = (arr, t0) => arr.filter((e) => e.at >= t0).map(({at, ...x}) => x);
    const takeNotices = () => page.evaluate(() => { const w = /** @type {any} */ (window); const n = w.__doiNotices || []; w.__doiNotices = []; return n; }).catch(() => []);
    let snapN = 0;
    async function snap(name, extra) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), text: {}, screenError: flat(e.message, 200)}; }
        if (extra) s.facts = extra;
        const n = `i1-${String(++snapN).padStart(3, '0')}-${name}`;
        record(n, s);
        await shot(page, n).catch(() => {});
        return `${n}-${RUN}-${app.name}`;
    }
    /** Every visible window: its heading and words. */
    const windows = () => page.getByRole('dialog').evaluateAll((els) => els.filter((e) => e.offsetParent !== null || e.getClientRects().length)
        .map((e) => ({title: ((e.querySelector('h1,h2,h3,[class*="title"]') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
            text: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600),
            buttons: [...e.querySelectorAll('button')].map((b) => (b.innerText || '').replace(/\s+/g, ' ').trim() + (b.disabled ? ' [disabled]' : '')).filter(Boolean)}))).catch(() => []);
    const tickedCount = () => page.locator('.doiListPanel:visible .listPanel__item--doi input[type="checkbox"]:checked').count().catch(() => null);
    const rowsRead = () => page.locator('.doiListPanel:visible .listPanel__item--doi').evaluateAll((els) => els.map((e) => ({id: e.id,
        text: ((e.querySelector('.listPanel__itemTitle') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
        badge: ((e.querySelector('.doiListItem__itemMetadata--badge') || {}).innerText || '').trim()}))).catch(() => []);

    try {
        if (app.name !== 'ojs') {
            // ---------------------------------------------------------------- read-only controls (OMP, OPS)
            const o = {};
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            const d = new DoisPage(page, app.contextPath);
            await page.goto(app.url(`/index.php/${app.contextPath}/dois`));
            await idle(page).catch(() => {});
            await sleep(800);
            o.snap = await snap('control-dois-page');
            o.tabs = (await d.tabs().allInnerTexts().catch(() => [])).map((x) => flat(x, 60));
            o.issuesTab = await d.tab('Issues').count();
            o.menu = await d.bulkLabels().catch((e) => `ERR ${flat(e.message, 160)}`);
            o.menuSnap = await snap('control-bulk-menu');
            await d.closeBulkActions().catch(() => {});
            await loc(page, 'DOIs page kind tabs', d.tabs());
            fact('control', o);
            return;
        }

        // -------------------------------------------------------------------- seeds (OJS)
        const tarAtStart = tarLine(app);
        fact('tarAtStart', tarAtStart);
        const t = tag(`u45i1d14${RUN.replace(/\W/g, '')}`);
        const people = [['mg', ['manager'], 'Mona', 'Manager'], ['au', ['author'], 'Ada', 'Lovelace']];
        const res = await app.api.createContext({tag: t, context: {name: `U45 I1 ${t}`, acronym: 'IONE', contactName: 'I1 Contact',
            contactEmail: `${t}c@mail.test`, country: 'CA'}, users: people.map(([u, r, g, f]) => ({username: `${t}${u}`, roles: r, givenName: g, familyName: f})),
        issues: [{volume: 1, number: 1, year: 2025, published: true}, {volume: 1, number: 2, year: 2026}], publisherInstitution: 'I1 Press', onlineIssn: '0378-5955'});
        const C = {path: res.path || t, id: res.contextId, mg: `${t}mg`, au: `${t}au`};
        fact('seed.context', {path: C.path, id: C.id, issues: res.issues});
        const sub = {tag: `${C.path}w1`, context: C.path, submitter: C.au, title: TITLE, subtitle: SUBTITLE, published: true,
            galleys: [{label: 'PDF', file: 'article.pdf'}], issue: {volume: 1, number: 1, year: 2025}};
        let w;
        try { w = await app.api.createSubmission(sub); } catch (e) {
            fact('seed.subtitleRefused', flat(e.message, 400));
            delete sub.subtitle;
            w = await app.api.createSubmission(sub);
        }
        const W = {id: w.submissionId, pub: w.publicationId};
        const issues = sql(app, `select issue_id, published from issues where journal_id=${C.id} order by issue_id`).split('\n').filter(Boolean).map((l) => l.split('|'));
        const PUB = Number(issues.find((x) => x[1] === '1')[0]), UNPUB = Number(issues.find((x) => x[1] === '0')[0]);
        fact('seed.work', {W, PUB, UNPUB, issues});
        const dbDois = () => sql(app, `select d.doi_id, d.doi, d.status, coalesce('pub'||p.publication_id,''), coalesce('galley'||g.galley_id,''), coalesce('issue'||i.issue_id,'') from dois d left join publications p on p.doi_id=d.doi_id left join publication_galleys g on g.doi_id=d.doi_id left join issues i on i.doi_id=d.doi_id where d.context_id=${C.id} order by 1`).split('\n').filter(Boolean);

        await signIn(page, C.mg, {contextPath: C.path});
        await idle(page).catch(() => {});
        const settings = new DoiSettings(page, C.path);
        const d = new DoisPage(page, C.path);

        // -------------------------------------------------------------------- DOIs Setup on screen
        {
            const o = {};
            await settings.goto('Setup');
            await idle(page).catch(() => {});
            o.kindsBefore = await settings.kinds();
            o.snapBefore = await snap('setup-before');
            if (!(await settings.enableBox().isChecked())) await settings.enableBox().check();
            for (const k of ['Articles', 'Issues', ...(PART === 'extra' ? ['Article galleys, such as a published PDF'] : [])]) if (!(await settings.kindBox(k).isChecked())) await settings.kindBox(k).check();
            await settings.prefixBox().fill('10.1234');
            const r = await settings.pressSave(settings.setup);
            o.save = r.status();
            await sleep(800);
            o.snapAfter = await snap('setup-saved');
            o.stored = sql(app, `select string_agg(setting_name || '=' || setting_value, '; ') from journal_settings where journal_id=${C.id} and setting_name in ('doiPrefix','enabledDoiTypes','enableDois')`);
            fact('setup', o);
        }
        // the two agency plugins
        {
            const o = {};
            for (const p of ['crossrefplugin', 'dataciteplugin']) {
                await settings.gotoPlugins(p);
                if (!(await settings.pluginBox(p).isChecked())) await settings.setPluginEnabled(p, true);
                o[p] = await settings.pluginBox(p).isChecked();
            }
            o.snap = await snap('plugins');
            fact('plugins', o);
        }

        async function registration(agency) {
            const o = {agency};
            await settings.goto('Registration');
            await idle(page).catch(() => {});
            await settings.chooseAgency(agency);
            await idle(page).catch(() => {});
            await sleep(400);
            if (agency === 'Crossref') {
                await settings.field('depositorName').fill('I1 Depositor');
                await settings.field('depositorEmail').fill(`${t}dep@mail.test`);
            } else {
                await settings.field('username').fill('I1SYMBOL');
                await settings.field('password').fill('i1-pass');
            }
            const r = await settings.pressSave(settings.registration);
            o.save = r.status();
            o.body = flat(await r.text().catch(() => ''), 300);
            await sleep(800);
            o.notices = await takeNotices();
            o.snap = await snap(`registration-${agency.toLowerCase()}`);
            o.stored = sql(app, `select string_agg(setting_name || '=' || setting_value, '; ') from journal_settings where journal_id=${C.id} and setting_name = 'registrationAgency'`);
            fact(`registration.${agency}`, o);
        }

        async function openList(tab) {
            await d.goto().catch(async (e) => { fact('goto.err', flat(e.message, 200)); await page.goto(d.url()); await idle(page).catch(() => {}); });
            if (tab === 'Issues') await d.openTab('Issues').catch((e) => fact('openTab.err', flat(e.message, 200)));
            await idle(page).catch(() => {});
            await sleep(400);
        }

        /** "Export DOIs" on `ids` of `tab`: window, request, answer, downloads, windows after, files built; then how it closes. */
        async function exportCase(key, tab, ids) {
            const type = tab === 'Issues' ? 'issue' : 'submission';
            const o = {key, tab, ids, tar: tarLine(app)};
            await openList(tab);
            await takeNotices();
            if (ids.length) await d.tick(ids, type);
            o.menu = await d.bulkLabels().catch((e) => `ERR ${flat(e.message, 120)}`);
            o.menuDescription = flat(await d.bulkDescription().innerText().catch(() => null), 100);
            await d.closeBulkActions().catch(() => {});
            const dialog = await d.chooseBulkAction('Export DOIs');
            o.window = flat(await dialog.innerText().catch(() => ''), 600);
            o.windowButtons = (await dialog.getByRole('button').allInnerTexts().catch(() => [])).map((x) => flat(x, 40));
            o.windowSnap = await snap(`${key}-window`);
            const t0 = Date.now();
            const slog = serverLog(app), m0 = slog.mark();
            const reqs = [];
            const onResp = async (r) => { if (/\/api\/v1\/dois\//.test(r.url()) && !/\/api\/v1\/dois\?/.test(r.url())) reqs.push({m: r.request().method(), status: r.status(), url: strip(r.url()), body: flat(await r.text().catch(() => null), 400)}); };
            page.on('response', onResp);
            const acted = page.waitForResponse((r) => /\/api\/v1\/dois\/(submissions|issues)\/export/.test(r.url()), {timeout: T}).catch(() => null);
            await dialog.getByRole('button', {name: 'Export DOIs', exact: true}).click();
            const r = await acted;
            o.request = r ? {status: r.status(), url: strip(r.url()), method: r.request().method(), override: r.request().headers()['x-http-method-override'] || null,
                post: flat(r.request().postData(), 300), body: flat(await r.text().catch(() => null), 700)} : null;
            await sleep(4000);
            page.off('response', onResp);
            o.doiRequests = reqs;
            o.windowsAfter = await windows();
            o.exportWindowOpen = await dialog.isVisible().catch(() => false);
            o.exportWindowButtonsAfter = o.exportWindowOpen ? await dialog.locator('button').evaluateAll((bs) => bs.map((b) => (b.innerText || '').trim() + (b.disabled ? ' [disabled]' : ''))).catch(() => []) : null;
            o.errorWindow = (await d.errorDialog().isVisible().catch(() => false)) ? flat(await d.errorDialog().innerText().catch(() => ''), 1200) : null;
            o.notices = await takeNotices();
            o.pageErrors = since(pageErrors, t0);
            o.consoleErrors = since(consoleErr, t0);
            o.bad = since(bad, t0);
            o.dialogs = since(dialogs, t0);
            o.downloads = [];
            for (const x of downloads.filter((x) => x.at >= t0)) {
                const e = {suggested: x.dl.suggestedFilename(), url: strip(x.dl.url()), failure: await x.dl.failure().catch((err) => flat(err.message))};
                if (!e.failure) { const f = outFile(`i1-${key}-${e.suggested}`); await x.dl.saveAs(f).catch(() => {}); if (fs.existsSync(f)) e.bytes = fs.statSync(f).size; }
                o.downloads.push(e);
            }
            o.serverLog = slog.since(m0, {only: `/${C.path}/`}).slice(0, 10);
            o.tickedAfter = await tickedCount();
            o.jqueryActive = await page.evaluate(() => (window.jQuery ? window.jQuery.active : null)).catch(() => null);
            o.built = builtFiles(app, t0).map((f) => {
                const kept = outFile(`i1-${key}-${path.basename(f)}`);
                fs.copyFileSync(f, kept);
                const xml = fs.readFileSync(f, 'utf8');
                return {file: path.basename(f), kept: path.relative(REPO, kept), bytes: xml.length,
                    titles: [...xml.matchAll(/<title>[\s\S]*?<\/title>|<subtitle>[\s\S]*?<\/subtitle>/g)].map((m) => m[0]).slice(0, 6),
                    dois: [...xml.matchAll(/<doi>([^<]*)<\/doi>|<identifier identifierType="DOI">([^<]*)<\/identifier>/g)].map((m) => m[1] || m[2]),
                    records: (xml.match(/<journal_article\b/g) || []).length + (xml.match(/<resource\b/g) || []).length,
                    issueBits: (xml.match(/<journal_issue>[\s\S]*?<\/journal_issue>/) || [null])[0]?.replace(/\s+/g, ' ').slice(0, 500) || null,
                    resourceType: (xml.match(/<resourceType[^>]*>[^<]*<\/resourceType>/) || [null])[0],
                    funding: /fundingReference/.test(xml)};
            });
            o.afterSnap = await snap(`${key}-after`);
            // how the window ends: an "Error" window's "OK"; a window still open: "Cancel" (a sweep: its own button again first, once)
            if (o.errorWindow) {
                await d.closeErrorDialog().catch((e) => { o.closeErr = flat(e.message, 200); });
                await sleep(600);
                o.windowsAfterOk = await windows();
                o.tickedAfterOk = await tickedCount();
            }
            if (o.exportWindowOpen && !o.errorWindow) {
                const t1 = Date.now();
                const again = page.waitForResponse((x) => /\/api\/v1\/dois\/(submissions|issues)\/export/.test(x.url()), {timeout: 8000}).catch(() => null);
                await dialog.getByRole('button', {name: 'Export DOIs', exact: true}).click({timeout: 5000}).catch((e) => { o.againClickErr = flat(e.message, 200); });
                const r2 = await again;
                await sleep(3000);
                o.pressedAgain = {status: r2 ? r2.status() : null, body: r2 ? flat(await r2.text().catch(() => null), 300) : null,
                    pageErrors: since(pageErrors, t1), notices: await takeNotices(), windows: await windows()};
                o.againSnap = await snap(`${key}-pressed-again`);
                const cancel = dialog.getByRole('button', {name: 'Cancel', exact: true});
                await cancel.click({timeout: 5000}).catch((e) => { o.cancelErr = flat(e.message, 200); });
                await sleep(1500);
                o.windowsAfterCancel = await windows();
                o.tickedAfterCancel = await tickedCount();
                o.cancelSnap = await snap(`${key}-after-cancel`);
            }
            await page.reload().catch(() => {});
            await idle(page).catch(() => {});
            if (tab === 'Issues') await d.openTab('Issues').catch(() => {});
            await sleep(500);
            o.tickedAfterReload = await tickedCount();
            o.rowsAfterReload = await rowsRead();
            fact(`export.${key}`, o);
            return o;
        }

        // ==================================================================== PART=extra
        if (PART === 'extra') {
            const tarSet = tarAtStart.replace(/^tar\s*=\s*/, '') || '/bin/tar';
            // Rule 24: each action with nothing ticked on the "Issues" tab (Crossref configured, prefix set)
            await registration('Crossref');
            {
                const o = {};
                for (const label of ['Export DOIs', 'Mark DOIs Registered', 'Mark DOIs Unregistered', 'Mark DOIs Needs Sync', 'Assign DOIs', 'Deposit DOIs']) {
                    const x = {};
                    await openList('Issues');
                    await takeNotices();
                    const t0 = Date.now();
                    x.menuDescription = flat(await (async () => { await d.openBulkActions(); return d.bulkDescription().innerText(); })().catch(() => null), 100);
                    await d.closeBulkActions().catch(() => {});
                    const dialog = await d.chooseBulkAction(label);
                    x.window = flat(await dialog.innerText().catch(() => ''), 500);
                    x.title = flat(await dialog.getByRole('heading').first().innerText().catch(() => null), 80);
                    x.buttons = (await dialog.getByRole('button').allInnerTexts().catch(() => [])).map((b) => flat(b, 40));
                    const acted = page.waitForResponse((r) => /\/api\/v1\/dois\//.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
                    await dialog.getByRole('button', {name: label, exact: true}).click();
                    const r = await acted;
                    x.request = r ? {status: r.status(), url: strip(r.url()), body: flat(await r.text().catch(() => null), 300)} : null;
                    await sleep(2500);
                    x.windowsAfter = await windows();
                    x.notices = await takeNotices();
                    x.pageErrors = since(pageErrors, t0);
                    x.snap = await snap(`zero-${label.toLowerCase().replace(/\s+/g, '-')}`);
                    if (await d.errorDialog().isVisible().catch(() => false)) {
                        await d.closeErrorDialog().catch(() => {});
                        await sleep(600);
                        x.windowsAfterOk = await windows();
                    }
                    o[label] = x;
                }
                o.dois = dbDois();
                fact('extra.zeroTicked', o);
            }
            // OJS5's export (lines 620–623): DataCite, the work's "Article" DOI cleared while its galley keeps one
            await registration('DataCite');
            {
                const o = {};
                await openList('Articles');
                await d.tick([W.id]);
                const dlg = await d.chooseBulkAction('Assign DOIs');
                o.assign = (await d.confirmAction(dlg, 'Assign DOIs').catch((e) => ({status: () => `ERR ${flat(e.message, 200)}`}))).status();
                o.doisAssigned = dbDois();
                await openList('Articles');
                const row = d.row(W.id);
                await d.expand(row, W.id);
                o.typesBefore = await d.doiTypes(row).catch(() => null);
                await d.startEditing(row);
                await d.doiBox(row, 'Article').fill('');
                o.clearSave = await d.saveEditing(row).catch((e) => `ERR ${flat(e.message, 200)}`);
                await sleep(800);
                o.clearedSnap = await snap('ojs5-article-doi-cleared');
                o.doisCleared = dbDois();
                fact('extra.ojs5.prep', o);
            }
            try {
                for (const [tk, tv] of [['tarset', `tar = ${tarSet}`], ['tarempty', 'tar =']]) {
                    tarLine(app, tv);
                    await exportCase(`x-dc-${tk}-ojs5-article`, 'Articles', [W.id]);
                }
            } finally {
                tarLine(app, tarAtStart);
                fact('tarRestored', tarLine(app));
            }
            fact('crashes', {server: bad.filter((b) => b.status >= 500), script: pageErrors});
            return;
        }

        // -------------------------------------------------------------------- Crossref
        await registration('Crossref');
        {
            const o = {};
            await openList('Articles');
            o.articlesSnap = await snap('xref-articles');
            o.articleRows = await rowsRead();
            await openList('Issues');
            o.issuesSnap = await snap('xref-issues');
            o.issueRows = await rowsRead();
            o.menuNothingTicked = await d.bulkLabels().catch((e) => `ERR ${flat(e.message, 120)}`);
            o.menuDescription = flat(await d.bulkDescription().innerText().catch(() => null), 100);
            await loc(page, 'Issues tab Bulk Actions items', d.bulkItems());
            await d.closeBulkActions().catch(() => {});
            // Assign DOIs to both issues (published and not), then to the work
            await d.tick([PUB, UNPUB], 'issue');
            const dlg = await d.chooseBulkAction('Assign DOIs');
            const r = await d.confirmAction(dlg, 'Assign DOIs', {list: 'issues'}).catch((e) => ({status: () => `ERR ${flat(e.message, 200)}`}));
            o.assignIssues = r.status();
            o.assignNotices = await takeNotices();
            await openList('Articles');
            await d.tick([W.id]);
            const dlg2 = await d.chooseBulkAction('Assign DOIs');
            const r2 = await d.confirmAction(dlg2, 'Assign DOIs').catch((e) => ({status: () => `ERR ${flat(e.message, 200)}`}));
            o.assignWork = r2.status();
            o.dois = dbDois();
            await openList('Issues');
            o.issueRowsAssigned = await rowsRead();
            o.assignedSnap = await snap('xref-issues-assigned');
            fact('xref.prep', o);
        }
        // the sweep: "Select All" / "Select None" / "Expand all" / "Collapse all", items of the "Bulk Actions" menu, on the Issues tab
        {
            const o = {};
            await openList('Issues');
            for (const label of ['Select All', 'Select None', 'Expand all', 'Collapse all']) {
                o[label] = {menuBefore: await d.bulkLabels().catch((e) => `ERR ${flat(e.message, 120)}`)};
                const item = d.bulkItem(label);
                o[label].count = await item.count();
                if (o[label].count) {
                    await item.first().click();
                    await sleep(1500);
                    o[label].menuOpenAfter = await d.bulkItems().count();
                    o[label].ticked = await tickedCount();
                    o[label].expanded = await page.locator('.doiListPanel:visible .listPanel__itemExpanded').count();
                    o[label].snap = await snap(`issues-${label.toLowerCase().replace(/\s+/g, '-')}`);
                }
                await d.closeBulkActions().catch(() => {});
            }
            fact('sweep.selectExpand', o);
        }
        // A22: the held press on "Export DOIs", the window answered ("Cancel") at once; and the plain click as control
        {
            const o = {};
            for (const mode of ['held', 'plain']) {
                await openList('Issues');
                await d.tick([PUB], 'issue');
                await d.openBulkActions();
                const item = d.bulkItem('Export DOIs');
                const box = await item.boundingBox();
                const x = box.x + box.width / 2, y = box.y + box.height / 2;
                await page.mouse.move(x, y);
                const tDown = Date.now();
                await page.mouse.down();
                if (mode === 'held') await sleep(250);
                await page.mouse.up();
                const dlg = d.dialog('Export DOIs');
                await dlg.waitFor({timeout: 5000}).catch(() => {});
                if (mode === 'plain') await sleep(2500);
                await dlg.getByRole('button', {name: 'Cancel', exact: true}).click({timeout: 5000}).catch((e) => { o[`${mode}CancelErr`] = flat(e.message, 200); });
                const answeredIn = Date.now() - tDown;
                await sleep(2500);
                o[mode] = {answeredInMs: answeredIn, menuItemsVisibleAfter: await d.bulkItems().count(), windows: await windows(), snap: await snap(`a22-${mode}`)};
            }
            fact('sweep.a22', o);
        }

        const tarSet = tarAtStart.replace(/^tar\s*=\s*/, '') || '/bin/tar';
        try {
            for (const [tk, tv] of [['tarset', `tar = ${tarSet}`], ['tarempty', 'tar =']]) {
                tarLine(app, tv);
                await exportCase(`xref-${tk}-issue-pub`, 'Issues', [PUB]);
                await exportCase(`xref-${tk}-article`, 'Articles', [W.id]);
                if (tk === 'tarset') {
                    await exportCase(`xref-${tk}-issue-unpub`, 'Issues', [UNPUB]);
                    await exportCase(`xref-${tk}-issue-none`, 'Issues', []);
                    await exportCase(`xref-${tk}-issue-both`, 'Issues', [PUB, UNPUB]);
                }
            }
            // -------------------------------------------------------------------- DataCite
            tarLine(app, `tar = ${tarSet}`);
            await registration('DataCite');
            for (const [tk, tv] of [['tarset', `tar = ${tarSet}`], ['tarempty', 'tar =']]) {
                tarLine(app, tv);
                await exportCase(`dc-${tk}-issue-pub`, 'Issues', [PUB]);
                await exportCase(`dc-${tk}-article`, 'Articles', [W.id]);
                if (tk === 'tarset') await exportCase(`dc-${tk}-issue-unpub`, 'Issues', [UNPUB]);
                if (tk === 'tarempty') await exportCase(`dc-${tk}-issue-none`, 'Issues', []);
            }
        } finally {
            tarLine(app, tarAtStart);
            fact('tarRestored', tarLine(app));
        }

        // the sweep: the Registration tab left with an unsaved change (side tab, then away)
        {
            const o = {};
            await settings.goto('Registration');
            await idle(page).catch(() => {});
            const t0 = Date.now();
            await settings.field('username').fill('I1CHANGED');
            await settings.field('username').blur();
            await settings.doisPanel.getByRole('tab', {name: 'Setup', exact: true}).click();
            await sleep(1500);
            o.afterSideTab = {windows: await windows(), dialogs: since(dialogs, t0), snap: await snap('registration-unsaved-sidetab')};
            await settings.doisPanel.getByRole('tab', {name: 'Registration', exact: true}).click();
            await sleep(800);
            o.valueBack = await settings.field('username').inputValue().catch(() => null);
            await page.goto(d.url()).catch((e) => { o.leaveErr = flat(e.message, 200); });
            await idle(page).catch(() => {});
            o.leave = {url: strip(page.url()), dialogs: since(dialogs, t0), snap: await snap('registration-unsaved-left')};
            o.stored = sql(app, `select setting_value from plugin_settings where context_id=${C.id} and plugin_name='dataciteplugin' and setting_name='username'`);
            fact('sweep.leaveUnsaved', o);
        }
        await loc(page, 'DOIs page "Error" window', d.errorDialog());
        fact('crashes', {server: bad.filter((b) => b.status >= 500), script: pageErrors});
        if (RUN === "r1") note(`ccI1 (2026-12-14, dataset fleet 4) An export window a script error leaves open is the DoisPage.dialog("Export DOIs") still visible after the PUT's 200; jQuery.active stays 1 after it, so idle() waits its 30 s once: read it with fixed sleeps. The fleet's [cli] tar line is set in config.test.ds<n>.inc.php (shared/playwright/checks/U45/I1/i1.js tarLine()); the app reads it per request.`);
    } catch (e) {
        fact('FAILED', flat(e.stack || e, 2000));
        await snap('zz-failed').catch(() => {});
    } finally {
        await close();
    }
});
