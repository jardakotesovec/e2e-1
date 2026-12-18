// U76 claim check, chunk I1218 — two incidentals rows of 2026-12-14:
//   (a) "Editorial Masthead" under Eidos logs `Undefined array key "dateEnd"` once per
//       role holder listed and `Undefined variable $description` / `$subtitle` on every
//       load (Rules 45–46, notes r and j, register A37–A39);
//   (b) the article's "Metrics" chart counts downloads only from the article's publication
//       date (Rule 35 with 35a, notes m and s1).
// docs/process/briefs/claim-check.md; brief .reports/U76/brief-cc-I1218.md.
//
// Run (per app, under the slot's lock; OJS drives, OMP and OPS get the read-only control):
//   PROBE_RUN=r1 PROBE_NOTES_FEATURE=U76 PROBE_FEATURE=U76 PROBE_AGENT=cci1218g \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U76/I1218/i1218.js
//   PROBE_RUN=r2 …                      (the second run: new scratch journals, its own files)
//   PROBE_RUN=r1 … node bin/probe.js omp|ops …   (the control phase alone runs there)
//   PHASES=seed,masthead,metrics,plugin,control re-runs named phases on the run's saved state
//   (the report's third run: PROBE_RUN=r3 PHASES=seed,metrics, for the a4 article and the
//   chart's first frames, which r1 lacked).
//
// Other parts it needs: ../../issues/eidos-masthead-reviewer-orcid-error/lib.js (the Settings
// tab, Plugins grid and masthead-listing helpers), the kit. State between phases:
// outFile('state.json') (`state-<run>-ojs.json` in .reports/U76/cci1218g/), written by `seed`
// and read by every later phase. No other script.
//
// Scratch journals (OJS): M Eidos masthead (editor from 2024 with a verified iD, two board
// members, a past board member 2023–2025, a reviewer without iD who completed a review last
// year, the listing switched on on screen); D the Default Theme twin of M; S Eidos with one
// editor alone (the "per role holder" axis' other end); V Eidos with a reviewer holding a
// verified iD (A37) and VD its Default Theme twin; C Eidos with four articles (published
// today, 20 days ago, 90 days ago with downloads 40 and 10 days back, 90 days ago never
// downloaded, and today with downloads alone 40 and 10 days back: the Metadata tab's "Metrics"
// block against the chart); CD its Default Theme twin with the line chart; P Eidos (one article) whose
// "Default Theme" plugin is unticked and ticked again on screen (Rule 35a).
// No assertions: every screen is recorded with screen()/shot(); the fact-* records carry what
// the report cites.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql, serverLog} =
    require('../../../probe');
const L = require('../../issues/eidos-masthead-reviewer-orcid-error/lib');

const T = 20_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.env.PHASES ? process.env.PHASES.split(',') : null;
const on = (p) => !ONLY || ONLY.includes(p);
const log = (...a) => console.log('[i1218]', ...a);
const flat = (s, n = 400) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const J = (o) => JSON.stringify(o);
const esc = (s) => String(s).replace(/'/g, "''");
const ORCID_ED = 'https://orcid.org/0000-0002-1825-0097';
const ORCID_RV = 'https://orcid.org/0000-0001-5109-3700';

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
const fact = (name, data) => { record(`fact-${name}`, data); log(`FACT ${name}:`, flat(J(data), 5000)); };
function setCtx(app, id, name, value, locale = '') {
    sql(app, `DELETE FROM journal_settings WHERE journal_id = ${id} AND setting_name = '${name}' AND locale = '${locale}'`);
    sql(app, `INSERT INTO journal_settings (journal_id, locale, setting_name, setting_value) VALUES (${id}, '${locale}', '${name}', '${esc(value)}')`);
}
const uid = (app, username) => sql(app, `SELECT user_id FROM users WHERE username = '${username}'`).split('\n')[0];
const ymd = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return ymd(d); };

