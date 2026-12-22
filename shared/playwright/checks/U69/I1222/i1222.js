// U69 claim check I1222 (incidentals row 2026-12-21, from the U13 claim check I1221): the book page's "Downloads" chart
// counts only downloads made on or after the day the book was first published. Spec:
// docs/specs/U69-monograph-landing-page.md, Rule 20 with 20a and 20b, register A28 and A29, notes n, td19, td27; the
// article's wording is U13 Rule 17b. OMP alone (OJS and OPS are U13's, ../../U13/I1221/i1221.js, whose page readers
// this file copies). Records; asserts nothing: the reader judges.
//
// Run (OMP, under the slot's lock, in the background; r1 then r2, each seeds afresh):
//   PROBE_FEATURE=U69 PROBE_AGENT=ccI1222 PROBE_RUN=r1 bin/app-lock.sh shared omp -- node bin/probe.js omp \
//     shared/playwright/checks/U69/I1222/i1222.js
//   PHASES=seed,read,stats,cache,theme (the default: all, in this order) re-runs named phases on the run's saved
//   state, outFile('state.json') (`state-<run>-omp.json` in .reports/U69/ccI1222/), written by `seed` and read by the
//   others. Every read is in outFile('facts.json'). No other script, no PART.
//
// Scratch press (tag i69i1222…, Default Theme, bar chart; manager {t}mgr, reader {t}rdr, author {t}au). Every book has
// one free "PDF" format ("Book Manuscript"), its downloads seeded with `usage[]`:
//   oT published today, downloads 40 days back (4) and 10 days back (2);
//   oM published today, 40 days back alone (4);  oD published today, earlier this month alone (2) (from the 2nd on);
//   oP published the 15th three months back: the 20th of the month before (5), the 5th of its month (3), the day before
//      (6), its day (1), the 25th (7), 40 days back (4), 10 days back (2);
//   oL published 2024-03-05: 2024-02-10 (9), 2024-03-02 (4), 2024-03-20 (6), 2025-06-10 (5), 10 days back (2);
//   oN published like oP, never downloaded; oK published 2024-03-05, never downloaded (the button with no downloads);
//   oA published like oP, a "Book Manuscript" PDF (3 yesterday) and an "Appendix" file (4 yesterday), and a chapter
//      with its own page;
//   oC published like oP, 2 downloads 10 days back (20b);
//   oF published like oP, then its stored date moved to the 1st of next month (A29's empty chart, which the screens give
//      on a 1st only: a proxy, a database date).
// Phases: seed; read (signed out, every book; "All time" / "Last 12 months" pressed; headings and accessibility tree
// on oN and oA; the chapter's page; the Reader and the manager on oP); stats (manager, Statistics › Monographs, the
// table and "Files": the downloads the chart leaves out are counted there); cache (20b: oC first opened, its PDF
// pressed by a visitor (the usage log read) and the page reloaded; a processed day's row added through sql() as the
// loader would write it; reload, a fresh browser, admin's "Delete Data Caches", a fresh browser); theme (the manager
// leaves the option once unsaved, then saves line, "Do not display…", bar, oP and the chapter page read after each).
// Never in CI.
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, outFile, sql, usageLog, axExposure} =
    require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const on = (p) => !process.env.PHASES || process.env.PHASES.split(',').includes(p);
const flat = (s, n = 400) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const daysAgo = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return ymd(d); };
/** The `day` of the month `delta` months from now (UTC). */
const monthDay = (delta, day) => { const d = new Date(); return ymd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, day))); };
const sect = async (name, fn) => { try { await fn(); } catch (e) { console.log(`[i1222] [${name} FAILED]`, flat(e.stack || e.message, 900)); } };
async function snap(page, name) {
    let s;
    try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
    record(name, s);
    await shot(page, name).catch(() => {});
    return s;
}

