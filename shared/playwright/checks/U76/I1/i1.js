// U76 claim check, chunk I1 (housekeeping 2026-12-14): the incidentals row of
// 2026-12-09 on the "Metrics" chart's month axis under Eidos with "Default
// Theme" unticked. OJS only (Eidos is OJS-only).
// Spec: docs/specs/U76-the-eidos-theme.md — Rule 35 ("Metadata" and
// "Metrics"), the scenario's "Metadata" and "Metrics" tabs bullet, register
// A27 and A63, footnotes m, f-a27, f-a63.
//
//   seed     a scratch journal on Eidos (Default Theme still ticked), an issue,
//            a manager, a reader, and two published articles: "used" with
//            keywords, a PDF galley and usage (file views 40 and 10 days ago),
//            and "bare" with no usage.
//   ticked   signed out, then signed in as the reader: each article's page,
//            the chart data the HTML carries (`monthLabels`), the "Metrics"
//            tab pressed (the chart's own labels and data from its store, the
//            canvas cropped), "Metadata" pressed, `?section=metrics` by
//            address, the raw keys on the page.
//   untick   the manager on Settings › Website › "Plugins": the list, "Default
//            Theme" unticked (the window that asks), the list re-read; the
//            "Appearance" › "Theme" list's choices; the tab left with a
//            choice changed and unsaved (to "Plugins", then to another page).
//   unticked the "ticked" reads again.
//   retick   "Default Theme" ticked again, then the "ticked" reads a third time.
//   timing   with "Default Theme" ticked: where the chart's line sits (its pixels on the
//            canvas) 150 ms, 0.6 s, 1.5 s and 4 s after "Metrics" is pressed at once, pressed
//            after 5 s, and opened by `?section=metrics`; then 2.5 s after a full-page shot, and
//            after the window is narrowed to 1000 px and widened back (A63).
//   default  A27's other end: a second scratch journal left on the Default Theme with
//            the same "used" article; its manager's "Appearance" › "Theme" (the
//            "Usage statistics display options" choice), the visitor's article page.
//
// Seeds its own scratch journal per run (tag u76i1d14), signs in as its
// manager and reader, records every screen with screen().
//
//   PROBE_FEATURE=U76 PROBE_AGENT=ccI1 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U76/I1/i1.js
//   PROBE_RUN=r2 for the second run (two runs may run at once: each has its own journal).
//   PHASES=seed,ticked,untick,unticked,retick,timing,default (default all); a later phase alone
//   reuses outFile('i1-state.json') of its run. No other script is needed.
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, rawKeys, sql, outFile, serverLog} =
    require('../../../probe');

const ALL = ['seed', 'ticked', 'untick', 'unticked', 'retick', 'timing', 'default'];
const PHASES = process.env.PHASES ? process.env.PHASES.split(',') : ALL;
const on = (p) => PHASES.includes(p);
const T = 20_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const retry = async (what, fn, n = 2) => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= n) throw e; console.log('[i1] retry', what, String(e.message || e).slice(0, 80)); await sleep(4000); } } };
const log = (...a) => console.log('[i1]', new Date().toISOString().slice(11, 19), ...a);

async function snap(page, name, extra = {}) {
    const s = await screen(page).catch((e) => ({url: page.url(), screenError: String(e.message || e).slice(0, 300)}));
    record(name, {...s, ...extra});
    await shot(page, name).catch(() => {});
    return s;
}

/** Press one of the article's tabs by its name alone. */
async function pressTab(page, name) {
    const tab = page.locator('.article-tabs-list-triggers [role="tab"]').filter({hasText: new RegExp(`^\\s*${name}\\b`)}).first();
    await tab.click();
    await sleep(800);
    await idle(page);
    return tab;
}

/** What the chart draws: its store's labels and data (as the canvas gets them), the canvas box, the tab's text. */
async function chartRead(page) {
    return page.evaluate(() => {
        const out = {};
        const root = document.querySelector('.article-tab-metrics');
        out.tabText = root ? root.innerText.replace(/\s+/g, ' ').trim().slice(0, 400) : null;
        const c = root && root.querySelector('canvas');
        out.canvas = c ? {w: c.width, h: c.height, box: (({width, height}) => ({width: Math.round(width), height: Math.round(height)}))(c.getBoundingClientRect()), style: c.getAttribute('style')} : null;
        const host = [...document.querySelectorAll('*')].find((e) => e.__vue_app__);
        const pinia = host && host.__vue_app__.config.globalProperties.$pinia;
        const s = pinia && pinia._s && pinia._s.get('pkpUsageChart');
        if (s) {
            const a = s.buildChartArrays();
            out.store = {chartType: s.chartType, monthLabels: s.monthLabels, labels: a.labelsArray, data: a.dataArray, hasData: s.hasData};
        } else {
            out.store = null;
        }
        return out;
    });
}

