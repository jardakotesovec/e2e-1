// PR review check — pkp/pkp-lib#13767 round 7, "Convert citations to PDF" and the References refresh:
// ui-library#1053 27548a2c3c (83961c1769 refresh after a save, 27548a2c3c the PDF's references) + pkp-lib#13776
// 4fa0ade593 + ojs#6060 113e530718. The PDF preview (and the PDF galley made from it) ends with a
// "References" section listing the cited references as the style's bibliography; "Export to HTML" takes an
// option for the same, off by default.
//
//   PROBE_FEATURE=pr-13767 PROBE_AGENT=pr PROBE_RUN=<side> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13767/pdf.js
//   LEGS=refresh,pdf,apa,none,html   runs only the named legs (state kept in state-ojs.json; delete it for a fresh seed)
//
// Legs (each on its own submission):
//   refresh  Third cited in paragraph 1, Second in paragraph 2, Save; the References page reached through the
//            page's menu (no reload): its rows (round 6's item 3)
//   pdf      Third, Second and the unstructured reference cited (IEEE), unsaved: "Preview: PDF": the preview
//            document's References section; "Create PDF": the status, the version's galleys
//   apa      First, Second, Third cited, APA chosen, unsaved: the preview's References section
//   none     no citation in the text: the preview has no References section
//   html     "Export to HTML": the status, page errors, the bodyText POSTs, the galleys before and after
// No assertions: facts per leg go to result files; the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, shot, record, idle, tag, outDir, apiAs} = require('../../../probe');

const T = 30_000;
const ONLY = (process.env.LEGS || '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (leg) => !ONLY.length || ONLY.includes(leg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 3000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[13767]', ...a);
const statePath = (app) => path.join(outDir(), `state-pdf-${app.name}.json`);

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

