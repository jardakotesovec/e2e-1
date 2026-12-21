// U13 claim check, chunk I1221 (housekeeping 2026-12-21): the incidentals row of 2026-12-18 on the
// Default Theme's "Downloads" chart (Rule 17 with 17a–17c, register A17 and A18, notes l, f-a17,
// f-a18): the chart draws only downloads made on or after the article's first publication date
// (`ThemePlugin::downloadStatsCacheMiss()` `dateStart`, shared with Eidos, U76 Rule 35).
// docs/process/briefs/claim-check.md; brief .reports/hk1221/brief-U13.md.
//
// Run (per app, under the slot's lock; OJS and OPS drive, OMP is the read-only control):
//   PROBE_RUN=r1 PROBE_NOTES_FEATURE=U13 PROBE_FEATURE=U13 PROBE_AGENT=ccI1221 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U13/I1221/i1221.js
//   PROBE_RUN=r2 …        (the second run: new scratch contexts, its own files)
//   the same with `shared ops` / `node bin/probe.js ops`, and `shared omp` / `… omp` (phase omp alone)
//   PHASES=seed,read,stats,cache,theme (OJS, OPS) or PHASES=omp (OMP) re-runs named phases on the
//   run's saved state; `seed` always makes fresh contexts.
//
// No other script, no PART. State between phases: outFile('state.json')
// (`state-<run>-<app>.json` in .reports/U13/ccI1221/), written by `seed` (and `omp`), read by every
// later phase. Every read is in outFile('facts.json') and the `fact-*` records.
//
// Scratch context (OJS journal / OPS server; Default Theme, "Usage statistics display options" line on
// OJS, bar on OPS; OJS issue Vol. 1 No. 1 published 2024-01-10), every item with one "PDF" galley,
// downloads seeded with `usage[]` (scenarios.md; U64 Rules 2 and 5):
//   bT published today, downloads 40 and 10 days back (the row's own case);
//   bM published today, downloads 40 days back alone (an earlier month);
//   bD published today, downloads earlier this month alone;
//   bP published the 15th three months back: downloads the 20th of the month before (5), the 5th of
//      its month (3), its day (1), the 25th (7), 40 days back (4), 10 days back (2);
//   bL published 2024-03-05: 2024-02-10 (9), 2024-03-20 (6), 2025-06-10 (5), 10 days back (2);
//   bY published the 15th of last December: the 20th (3), 10 days back (2);
//   bJ published the 5th of this January: the 10th (1);
//   bN published like bP, never downloaded; bR the same with two references (A17's other end);
//   bW published like bP with "PDF", "Word" and a "Data Set" galley: 3, 2 and 4 downloads yesterday;
//   bC published like bP, 2 downloads 10 days back (17c: a row for yesterday is added after the
//      first opening, as the loader would compile it, through the kit's sql());
//   bF dated the 15th of next month (A18's later month; OJS 2 downloads 10 days back).
// OMP control: a press (Default Theme, line) with a book published like bP (downloads the 20th of the
// month before (5) and 10 days back (2)), one never downloaded, and one published today with downloads
// 40 and 10 days back.
//
// Phases: seed; read (signed out every item, the Reader and the Manager on bP; "All time" / "Last 12
// months" on bL and bY; headings and accessibility tree on bN and bR; bW's PDF opened in the reader
// and its Word downloaded, the usage log read); stats (Manager, Statistics › Articles/Preprints, the
// table and "Files"); cache (17c: bC first opened, the row added, reload, a fresh browser, the Manager
// at Administration's address, admin "Delete Data Caches", a fresh browser and a reload); theme (the
// Manager switches the option to the other chart type, leaving the tab once unsaved first, then to
// "Do not display…", then back); omp.
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, outFile, sql, usageLog, axExposure} =
    require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.PHASES ? process.env.PHASES.split(',') : null;
const on = (p) => !ONLY || ONLY.includes(p);
const log = (...a) => console.log('[i1221]', ...a);
const flat = (s, n = 400) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const J = (o) => JSON.stringify(o);
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const daysAgo = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return ymd(d); };
/** The `day` of the month `delta` months from now (UTC). */
const monthDay = (delta, day) => { const d = new Date(); const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, day)); return ymd(x); };

