// PR review check — pkp/pkp-lib#13767 round 6 (still the order evidence in round 7), "Save citations ordering from the editor":
// ui-library#1053 471c7a26b3 + pkp-lib#13776 4fa0ade593 + ojs#6060 3377a3e840. A "Body Text" save sends
// `citationOrder` (the cited references in the style's bibliography order) and the server rewrites the
// version's `citations.seq` to it, uncited references last in their earlier order.
//
//   PROBE_FEATURE=pr-13767 PROBE_AGENT=pr PROBE_RUN=<side> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13767/order.js
//   LEGS=ieee,apa,api   runs only the named legs (state kept in state-ojs.json; delete it for a fresh seed)
//
// Legs (each on its own submission):
//   ieee  Third cited in paragraph 1, Beta in paragraph 2, Save: the posted citationOrder, the seq order (API, DB),
//         the References page reached in the page (no reload) and after a reload, the side panel after a reload;
//         a second save: the body-text file rows before and after (the old file's row and disk file gone)
//   apa   First, Beta, Third cited; APA, Save; IEEE again, Save: the seq order after each
//   api   PUT bodyText through the API: a malformed citationOrder (string, object, nested array), another
//         publication's citation id, no bodyText at all: the status and the seq order after each
// No assertions: facts per leg go to result files; the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, shot, record, idle, tag, outDir, apiAs, sql} = require('../../../probe');

const T = 30_000;
const ONLY = (process.env.LEGS || '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (leg) => !ONLY.length || ONLY.includes(leg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 3000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[13767]', ...a);
const statePath = (app) => path.join(outDir(), `state-${app.name}.json`);

const REFS = [
    'Alpha, A. (2020). First reference title. Journal of Tests, 1(1), 1-2.',
    'Beta, B. (2021). Second reference title. Journal of Tests, 2(2), 3-4.',
    'Alpha, A. (2020). Third reference title. Journal of Tests, 3(1), 5-6.',
    'An unstructured reference written as free text only, 1999.',
];
const STRUCT = {
    0: {title: 'First reference title', authors: [{givenName: 'Ann', familyName: 'Alpha'}], date: '2020-03-04', sourceName: 'Journal of Tests', sourceType: 'journal', type: 'journal-article', volume: '1', issue: '1', firstPage: '1', lastPage: '2'},
    1: {title: 'Second reference title', authors: [{givenName: 'Bob', familyName: 'Beta'}], date: '2021-05-06', sourceName: 'Journal of Tests', sourceType: 'journal', type: 'journal-article', volume: '2', issue: '2', firstPage: '3', lastPage: '4'},
    2: {title: 'Third reference title', authors: [{givenName: 'Ann', familyName: 'Alpha'}], date: '2020-07-08', sourceName: 'Journal of Tests', sourceType: 'journal', type: 'journal-article', volume: '3', issue: '1', firstPage: '5', lastPage: '6'},
};
const short = (raw) => (/(First|Second|Third) reference/.exec(raw || '') || [null, 'Unstructured'])[1];