forEachApp(async (app) => {
    if (app.name !== 'ojs') { log(app.name, 'skipped: Eidos is OJS-only'); return; }
    const {PluginsTab} = require('../../../pages/CustomContentPages.js');
    const stateFile = outFile('i1-state.json');
    let st = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
    const saveState = () => fs.writeFileSync(stateFile, JSON.stringify(st, null, 2));
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); log(k, JSON.stringify(v).slice(0, 1500)); };
    const cu = (p = '') => app.url(`/index.php/${st.ctx}${p}`);
    const slog = serverLog(app, {match: /deprecat|error|exception|fatal|warning|\[5\d\d\]|locale|translation/i});

    // ---- seed ---------------------------------------------------------------------
    if (on('seed') || !st) {
        const t = tag('u76i1d14');
        const C = await retry('seed ctx', () => app.api.createContext({tag: t, context: {name: `U76 I1 ${t}`, acronym: 'I1M'}, theme: 'eidos', plugins: {eidostheme: {enabled: true}},
            issues: [{volume: 1, number: 1, year: 2026, published: true}],
            users: [{username: `${t}m`, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'}, {username: `${t}au`, roles: ['author'], givenName: 'Ari', familyName: 'Author'}, {username: `${t}rd`, roles: ['reader'], givenName: 'Rae', familyName: 'Reader'}]}));
        const issue = {volume: 1, number: 1, year: 2026};
        const used = await retry('seed used', () => app.api.createSubmission({tag: `${t}u`, context: t, submitter: `${t}au`, title: `I1 Used Article ${t}`, published: true, issue, datePublished: '2025-06-02',
            keywords: ['tides', 'estuaries'], galleys: [{label: 'PDF', file: 'article.pdf'}],
            usage: [{daysAgo: 40, abstractViews: 4, fileViews: [3]}, {daysAgo: 10, abstractViews: 2, fileViews: [2]}]}));
        const bare = await retry('seed bare', () => app.api.createSubmission({tag: `${t}b`, context: t, submitter: `${t}au`, title: `I1 Bare Article ${t}`, published: true, issue, datePublished: '2025-06-03',
            galleys: [{label: 'PDF', file: 'article.pdf'}]}));
        st = {t, ctx: t, id: C.contextId, used: used.submissionId, bare: bare.submissionId};
        saveState();
        st.usageRows = sql(app, `SELECT date, assoc_type, sum(metric) FROM metrics_submission WHERE submission_id = ${st.used} GROUP BY 1, 2 ORDER BY 1, 2`).split('\n');
        saveState();
        note(`I1 [ojs] ${process.env.PROBE_RUN || ''}: journal ${t} (id ${st.id}, Eidos, Default Theme ticked), articles used=${st.used} (usage), bare=${st.bare} (none)`);
        fact('seed', st);
    }

    /** One role's read of both articles' "Metrics" and "Metadata" tabs. */
    const readAll = async (phase, who) => {
        const b = await launch(app);
        const p = b.page;
        const out = {};
        try {
            if (who === 'reader') { await retry('signIn reader', () => signIn(p, `${st.t}rd`, {contextPath: st.ctx})); await idle(p); }
            for (const key of ['used', 'bare']) {
                const o = {};
                const from = slog.mark();
                const resp = await p.goto(cu(`/article/view/${st[key]}`));
                const html = resp ? await resp.text() : '';
                await idle(p);
                const m = html.match(/"monthLabels":(\[[^\]]*\])/);
                o.status = resp && resp.status();
                o.htmlMonthLabels = m ? JSON.parse(m[1]) : null;
                o.htmlNoStats = (html.match(/"noStatsMessage":("[^"]*")/) || [])[1] || null;
                o.htmlChartType = (html.match(/"chartType":("[^"]*"|false|null)/) || [])[1] || null;
                o.eidosPage = /eidos/i.test(html);
                await snap(p, `${phase}-${who}-${key}-article`);
                o.tabs = await p.locator('.article-tabs-list-triggers [role="tab"]').allInnerTexts().then((a) => a.map((x) => flat(x, 40))).catch(() => null);
                // "Metrics" pressed
                await pressTab(p, 'Metrics');
                await snap(p, `${phase}-${who}-${key}-metrics-tab`);
                o.metrics = await chartRead(p);
                o.url = p.url();
                const canvas = p.locator('.article-tab-metrics canvas').first();
                if (await canvas.count()) await canvas.screenshot({path: outFile(`${phase}-${who}-${key}-canvas.png`)}).catch((e) => { o.canvasShotErr = e.message; });
                const tabpanel = p.locator('.article-tab-metrics').first();
                if (await tabpanel.count()) await tabpanel.screenshot({path: outFile(`${phase}-${who}-${key}-metrics-panel.png`)}).catch(() => {});
                o.rawKeysMetrics = await rawKeys(p);
                // "Metadata" pressed
                await pressTab(p, 'Metadata');
                await snap(p, `${phase}-${who}-${key}-metadata-tab`);
                o.metadata = await p.evaluate(() => [...document.querySelectorAll('.article-tab-metadata .metadata-block')].map((b) => ({id: [...b.classList].find((c) => c.startsWith('metadata-block-id-')), heading: (b.querySelector('.metadata-block-title') || {}).innerText, text: (b.querySelector('.metadata-block-content') || {}).innerText?.replace(/\s+/g, ' ').trim().slice(0, 120)})));
                o.rawKeysMetadata = await rawKeys(p);
                // "Metrics" opened by its address
                await p.goto(cu(`/article/view/${st[key]}?section=metrics`));
                await idle(p); await sleep(800);
                await snap(p, `${phase}-${who}-${key}-metrics-address`);
                o.metricsByAddress = await chartRead(p);
                o.serverLog = slog.since(from, {only: `/${st.ctx}/`}).map((l) => flat(l, 300)).slice(0, 8);
                out[key] = o;
            }
            if (phase === 'ticked' && who === 'visitor') {
                await loc(p, 'Article page (Eidos): the "Metrics" tab', p.locator('.article-tabs-list-triggers [role="tab"]').filter({hasText: /^\s*Metrics\b/}));
                await loc(p, 'Article page (Eidos): the "Metrics" chart canvas', p.locator('.article-tab-metrics canvas'));
            }
            // the journal's home page: raw keys elsewhere
            await p.goto(cu('')); await idle(p);
            await snap(p, `${phase}-${who}-home`);
            out.homeRawKeys = await rawKeys(p);
        } finally { await b.close(); }
        fact(`${phase}-${who}`, out);
        return out;
    };

    if (on('ticked')) { await readAll('ticked', 'visitor'); await readAll('ticked', 'reader'); }

    const mgrToggle = async (phase, action) => {
        const b = await launch(app);
        const p = b.page;
        const dialogs = [];
        p.on('dialog', (d) => { dialogs.push({type: d.type(), message: d.message(), at: p.url()}); d.accept().catch(() => {}); });
        const o = {};
        try {
            await retry('signIn mgr', () => signIn(p, `${st.t}m`, {contextPath: st.ctx}));
            await idle(p);
            const plugins = new PluginsTab(p, st.ctx);
            await retry('plugins', () => plugins.goto());
            await snap(p, `${phase}-plugins-before`);
            o.defaultBefore = await plugins.enabledBox('defaultthemeplugin').isChecked().catch((e) => `ERR ${e.message}`);
            o.eidosBefore = await plugins.enabledBox('eidostheme').isChecked().catch((e) => `ERR ${e.message}`);
            o.defaultRow = flat(await plugins.row('defaultthemeplugin').innerText().catch(() => null), 300);
            const from = slog.mark();
            if (action === 'disable') o.asked = await plugins.disable('defaultthemeplugin').catch((e) => `ERR ${String(e.message).slice(0, 200)}`);
            else o.enable = await plugins.enable('defaultthemeplugin').catch((e) => `ERR ${String(e.message).slice(0, 200)}`);
            await idle(p);
            await snap(p, `${phase}-plugins-after-press`);
            o.defaultOnPage = await plugins.enabledBox('defaultthemeplugin').isChecked().catch((e) => `ERR ${e.message}`);
            await retry('plugins', () => plugins.goto());
            await snap(p, `${phase}-plugins-reloaded`);
            o.defaultAfterReload = await plugins.enabledBox('defaultthemeplugin').isChecked().catch((e) => `ERR ${e.message}`);
            o.eidosAfterReload = await plugins.enabledBox('eidostheme').isChecked().catch((e) => `ERR ${e.message}`);
            o.toggleLog = slog.since(from, {only: `/${st.ctx}/`}).map((l) => flat(l, 300)).slice(0, 8);
            o.dbRows = sql(app, `SELECT plugin_name, setting_name, setting_value FROM plugin_settings WHERE context_id=${st.id} AND plugin_name IN ('defaultthemeplugin','eidostheme') AND setting_name='enabled'`).split('\n');
            o.themeSetting = sql(app, `SELECT setting_value FROM journal_settings WHERE journal_id=${st.id} AND setting_name='themePluginPath'`);
            // "Appearance" › "Theme": the theme list, and the tab left with a change unsaved
            await p.goto('about:blank');
            await p.goto(cu('/management/settings/website'));
            await idle(p);
            const sel = p.locator('select[name="themePluginPath"]').first();
            await sel.waitFor({timeout: T}).catch(() => {});
            await snap(p, `${phase}-theme-tab`);
            o.themeChoices = await sel.locator('option').evaluateAll((os) => os.map((x) => ({v: x.value, t: x.textContent.trim(), sel: x.selected}))).catch((e) => `ERR ${e.message}`);
            o.themeFormText = flat(await p.locator('[role="tabpanel"][id="theme"]').first().innerText().catch(() => null), 1200);
            o.themeRawKeys = await rawKeys(p);
            if (action === 'disable') {
                // leave with a change unsaved: pick another theme choice if any, else type in the first text box
                const other = Array.isArray(o.themeChoices) ? o.themeChoices.find((c) => !c.sel) : null;
                if (other) { await sel.selectOption(other.v); o.leaveChange = `theme -> ${other.t}`; }
                else {
                    const box = p.locator('[role="tabpanel"][id="theme"] input[type="text"]').first();
                    if (await box.count()) { await box.fill('#123456'); await box.blur(); o.leaveChange = 'first text box -> #123456'; } else o.leaveChange = 'none possible';
                }
                await idle(p);
                await p.locator('[id="plugins-button"]').first().click().catch((e) => { o.leaveErr = e.message; });
                await idle(p); await sleep(500);
                await snap(p, `${phase}-leave-to-plugins`);
                await p.locator('[id="appearance-button"]').first().click().catch(() => {});
                await idle(p); await sleep(500);
                o.themeAfterBack = await sel.locator('option').evaluateAll((os) => os.filter((x) => x.selected).map((x) => x.textContent.trim())).catch(() => null);
                await snap(p, `${phase}-leave-back-to-appearance`);
                await p.goto(cu('/management/settings/context')).catch((e) => { o.leaveGotoErr = e.message; });
                await idle(p);
                await snap(p, `${phase}-leave-other-page`);
                o.themeSettingAfterLeave = sql(app, `SELECT setting_value FROM journal_settings WHERE journal_id=${st.id} AND setting_name='themePluginPath'`);
            }
        } finally { await b.close(); }
        o.dialogs = dialogs;
        fact(`${phase}-manager`, o);
        return o;
    };

    if (on('untick')) await mgrToggle('untick', 'disable');
    if (on('unticked')) { await readAll('unticked', 'visitor'); await readAll('unticked', 'reader'); }
    if (on('retick')) { await mgrToggle('retick', 'enable'); await readAll('retick', 'visitor'); }

    // ---- default: the Default Theme's own chart option on a new journal (A27) ----------
    if (on('default')) {
        const o = {};
        if (!st.D) {
            const tD = `${st.t}d`;
            const D = await retry('seed D', () => app.api.createContext({tag: tD, context: {name: `U76 I1 D ${st.t}`, acronym: 'I1D'}, issues: [{volume: 1, number: 1, year: 2026, published: true}],
                users: [{username: `${tD}m`, roles: ['manager'], givenName: 'Dee', familyName: 'Manager'}, {username: `${tD}au`, roles: ['author'], givenName: 'Ari', familyName: 'Author'}]}));
            const u = await retry('seed D used', () => app.api.createSubmission({tag: `${tD}u`, context: tD, submitter: `${tD}au`, title: `I1 Default Used ${st.t}`, published: true, issue: {volume: 1, number: 1, year: 2026}, datePublished: '2025-06-02',
                galleys: [{label: 'PDF', file: 'article.pdf'}], usage: [{daysAgo: 40, abstractViews: 4, fileViews: [3]}, {daysAgo: 10, abstractViews: 2, fileViews: [2]}]}));
            Object.assign(st, {D: tD, idD: D.contextId, usedD: u.submissionId}); saveState();
            note(`I1 [ojs] ${process.env.PROBE_RUN || ''}: Default-theme journal ${tD} (id ${st.idD}), article ${st.usedD} (usage)`);
        }
        const b = await launch(app);
        const p = b.page;
        try {
            await retry('signIn D', () => signIn(p, `${st.D}m`, {contextPath: st.D}));
            await idle(p);
            await p.goto(app.url(`/index.php/${st.D}/management/settings/website`));
            await idle(p);
            await p.locator('select[name="themePluginPath"]').first().waitFor({timeout: T}).catch(() => {});
            await snap(p, 'default-theme-tab');
            o.themeChoices = await p.locator('select[name="themePluginPath"] option').evaluateAll((os) => os.map((x) => ({t: x.textContent.trim(), sel: x.selected}))).catch((e) => `ERR ${e.message}`);
            o.statsField = await p.locator('[role="tabpanel"][id="theme"] input[name="displayStats"]').evaluateAll((is) => is.map((i) => ({v: i.value, checked: i.checked, label: (i.closest('label') || i.parentElement).innerText.replace(/\s+/g, ' ').trim()}))).catch((e) => `ERR ${e.message}`);
            o.statsLegend = flat(await p.locator('[role="tabpanel"][id="theme"] fieldset:has(input[name="displayStats"]) legend').first().innerText().catch(() => null), 120);
        } finally { await b.close(); }
        const v = await launch(app);
        try {
            const resp = await v.page.goto(app.url(`/index.php/${st.D}/article/view/${st.usedD}`));
            const html = resp ? await resp.text() : '';
            await idle(v.page);
            await snap(v.page, 'default-visitor-article');
            o.article = {status: resp && resp.status(), canvas: await v.page.locator('canvas').count(), chartBlock: await v.page.locator('.item.downloads_chart, #usageStatsChart, [class*="usage"]').count(), pkpUsageStats: /pkpUsageStats/.test(html)};
        } finally { await v.close(); }
        fact('default', o);
    }

    // ---- timing: where the line sits over time after "Metrics" is pressed (A63) ----------
    if (on('timing')) {
        const out = [];
        const lineBox = (p) => p.locator('.article-tab-metrics canvas').first().evaluate((c) => {
            const ctx = c.getContext('2d');
            const {width: w, height: h} = c;
            const d = ctx.getImageData(0, 0, w, h).data;
            let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
            // the line's stroke is rgba(0,0,0,0.4); skip the tick label margins (left 40 px, bottom 30 px)
            for (let y = 0; y < h - 30; y++) for (let x = 40; x < w; x++) {
                const a = d[(y * w + x) * 4 + 3] / 255;
                if (a > 0.25 && a < 0.6) { n++; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
            }
            return {canvas: [w, h], n, box: n ? [x0, y0, x1, y1] : null};
        }).catch((e) => `ERR ${e.message}`);
        for (const [label, waitBefore, how] of [['press-at-once', 0, 'press'], ['press-after-5s', 5000, 'press'], ['address', 0, 'address']]) {
            const b = await launch(app);
            const p = b.page;
            const o = {label, reads: []};
            try {
                if (how === 'address') {
                    await p.goto(cu(`/article/view/${st.used}?section=metrics`));
                } else {
                    await p.goto(cu(`/article/view/${st.used}`));
                    await idle(p);
                    if (waitBefore) await sleep(waitBefore);
                    await p.locator('.article-tabs-list-triggers [role="tab"]').filter({hasText: /^\s*Metrics\b/}).first().click();
                }
                let t0 = Date.now();
                for (const at of [150, 600, 1500, 4000]) {
                    await sleep(Math.max(0, at - (Date.now() - t0)));
                    const r = {at, line: await lineBox(p)};
                    await p.locator('.article-tab-metrics canvas').first().screenshot({path: outFile(`timing-${label}-${at}.png`)}).catch((e) => { r.shotErr = e.message; });
                    o.reads.push(r);
                }
                await idle(p);
                await snap(p, `timing-${label}-settled`);
                o.settled = await lineBox(p);           // right after the full-page shot, which resizes the window
                await sleep(2500);
                o.settled2500 = await lineBox(p);
                await p.locator('.article-tab-metrics canvas').first().screenshot({path: outFile(`timing-${label}-settled2500.png`)}).catch(() => {});
                // the window resized as a reader would: narrower, then back
                o.resize = [];
                for (const width of [1000, 1280]) {
                    await p.setViewportSize({width, height: 900});
                    t0 = Date.now();
                    for (const at of [150, 1500, 4000]) {
                        await sleep(Math.max(0, at - (Date.now() - t0)));
                        o.resize.push({width, at, line: await lineBox(p)});
                    }
                }
            } finally { await b.close(); }
            out.push(o);
        }
        fact('timing', out);
    }
});