// ------------------------------------------------------------------ the server log, per load
const compiled = {};
function sourceOf(file) {
    if (compiled[file] !== undefined) return compiled[file];
    let src = null;
    try {
        const m = /\/\*\*PATH (\S+?) ENDPATH\*\*\//.exec(fs.readFileSync(file, 'utf8'));
        if (m) src = m[1].replace(/^.*?\/checkouts\/[^/]+\//, '');
    } catch (e) { src = null; }
    compiled[file] = src;
    return src;
}
/**
 * The log written since `from`, split by request: every PHP line is given to the next request
 * line ("[200]: GET /…") of the log, which php -S writes when the response ends. Returns the
 * request of `pathPart` (the last one) with its warnings, each mapped to the template it came
 * from, and a count by message.
 */
function logFor(app, from, pathPart) {
    const raw = serverLog(app, {match: /./}).since(from);
    const reqs = [];
    let buf = [];
    for (const l of raw) {
        if (/\[\d{3}\]: (GET|POST|PUT|DELETE|HEAD) \//.test(l)) { reqs.push({line: flat(l, 220), php: buf}); buf = []; }
        else if (/PHP (Warning|Notice|Fatal|Deprecated)|Call to|Exception|Stack trace/.test(l)) buf.push(l);
    }
    // a one-language journal answers /en/… with a 302 to the address without the locale
    const bare = pathPart.replace('/en/', '/');
    const mine = reqs.filter((r) => / \[200\]: | \[5\d\d\]: /.test(r.line) && (r.line.includes(pathPart) || r.line.includes(bare)));
    const req = mine[mine.length - 1] || null;
    const lines = req ? req.php : [];
    const mapped = lines.map((l) => {
        const m = /in (\S+?\.php) on line (\d+)/.exec(l);
        const src = m && /t_compile/.test(m[1]) ? sourceOf(m[1]) : (m ? m[1].replace(/^.*?\/checkouts\/[^/]+\//, '') : null);
        return {msg: flat(l.replace(/^\[[^\]]+\]\s*/, '').replace(/ in \S+ on line \d+/, ''), 200), src: src ? src.replace(/^.*templates\//, '') : null};
    });
    const counts = {};
    for (const x of mapped) { const k = `${x.msg} @ ${x.src}`; counts[k] = (counts[k] || 0) + 1; }
    const allWarn = serverLog(app).since(from).length;
    return {request: req ? req.line : null, requestsSeen: reqs.length, requestsOfPath: mine.length, counts, php: mapped, warningLinesInWindow: allWarn};
}

// ------------------------------------------------------------------ page readers
async function mastheadData(page) {
    return page.evaluate(() => {
        const t = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
        const root = document.querySelector('.html-text') || document.querySelector('main') || document.body;
        const out = [];
        for (const el of root.querySelectorAll('h2, h3, p, li')) {
            if (el.tagName === 'LI') {
                const a = el.querySelector('a');
                out.push({li: t(el), name: t(el.querySelector('.masthead-user-name')),
                    date: t(el.querySelector('.masthead-user-date-start')),
                    affiliation: t(el.querySelector('.masthead-user-affiliation, .affiliation')),
                    link: a ? {href: a.getAttribute('href'), aria: a.getAttribute('aria-label'), text: t(a), hasSvgOrImg: !!a.querySelector('svg, img'), innerLen: a.innerHTML.trim().length,
                        cls: a.getAttribute('class')} : null});
            } else if (!el.closest('li')) out.push({[el.tagName]: t(el)});
        }
        return {h1: [...document.querySelectorAll('h1')].map(t), eidos: !!document.querySelector('header.header-desktop'), items: out,
            holders: document.querySelectorAll('.masthead-user').length};
    });
}

// The chart (Eidos): Chart.js is bundled with no global, so an init script keeps each chart as
// its constructor builds it (apps/ojs/playwright/pages/EidosPages.js watchCharts()).
const WATCH = () => {
    const charts = (window.__pkpE2eCharts = window.__pkpE2eCharts || []);
    Object.defineProperty(Object.prototype, '_metasets', {
        configurable: true,
        set(value) {
            Object.defineProperty(this, '_metasets', {value, writable: true, configurable: true, enumerable: true});
            if (this.canvas instanceof HTMLCanvasElement) charts.push(this);
        },
    });
};
/**
 * Sample the Metrics chart's points every ~40 ms for `ms`. Started before the tab is pressed
 * (`startSampler`, then the press, then `readSamples`), so the first frames are caught; t is
 * counted from the sampler's start, and `built` is the time the chart first appeared.
 */
async function startSampler(page, ms = 2600) {
    await page.evaluate((ms) => {
        const t0 = performance.now();
        const out = (window.__i1218s = []);
        const id = setInterval(() => {
            const t = Math.round(performance.now() - t0);
            const ch = (window.__pkpE2eCharts || []).find((c) => c.attached && c.canvas && c.canvas.closest('.article-tab-metrics'));
            if (ch) {
                const pts = ch.getDatasetMeta(0).data.map((p) => [Math.round(p.x), Math.round(p.y)]);
                const a = ch.chartArea;
                out.push({t, area: a ? [Math.round(a.left), Math.round(a.top), Math.round(a.right), Math.round(a.bottom)] : null,
                    xs: [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))], ys: [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))], first: pts[0], last: pts[pts.length - 1]});
            }
            if (t > ms) clearInterval(id);
        }, 40);
    }, ms);
}
async function readSamples(page, ms = 2700) {
    await sleep(ms);
    return page.evaluate(() => window.__i1218s || []);
}
/** Sample a chart already on the page every ~80 ms for `ms`. */
async function sampleChart(page, ms = 2500) {
    return page.evaluate((ms) => new Promise((resolve) => {
        const t0 = performance.now();
        const out = [];
        const tick = () => {
            const t = Math.round(performance.now() - t0);
            const ch = (window.__pkpE2eCharts || []).find((c) => c.attached && c.canvas && c.canvas.closest('.article-tab-metrics'));
            if (ch) {
                const pts = ch.getDatasetMeta(0).data.map((p) => [Math.round(p.x), Math.round(p.y)]);
                const a = ch.chartArea;
                out.push({t, area: a ? [Math.round(a.left), Math.round(a.top), Math.round(a.right), Math.round(a.bottom)] : null,
                    xs: [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))], ys: [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))], first: pts[0], last: pts[pts.length - 1]});
            } else out.push({t, chart: null});
            if (t < ms) setTimeout(tick, 80); else resolve(out);
        };
        tick();
    }), ms);
}
async function chartRead(page) {
    return page.evaluate(() => {
        const ch = (window.__pkpE2eCharts || []).find((c) => c.attached && c.canvas && c.canvas.closest('.article-tab-metrics'));
        if (!ch) return null;
        const {x, y} = ch.scales;
        const values = ch.data.datasets[0].data.map(Number);
        const pts = ch.getDatasetMeta(0).data;
        const settled = pts.length === values.length && pts.every((p, i) => Math.abs(p.x - x.getPixelForValue(i)) < 0.5 && Math.abs(p.y - y.getPixelForValue(values[i])) < 0.5);
        const a = ch.chartArea;
        return {settled, type: ch.config.type, months: x.ticks.map((t) => String(t.label)), labels: (ch.data.labels || []).map(String), values,
            readings: pts.map((p) => Math.round(y.getValueForPixel(p.y) * 100) / 100), yTicks: y.ticks.map((t) => String(t.label)),
            xTickRotation: x.labelRotation, area: a ? {left: Math.round(a.left), top: Math.round(a.top), right: Math.round(a.right), bottom: Math.round(a.bottom)} : null,
            canvas: {w: ch.width, h: ch.height}, animation: ch.options.animation === false ? false : (ch.options.animation ? {duration: ch.options.animation.duration} : null)};
    });
}
async function settledChart(page) {
    let r = null;
    for (let i = 0; i < 40; i++) { r = await chartRead(page); if (r && r.settled) return r; await sleep(250); }
    return r;
}
const tabLoc = (page, name) => page.locator('.article-tabs-list-triggers').getByRole('tab', {name: new RegExp(`^\\s*${name}\\b`)});
async function openTab(page, name) {
    const tab = tabLoc(page, name);
    for (let i = 0; i < 20; i++) {
        if ((await tab.getAttribute('data-state').catch(() => null)) === 'active') return true;
        await tab.click().catch(() => {});
        await sleep(300);
    }
    return (await tab.getAttribute('data-state').catch(() => null)) === 'active';
}
async function panelText(page) {
    return flat(await page.locator('.article-tabs-content[data-state="active"]').innerText().catch(() => ''), 600);
}
async function noStats(page) {
    return page.evaluate(() => {
        const m = 'Download data is not yet available.';
        const html = document.documentElement.outerHTML;
        const vis = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').includes(m));
        return {inMarkup: html.includes(m), visibleElements: vis.filter((e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length)).length,
            elements: vis.map((e) => `${e.tagName}.${e.className}`).slice(0, 4)};
    });
}
async function metadataBlocks(page, scopeSel) {
    return page.evaluate((sel) => {
        const scope = document.querySelector(sel);
        if (!scope) return null;
        return [...scope.querySelectorAll('.metadata-block')].map((b) => ({id: ([...b.classList].find((c) => c.startsWith('metadata-block-id-')) || '').replace('metadata-block-id-', ''),
            title: (b.querySelector('.metadata-block-title') || {}).innerText || null, content: ((b.querySelector('.metadata-block-content') || b).innerText || '').replace(/\s+/g, ' ').trim().slice(0, 160)}));
    }, scopeSel);
}