// ------------------------------------------------------------------ page readers
/** The "Downloads" chart as the page holds it (settled: waits for Chart.js to have the chart). */
async function readChart(page, id) {
    for (let i = 0; i < 20; i++) {
        const ok = await page.evaluate(() => typeof Chart !== 'undefined' && !!document.querySelector('canvas.usageStatsGraph') && !!Chart.getChart(document.querySelector('canvas.usageStatsGraph'))).catch(() => false);
        if (ok) break;
        await sleep(250);
    }
    return page.evaluate((id) => {
        const f = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const vis = (e) => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));
        const section = document.querySelector('section.item.downloads_chart');
        const canvas = document.querySelector('canvas.usageStatsGraph');
        const S = typeof pkpUsageStats === 'undefined' ? null : pkpUsageStats;
        const data = S && S.data && S.data.Submission ? S.data.Submission[id] || null : null;
        let drawn = null;
        if (canvas && typeof Chart !== 'undefined' && Chart.getChart) {
            const c = Chart.getChart(canvas);
            if (c) drawn = {type: c.config.type, labels: (c.data.labels || []).map(String), values: c.data.datasets[0] ? c.data.datasets[0].data.map(Number) : null,
                points: c.getDatasetMeta(0).data.length};
        }
        const btn = document.querySelector('button.usageStatsToggle');
        const m = 'Download data is not yet available.';
        const holders = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').includes(m));
        return {section: !!section, sectionInMain: !!(section && section.closest('.main_entry')), heading: section ? f((section.querySelector('h2') || {}).innerText) : null,
            headingClass: section && section.querySelector('h2') ? section.querySelector('h2').className : null,
            canvas: !!canvas, canvasSize: canvas ? [canvas.clientWidth, canvas.clientHeight] : null, data: data ? {data: data.data, total: data.total, label: data.label} : null,
            chartType: S && S.config ? S.config.chartType : null, drawn, toggle: btn ? {text: f(btn.textContent), visible: vis(btn), inValue: !!btn.closest('.value')} : null,
            noStats: {elements: holders.length, visible: holders.filter(vis).length, unavailableNodes: document.querySelectorAll('.usageStatsUnavailable').length},
            visibleText: section ? f(section.innerText) : null};
    }, id).catch((e) => ({err: flat(e.message, 200)}));
}
/** Headings in document order, and the accessibility tree between the first two "Downloads" headings. */
async function headings(page) {
    const dom = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3')].map((h) => ({tag: h.tagName, text: (h.innerText || h.textContent || '').replace(/\s+/g, ' ').trim(),
        sr: !!h.closest('.pkp_screen_reader') || h.classList.contains('pkp_screen_reader'), cls: h.className}))).catch(() => null);
    const cdp = await page.context().newCDPSession(page);
    let ax = null;
    try {
        const {nodes} = await cdp.send('Accessibility.getFullAXTree');
        const byId = new Map(nodes.map((n) => [n.nodeId, n]));
        const root = nodes.find((n) => !n.parentId) || nodes[0];
        const seq = [];
        const walk = (n) => {
            if (!n.ignored) {
                const role = n.role && n.role.value;
                const name = n.name && n.name.value ? String(n.name.value).replace(/\s+/g, ' ').trim() : '';
                if (role && !/^(generic|none|InlineTextBox|RootWebArea|LineBreak)$/.test(role)) {
                    const lvl = (n.properties || []).find((p) => p.name === 'level');
                    if (!(role === 'StaticText' && seq.length && seq[seq.length - 1].name === name)) seq.push({role, name: name.slice(0, 80), level: lvl ? lvl.value.value : undefined});
                }
            }
            for (const id of n.childIds || []) { const k = byId.get(id); if (k) walk(k); }
        };
        walk(root);
        const idx = seq.map((x, i) => (x.role === 'heading' && /^Downloads$/.test(x.name) ? i : -1)).filter((i) => i >= 0);
        ax = {downloadsHeadings: idx.length, levels: idx.map((i) => seq[i].level),
            between: idx.length >= 2 ? seq.slice(idx[0] + 1, idx[1]).filter((x) => x.role !== 'StaticText' || x.name) : null,
            afterSecond: idx.length >= 2 ? seq.slice(idx[1] + 1, idx[1] + 6) : null,
            headingsAll: seq.filter((x) => x.role === 'heading').map((x) => `${x.level}:${x.name}`), canvasNodes: seq.filter((x) => /canvas|img|image/i.test(x.role)).length};
    } catch (e) { ax = {err: flat(e.message, 200)}; } finally { await cdp.detach().catch(() => {}); }
    return {dom, ax};
}