forEachApp(async (app) => {
    const S = fs.existsSync(statePath(app)) ? JSON.parse(fs.readFileSync(statePath(app), 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath(app), JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); log(k, JSON.stringify(v).slice(0, 2500)); };

    if (!S.seeded) {
        const t = tag('p13767');
        const p = `${t}j`;
        const r1 = await app.api.createContext({tag: p, context: {name: `PR13767 PDF journal ${p}`, acronym: 'PRPD', contactName: 'PR Contact', contactEmail: `${p}c@mail.test`},
            users: [{username: `${p}mgr`, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'}, {username: `${p}au`, roles: ['author'], givenName: 'Ava', familyName: 'Author'}]});
        S.J = {path: r1.path || p, mgr: `${p}mgr`, au: `${p}au`};
        S.s = {};
        for (const k of ['refresh', 'pdf', 'apa', 'none', 'html']) {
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
        if (r.method() !== 'GET' && /\/bodyText/.test(r.url())) posts.push({url: r.url().replace(/^https?:\/\/[^/]+/, ''), type: r.headers()['content-type'], size: (r.postDataBuffer() || '').length});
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
        const pubData = await (await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}`)).json();
        const items = (pubData.citations || []).slice().sort((a, b) => a.seq - b.seq);
        for (const [i, f] of Object.entries(STRUCT)) await apiAs(page, 'PUT', `submissions/${s.id}/publications/${s.pub}/citations/${items[Number(i)].id}`, f);
    }
    async function open(s) {
        await page.goto(pageUrl(s, 'bodyText'));
        await idle(page);
        await editor().waitFor({state: 'visible', timeout: T});
        await page.waitForFunction(() => { const el = document.querySelector('#sciflow-citation-style'); return el && !el.disabled; }, null, {timeout: T}).catch(() => {});
        await sleep(800);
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
    async function cite(needles) {
        for (const [i, n] of needles.entries()) {
            await lineStart(i);
            await citeBtn(n).click();
            await sleep(500);
        }
    }
    async function saveDoc() {
        const n = posts.length;
        await R().getByRole('button', {name: 'Save', exact: true}).first().click();
        for (let i = 0; i < 60 && posts.length === n; i++) await sleep(250);
        await idle(page);
        await sleep(800);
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
    async function exportAction(name) {
        await R().getByRole('button', {name: 'Export'}).first().click();
        await sleep(300);
        await page.getByRole('menuitem', {name}).first().click();
        await sleep(1500);
        await idle(page);
    }
    // The preview iframe's document: its References section and the text's citations.
    async function preview(name) {
        await page.locator('.body-text-pdf-preview iframe').first().waitFor({state: 'attached', timeout: T}).catch(() => {});
        await sleep(1500);
        const srcdoc = await page.locator('.body-text-pdf-preview iframe').first().getAttribute('srcdoc').catch(() => null);
        const frame = page.frameLocator('.body-text-pdf-preview iframe').first();
        const st = await frame.locator('body').evaluate((body) => {
            const f = (x) => (x || '').replace(/\s+/g, ' ').trim();
            const sections = [...body.querySelectorAll('section')].map((s) => ({
                heading: f(s.querySelector('h1,h2') && s.querySelector('h1,h2').textContent),
                entries: [...s.children].filter((c) => !/^H[1-6]$/.test(c.tagName)).map((c) => ({tag: c.tagName, html: c.innerHTML.slice(0, 300), text: f(c.textContent).slice(0, 160)})),
                headingStyle: (() => { const h = s.querySelector('h1'); if (!h) return null; const cs = getComputedStyle(h); return {marginTop: cs.marginTop, fontSize: cs.fontSize, textAlign: cs.textAlign}; })(),
            }));
            const firstH1 = body.querySelector('h1');
            return {
                sections,
                cites: [...body.querySelectorAll('cite, [data-citation], .citation')].map((c) => f(c.textContent)),
                headings: [...body.querySelectorAll('h1,h2,h3')].map((h) => `${h.tagName}:${f(h.textContent).slice(0, 60)}`),
                firstH1MarginTop: firstH1 ? getComputedStyle(firstH1).marginTop : null,
                text: f(body.innerText).slice(0, 1500),
            };
        }).catch((e) => ({error: String(e.message)}));
        st.srcdocHasSection = srcdoc ? /<section/.test(srcdoc) : null;
        fact(name, st);
        await shot(page, name).catch(() => {});
        return st;
    }
    const galleys = async (s) => ((await (await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}`)).json()).galleys || [])
        .map((g) => `${g.id}:${g.label}:${g.file ? g.file.mimetype : g.submissionFileId}`);

    // ------------------------------------------------------------------ refresh
    if (want('refresh')) {
        const s = S.s.refresh;
        await structure(s);
        await open(s);
        await paragraphs(2);
        await cite(['Third reference title', 'Second reference title']);
        await saveDoc();
        const link = page.getByRole('link', {name: 'References', exact: true}).first();
        if (await link.isVisible().catch(() => false)) {
            await link.click();
            await idle(page);
            await page.waitForSelector('table tbody tr', {timeout: T}).catch(() => {});
            await sleep(800);
            const rows = await page.evaluate(() => [...document.querySelectorAll('table tbody tr')].map((tr) => (tr.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean));
            fact('refresh.referencesInPage', rows);
            await shot(page, 'refresh.referencesInPage').catch(() => {});
        } else fact('refresh.referencesInPage', 'no References link visible');
    }

    // ------------------------------------------------------------------ pdf
    if (want('pdf')) {
        const s = S.s.pdf;
        await structure(s);
        await open(s);
        await paragraphs(3);
        await cite(['Third reference title', 'Second reference title', 'unstructured reference']);
        fact('pdf.galleysBefore', await galleys(s));
        await exportAction(/Preview: PDF/);
        await preview('pdf.preview');
        const n = posts.length;
        await page.getByRole('button', {name: 'Create PDF'}).click();
        for (let i = 0; i < 240; i++) {
            const st = flat(await page.locator('.body-text-pdf-preview [role="status"]').first().innerText().catch(() => ''));
            if (/saved|Unable/.test(st)) break;
            await sleep(500);
        }
        fact('pdf.createStatus', flat(await page.locator('.body-text-pdf-preview [role="status"]').first().innerText().catch(() => '')));
        fact('pdf.posts', posts.slice(n));
        fact('pdf.galleysAfter', await galleys(s));
        await shot(page, 'pdf.created').catch(() => {});
    }

    // ------------------------------------------------------------------ apa
    if (want('apa')) {
        const s = S.s.apa;
        await structure(s);
        await open(s);
        await paragraphs(3);
        await cite(['Second reference title', 'Third reference title', 'First reference title']);
        await chooseStyle('apa');
        await exportAction(/Preview: PDF/);
        await preview('apa.preview');
    }

    // ------------------------------------------------------------------ none
    if (want('none')) {
        const s = S.s.none;
        await open(s);
        await paragraphs(2);
        await exportAction(/Preview: PDF/);
        await preview('none.preview');
    }

    // ------------------------------------------------------------------ html
    if (want('html')) {
        const s = S.s.html;
        await structure(s);
        await open(s);
        await paragraphs(2);
        await cite(['Third reference title', 'Second reference title']);
        await saveDoc();
        fact('html.galleysBefore', await galleys(s));
        const e0 = consoleErrors.length;
        const n = posts.length;
        await exportAction('Export to HTML');
        await sleep(3000);
        fact('html.status', flat(await R().locator('[role="status"]').allInnerTexts().catch(() => []), 300));
        fact('html.errors', consoleErrors.slice(e0));
        fact('html.posts', posts.slice(n));
        fact('html.galleysAfter', await galleys(s));
        await shot(page, 'html.after').catch(() => {});
    }

    fact('consoleErrors', consoleErrors.slice(0, 20));
    await close();
});