forEachApp(async (app) => {
    const S = fs.existsSync(statePath(app)) ? JSON.parse(fs.readFileSync(statePath(app), 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath(app), JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); log(k, JSON.stringify(v).slice(0, 2000)); };

    if (!S.seeded) {
        const t = tag('o13767');
        const p = `${t}j`;
        const r1 = await app.api.createContext({tag: p, context: {name: `PR13767 journal ${p}`, acronym: 'PRCO', contactName: 'PR Contact', contactEmail: `${p}c@mail.test`},
            users: [{username: `${p}mgr`, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'}, {username: `${p}au`, roles: ['author'], givenName: 'Ava', familyName: 'Author'}]});
        S.J = {path: r1.path || p, mgr: `${p}mgr`, au: `${p}au`};
        S.s = {};
        for (const k of ['ieee', 'apa', 'api', 'other']) {
            const r = await app.api.createSubmission({tag: `${t}${k}`, context: S.J.path, submitter: S.J.au, title: `PR13767 ${k} ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s[k] = {id: r.submissionId, pub: r.publicationId};
        }
        S.seeded = true;
        save();
        fact('seed', S);
    }
    const J = S.J;

    const {page, close} = await launch(app);
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(flat(m.text(), 300)); });
    page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + flat(e.message, 300)));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    const posts = [];
    page.on('request', (r) => {
        if (r.method() !== 'GET' && /\/bodyText/.test(r.url())) posts.push({url: r.url().replace(/^https?:\/\/[^/]+/, ''), body: r.postData()});
    });
    await signIn(page, J.mgr);

    const pageUrl = (s, key) => app.url(`/index.php/${J.path}/dashboard/editorial?workflowSubmissionId=${s.id}&workflowMenuKey=publication_${s.pub}_${key}`);
    const R = () => page.locator('.sciflow-body-text').first();
    const editor = () => page.locator('sciflow-editor [contenteditable]').first();
    const refs = () => R().locator('details[data-sidebar-section="references"]');
    const styleSelect = () => R().locator('#sciflow-citation-style');
    const citeBtn = (needle) => refs().locator('li').filter({hasText: needle}).first().getByRole('button', {name: 'Cite'});

    async function structure(s) {
        await page.goto(pageUrl(s, 'bodyText'));
        await idle(page);
        // The citations list API is a summary without rawCitation or seq: the publication's own GET carries both.
        const pubData = await (await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}`)).json();
        const items = (pubData.citations || []).slice().sort((a, b) => a.seq - b.seq);
        for (const [i, f] of Object.entries(STRUCT)) await apiAs(page, 'PUT', `submissions/${s.id}/publications/${s.pub}/citations/${items[Number(i)].id}`, f);
        s.ids = Object.fromEntries(items.map((c) => [short(c.rawCitation), c.id]));
        save();
    }
    // The version's references by seq, as the API and the database give them.
    async function order(s) {
        const pubCites = (await (await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}`)).json()).citations || [];
        const api = pubCites.map((c) => `${short(c.rawCitation)}:${c.seq}`);
        const db = sql(app, `select citation_id, seq from citations where publication_id = ${s.pub} order by seq`).split('\n')
            .map((l) => { const [id, seq] = l.split('|'); const n = Object.entries(s.ids || {}).find(([, v]) => String(v) === id); return `${n ? n[0] : id}:${seq}`; });
        const pub = await (await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}`)).json();
        return {api, db, citationsRaw: flat(pub.citationsRaw, 400)};
    }
    async function open(s) {
        await page.goto(pageUrl(s, 'bodyText'));
        await idle(page);
        await editor().waitFor({state: 'visible', timeout: T});
        await page.waitForFunction(() => { const el = document.querySelector('#sciflow-citation-style'); return el && !el.disabled; }, null, {timeout: T}).catch(() => {});
        await sleep(800);
    }
    async function panel(name) {
        const st = await page.evaluate(() => {
            const f = (x) => (x || '').replace(/\s+/g, ' ').trim();
            const sec = document.querySelector('.sciflow-body-text details[data-sidebar-section="references"]');
            const ed = document.querySelector('sciflow-editor [contenteditable]');
            return {
                groups: sec ? [...sec.querySelectorAll('section')].map((g) => ({heading: f(g.querySelector('h4') && g.querySelector('h4').innerText), items: [...g.querySelectorAll('li')].map((li) => f(li.innerText).slice(0, 70))})) : null,
                cites: ed ? [...ed.querySelectorAll('cite')].map((c) => f(c.innerText)) : null,
                unsaved: /Unsaved Changes/.test(document.body.innerText),
            };
        });
        fact(name, st);
        await shot(page, name).catch(() => {});
        return st;
    }
    async function referencesPage(name) {
        // The References page's rows, top to bottom.
        await page.waitForSelector('table tbody tr', {timeout: T}).catch(() => {});
        await sleep(800);
        const rows = await page.evaluate(() => [...document.querySelectorAll('table tbody tr')].map((tr) => (tr.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean));
        fact(name, rows);
        await shot(page, name).catch(() => {});
        return rows;
    }
    const lineStart = async (n) => {
        await editor().click();
        await page.keyboard.press('ControlOrMeta+Home');
        for (let i = 0; i < n; i++) await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Home');
        await sleep(300);
    };
    async function paragraphs(n) {
        await editor().click();
        await page.keyboard.press('ControlOrMeta+End');
        for (let i = 1; i <= n; i++) {
            await page.keyboard.type(`Para ${i}.`);
            if (i < n) await page.keyboard.press('Enter');
        }
        await sleep(300);
    }
    async function saveDoc() {
        const n = posts.length;
        await R().getByRole('button', {name: 'Save', exact: true}).first().click();
        for (let i = 0; i < 60 && posts.length === n; i++) await sleep(250);
        await idle(page);
        await sleep(800);
        const p = posts[posts.length - 1];
        try {
            const m = /name="bodyText"\r\n\r\n([\s\S]*?)\r\n--/.exec(p.body || '');
            const j = JSON.parse(m ? m[1] : p.body);
            return {keys: Object.keys(j), citationStyle: j.citationStyle, citationOrder: j.citationOrder};
        } catch (e) { return {error: String(e.message), raw: flat(p && p.body, 400)}; }
    }
    async function chooseStyle(value) {
        if (!(await styleSelect().isVisible().catch(() => false))) {
            await refs().locator('summary').click();
            await sleep(500);
        }
        await styleSelect().selectOption(value);
        await page.waitForFunction(() => { const el = document.querySelector('#sciflow-citation-style'); return el && !el.disabled; }, null, {timeout: T}).catch(() => {});
        await sleep(1000);
    }
    const bodyFiles = (s) => sql(app, `select f.file_id, f.path from submission_files sf join files f on f.file_id = sf.file_id where sf.submission_id = ${s.id} and f.mimetype = 'application/json' order by f.file_id`)
        .split('\n').filter(Boolean);
    const filesDir = (() => {
        const config = fs.readFileSync(path.isAbsolute(app.configFile) ? app.configFile : path.join(__dirname, '../../../../..', app.configFile), 'utf8');
        return (config.match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
    })();
    const jsonFilesOnDisk = (s) => sql(app, `select path from files where path like '%/${s.id}/%' and mimetype = 'application/json'`).split('\n').filter(Boolean);
    const diskJson = (s) => {
        // Every .json under the submission's folder, whatever the files table says.
        const rows = sql(app, `select path from files where path like '%/${s.id}/%' limit 1`).split('\n').filter(Boolean);
        const any = rows[0] || bodyFiles(s)[0]?.split('|')[1];
        if (!any || !filesDir) return null;
        const dir = path.join(filesDir, any.split('/').slice(0, -1).join('/'));
        return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
    };

    // ------------------------------------------------------------------ ieee
    if (want('ieee')) {
        const s = S.s.ieee;
        await structure(s);
        fact('ieee.before', await order(s));
        await open(s);
        await paragraphs(2);
        await lineStart(0);
        await citeBtn('Third reference title').click();
        await sleep(600);
        await lineStart(1);
        await citeBtn('Second reference title').click();
        await sleep(600);
        await panel('ieee.beforeSave');
        fact('ieee.save1', await saveDoc());
        fact('ieee.after1', await order(s));
        await panel('ieee.afterSave1');
        fact('ieee.files1', {rows: bodyFiles(s), disk: diskJson(s)});
        // The References page, reached through the page's own menu (no reload).
        const link = page.getByRole('link', {name: 'References', exact: true}).first();
        if (await link.isVisible().catch(() => false)) {
            await link.click();
            await idle(page);
            await referencesPage('ieee.referencesInPage');
        } else fact('ieee.referencesInPage', 'no References link visible');
        await page.goto(pageUrl(s, 'citations'));
        await idle(page);
        await referencesPage('ieee.referencesReload');
        await open(s);
        await panel('ieee.reloaded');
        // A second save: the earlier file's row and disk file.
        await editor().click();
        await page.keyboard.press('ControlOrMeta+End');
        await page.keyboard.type(' More.');
        fact('ieee.save2', await saveDoc());
        fact('ieee.files2', {rows: bodyFiles(s), disk: diskJson(s), jsonRows: jsonFilesOnDisk(s)});
        fact('ieee.after2', await order(s));
    }

    // ------------------------------------------------------------------ apa
    if (want('apa')) {
        const s = S.s.apa;
        await structure(s);
        await open(s);
        await paragraphs(3);
        await lineStart(0);
        await citeBtn('Second reference title').click();
        await sleep(500);
        await lineStart(1);
        await citeBtn('Third reference title').click();
        await sleep(500);
        await lineStart(2);
        await citeBtn('First reference title').click();
        await sleep(500);
        fact('apa.ieeeSave', await saveDoc());
        fact('apa.ieeeOrder', await order(s));
        await panel('apa.ieee');
        await chooseStyle('apa');
        fact('apa.apaSave', await saveDoc());
        fact('apa.apaOrder', await order(s));
        await panel('apa.apa');
        await open(s);
        await panel('apa.apaReloaded');
        await chooseStyle('ieee');
        fact('apa.ieeeAgainSave', await saveDoc());
        fact('apa.ieeeAgainOrder', await order(s));
    }

    // ------------------------------------------------------------------ api
    if (want('api')) {
        const s = S.s.api;
        const o = S.s.other;
        await structure(s);
        await page.goto(pageUrl(o, 'bodyText'));
        await idle(page);
        const otherIds = ((await (await apiAs(page, 'GET', `submissions/${o.id}/publications/${o.pub}`)).json()).citations || []).map((c) => c.id);
        const doc = {type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text: 'API.'}]}]};
        const put = async (name, body) => {
            const r = await apiAs(page, 'PUT', `submissions/${s.id}/publications/${s.pub}/bodyText`, body);
            fact(`api.${name}`, {status: r.status(), body: flat(await r.text(), 300), order: (await order(s)).db});
        };
        await page.goto(pageUrl(s, 'bodyText'));
        await idle(page);
        fact('api.start', await order(s));
        const ids = s.ids;
        await put('valid', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: [String(ids.Third), String(ids.Second)]})});
        await put('otherPublication', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: [String(otherIds[3]), String(ids.First)]})});
        fact('api.otherPublicationUntouched', (await order(o)).db);
        await put('string', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: 'abc'})});
        await put('object', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: {a: 1}})});
        await put('nested', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: [[1]]})});
        await put('nullEntry', {bodyText: JSON.stringify({doc, citationStyle: 'ieee', citationOrder: [null, String(ids.Second)]})});
        await put('notJson', {bodyText: 'not json'});
        await put('missing', {});
    }

    fact('consoleErrors', consoleErrors.slice(0, 20));
    await close();
});