async function sect(name, fn) {
    try { await fn(); } catch (e) { log(`[${name} FAILED]`, flat(e.stack || e.message, 900)); }
}
async function snap(page, name, extra) {
    let s;
    try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
    if (extra) s.extra = extra;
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
/** The page as the server sent it: does it carry the chart's section and the sentence? */
async function rawPage(page) {
    return page.request.get(page.url()).then(async (res) => {
        const html = await res.text();
        return {status: res.status(), noStatsInMarkup: html.includes('Download data is not yet available.'), chartSection: html.includes('downloads_chart'),
            statsScript: /usage-stats-chart/.test(html)};
    }).catch((e) => ({error: flat(e.message, 120)}));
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
    const isOJS = app.name === 'ojs';
    const isOPS = app.name === 'ops';
    const isOMP = app.name === 'omp';
    const run = process.env.PROBE_RUN || 'r0';
    const statePath = outFile('state.json');
    const factsPath = outFile('facts.json');
    const S = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const F = fs.existsSync(factsPath) ? JSON.parse(fs.readFileSync(factsPath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { F[k] = v; fs.writeFileSync(factsPath, JSON.stringify(F, null, 1)); record(`fact-${k}`, v); log(`FACT ${app.name} ${k}:`, flat(J(v), 3000)); };
    const view = isOPS ? 'preprint/view' : (isOMP ? 'catalog/book' : 'article/view');
    const PDF = isOPS ? 'preprint.pdf' : 'article.pdf';
    const DOCX = isOPS ? 'preprint.docx' : 'article.docx';
    const itemURL = (id) => app.url(`/index.php/${S.path}/en/${view}/${id}`);

    /** Open an item's page in `page` and read its chart. */
    const readItem = async (page, key, name, {raw = false, heads = false} = {}) => {
        const A = S.items[key];
        const r = await page.goto(itemURL(A.id)); await idle(page);
        await sleep(600);
        const o = {status: r ? r.status() : null, url: rel(page.url())};
        o.chart = await readChart(page, A.id);
        if (heads) {
            o.axSection = await axExposure(page, 'section.item.downloads_chart').catch((e) => ({err: flat(e.message, 120)}));
            o.axCanvas = await axExposure(page, 'canvas.usageStatsGraph').catch((e) => ({err: flat(e.message, 120)}));
            o.headings = await headings(page);
        }
        if (raw) o.raw = await rawPage(page);
        await snap(page, name);
        return o;
    };

    // ================================================================ OMP: the read-only control
    if (isOMP) {
        if (on('omp')) await sect('omp', async () => {
            const t = tag('u13i1221o');
            const pubP = monthDay(-3, 15);
            const ctx = await app.api.createContext({tag: t, context: {name: `U13 I1221 OMP ${t}`, acronym: 'IOMP', contactName: 'I1221 Contact', contactEmail: `${t}c@mail.test`},
                themeOptions: {displayStats: 'line'},
                users: [{username: `${t}au`, roles: ['author'], givenName: 'Oda', familyName: 'Author'}, {username: `${t}mgr`, roles: ['manager'], givenName: 'Omar', familyName: 'Manager'}]});
            S.path = ctx.path; S.contextId = ctx.contextId; S.tag = t; S.items = {};
            const fmt = [{name: 'PDF', file: 'article.pdf', genre: 'Book Manuscript'}];
            const books = {
                oP: {title: 'I1221 Book Before And After', datePublished: pubP, publicationFormats: fmt, usage: [{date: monthDay(-4, 20), fileViews: [5]}, {daysAgo: 10, fileViews: [2]}]},
                oN: {title: 'I1221 Book Never Downloaded', datePublished: pubP, publicationFormats: fmt},
                oT: {title: 'I1221 Book Published Today', datePublished: ymd(new Date()), publicationFormats: fmt, usage: [{daysAgo: 40, fileViews: [4]}, {daysAgo: 10, fileViews: [2]}]},
            };
            for (const [k, b] of Object.entries(books)) {
                try {
                    const r = await app.api.createSubmission({tag: `${t}${k}`, context: ctx.path, submitter: `${t}au`, submitted: true, published: true, ...b});
                    S.items[k] = {id: r.submissionId, pub: r.publicationId, title: b.title, datePublished: b.datePublished,
                        metrics: sql(app, `SELECT to_char(date,'YYYY-MM-DD')||'|'||assoc_type||'|'||sum(metric) FROM metrics_submission WHERE submission_id=${r.submissionId} GROUP BY date, assoc_type ORDER BY 1`).split('\n').filter(Boolean)};
                } catch (e) { S.items[k] = {error: flat(e.message, 500)}; }
            }
            save();
            note(`I1221 ${run}: OMP control press ${S.path} (Default Theme, line): oP published ${pubP} with downloads ${monthDay(-4, 20)} (5) and 10 days back (2); oN never downloaded; oT published today, downloads 40 and 10 days back.`);
            const out = {seed: S.items};
            const {page, close} = await launch(app);
            try {
                for (const k of Object.keys(S.items)) if (S.items[k].id) out[k] = await readItem(page, k, `omp-${k}-visitor`, {raw: true, heads: k === 'oN'});
            } finally { await close(); }
            fact('omp', out);
        });
        return;
    }

    // ================================================================ seed
    if (on('seed')) await sect('seed', async () => {
        for (const k of Object.keys(S)) delete S[k];
        const t = tag('u13i1221');
        const today = ymd(new Date());
        const dayOfMonth = new Date().getUTCDate();
        const pubP = monthDay(-3, 15);
        const year = new Date().getUTCFullYear();
        const issue = {volume: 1, number: 1, year: 2024};
        const users = [
            {username: `${t}mgr`, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'},
            {username: `${t}rdr`, roles: ['reader'], givenName: 'Remy', familyName: 'Reader'},
            {username: `${t}au`, roles: ['author'], givenName: 'Alba', familyName: 'Author'},
        ];
        const ctx = await app.api.createContext({tag: t, context: {name: `U13 I1221 ${t}`, acronym: 'I1221', contactName: 'I1221 Contact', contactEmail: `${t}c@mail.test`},
            themeOptions: {displayStats: isOJS ? 'line' : 'bar'}, users,
            ...(isOJS ? {sections: [{title: 'Articles', abbrev: 'ART'}], issues: [{...issue, published: true, datePublished: '2024-01-10'}]} : {})});
        S.tag = t; S.path = ctx.path; S.contextId = ctx.contextId; S.today = today; S.items = {};
        S.seededType = isOJS ? 'line' : 'bar';
        save();
        const pdf = [{label: 'PDF', file: PDF}];
        const sameMonthEarlier = dayOfMonth >= 2 ? daysAgo(Math.min(10, dayOfMonth - 1)) : null;
        const items = {
            bT: {title: 'I1221 Published Today', datePublished: today, usage: [{daysAgo: 40, fileViews: [4]}, {daysAgo: 10, fileViews: [2]}]},
            bM: {title: 'I1221 Today Earlier Month', datePublished: today, usage: [{daysAgo: 40, fileViews: [4]}]},
            ...(sameMonthEarlier ? {bD: {title: 'I1221 Today Earlier Day', datePublished: today, usage: [{date: sameMonthEarlier, fileViews: [2]}]}} : {}),
            bP: {title: 'I1221 Months Ago', datePublished: pubP, usage: [{date: monthDay(-4, 20), fileViews: [5]}, {date: monthDay(-3, 5), fileViews: [3]}, {date: pubP, fileViews: [1]},
                {date: monthDay(-3, 25), fileViews: [7]}, {daysAgo: 40, fileViews: [4]}, {daysAgo: 10, fileViews: [2]}]},
            bL: {title: 'I1221 Long Ago', datePublished: '2024-03-05', usage: [{date: '2024-02-10', fileViews: [9]}, {date: '2024-03-20', fileViews: [6]}, {date: '2025-06-10', fileViews: [5]}, {daysAgo: 10, fileViews: [2]}]},
            bY: {title: 'I1221 Last December', datePublished: `${year - 1}-12-15`, usage: [{date: `${year - 1}-12-20`, fileViews: [3]}, {daysAgo: 10, fileViews: [2]}]},
            bJ: {title: 'I1221 This January', datePublished: `${year}-01-05`, usage: [{date: `${year}-01-10`, fileViews: [1]}]},
            bN: {title: 'I1221 Never Downloaded', datePublished: pubP},
            bR: {title: 'I1221 With References', datePublished: pubP, citationsRaw: ['Alpha A. Tides of the north. 2020.', 'Beta B. Estuary notes. 2021.']},
            bW: {title: 'I1221 Word And Data', datePublished: pubP, galleys: [{label: 'PDF', file: PDF}, {label: 'Word', file: DOCX}, {label: 'Data', file: PDF, genre: 'Data Set'}],
                usage: [{daysAgo: 1, fileViews: [3, 2, 4]}]},
            bC: {title: 'I1221 Cache', datePublished: pubP, usage: [{daysAgo: 10, fileViews: [2]}]},
            bF: {title: 'I1221 Dated Next Month', datePublished: monthDay(1, 15), ...(isOJS ? {usage: [{daysAgo: 10, fileViews: [2]}]} : {})},
        };
        for (const [k, a] of Object.entries(items)) {
            const spec = {tag: `${t}${k}`, context: ctx.path, submitter: `${t}au`, submitted: true, published: true, galleys: pdf, ...a,
                ...(isOJS ? {issue, section: 'ART'} : {})};
            try {
                const r = await app.api.createSubmission(spec);
                S.items[k] = {id: r.submissionId, pub: r.publicationId, title: a.title, datePublished: a.datePublished, galleys: (r.galleys || []).map((g) => ({id: g.id, label: g.label})),
                    stored: sql(app, `SELECT date_published||'|'||status FROM publications WHERE publication_id = ${r.publicationId}`),
                    metrics: sql(app, `SELECT to_char(date,'YYYY-MM-DD')||'|'||assoc_type||'|'||sum(metric) FROM metrics_submission WHERE submission_id=${r.submissionId} GROUP BY date, assoc_type ORDER BY 1`).split('\n').filter(Boolean)};
            } catch (e) {
                S.items[k] = {error: flat(e.message, 600), title: a.title, datePublished: a.datePublished};
                log('seed FAILED', k, flat(e.message, 600));
            }
            save();
        }
        note(`I1221 ${run}: ${app.name} scratch ${S.path} (Default Theme, ${S.seededType}), items ${Object.entries(S.items).map(([k, v]) => `${k}=${v.id || 'ERR'} (${v.datePublished})`).join(', ')}; downloads per i1221.js header.`);
        fact('seed', S);
    });
    if (!S.items) { log('no state: run the seed phase first'); return; }
    const I = S.items;

    // ================================================================ read: Rules 17, 17a, A17, A18, the row
    if (on('read')) await sect('read', async () => {
        const out = {};
        {
            const {page, close} = await launch(app);
            try {
                for (const k of ['bT', 'bM', 'bD', 'bP', 'bL', 'bY', 'bJ', 'bN', 'bR', 'bW', 'bF']) {
                    if (!I[k] || !I[k].id) { out[k] = I[k] ? {seedError: I[k].error} : null; continue; }
                    const o = await readItem(page, k, `${k}-visitor`, {raw: ['bN', 'bF', 'bT'].includes(k), heads: ['bN', 'bR', 'bP'].includes(k)});
                    if (k === 'bP') {
                        await loc(page, 'Item page: the "Downloads" chart section', page.locator('section.item.downloads_chart'));
                        await loc(page, 'Item page: the chart canvas', page.locator('canvas.usageStatsGraph'));
                    }
                    if (o.chart && o.chart.toggle) {
                        const allTime = page.getByRole('button', {name: 'All time', exact: true});
                        await loc(page, 'Item page: chart toggle "All time"', allTime);
                        await allTime.click(); await sleep(700);
                        o.afterAllTime = await readChart(page, I[k].id);
                        await snap(page, `${k}-visitor-alltime`);
                        const last = page.getByRole('button', {name: 'Last 12 months', exact: true});
                        o.lastButtonCount = await last.count();
                        if (o.lastButtonCount) { await last.click(); await sleep(700); }
                        o.afterLast12 = await readChart(page, I[k].id);
                        await snap(page, `${k}-visitor-last12`);
                    }
                    out[k] = o;
                    log(k, J({data: o.chart && o.chart.data, labels: o.chart && o.chart.drawn && o.chart.drawn.labels.length, values: o.chart && o.chart.drawn && o.chart.drawn.values}));
                }
                // bW: the PDF opened in its reader and the "Word" file downloaded, signed out; the usage log
                if (I.bW && I.bW.id) {
                    const ul = usageLog(app, {contextId: S.contextId}); const from = ul.mark();
                    await page.goto(itemURL(I.bW.id)); await idle(page);
                    const links = await page.locator('a.obj_galley_link, a.obj_galley_link_supplementary').evaluateAll((as) => as.map((a) => ({t: a.innerText.replace(/\s+/g, ' ').trim(), h: a.getAttribute('href'), cls: a.className})));
                    const o = {links};
                    const pdfLink = page.locator('a.obj_galley_link').filter({hasText: /^\s*PDF\s*$/}).first();
                    await pdfLink.click();
                    await page.waitForURL(/\/view\/\d+\/\d+/, {timeout: T}).catch(() => {});
                    await idle(page); await sleep(2500);
                    o.reader = {url: rel(page.url()), frame: await page.locator('.galley_view iframe').getAttribute('src').catch(() => null)};
                    const fr = page.frames().find((f) => /pdf\.js/.test(f.url()));
                    if (fr) for (let i = 0; i < 40; i++) { o.reader.pages = await fr.evaluate(() => window.PDFViewerApplication && PDFViewerApplication.pagesCount).catch(() => null); if (o.reader.pages) break; await sleep(500); }
                    await snap(page, 'bW-visitor-pdf-reader');
                    await page.goto(itemURL(I.bW.id)); await idle(page);
                    const word = page.locator('a.obj_galley_link').filter({hasText: /^\s*Word\s*$/}).first();
                    const dl = page.waitForEvent('download', {timeout: T}).catch(() => null);
                    await word.click();
                    const d = await dl;
                    o.wordDownload = d ? d.suggestedFilename() : null;
                    await sleep(1500);
                    const lines = ul.since(from);
                    o.usageLines = lines.map((l) => ({assocType: l.assocType, submissionFileId: l.submissionFileId || null, representationId: l.representationId || null, fileType: l.fileType || null, canonicalUrl: rel(l.canonicalUrl || '')}));
                    out.bWVisits = o;
                }
            } finally { await close(); }
        }
        // one per level: the journal's Reader and its Manager, signed in, on bP
        for (const who of ['rdr', 'mgr']) {
            const {page, close} = await launch(app);
            try {
                await signIn(page, `${S.tag}${who}`); await idle(page);
                out[`bP-${who}`] = await readItem(page, 'bP', `bP-${who}`);
            } finally { await close(); }
        }
        fact('read', out);
    });

    // ================================================================ stats: Rule 17b (the Statistics page beside the chart)
    if (on('stats')) await sect('stats', async () => {
        const out = {};
        const {page, close} = await launch(app);
        try {
            await signIn(page, `${S.tag}mgr`); await idle(page);
            const got = page.waitForResponse((r) => /\/api\/v1\/stats\/publications\?/.test(r.url()), {timeout: T}).catch(() => null);
            await page.goto(app.url(`/index.php/${S.path}/en/stats/publications/publications`));
            const r = await got;
            await idle(page); await sleep(1200);
            out.heading = flat(await page.locator('h1').first().innerText().catch(() => null), 80);
            out.range = flat(await page.locator('.pkpDateRange__current').first().innerText().catch(() => null), 80);
            out.request = r ? {url: decodeURIComponent(rel(r.url())).slice(0, 300), status: r.status()} : null;
            const table = await page.locator('.pkpStats__panel table').first().evaluate((tbl) => ({
                head: [...tbl.querySelectorAll('thead th')].map((th) => th.innerText.replace(/\s+/g, ' ').trim()),
                rows: [...tbl.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td,th')].map((td) => td.innerText.replace(/\s+/g, ' ').trim())),
            })).catch((e) => ({err: flat(e.message, 120)}));
            out.head = table.head;
            out.rows = (table.rows || []).filter((row) => row.some((c) => /I1221/.test(c)));
            await snap(page, 'stats-articles');
            const files = page.getByRole('button', {name: 'Files', exact: true}).first();
            out.filesButton = await files.count();
            if (out.filesButton) {
                await loc(page, 'Statistics › Articles: chart button "Files"', files);
                const tl = page.waitForResponse((x) => /\/api\/v1\/stats\/publications\/timeline/.test(x.url()), {timeout: 15_000}).catch(() => null);
                await files.click();
                const t = await tl;
                if (t) {
                    const j = await t.json().catch(() => null);
                    out.filesTimeline = {url: decodeURIComponent(rel(t.url())).slice(0, 300), status: t.status(), nonZero: Array.isArray(j) ? j.filter((p) => p.value) : j};
                }
                await idle(page); await sleep(800);
                await snap(page, 'stats-articles-files');
            }
        } finally { await close(); }
        out.metricsW = I.bW && I.bW.id ? sql(app, `SELECT to_char(date,'YYYY-MM-DD')||'|'||assoc_type||'|'||coalesce(file_type::text,'')||'|'||sum(metric) FROM metrics_submission WHERE submission_id=${I.bW.id} GROUP BY date, assoc_type, file_type ORDER BY date, assoc_type`).split('\n') : null;
        fact('stats', out);
    });

    // ================================================================ cache: Rule 17c
    if (on('cache')) await sect('cache', async () => {
        const out = {};
        const C = I.bC;
        if (!C || !C.id) { fact('cache', {skipped: 'no bC'}); return; }
        const A = await launch(app);
        try {
            out.first = await readItem(A.page, 'bC', 'bC-01-first-opening');
            // the row the loader would compile for yesterday's downloads (3), on the seeded file
            const row = sql(app, `SELECT context_id||'|'||coalesce(representation_id::text,'NULL')||'|'||coalesce(submission_file_id::text,'NULL')||'|'||coalesce(file_type::text,'NULL')||'|'||assoc_type FROM metrics_submission WHERE submission_id=${C.id} AND assoc_type=515 LIMIT 1`);
            const [cid, rep, sf, ft, at] = row.split('|');
            sql(app, `INSERT INTO metrics_submission (load_id, context_id, submission_id, representation_id, submission_file_id, file_type, assoc_type, date, metric) VALUES ('usage_events_${daysAgo(1).replace(/-/g, '')}.log', ${cid}, ${C.id}, ${rep}, ${sf}, ${ft}, ${at}, '${daysAgo(1)}', 3)`);
            out.rowsAfterInsert = sql(app, `SELECT to_char(date,'YYYY-MM-DD')||'|'||assoc_type||'|'||sum(metric) FROM metrics_submission WHERE submission_id=${C.id} GROUP BY date, assoc_type ORDER BY 1`).split('\n');
            await A.page.reload(); await idle(A.page); await sleep(600);
            out.reload = await readChart(A.page, C.id);
            await snap(A.page, 'bC-02-reload-after-row');
        } finally { await A.close(); }
        {
            const B = await launch(app);
            try { out.freshBrowser = await readItem(B.page, 'bC', 'bC-03-fresh-browser'); } finally { await B.close(); }
        }
        // the Statistics page counts the new row (the figures exist)
        {
            const M = await launch(app);
            try {
                await signIn(M.page, `${S.tag}mgr`); await idle(M.page);
                await M.page.goto(app.url(`/index.php/${S.path}/en/stats/publications/publications`)); await idle(M.page); await sleep(1200);
                out.statsRow = await M.page.locator('.pkpStats__panel table tbody tr').filter({hasText: 'I1221 Cache'}).first().innerText().then((x) => flat(x, 200)).catch(() => null);
                await snap(M.page, 'bC-04-stats-manager');
                // the Manager at Administration's address (the button is the Site Administrator's)
                const r = await M.page.goto(app.url('/index.php/index/en/admin')); await idle(M.page);
                out.managerAdmin = {status: r ? r.status() : null, url: rel(M.page.url()), h1: flat(await M.page.locator('h1').first().innerText().catch(() => null), 120),
                    button: await M.page.getByRole('button', {name: 'Delete Data Caches', exact: true}).count()};
                await snap(M.page, 'bC-05-manager-admin-address');
            } finally { await M.close(); }
        }
        {
            const D = await launch(app);
            try {
                await signIn(D.page, 'admin');
                await D.page.goto(app.url('/index.php/index/en/admin')); await idle(D.page);
                await snap(D.page, 'bC-06-admin');
                const btn = D.page.getByRole('button', {name: 'Delete Data Caches', exact: true});
                await loc(D.page, 'Administration: "Delete Data Caches"', btn);
                const [r] = await Promise.all([D.page.waitForResponse((x) => x.url().includes('clearDataCache'), {timeout: T}).catch(() => null), btn.click()]);
                await D.page.waitForLoadState('load'); await idle(D.page);
                out.clear = {status: r ? r.status() : null, url: rel(D.page.url())};
                await snap(D.page, 'bC-07-admin-after-clear');
            } finally { await D.close(); }
        }
        {
            const E = await launch(app);
            try {
                out.afterClear = await readItem(E.page, 'bC', 'bC-08-after-clear');
                await E.page.reload(); await idle(E.page); await sleep(600);
                out.afterClearReload = await readChart(E.page, C.id);
                await snap(E.page, 'bC-09-after-clear-reload');
            } finally { await E.close(); }
        }
        fact('cache', out);
    });

    // ================================================================ theme: the option on screen (Rule 17's "while … is on a chart")
    if (on('theme')) await sect('theme', async () => {
        const out = {dialogs: []};
        const other = S.seededType === 'line' ? 'bar' : 'line';
        const radioName = {bar: /^Use bar type/, line: /^Use line type/, none: /^Do not display/};
        const {page, close} = await launch(app);
        page.on('dialog', async (d) => { out.dialogs.push({type: d.type(), message: flat(d.message(), 200)}); await d.accept().catch(() => {}); });
        const panel = () => page.locator('[role="tabpanel"]#theme').first();
        const field = () => panel().locator('.pkpFormField').filter({hasText: /Usage statistics display options/}).first();
        const readField = () => field().evaluate((f) => [...f.querySelectorAll('input[type=radio]')].map((i) => ({value: i.value, checked: i.checked,
            label: (i.closest('label') || i.parentElement).innerText.replace(/\s+/g, ' ').trim()}))).catch((e) => ({err: flat(e.message, 200)}));
        const openTheme = async () => {
            await page.goto(app.url(`/index.php/${S.path}/en/management/settings/website`)); await idle(page);
            for (const id of ['appearance', 'theme']) {
                const b = page.locator(`#${id}-button`).first();
                await b.waitFor({timeout: T});
                if ((await b.getAttribute('aria-selected')) !== 'true') { await b.click(); await idle(page); }
            }
            await panel().getByRole('radio').first().waitFor({timeout: T}); await sleep(400);
        };
        const choose = async (k) => {
            await openTheme();
            await panel().getByRole('radio', {name: radioName[k]}).check();
            const w = page.waitForResponse((r) => /^(PUT|POST)$/.test(r.request().method()) && /\/api\/v1\//.test(r.url()), {timeout: T}).catch(() => null);
            await panel().getByRole('button', {name: 'Save', exact: true}).last().click();
            const r = await w;
            await idle(page); await sleep(800);
            const res = {save: r ? {url: rel(r.url()).slice(0, 120), status: r.status()} : null, onPage: await readField()};
            await snap(page, `theme-saved-${k}`);
            await page.reload(); await idle(page);
            await openTheme();
            res.afterReload = await readField();
            return res;
        };
        const readP = async (name) => {
            const V = await launch(app);
            try { return await readItem(V.page, 'bP', name, {raw: true}); } finally { await V.close(); }
        };
        try {
            await signIn(page, `${S.tag}mgr`); await idle(page);
            await openTheme();
            out.initial = await readField();
            await snap(page, 'theme-01-initial');
            await loc(page, 'Settings › Website › Appearance › Theme: "Usage statistics display options" field', field());
            // left once with something changed and unsaved: the "Setup" tab and back, then another page
            await panel().getByRole('radio', {name: radioName[other]}).check();
            const setup = page.locator('#setup-button').first();
            out.setupTab = await setup.count();
            if (out.setupTab) { await setup.click(); await idle(page); await sleep(500); await snap(page, 'theme-02-setup-tab-unsaved'); }
            await page.locator('#appearance-button').first().click(); await idle(page);
            const tb = page.locator('#theme-button').first();
            if ((await tb.getAttribute('aria-selected').catch(() => null)) !== 'true') { await tb.click().catch(() => {}); await idle(page); }
            await sleep(400);
            out.afterTabRoundTrip = await readField();
            await snap(page, 'theme-03-back-unsaved');
            await page.goto(app.url(`/index.php/${S.path}/en/management/settings/context`)); await idle(page);
            out.leftTo = rel(page.url());
            await openTheme();
            out.afterLeaving = await readField();
            out.chooseOther = await choose(other);
            out.otherRead = await readP(`theme-bP-${other}`);
            out.chooseNone = await choose('none');
            out.noneRead = await readP('theme-bP-none');
            out.chooseBack = await choose(S.seededType);
            out.backRead = await readP(`theme-bP-${S.seededType}-again`);
        } finally { await close(); }
        fact('theme', out);
    });
});