// ------------------------------------------------------------------ the drive
forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const STATE = outFile('state.json');
    const S = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
    const save = () => fs.writeFileSync(STATE, JSON.stringify(S, null, 2));
    const run = process.env.PROBE_RUN || '';

    // ================================================================ control (every app, read only)
    if (on('control')) await sect('control', async () => {
        const {page, close} = await launch(app);
        try {
            const out = {};
            for (const [k, p] of [['masthead', 'about/editorialMasthead'], ['history', 'about/editorialHistory']]) {
                const lg = serverLog(app); const from = lg.mark();
                const r = await page.goto(app.url(`/index.php/${app.contextPath}/en/${p}`));
                await idle(page); await sleep(400);
                await snap(page, `ctl-${k}-pk-visitor`);
                out[k] = {status: r ? r.status() : null, data: await mastheadData(page), log: logFor(app, from, `/${app.contextPath}/en/${p}`)};
            }
            fact('control', out);
        } finally { await close(); }
    });
    if (!isOJS) return;

    // ================================================================ seed
    if (on('seed')) await sect('seed', async () => {
        for (const k of Object.keys(S)) delete S[k];
        const eidos = {plugins: {eidostheme: {enabled: true}}, theme: 'eidos'};
        const issue = {volume: 1, number: 1, year: 2026};
        const mastheadUsers = (t) => [
            {username: `${t}mgr`, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'},
            {username: `${t}rdr`, roles: ['reader'], givenName: 'Rex', familyName: 'Reader'},
            {username: `${t}au`, roles: ['author'], givenName: 'Ada', familyName: 'Author'},
            {username: `${t}ed`, roles: ['editor'], givenName: 'Edda', familyName: 'Verified', affiliation: 'I1218 Editor University', orcid: ORCID_ED, orcidIsVerified: true},
            {username: `${t}eb`, roles: ['editorialBoardMember'], givenName: 'Bo', familyName: 'Noorcid', affiliation: 'I1218 Board Institute'},
            {username: `${t}ec`, roles: ['editorialBoardMember'], givenName: 'Cleo', familyName: 'Secondboard', affiliation: 'I1218 Second Institute'},
            {username: `${t}pb`, roles: ['reader'], givenName: 'Paula', familyName: 'Pastboard', affiliation: 'I1218 Past Institute', pastRoles: [{role: 'editorialBoardMember', dateStart: '2023-02-01', dateEnd: '2025-06-30'}]},
            {username: `${t}rv`, roles: ['externalReviewer'], givenName: 'Rita', familyName: 'Reviewer', affiliation: 'I1218 Reviewer College'},
        ];
        const seedMasthead = async (key, prefix, theme) => {
            const t = tag(prefix);
            const r = await app.api.createContext({tag: t, context: {name: `I1218 ${key} ${t}`, acronym: `I${key}`, country: 'CA'}, ...(theme ? eidos : {}),
                users: mastheadUsers(t)});
            const sub = await app.api.createSubmission({tag: `${t}r`, context: r.path, submitter: `${t}au`, title: 'I1218 Reviewed Manuscript', submitted: true,
                decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: `${t}rv`, status: 'completed', dateCompleted: '2025-05-10'}]}]});
            sql(app, `UPDATE user_user_groups SET date_start = '2024-03-01 00:00:00' WHERE user_id = ${uid(app, `${t}ed`)} AND date_end IS NULL`);
            setCtx(app, r.contextId, 'editorialHistory', '<p>I1218 EDITORIAL HISTORY TEXT.</p>', 'en');
            S[key] = {tag: t, path: r.path, id: r.contextId, reviewed: sub.submissionId};
            save();
        };
        await seedMasthead('M', 'u76i1218m', true);
        await seedMasthead('D', 'u76i1218d', false);
        // S: one role holder alone (the editor), no manager on the masthead
        {
            const t = tag('u76i1218s');
            const r = await app.api.createContext({tag: t, context: {name: `I1218 S ${t}`, acronym: 'IS', country: 'CA'}, ...eidos,
                users: [{username: `${t}ed`, roles: ['editor'], givenName: 'Solo', familyName: 'Editor', affiliation: 'I1218 Solo University'}]});
            S.S = {tag: t, path: r.path, id: r.contextId};
            save();
        }
        // V / VD: a listed reviewer with a verified iD (A37)
        for (const [key, prefix, theme] of [['V', 'u76i1218v', true], ['VD', 'u76i1218w', false]]) {
            const t = tag(prefix);
            const r = await app.api.createContext({tag: t, context: {name: `I1218 ${key} ${t}`, acronym: `I${key}`, country: 'CA'}, ...(theme ? eidos : {}),
                enableEnrollmentMastheadReviewers: true,
                users: [
                    {username: `${t}rdr`, roles: ['reader'], givenName: 'Vic', familyName: 'Reader'},
                    {username: `${t}au`, roles: ['author'], givenName: 'Vio', familyName: 'Author'},
                    {username: `${t}ed`, roles: ['editor'], givenName: 'Vera', familyName: 'Editor'},
                    {username: `${t}rv`, roles: ['externalReviewer'], givenName: 'Ola', familyName: 'Orcidreviewer', orcid: ORCID_RV, orcidIsVerified: true},
                ]});
            const sub = await app.api.createSubmission({tag: `${t}r`, context: r.path, submitter: `${t}au`, title: 'I1218 V Reviewed', submitted: true,
                decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: `${t}rv`, status: 'completed', dateCompleted: '2025-05-10'}]}]});
            S[key] = {tag: t, path: r.path, id: r.contextId, reviewed: sub.submissionId,
                reviewerOrcid: sql(app, `SELECT setting_name || '=' || left(setting_value, 40) FROM user_settings WHERE user_id = ${uid(app, `${t}rv`)} AND setting_name LIKE 'orcid%' ORDER BY 1`).split('\n').filter(Boolean)};
            save();
        }
        // C / CD: the Metrics chart's axis (publication date against the downloads' days)
        const today = ymd(new Date());
        const usage = [{date: daysAgo(40), fileViews: [4]}, {date: daysAgo(10), fileViews: [2], abstractViews: 5}];
        const arts = [
            {k: 'a0', title: 'Published Today', datePublished: today, usage},
            {k: 'a1', title: 'Published Twenty Days Ago', datePublished: daysAgo(20), usage},
            {k: 'a2', title: 'Published Ninety Days Ago', datePublished: daysAgo(90), usage, keywords: ['tides', 'estuaries'], categories: ['coasts']},
            {k: 'a3', title: 'Never Downloaded', datePublished: daysAgo(90)},
            {k: 'a4', title: 'Downloads Before Publication', datePublished: today, usage: [{date: daysAgo(40), fileViews: [4]}, {date: daysAgo(10), fileViews: [2]}]},
        ];
        for (const [key, prefix, theme] of [['C', 'u76i1218c', true], ['CD', 'u76i1218e', false]]) {
            const t = tag(prefix);
            const r = await app.api.createContext({tag: t, context: {name: `I1218 ${key} ${t}`, acronym: `I${key}`, country: 'CA'}, ...(theme ? eidos : {themeOptions: {displayStats: 'line'}}),
                sections: [{title: 'Articles', abbrev: 'ART'}],
                categories: [{path: 'coasts', title: 'Coasts'}],
                issues: [{...issue, published: true, datePublished: daysAgo(120)}],
                users: [{username: `${t}rdr`, roles: ['reader'], givenName: 'Cara', familyName: 'Reader'}, {username: `${t}au`, roles: ['author'], givenName: 'Cal', familyName: 'Author'}]});
            S[key] = {tag: t, path: r.path, id: r.contextId, articles: {}};
            for (const a of arts) {
                const res = await app.api.createSubmission({tag: `${t}${a.k}`, context: r.path, submitter: `${t}au`, title: a.title, submitted: true, published: true, issue, section: 'ART',
                    datePublished: a.datePublished, galleys: [{label: 'PDF', file: 'article.pdf'}],
                    ...(a.usage ? {usage: a.usage} : {}), ...(a.keywords ? {keywords: a.keywords} : {}), ...(a.categories ? {categories: a.categories} : {})});
                S[key].articles[a.k] = {id: res.submissionId, pub: res.publicationId, title: a.title, datePublished: a.datePublished,
                    stored: sql(app, `SELECT date_published FROM publications WHERE publication_id = ${res.publicationId}`),
                    metrics: sql(app, `SELECT to_char(date, 'YYYY-MM-DD') || '|' || assoc_type || '|' || sum(metric) FROM metrics_submission WHERE submission_id = ${res.submissionId} GROUP BY date, assoc_type ORDER BY 1`).split('\n').filter(Boolean)};
                save();
            }
        }
        // P: Rule 35a (one article with downloads after its publication date)
        {
            const t = tag('u76i1218p');
            const r = await app.api.createContext({tag: t, context: {name: `I1218 P ${t}`, acronym: 'IP', country: 'CA'}, ...eidos,
                sections: [{title: 'Articles', abbrev: 'ART'}], issues: [{...issue, published: true, datePublished: daysAgo(120)}],
                users: [{username: `${t}mgr`, roles: ['manager'], givenName: 'Pia', familyName: 'Manager'}, {username: `${t}au`, roles: ['author'], givenName: 'Pat', familyName: 'Author'}]});
            const res = await app.api.createSubmission({tag: `${t}a`, context: r.path, submitter: `${t}au`, title: 'Plugin Toggle Article', submitted: true, published: true, issue, section: 'ART',
                datePublished: daysAgo(90), galleys: [{label: 'PDF', file: 'article.pdf'}], usage});
            S.P = {tag: t, path: r.path, id: r.contextId, article: res.submissionId};
            save();
        }
        S.today = today; S.usageDays = usage.map((u) => u.date);
        save();
        note(`I1218 ${run}: scratch journals M ${S.M.path} (Eidos masthead: editor 2024 verified iD, two board members, past member 2023–2025, reviewer 2025 no iD, listing off at seed), D ${S.D.path} (Default twin), S ${S.S.path} (Eidos, one editor alone), V ${S.V.path} / VD ${S.VD.path} (reviewer with verified iD, listing on), C ${S.C.path} (Eidos, a0 published today, a1 20 days ago, a2 90 days ago, all with downloads 40 and 10 days back; a3 never downloaded; a4 published today, downloads alone 40 and 10 days back), CD ${S.CD.path} (Default Theme line chart twin), P ${S.P.path} (Rule 35a)`);
        fact('seed', S);
    });
    if (!S.M) { log('no state: run the seed phase first'); return; }

    // ================================================================ masthead: Rules 45, 46; A37–A39; the incidental's warnings
    if (on('masthead')) await sect('masthead', async () => {
        const out = {};
        const {page, close} = await launch(app);
        const dialogs = [];
        page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message(), url: page.url()}); await d.accept().catch(() => {}); });
        const read = async (C, p, name) => {
            const lg = serverLog(app); const from = lg.mark();
            const r = await page.goto(app.url(`/index.php/${C.path}/en/${p}`)).catch((e) => ({status: () => `failed ${flat(e.message, 80)}`}));
            await idle(page).catch(() => {}); await sleep(600);
            await snap(page, name);
            const data = await mastheadData(page).catch((e) => ({error: flat(e.message, 200)}));
            const lgr = logFor(app, from, `/${C.path}/en/${p}`);
            log(name, r ? r.status() : null, 'holders', data.holders, J(lgr.counts));
            return {status: r ? r.status() : null, title: await page.title().catch(() => null), data, log: lgr};
        };
        try {
            await signOut(page).catch(() => {});
            // listing off (seed): masthead, twice (every load), history
            out.M_off_1 = await read(S.M, 'about/editorialMasthead', 'm-01-M-masthead-off-visitor');
            await loc(page, 'Masthead (Eidos): a listed person', page.locator('.masthead-user'));
            await loc(page, 'Masthead (Eidos): a person\'s ORCID link', page.locator('.masthead-user a'));
            out.M_off_2 = await read(S.M, 'about/editorialMasthead', 'm-02-M-masthead-off-visitor-again');
            out.M_hist = await read(S.M, 'about/editorialHistory', 'm-03-M-history-visitor');
            out.S_mast = await read(S.S, 'about/editorialMasthead', 'm-04-S-masthead-one-holder-visitor');
            out.S_hist = await read(S.S, 'about/editorialHistory', 'm-05-S-history-visitor');
            out.D_off = await read(S.D, 'about/editorialMasthead', 'm-06-D-masthead-off-default-visitor');
            out.D_hist = await read(S.D, 'about/editorialHistory', 'm-07-D-history-default-visitor');

            // the manager switches the listing on (Settings › Website › Appearance › "Editorial Masthead")
            await signIn(page, `${S.M.tag}mgr`); await idle(page);
            const shim = {...app, contextPath: S.M.path};
            out.listingOn = await L.listReviewers(page, shim).catch((e) => ({error: flat(e.message, 300)}));
            await snap(page, 'm-08-M-settings-masthead-after-save');
            // a change left unsaved, then away to another side tab and to another page
            {
                const panel = await L.openTab(page, shim, 'appearance', 'appearance-masthead');
                const field = panel.locator('fieldset.pkpFormField--options').filter({has: page.locator('[id^="appearanceMasthead-enableEnrollmentMastheadReviewers"]')}).first();
                const box = field.locator('input[type="checkbox"]').first();
                const before = await box.isChecked();
                await box.click(); await sleep(300);
                const d0 = dialogs.length;
                await page.locator('#theme-button').first().click().catch(() => {}); await idle(page); await sleep(500);
                await snap(page, 'm-09-M-settings-left-unsaved-to-theme');
                const d1 = dialogs.length;
                await page.goto(app.url(`/index.php/${S.M.path}/en/about`)).catch(() => {}); await idle(page);
                const back = await L.openTab(page, shim, 'appearance', 'appearance-masthead');
                const box2 = back.locator('fieldset.pkpFormField--options').filter({has: page.locator('[id^="appearanceMasthead-enableEnrollmentMastheadReviewers"]')}).first().locator('input[type="checkbox"]').first();
                out.unsavedLeave = {before, dialogsOnSideTab: dialogs.slice(d0, d1), dialogsOnLeave: dialogs.slice(d1), reopened: await box2.isChecked().catch(() => null)};
            }
            await signOut(page).catch(() => {});
            out.M_on = await read(S.M, 'about/editorialMasthead', 'm-10-M-masthead-on-visitor');
            out.M_on_2 = await read(S.M, 'about/editorialMasthead', 'm-11-M-masthead-on-visitor-again');
            out.M_hist_2 = await read(S.M, 'about/editorialHistory', 'm-12-M-history-visitor-again');
            // the reader of M
            await signIn(page, `${S.M.tag}rdr`); await idle(page);
            out.M_on_reader = await read(S.M, 'about/editorialMasthead', 'm-13-M-masthead-on-reader');
            await signOut(page).catch(() => {});
            // D with the listing on (by SQL: the twin, read for comparison only)
            setCtx(app, S.D.id, 'enableEnrollmentMastheadReviewers', '1');
            out.D_on = await read(S.D, 'about/editorialMasthead', 'm-14-D-masthead-on-default-visitor');
            // V / VD: A37
            out.V = await read(S.V, 'about/editorialMasthead', 'm-15-V-masthead-verified-reviewer-visitor');
            out.V.body = flat(await page.locator('body').innerText().catch(() => ''), 300);
            await signIn(page, `${S.V.tag}rdr`); await idle(page);
            out.V_reader = await read(S.V, 'about/editorialMasthead', 'm-16-V-masthead-verified-reviewer-reader');
            await signOut(page).catch(() => {});
            out.V_hist = await read(S.V, 'about/editorialHistory', 'm-17-V-history-visitor');
            out.VD = await read(S.VD, 'about/editorialMasthead', 'm-18-VD-masthead-default-visitor');
            // the masthead's link to the history, pressed
            await page.goto(app.url(`/index.php/${S.M.path}/en/about/editorialMasthead`)); await idle(page);
            const lnk = page.locator('.html-text').getByRole('link', {name: 'editorial history', exact: true});
            out.historyLink = {count: await lnk.count(), text: flat(await lnk.innerText().catch(() => '')), href: await lnk.getAttribute('href').catch(() => null)};
            await lnk.click().catch(() => {}); await idle(page);
            out.historyLink.landed = page.url();
            await snap(page, 'm-19-M-history-via-link');
            out.dialogs = dialogs;
            fact('masthead', out);
        } finally { await close(); }
    });

    // ================================================================ metrics: Rule 35, notes m and s1
    if (on('metrics')) await sect('metrics', async () => {
        const out = {};
        for (const who of ['visitor', 'reader']) {
            const {page, close} = await launch(app);
            await page.addInitScript(WATCH);
            try {
                if (who === 'reader') { await signIn(page, `${S.C.tag}rdr`); await idle(page); } else await signOut(page).catch(() => {});
                for (const k of (who === 'reader' ? ['a0', 'a2'] : ['a0', 'a1', 'a2', 'a3', 'a4'])) {
                    const A = S.C.articles[k];
                    const lg = serverLog(app); const from = lg.mark();
                    const r = await page.goto(app.url(`/index.php/${S.C.path}/en/article/view/${A.id}`)); await idle(page);
                    await snap(page, `c-${k}-${who}-article`);
                    const o = {status: r ? r.status() : null, title: A.title, datePublished: A.datePublished, metricsRows: A.metrics};
                    await startSampler(page);
                    o.opened = await openTab(page, 'Metrics');
                    o.samples = await readSamples(page);
                    o.chart = await settledChart(page);
                    o.panel = await panelText(page);
                    o.noStats = await noStats(page);
                    // the page as the server sent it: does it carry the message at all (note m)?
                    o.noStats.raw = await page.request.get(page.url()).then(async (res) => {
                        const html = await res.text();
                        const i = html.search(/not yet available|noStatsMessage|no-stats/i);
                        const m = /<pkp-usage-chart v-bind='([^']*)'/.exec(html);
                        let props = null;
                        try { props = m ? JSON.parse(m[1]) : null; } catch (e) { props = {unparsed: flat(m[1], 400)}; }
                        return {status: res.status(), found: i >= 0, around: i >= 0 ? flat(html.slice(Math.max(0, i - 160), i + 120), 300) : null, props};
                    }).catch((e) => ({error: flat(e.message, 120)}));
                    await snap(page, `c-${k}-${who}-metrics`);
                    if (k === 'a2' && who === 'visitor') {
                        await loc(page, 'Article (Eidos): the "Metrics" tab', tabLoc(page, 'Metrics'));
                        await loc(page, 'Article (Eidos): the Metrics chart canvas', page.locator('.article-tabs-content[data-state="active"] .article-tab-metrics canvas'));
                    }
                    // "Metadata": every block with a value, ticked or not; the Metrics block (Rule 32)
                    o.sidebar = await metadataBlocks(page, '.article-sidebar');
                    o.highlight = await metadataBlocks(page, '.article-highlighted-metadata');
                    o.metadataOpened = await openTab(page, 'Metadata');
                    o.metadata = await metadataBlocks(page, '.article-tabs-content[data-state="active"]');
                    await snap(page, `c-${k}-${who}-metadata`);
                    o.log = logFor(app, from, `/article/view/${A.id}`);
                    out[`${k}-${who}`] = o;
                    log(k, who, J({values: o.chart && o.chart.values, months: o.chart && o.chart.months, noStats: o.noStats}));
                }
                if (who === 'visitor') {
                    // by address, ?section=metrics
                    const A = S.C.articles.a2;
                    await page.goto(app.url(`/index.php/${S.C.path}/en/article/view/${A.id}?section=metrics`)); await idle(page);
                    const o = {samples: await sampleChart(page, 2500)};
                    o.chart = await settledChart(page);
                    o.active = await tabLoc(page, 'Metrics').getAttribute('data-state').catch(() => null);
                    await snap(page, 'c-a2-visitor-metrics-by-address');
                    out['a2-visitor-byAddress'] = o;
                }
            } finally { await close(); }
        }
        // the months' other end: the browser's clock set to mid-June (the chart counts back from
        // the reader's own date), a2 signed out
        {
            const {page, close} = await launch(app);
            await page.addInitScript(WATCH);
            try {
                await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
                const A = S.C.articles.a2;
                await page.goto(app.url(`/index.php/${S.C.path}/en/article/view/${A.id}?section=metrics`)); await idle(page);
                const o = {clock: '2026-06-15', chart: await settledChart(page)};
                await snap(page, 'c-a2-visitor-metrics-clock-june');
                out['a2-visitor-clockJune'] = o;
                log('a2 clock June', J(o.chart && {months: o.chart.months, values: o.chart.values}));
            } finally { await close(); }
        }
        // the Default Theme twin (the line chart): the same data handed to the page
        {
            const {page, close} = await launch(app);
            try {
                for (const k of ['a0', 'a1', 'a2', 'a4']) {
                    const A = S.CD.articles[k];
                    await page.goto(app.url(`/index.php/${S.CD.path}/en/article/view/${A.id}`)); await idle(page); await sleep(2500);
                    await snap(page, `c-${k}-default-article`);
                    out[`${k}-default`] = await page.evaluate((id) => {
                        const d = window.pkpUsageStats && window.pkpUsageStats.data && window.pkpUsageStats.data.Submission ? window.pkpUsageStats.data.Submission[id] : null;
                        let chart = null;
                        const c = document.querySelector('canvas');
                        if (window.Chart && c && window.Chart.getChart) {
                            const ch = window.Chart.getChart(c);
                            if (ch) chart = {type: ch.config.type, labels: (ch.data.labels || []).map(String), values: ch.data.datasets[0].data.map(Number)};
                        }
                        return {data: d, chart, canvases: document.querySelectorAll('canvas').length};
                    }, A.id);
                    log(k, 'default', J(out[`${k}-default`]));
                }
            } finally { await close(); }
        }
        fact('metrics', out);
    });

    // ================================================================ plugin: Rule 35a ("Default Theme" unticked, then ticked again)
    if (on('plugin')) await sect('plugin', async () => {
        const out = {};
        const shim = {...app, contextPath: S.P.path};
        const readChart = async (name) => {
            const {page, close} = await launch(app);
            await page.addInitScript(WATCH);
            try {
                const lg = serverLog(app); const from = lg.mark();
                await page.goto(app.url(`/index.php/${S.P.path}/en/article/view/${S.P.article}`)); await idle(page);
                await openTab(page, 'Metrics');
                const samples = await sampleChart(page, 2000);
                const chart = await settledChart(page);
                await snap(page, name);
                return {chart, lastSample: samples[samples.length - 1], log: logFor(app, from, `/article/view/${S.P.article}`)};
            } finally { await close(); }
        };
        out.before = await readChart('p-01-chart-default-theme-ticked');
        const {page, close} = await launch(app);
        const dialogs = [];
        page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); });
        try {
            await signIn(page, `${S.P.tag}mgr`); await idle(page);
            await L.openPlugins(page, shim);
            out.rowsBefore = await L.themeRows(page);
            out.untick = await L.pressBox(page, 'defaultthemeplugin');
            out.rowsAfterUntick = await L.themeRows(page);
            await snap(page, 'p-02-plugins-default-unticked');
            out.unticked = await readChart('p-03-chart-default-theme-unticked');
            await L.openPlugins(page, shim);
            out.tick = await L.pressBox(page, 'defaultthemeplugin');
            out.rowsAfterTick = await L.themeRows(page);
            await snap(page, 'p-04-plugins-default-ticked-again');
            out.ticked = await readChart('p-05-chart-default-theme-ticked-again');
            out.dialogs = dialogs;
        } finally { await close(); }
        fact('plugin', out);
    });
});