forEachApp(async (app) => {
    if (app.name !== 'omp') { console.log('[i1222] OMP only'); return; }
    const run = process.env.PROBE_RUN || 'r0';
    const statePath = outFile('state.json'), factsPath = outFile('facts.json');
    const S = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const F = fs.existsSync(factsPath) ? JSON.parse(fs.readFileSync(factsPath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { F[k] = v; fs.writeFileSync(factsPath, JSON.stringify(F, null, 1)); console.log(`[i1222 ${run}] ${k}:`, flat(JSON.stringify(v), 2500)); };
    const book = (k, rest = '') => app.url(`/index.php/${S.path}/en/catalog/book/${S.items[k].id}${rest}`);
    const metrics = (id) => sql(app, `SELECT to_char(date,'YYYY-MM-DD')||'|'||assoc_type||'|'||sum(metric) FROM metrics_submission WHERE submission_id=${id} GROUP BY date, assoc_type ORDER BY 1`).split('\n').filter(Boolean);
    const readItem = async (page, k, name, {heads = false, rest = ''} = {}) => {
        const r = await page.goto(book(k, rest)); await idle(page); await sleep(600);
        const o = {status: r ? r.status() : null, url: rel(page.url()), chart: rest ? null : await readChart(page, S.items[k].id)};
        if (rest) o.noChart = {section: await page.locator('.downloads_chart').count(), canvas: await page.locator('canvas').count(), downloadsHeadings: await page.getByRole('heading', {name: 'Downloads', exact: true}).count(), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 120)};
        if (heads) { o.axSection = await axExposure(page, 'section.item.downloads_chart, .item.downloads_chart').catch((e) => ({err: flat(e.message, 120)})); o.headings = await headings(page); }
        await snap(page, name);
        return o;
    };
    const brief = (c) => (c && c.drawn ? {type: c.drawn.type, bars: c.drawn.labels.map((l, i) => `${l}=${c.drawn.values ? c.drawn.values[i] : '?'}`), toggle: c.toggle && c.toggle.visible ? c.toggle.text : null, server: c.data} : c);

    // ================================================================ seed
    if (on('seed')) await sect('seed', async () => {
        for (const k of Object.keys(S)) delete S[k];
        const t = tag('i69i1222');
        const today = ymd(new Date()), day = new Date().getUTCDate(), pubP = monthDay(-3, 15);
        const ctx = await app.api.createContext({tag: t, context: {name: `U69 I1222 ${t}`, acronym: 'I1222', contactName: 'I1222 Contact', contactEmail: `${t}c@mail.test`},
            themeOptions: {displayStats: 'bar'},
            users: [{username: `${t}mgr`, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'}, {username: `${t}rdr`, roles: ['reader'], givenName: 'Remy', familyName: 'Reader'},
                {username: `${t}au`, roles: ['author'], givenName: 'Alba', familyName: 'Author'}]});
        Object.assign(S, {tag: t, path: ctx.path || t, contextId: ctx.contextId, today, items: {}});
        const pdf = {name: 'PDF', file: 'article.pdf', genre: 'Book Manuscript'};
        const books = {
            oT: {datePublished: today, usage: [{daysAgo: 40, fileViews: [4]}, {daysAgo: 10, fileViews: [2]}]},
            oM: {datePublished: today, usage: [{daysAgo: 40, fileViews: [4]}]},
            ...(day >= 2 ? {oD: {datePublished: today, usage: [{date: daysAgo(Math.min(10, day - 1)), fileViews: [2]}]}} : {}),
            oP: {datePublished: pubP, usage: [[monthDay(-4, 20), 5], [monthDay(-3, 5), 3], [monthDay(-3, 14), 6], [pubP, 1], [monthDay(-3, 25), 7], [daysAgo(40), 4], [daysAgo(10), 2]].map(([date, v]) => ({date, fileViews: [v]}))},
            oL: {datePublished: '2024-03-05', usage: [['2024-02-10', 9], ['2024-03-02', 4], ['2024-03-20', 6], ['2025-06-10', 5], [daysAgo(10), 2]].map(([date, v]) => ({date, fileViews: [v]}))},
            oN: {datePublished: pubP}, oK: {datePublished: '2024-03-05'},
            oA: {datePublished: pubP, publicationFormats: [pdf, {name: 'Extra', file: 'article.pdf', genre: 'Appendix'}], usage: [{daysAgo: 1, fileViews: [3, 4]}], chapters: [{title: 'A chapter page', page: true, authors: [`${t}au`]}]},
            oC: {datePublished: pubP, usage: [{daysAgo: 10, fileViews: [2]}]},
            oF: {datePublished: pubP, usage: [{daysAgo: 10, fileViews: [2]}]},
        };
        for (const [k, b] of Object.entries(books)) {
            const r = await app.api.createSubmission({tag: `${t}${k.toLowerCase()}`, context: S.path, submitter: `${t}au`, submitted: true, published: true, title: `I1222 Book ${k}`, publicationFormats: [pdf], ...b});
            S.items[k] = {id: r.submissionId, pub: r.publicationId, datePublished: b.datePublished, chapters: r.chapters, metrics: metrics(r.submissionId)};
            save();
        }
        sql(app, `UPDATE publications SET date_published='${monthDay(1, 1)}' WHERE publication_id=${S.items.oF.pub}`);
        S.items.oF.storedDate = sql(app, `SELECT date_published FROM publications WHERE publication_id=${S.items.oF.pub}`).trim();
        save();
        fact('seed', S);
        note(`I1222 ${run}: press ${S.path} (Default Theme, bar), books ${Object.entries(S.items).map(([k, v]) => `${k}=${v.id}`).join(', ')}; downloads per i1222.js header; oF's date moved to ${S.items.oF.storedDate} in the database.`);
    });
    if (!S.items) { console.log('[i1222] no state: run the seed phase first'); return; }

    // ================================================================ read: Rules 20, 20a
    if (on('read')) await sect('read', async () => {
        const {page, close} = await launch(app);
        try {
            for (const k of Object.keys(S.items).filter((x) => x !== 'oC')) await sect(`read ${k}`, async () => {
                const o = await readItem(page, k, `read-${k}`, {heads: ['oN', 'oA'].includes(k)});
                o.brief = brief(o.chart);
                if (o.chart && o.chart.toggle) {
                    await loc(page, 'Book page: chart button "All time"', page.getByRole('button', {name: 'All time', exact: true}));
                    await page.getByRole('button', {name: 'All time', exact: true}).click(); await sleep(700);
                    o.allTime = brief(await readChart(page, S.items[k].id));
                    await snap(page, `read-${k}-alltime`);
                    await page.getByRole('button', {name: 'Last 12 months', exact: true}).click(); await sleep(700);
                    o.last12 = brief(await readChart(page, S.items[k].id));
                    await snap(page, `read-${k}-last12`);
                }
                fact(`read ${k}`, o);
            });
            fact('read oA chapter page', await readItem(page, 'oA', 'read-oA-chapter', {rest: `/chapter/${S.items.oA.chapters[0].id}`}));
        } finally { await close(); }
        for (const who of ['rdr', 'mgr']) {
            const R = await launch(app);
            try {
                await signIn(R.page, `${S.tag}${who}`, {contextPath: S.path}); await idle(R.page);
                const o = await readItem(R.page, 'oP', `read-oP-as-${who}`);
                fact(`read oP as ${who}`, brief(o.chart));
            } finally { await R.close(); }
        }
    });

    // ================================================================ stats: the same downloads on the Statistics page
    if (on('stats')) await sect('stats', async () => {
        const {page, close} = await launch(app);
        const out = {};
        try {
            await signIn(page, `${S.tag}mgr`, {contextPath: S.path}); await idle(page);
            await page.goto(app.url(`/index.php/${S.path}/en/stats/publications/publications`));
            await idle(page); await sleep(1200);
            out.heading = flat(await page.locator('h1').first().innerText().catch(() => null), 80);
            out.range = flat(await page.locator('.pkpDateRange__current').first().innerText().catch(() => null), 80);
            out.head = await page.locator('.pkpStats__panel table thead th').allInnerTexts().then((x) => x.map((y) => flat(y, 60)));
            out.rows = await page.locator('.pkpStats__panel table tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td,th')].map((td) => td.innerText.replace(/\s+/g, ' ').trim())));
            await snap(page, 'stats-monographs');
            const files = page.getByRole('button', {name: 'Files', exact: true}).first();
            const tl = page.waitForResponse((x) => /\/stats\/publications\/timeline/.test(x.url()), {timeout: 15_000}).catch(() => null);
            await files.click();
            const r = await tl;
            const j = r ? await r.json().catch(() => null) : null;
            out.files = {status: r ? r.status() : null, nonZero: Array.isArray(j) ? j.filter((p) => p.value) : j};
            await idle(page); await sleep(800);
            await snap(page, 'stats-monographs-files');
        } finally { await close(); }
        fact('stats', out);
    });

    // ================================================================ cache: Rule 20b
    if (on('cache')) await sect('cache', async () => {
        const out = {};
        const C = S.items.oC;
        const chart = async (page) => brief(await readChart(page, C.id));
        const fresh = async (name) => { const B = await launch(app); try { return brief((await readItem(B.page, 'oC', name)).chart); } finally { await B.close(); } };
        const clearCaches = async (name) => {
            const D = await launch(app);
            try {
                await signIn(D.page, 'admin');
                await D.page.goto(app.url('/index.php/index/en/admin')); await idle(D.page);
                const btn = D.page.getByRole('button', {name: 'Delete Data Caches', exact: true});
                await loc(D.page, 'Administration: "Delete Data Caches"', btn);
                const [r] = await Promise.all([D.page.waitForResponse((x) => x.url().includes('clearDataCache'), {timeout: T}).catch(() => null), btn.click()]);
                await D.page.waitForLoadState('load'); await idle(D.page);
                const s = await snap(D.page, name);
                return {status: r ? r.status() : null, notices: s.notices};
            } finally { await D.close(); }
        };
        const A = await launch(app);
        try {
            out.first = brief((await readItem(A.page, 'oC', 'cache-01-first-opening')).chart);
            const ul = usageLog(app, {contextId: S.contextId}); const from = ul.mark();
            const link = A.page.locator('.item.files a').filter({hasText: 'PDF'}).first();
            await loc(A.page, 'Book page: the format\'s file link', link);
            await link.click();
            await A.page.waitForURL(/catalog\/view\//, {timeout: T}).catch(() => {});
            await idle(A.page); await sleep(2500);
            await snap(A.page, 'cache-02-pdf-opened');
            out.opened = {url: rel(A.page.url()), usageLines: ul.since(from).map((l) => ({assocType: l.assocType, submissionFileId: l.submissionFileId || null, url: rel(l.canonicalUrl || '')}))};
        } finally { await A.close(); }
        out.clearAfterOpening = await clearCaches('cache-03-cleared');
        out.unprocessed = await fresh('cache-04-opened-file-not-processed');
        // the row the loader would compile for yesterday's downloads (3), on the seeded file
        const [cid, rep, sf, ft, at] = sql(app, `SELECT context_id||'|'||coalesce(representation_id::text,'NULL')||'|'||coalesce(submission_file_id::text,'NULL')||'|'||coalesce(file_type::text,'NULL')||'|'||assoc_type FROM metrics_submission WHERE submission_id=${C.id} AND submission_file_id IS NOT NULL LIMIT 1`).trim().split('|');
        sql(app, `INSERT INTO metrics_submission (load_id, context_id, submission_id, representation_id, submission_file_id, file_type, assoc_type, date, metric) VALUES ('usage_events_${daysAgo(1).replace(/-/g, '')}.log', ${cid}, ${C.id}, ${rep}, ${sf}, ${ft}, ${at}, '${daysAgo(1)}', 3)`);
        out.rowsAfterInsert = metrics(C.id);
        out.freshAfterRow = await fresh('cache-05-row-fresh-browser');
        const G = await launch(app);
        try {
            await readItem(G.page, 'oC', 'cache-06-row-open');
            await G.page.reload(); await idle(G.page); await sleep(600);
            out.reloadAfterRow = await chart(G.page);
            await snap(G.page, 'cache-07-row-reload');
        } finally { await G.close(); }
        out.clearAfterRow = await clearCaches('cache-08-cleared-again');
        out.afterClear = await fresh('cache-09-after-clear');
        fact('cache', out);
    });

    // ================================================================ theme: "while … is on a chart" (Rule 20)
    if (on('theme')) await sect('theme', async () => {
        const out = {dialogs: []};
        const radio = {bar: /^Use bar type/, line: /^Use line type/, none: /^Do not display/};
        const {page, close} = await launch(app);
        page.on('dialog', async (d) => { out.dialogs.push({type: d.type(), message: flat(d.message(), 200)}); await d.accept().catch(() => {}); });
        const panel = () => page.locator('[role="tabpanel"]#theme').first();
        const checked = () => panel().locator('.pkpFormField').filter({hasText: /Usage statistics display options/}).first().locator('input[type=radio]').evaluateAll((is) => is.filter((i) => i.checked).map((i) => i.value)).catch((e) => flat(e.message, 100));
        const openTheme = async () => {
            await page.goto(app.url(`/index.php/${S.path}/en/management/settings/website`)); await idle(page);
            for (const id of ['appearance', 'theme']) {
                const b = page.locator(`#${id}-button`).first();
                await b.waitFor({timeout: T});
                if ((await b.getAttribute('aria-selected')) !== 'true') { await b.click(); await idle(page); }
            }
            await panel().getByRole('radio').first().waitFor({timeout: T}); await sleep(400);
        };
        try {
            await signIn(page, `${S.tag}mgr`, {contextPath: S.path}); await idle(page);
            await openTheme();
            out.initial = await checked();
            await snap(page, 'theme-01-initial');
            await panel().getByRole('radio', {name: radio.line}).check();
            await page.locator('#setup-button').first().click(); await idle(page); await sleep(500);
            await snap(page, 'theme-02-setup-tab-unsaved');
            await page.goto(app.url(`/index.php/${S.path}/en/management/settings/context`)); await idle(page);
            await openTheme();
            out.afterLeavingUnsaved = await checked();
            for (const k of ['line', 'none', 'bar']) {
                await openTheme();
                await panel().getByRole('radio', {name: radio[k]}).check();
                const w = page.waitForResponse((r) => r.request().method() !== 'GET' && /\/api\/v1\//.test(r.url()), {timeout: T}).catch(() => null);
                await panel().getByRole('button', {name: 'Save', exact: true}).last().click();
                const r = await w;
                await idle(page); await sleep(800);
                await snap(page, `theme-saved-${k}`);
                const V = await launch(app);
                try {
                    const o = await readItem(V.page, 'oP', `theme-oP-${k}`);
                    out[k] = {save: r ? r.status() : null, section: o.chart.section, canvas: o.chart.canvas, chart: brief(o.chart), chapter: (await readItem(V.page, 'oA', `theme-chapter-${k}`, {rest: `/chapter/${S.items.oA.chapters[0].id}`})).noChart};
                } finally { await V.close(); }
            }
        } finally { await close(); }
        fact('theme', out);
    });
});
