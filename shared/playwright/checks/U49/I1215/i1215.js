// U49 incidentals row I1215 (housekeeping 2026-12-15, .reports/U49/briefs-1215/claim-check.md): does a published
// version's "Summary of Changes" reach a reader page under the Eidos theme? Eidos's `tab-article.blade` prints the
// shown publication's `summaryOfChanges` under "Amendment Notice"; U49 Rule 13, the Fields row "Summary of Changes
// (Amendment Notice)" and register A5 say no reader page shows it. Owned checklist lines also cover Rule 14 (Insert
// Content), Rule 15's first line (a journal with no issues) and A6's first two lines (a draft rewrites the date line).
// Spec: docs/specs/U49-publish-schedule-and-versions.md. Seeds its own scratch contexts per run (throwaway users
// {t}mg manager, {t}au author, {t}rd reader, {t}rv reviewer); signs in from them; records every screen with screen().
//
//   PART=control {OJS OMP OPS} is Eidos there at all: the scenario API asked for a context with theme 'eidos'
//                (OJS: the Eidos journal E itself; OMP/OPS: the answer), then manager.maya on publicknowledge
//                (read-only): Settings › Website › Appearance › "Theme" list, and Settings › Website › Plugins
//                read for "Eidos".
//   PART=eidos   {OJS} journal E: Eidos, English + French forms, one published 2025 issue; articles A, B, C
//                published 2025-03-15 into it. Signed out, A's page before. A: "Create New Version" (Minor);
//                the new version's "Publication Settings": the promise, "Insert Content" (none saved: the empty
//                message), a typed summary left unsaved by the side menu, then Update Type "Correction" + English
//                and French summaries saved (read at once and after a reload); "Publish": the "Review Publishing
//                Details" panel (its summary box and promise), "Confirm", the window, publish. A's page read
//                signed out, as the reader, the author and the manager; /fr_CA/; the new and the old version's
//                addresses. B: "Major Revision", Update Type left "New Version", a summary, published, read.
//                C: a new version with a summary saved and left unpublished: the page signed out, the draft's
//                address signed out and as the manager.
//   PART=default {OJS OMP OPS} the default theme. OJS journal D with not a single issue (Rule 15's premise) and
//                article P published with no issue; OMP press / OPS server with P published 2025-03-15. P's page
//                before; "Create New Version"; the page at once (A6); Update Type "Correction" + summary saved;
//                publish (OJS: the panel read for issue fields); the page signed out and as the reader.
//   PART=insert  {OJS OMP} R: sent to external review, a completed review, revisions requested. OMP: Insert
//                Content on R's "Catalog Entry" before any revision (empty). The author uploads two revision files
//                through "Upload revisions" with a typed summary, then a pasted one with markup; the manager's
//                entry page: "Insert Content" buttons with the French boxes shown, the panel's items and labels,
//                whether markup ran, one item inserted after typed text (read at once; the page left unsaved and
//                re-read). OJS: the same panel from R's "Schedule For Publication" ("Review Publishing Details"),
//                then "Cancel". {OPS} control: P's "Preprint entry" has no "Insert Content".
// Default: all parts (control,eidos,default,insert). One process per app; nothing is read from another script.
// Each run seeds afresh; run twice, each under its own PROBE_RUN:
//   PROBE_NOTES_FEATURE=U49 PROBE_FEATURE=U49 PROBE_AGENT=ccI1215 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U49/I1215/i1215.js
//   (… omp, ops; then PROBE_RUN=r2.) PART=eidos,insert narrows.
// Outputs .reports/U49/ccI1215/: facts i-facts-<run>-<app>.json, snapshots i-<step>-<run>-<app>.json, PNGs.
// No assertions: the script records.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql: kitSql} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r1';
const PARTS = (process.env.PART || 'control,eidos,default,insert').split(',');
const on = (p) => PARTS.includes(p);
const T = 30_000;
const REAL = '2025-03-15';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 600) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const PUBLISH_RE = /^(Schedule For Publication|Publish|Post)$/;
const UNPUB_RE = /^(Unpublish|Unpost|Unschedule)$/;
const WINDOW_RE = /Are you sure you want to|requirements must be met|requirements have been met/;
const PROMISE = 'This will appear publicly as the version amendment notice';

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const T0 = Date.now();
    const log = (...a) => console.log(`[i1215 ${RUN} ${app.name} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
    const fact = (k, v) => { record(`i-facts-${RUN}`, {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const sql = (q) => { try { return kitSql(app, q); } catch (e) { return `SQL ERROR ${flat(e.stderr || e.message, 300)}`; } };
    const strip = (u) => (u || '').replace(/^https?:\/\/127\.0\.0\.1:\d+/, '');
    const READER = isOJS ? 'article/view' : isOMP ? 'catalog/book' : 'preprint/view';
    const ENTRY = isOJS ? {key: 'issue', label: 'Publication Settings'} : isOMP ? {key: 'catalogEntry', label: 'Catalog Entry'} : {key: 'preprintEntry', label: 'Preprint entry'};
    const COMPONENT = isOMP ? 'Book Manuscript' : 'Article Text';

    // ------------------------------------------------------------------ the manager's browser
    const {page, close} = await launch(app);
    const jsDialogs = [];
    page.on('dialog', async (d) => {
        jsDialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 300)});
        if (d.type() === 'beforeunload') await d.accept().catch(() => {}); else await d.dismiss().catch(() => {});
    });
    const net = [];
    page.on('response', (r) => {
        const u = r.url();
        if (!/\/api\/v1\/|\$\$\$call\$\$\$/.test(u)) return;
        net.push({at: Date.now(), m: r.request().method(), override: r.request().headers()['x-http-method-override'] || null, s: r.status(), u: strip(u).replace(/^.*\/api\/v1/, 'api').replace(/csrfToken=[^&]*/, 'csrfToken=…').slice(0, 160)});
    });
    const netSince = (t0) => net.filter((x) => x.at >= t0 && x.m !== 'GET').map(({at, ...x}) => x);
    const dialogsSince = (t0) => jsDialogs.filter((d) => d.at >= t0).map(({at, ...d}) => d);
    async function snap(name, extra, {png = false, on: p = page} = {}) {
        let s;
        try { s = await screen(p); } catch (e) { s = {url: p.url(), error: flat(e.message, 200)}; }
        if (extra) s.facts = extra;
        record(`i-${name}-${RUN}`, s);
        if (png) await shot(p, `i-${name}-${RUN}`).catch(() => {});
        return s;
    }
    const step = async (name, fn) => {
        const out = {};
        try { await fn(out); } catch (e) { out.FAILED = flat(e.stack || e.message, 700); log('step FAILED', name, out.FAILED); await snap(`zz-failed-${name}`, {}, {png: true}).catch(() => {}); }
        fact(name, out);
        return out;
    };

    // ------------------------------------------------------------------ workflow helpers (context S)
    let S = null; // the context the helpers act on: {path, ...}
    const cu = (p = '') => app.url(`/index.php/${S.path}${p}`);
    const controls = () => page.locator('[data-cy="workflow-controls-right"]');
    async function openWf(id, key) {
        await page.goto(cu(`/dashboard/editorial?workflowSubmissionId=${id}${key ? `&workflowMenuKey=${key}` : ''}`)).catch(() => {});
        await idle(page).catch(() => {});
        await page.locator('[data-cy="workflow-controls-left"], [role="dialog"]').first().waitFor({timeout: 15000}).catch(() => {});
        await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
        await idle(page); await sleep(900);
    }
    const readout = async () => ({
        left: flat(await page.locator('[data-cy="workflow-controls-left"]').innerText({timeout: 3000}).catch(() => null), 200),
        right: (await controls().getByRole('button').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)),
    });
    const dbPubs = (sid) => sql(`select publication_id, status, version_stage, version_major, version_minor, coalesce(date_published::text,'null') from publications where submission_id=${sid} order by publication_id`).split('\n').filter(Boolean);
    const dbSummary = (pubId) => sql(`select locale, setting_name, setting_value from publication_settings where publication_id=${pubId} and setting_name in ('summaryOfChanges') union all select '', 'updateType', coalesce(update_type::text, 'null') from publications where publication_id=${pubId}`).split('\n').filter(Boolean);

    async function createVersion(sub, significance, o) {
        await openWf(sub.id, `publication_${sub.pub}_titleAbstract`);
        o.before = await readout();
        const link = page.getByRole('link', {name: 'Create New Version', exact: true}).first();
        await link.waitFor({timeout: T}); await sleep(800);
        await link.click();
        const d = page.getByRole('dialog').filter({has: page.locator('select[name="versionStage"]')}).last();
        await d.locator('select[name="versionStage"]').waitFor({state: 'visible', timeout: T});
        await idle(page); await sleep(1000);
        o.arrived = await d.locator('select').evaluateAll((els) => els.map((s) => ({name: s.name, chosen: s.selectedOptions[0]?.innerText.trim() || null})));
        if (significance) await d.locator('select[name="versionIsMinor"]').selectOption({label: significance});
        o.dialogText = flat(await d.innerText(), 600);
        const t0 = Date.now();
        const r = page.waitForResponse((x) => /\/publications\/\d+\/version/.test(x.url()) && x.request().method() === 'POST', {timeout: T}).catch(() => null);
        await d.getByRole('button', {name: 'Confirm', exact: true}).click();
        const resp = await r;
        let body = null; if (resp) { try { body = await resp.json(); } catch { /* none */ } }
        o.post = resp ? resp.status() : null;
        o.created = body ? {id: body.id, versionStage: body.versionStage, versionMajor: body.versionMajor, versionMinor: body.versionMinor, updateType: body.updateType, summaryOfChanges: body.summaryOfChanges} : null;
        await d.waitFor({state: 'detached', timeout: T}).catch(() => {});
        await idle(page); await sleep(1200);
        o.notices = (await snap(`${sub.k}-01-created`)).notices;
        o.after = await readout();
        o.calls = netSince(t0);
        sub.draft = body && body.id;
        o.db = dbPubs(sub.id);
    }

    /** The entry page's version form (Update Type, Summary of Changes). */
    const entryForm = () => page.locator('form').filter({has: page.locator('select[name="updateType"]')}).last();
    const summaryFrame = (scope, locale) => scope.locator(`iframe[id*="summaryOfChanges-control-${locale}"]`).first();
    async function summaryReady(scope, locale) {
        const f = summaryFrame(scope, locale);
        await f.waitFor({state: 'visible', timeout: T});
        const id = (await f.getAttribute('id')).replace(/_ifr$/, '');
        const {waitForEditorReady} = require('../../../support/richtext.js');
        await waitForEditorReady(page, id);
        return id;
    }
    const editorHtml = (id) => page.evaluate((i) => window.tinymce?.get(i)?.getContent() ?? null, id).catch(() => null);
    async function typeSummary(scope, locale, text) {
        const id = await summaryReady(scope, locale);
        await page.frameLocator(`#${id}_ifr`).locator('body').click();
        await page.keyboard.press('ControlOrMeta+End');
        await page.keyboard.type(text);
        await sleep(300);
        return editorHtml(id);
    }
    async function showFrench(scope, o) {
        o.formButtons = (await scope.getByRole('button').allInnerTexts().catch(() => [])).map((x) => flat(x, 40)).filter(Boolean).slice(0, 20);
        const fr = scope.getByRole('button', {name: /French|Français/}).first();
        o.frenchToggle = await fr.count();
        if (o.frenchToggle) { await fr.click(); await sleep(800); }
    }
    async function readEntry(o, label) {
        const f = entryForm();
        await f.locator('select[name="updateType"]').waitFor({state: 'visible', timeout: T});
        await sleep(600);
        const text = flat(await f.innerText(), 3000);
        o[label] = {
            heading: flat(await page.getByRole('heading', {name: /: /}).first().innerText().catch(() => null), 200),
            summaryLabel: /Summary of Changes \(Amendment Notice\)/.test(text),
            promise: text.includes(PROMISE),
            promiseText: (text.match(/This will appear publicly[^.]*\.[^.]*\./) || [null])[0],
            updateType: await f.locator('select[name="updateType"] option:checked').innerText().catch(() => null),
            updateTypeOptions: (await f.locator('select[name="updateType"] option').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)),
            insertContentButtons: await page.getByRole('button', {name: 'Insert Content', exact: true}).count(),
            summaryBoxes: await page.locator('iframe[id*="summaryOfChanges-control"]').evaluateAll((els) => els.map((e) => e.id.replace(/_ifr$/, ''))).catch(() => []),
        };
        return o[label];
    }
    async function saveEntry(o, label) {
        const f = entryForm();
        const t0 = Date.now();
        const saved = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await f.getByRole('button', {name: 'Save', exact: true}).click();
        const r = await saved;
        let body = null; if (r) { try { body = await r.json(); } catch { /* none */ } }
        await page.locator('[role="status"]:has-text("Saved")').first().waitFor({timeout: 10000}).catch(() => {});
        await idle(page); await sleep(800);
        const s = await snap(label);
        o[label] = {status: r ? r.status() : null, answered: body ? {updateType: body.updateType, summaryOfChanges: body.summaryOfChanges} : null, notices: s.notices, calls: netSince(t0), dialogs: dialogsSince(t0)};
    }

    /** Open Insert Content from the English summary box in `scope`; read the panel; close it unless `keep`. */
    async function insertContent(scope, o, label, {keep = false} = {}) {
        const id = await summaryReady(scope, 'en');
        await page.frameLocator(`#${id}_ifr`).locator('body').click();
        let button = scope.getByRole('button', {name: 'Insert Content', exact: true});
        await button.first().waitFor({state: 'visible', timeout: 10000}).catch(() => {});
        o[`${label}Buttons`] = await button.count();
        if (!o[`${label}Buttons`]) {
            button = page.getByRole('button', {name: 'Insert Content', exact: true});
            o[`${label}ButtonsPage`] = await button.count();
        }
        await page.evaluate(() => { window.__u49iRan = 0; });
        await button.first().click();
        const panel = page.getByRole('dialog').filter({has: page.getByRole('heading', {name: 'Insert Content'})}).last();
        await panel.waitFor({state: 'visible', timeout: T});
        await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
        await idle(page); await sleep(1500);
        const s = await snap(`${label}-insert-panel`, null, {png: true});
        o[label] = {
            panel: flat(s.text?.dialog || (await panel.innerText().catch(() => null)), 1200),
            items: await panel.locator('.insertContent__item').evaluateAll((els) => els.map((e) => ({
                label: (e.querySelector('.insertContent__item__label, .insertContent__item__title, h3, h4, strong')?.innerText || '').replace(/\s+/g, ' ').trim(),
                value: (e.querySelector('.insertContent__item__value')?.innerText || '').replace(/\s+/g, ' ').trim(),
                valueHtml: (e.querySelector('.insertContent__item__value')?.innerHTML || '').slice(0, 400),
                whole: (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 400),
            }))).catch(() => []),
            markupRan: await page.evaluate(() => window.__u49iRan || 0),
            imgsInPanel: await panel.locator('img').count(),
        };
        if (keep) return panel;
        await panel.getByRole('button', {name: /^(Close|Cancel)$/}).last().click().catch(() => {});
        await panel.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
        await sleep(700);
        return null;
    }

    const panelLoc = () => page.locator('[data-cy="active-modal"]').filter({hasText: 'Review Publishing Details'});
    const windowLoc = () => page.getByRole('dialog').filter({hasText: WINDOW_RE}).last();
    /** Publish the version `pubId` of `sub` by the header; OJS through the panel (read first, `inPanel` acts in it). */
    async function publish(sub, pubId, o, inPanel = null) {
        await openWf(sub.id, `publication_${pubId}_titleAbstract`);
        o.before = await readout();
        const header = controls().getByRole('button', {name: PUBLISH_RE}).first();
        await header.waitFor({state: 'visible', timeout: T});
        o.button = flat(await header.innerText(), 60);
        const t0 = Date.now();
        const resp = page.waitForResponse((x) => /\/publish$/.test(new URL(x.url()).pathname) && x.request().method() !== 'GET', {timeout: 60_000}).catch(() => null);
        await header.click();
        await panelLoc().or(windowLoc()).first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(1500);
        if (await panelLoc().count()) {
            const p = panelLoc().last();
            await p.locator('select[name="versionStage"]').waitFor({timeout: T}).catch(() => {});
            await sleep(800);
            const pt = flat(await p.innerText(), 3000);
            o.panel = {
                text: pt,
                promise: pt.includes(PROMISE),
                summaryLabel: /Summary of Changes \(Amendment Notice\)/.test(pt),
                issueFields: {radios: await p.locator('input[name="issueAssignment"], input[type="radio"]').count(), issueSelect: await p.locator('select[name="issueId"]').count(), words: /Issue Assignment|Assign To/.test(pt)},
                updateType: await p.locator('select[name="updateType"] option:checked').innerText().catch(() => null),
                summaryShown: await (async () => {
                    const f = p.locator('iframe[id*="summaryOfChanges-control-en"]').first();
                    if (!(await f.count())) return null;
                    const id = (await f.getAttribute('id')).replace(/_ifr$/, '');
                    await page.waitForFunction((i) => window.tinymce?.get(i)?.initialized, id, {timeout: 15000}).catch(() => {});
                    return editorHtml(id);
                })(),
                insertContentButtons: await p.getByRole('button', {name: 'Insert Content', exact: true}).count(),
            };
            await snap(`${sub.k}-02-panel`, null, {png: true});
            if (inPanel) await inPanel(p, o);
            await p.getByRole('button', {name: 'Confirm', exact: true}).click();
            await windowLoc().waitFor({timeout: 20000}).catch(() => {});
            await idle(page); await sleep(1000);
        }
        const w = windowLoc();
        o.window = flat(await w.innerText().catch(() => null), 600);
        await snap(`${sub.k}-03-window`);
        await w.getByRole('button', {name: PUBLISH_RE}).last().click();
        const rr = await resp;
        o.publish = rr ? rr.status() : null;
        await controls().getByRole('button', {name: UNPUB_RE}).first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(1000);
        o.after = await readout();
        o.notices = (await snap(`${sub.k}-04-published`, o.after)).notices;
        o.calls = netSince(t0);
        o.db = dbPubs(sub.id);
    }

    // ------------------------------------------------------------------ reader reads
    async function readReader(p, text) {
        return p.evaluate((summary) => {
            const txt = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
            const html = document.documentElement.outerHTML;
            const body = document.body ? document.body.innerText : '';
            const soc = document.querySelector('.article-section-summary-of-changes');
            const sections = [...document.querySelectorAll('.article-tabs-content .article-section-title, .article-sections .article-section-title')].map((h) => txt(h));
            const block = document.querySelector('.item.date_published, .item.published');
            const main = block && [...block.querySelectorAll('.sub_item')].find((s) => !s.classList.contains('versions'));
            return {
                title: document.title,
                h1: txt(document.querySelector('h1.article-title, h1.page_title, h1')),
                eidos: !!document.querySelector('.article-tabs-list-triggers, .article-sidebar'),
                tabs: [...document.querySelectorAll('.article-tabs-list-triggers [role="tab"]')].map((t) => txt(t)),
                activeTab: txt(document.querySelector('.article-tabs-list-triggers [role="tab"][data-state="active"]')),
                sections,
                notice: soc ? {title: txt(soc.querySelector('.article-section-title')), id: soc.querySelector('.article-section-title')?.id || null, content: txt(soc.querySelector('.article-section-content')), contentHtml: (soc.querySelector('.article-section-content')?.innerHTML || '').trim().slice(0, 400), visible: !!(soc.offsetWidth || soc.offsetHeight), inActivePanel: !!soc.closest('[data-state="active"]')} : null,
                summaryInHtml: summary ? html.includes(summary) : null,
                summaryInText: summary ? body.includes(summary) : null,
                correctionWord: /Correction/.test(body),
                amendmentWord: (body.match(/[^\n]*Amendment[^\n]*/g) || []).map((s) => s.trim()).slice(0, 5),
                defaultNotice: document.querySelectorAll('.amendment_notice').length,
                versionBlock: txt(document.querySelector('.metadata-block-id-version')),
                versionsList: [...document.querySelectorAll('.sub_item.versions li, .metadata-block-id-version li')].map((li) => txt(li)),
                dateLabel: txt(main && main.querySelector('.label')),
                dateLine: txt(main && main.querySelector('.value')),
                publishedLines: (body.match(/[^\n]*(Published|Posted|Updated on)[^\n]*/g) || []).map((s) => s.trim()).slice(0, 6),
                outdated: (body.match(/[^\n]*(outdated version|This is a preview)[^\n]*/g) || []).map((s) => s.trim()),
                notFound: /404 Not Found|could not be found|not found/i.test(document.title + ' ' + body.slice(0, 600)),
                lang: document.documentElement.lang,
            };
        }, text).catch((e) => ({error: String(e.message).slice(0, 200)}));
    }
    /** Read a reader page in a fresh browser: signed out, or as `as` (Eidos journals sign in through the site). */
    async function visit(label, url, text, {as = null, eidos = false, png = false} = {}) {
        const b = await launch(app);
        try {
            if (as) await signIn(b.page, as, eidos ? {} : {contextPath: S.path});
            const resp = await b.page.goto(url).catch(() => null);
            await idle(b.page).catch(() => {});
            if (eidos) await b.page.locator('h1.article-title, h1').first().waitFor({timeout: 15000}).catch(() => {});
            await sleep(600);
            const s = await screen(b.page);
            const out = {who: as || 'signed out', url: strip(url), status: resp ? resp.status() : null, ...(await readReader(b.page, text))};
            s.facts = out;
            record(`i-read-${label}-${RUN}`, s);
            if (png) await shot(b.page, `i-read-${label}-${RUN}`).catch(() => {});
            fact(`read-${label}`, out);
            return out;
        } finally {
            await b.close();
        }
    }

    // ================================================================== PART=control
    if (on('control')) {
        await step('control-api', async (o) => {
            const t = tag('u49i15x');
            if (isOJS) { o.note = 'OJS: journal E below is the request (theme eidos)'; return; }
            try {
                await app.api.createContext({tag: t, theme: 'eidos', plugins: {eidostheme: {enabled: true}}});
                o.answer = 'accepted';
            } catch (e) {
                const m = String(e.message);
                o.status = (m.match(/failed: (\d{3})/) || [])[1] || null;
                o.answer = flat(m.replace(/^POST \S+ failed: \d+\n/, ''), 400);
            }
            o.contextLeft = sql(`select count(*) from ${app.contextTables ? app.contextTables.table : (isOMP ? 'presses' : 'servers')} where path='${t}'`);
            o.themesDir = require('fs').readdirSync(require('path').join(app.root, 'plugins/themes'));
        });
        await step('control-screens', async (o) => {
            await signIn(page, 'manager.maya', {contextPath: app.contextPath});
            const base = app.url(`/index.php/${app.contextPath}/management/settings/website`);
            await page.goto(base); await idle(page);
            await page.locator('#appearance-button').click().catch(() => {});
            await idle(page); await sleep(800);
            const themeTab = page.getByRole('tab', {name: 'Theme', exact: true}).first();
            if (await themeTab.count()) { await themeTab.click().catch(() => {}); await idle(page); await sleep(800); }
            const sel = page.locator('select[name="themePluginPath"]').first();
            o.themeList = await sel.evaluate((s) => ({value: s.value, options: [...s.options].map((x) => x.text.trim())})).catch((e) => `none: ${flat(e.message, 80)}`);
            await snap('control-01-theme', o.themeList);
            await loc(page, 'Website › Appearance › Theme: the "Theme" list', sel);
            await page.locator('#plugins-button').click();
            await idle(page); await sleep(1500);
            const grid = page.locator('.pkp_controllers_grid[id^="component-grid-settings-plugins-settingsplugingrid-"]').first();
            await grid.waitFor({timeout: T}).catch(() => {});
            const gtext = await grid.innerText().catch(() => '');
            o.pluginsEidos = (gtext.match(/[^\n]*Eidos[^\n]*/g) || []).map((x) => flat(x, 200));
            o.themePluginRows = (gtext.split('Theme Plugins')[1] || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8);
            await snap('control-02-plugins', {eidos: o.pluginsEidos});
            await signOut(page).catch(() => {});
        });
    }

    // ================================================================== PART=eidos (OJS)
    if (on('eidos') && isOJS) {
        const t = tag('u49i15e');
        const U = (k) => `${t}${k}`;
        const users = [
            {username: U('mg'), roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U('au'), roles: ['author'], givenName: 'Ada', familyName: 'Author'},
            {username: U('rd'), roles: ['reader'], givenName: 'Rosa', familyName: 'Reader'},
        ];
        const c = await app.api.createContext({tag: t, users, theme: 'eidos', plugins: {eidostheme: {enabled: true}},
            issues: [{volume: 1, number: 1, year: 2025, published: true, datePublished: '2025-03-01'}],
            context: {acronym: 'IE', contactName: 'Pat Principal', contactEmail: `${t}pc@mail.test`, supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']}});
        S = {path: c.path || t, t};
        for (const k of ['A', 'B', 'C']) {
            const r = await app.api.createSubmission({tag: `${t}${k}`, context: S.path, submitter: U('au'), title: `I1215 ${k} ${t}`, published: true, datePublished: REAL, issue: {volume: 1, number: 1, year: 2025}});
            S[k] = {k, id: r.submissionId, pub: r.publicationId};
        }
        fact('eidos-seed', {path: S.path, A: S.A, B: S.B, C: S.C, theme: sql(`select setting_value from journal_settings js join journals j on j.journal_id=js.journal_id where j.path='${S.path}' and setting_name='themePluginPath'`), today: sql('select current_date')});
        note(`ccI1215 [ojs] ${RUN}: Eidos journal ${S.path}; A=${S.A.id} B=${S.B.id} C=${S.C.id} published ${REAL} into Vol. 1 No. 1 (2025); users ${t}{mg,au,rd}`);
        const SUM_A = `U49I ${RUN} correction: Figure 2 relabelled.`;
        const SUM_A_FR = `U49I ${RUN} avis: figure 2 renommee.`;
        const SUM_B = `U49I ${RUN} new version note.`;
        const SUM_C = `U49I ${RUN} draft note, never published.`;
        const page_ = (k, extra = '') => cu(`/${READER}/${S[k].id}${extra}`);

        await visit('E-A-before', page_('A'), SUM_A, {eidos: true, png: true});
        await signIn(page, U('mg'));
        await idle(page);

        // A: Minor, Correction + summaries, publish
        await step('E-A-create', (o) => createVersion(S.A, 'Minor Revision', o));
        if (S.A.draft) {
            await step('E-A-entry', async (o) => {
                await openWf(S.A.id, `publication_${S.A.draft}_${ENTRY.key}`);
                await readEntry(o, 'arrived');
                await snap('A-05-entry', o.arrived, {png: true});
                await loc(page, 'Publication Settings: the "Update Type" select', entryForm().locator('select[name="updateType"]'));
                await loc(page, 'Publication Settings: the English "Summary of Changes" editor frame', summaryFrame(entryForm(), 'en'));
                // Insert Content with nothing saved (Rule 14's empty end)
                await insertContent(entryForm(), o, 'insertEmpty');
                // a typed summary left unsaved by the side menu
                o.typedUnsaved = await typeSummary(entryForm(), 'en', 'U49I unsaved text.');
                const t0 = Date.now();
                await page.getByRole('link', {name: 'Title & Abstract', exact: true}).last().click();
                await idle(page); await sleep(2500);
                const left = await snap('A-06-left-unsaved');
                o.leftUnsaved = {url: strip(left.url), notices: left.notices, dialogs: dialogsSince(t0), calls: netSince(t0), visibleDialogs: await page.getByRole('dialog').evaluateAll((ds) => ds.map((d) => (d.getAttribute('aria-label') || d.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80)))};
                await page.getByRole('link', {name: ENTRY.label, exact: true}).last().click();
                await idle(page); await sleep(1200);
                const id = await summaryReady(entryForm(), 'en');
                o.onReturn = await editorHtml(id);
                o.dbAfterLeave = dbSummary(S.A.draft);
            });
            await step('E-A-save', async (o) => {
                await openWf(S.A.id, `publication_${S.A.draft}_${ENTRY.key}`);
                await entryForm().locator('select[name="updateType"]').selectOption({label: 'Correction'});
                o.typedEn = await typeSummary(entryForm(), 'en', SUM_A);
                await showFrench(entryForm(), o);
                if (await summaryFrame(entryForm(), 'fr_CA').isVisible().catch(() => false)) o.typedFr = await typeSummary(entryForm(), 'fr_CA', SUM_A_FR);
                await readEntry(o, 'beforeSave');
                await saveEntry(o, 'A-07-saved');
                o.atOnce = {updateType: await entryForm().locator('select[name="updateType"] option:checked').innerText().catch(() => null), en: await editorHtml(await summaryReady(entryForm(), 'en'))};
                await page.reload(); await idle(page); await sleep(1500);
                await readEntry(o, 'afterReload');
                o.afterReloadEn = await editorHtml(await summaryReady(entryForm(), 'en'));
                await snap('A-08-saved-reload', {afterReloadEn: o.afterReloadEn}, {png: true});
                o.db = dbSummary(S.A.draft);
            });
            await step('E-A-publish', (o) => publish(S.A, S.A.draft, o, async (p, oo) => {
                // the panel's own "Insert Content" (Rule 14's "panel"), nothing saved on this submission
                if (await p.getByRole('button', {name: 'Insert Content', exact: true}).count()) await insertContent(p, oo, 'panelInsertEmpty');
            }));
            const who = [[null, 'signedout'], [U('rd'), 'reader'], [U('au'), 'author'], [U('mg'), 'manager']];
            for (const [as, label] of who) await visit(`E-A-pub-${label}`, page_('A'), SUM_A, {as, eidos: true, png: label === 'signedout'});
            await visit('E-A-pub-fr', cu(`/fr_CA/${READER}/${S.A.id}`), SUM_A_FR, {eidos: true, png: true});
            await visit('E-A-pub-newaddr', page_('A', `/version/${S.A.draft}`), SUM_A, {eidos: true});
            await visit('E-A-pub-oldaddr', page_('A', `/version/${S.A.pub}`), SUM_A, {eidos: true, png: true});
        }

        // B: Major, Update Type left "New Version", summary, publish
        await signIn(page, U('mg'));
        await step('E-B-create', (o) => createVersion(S.B, 'Major Revision', o));
        if (S.B.draft) {
            await step('E-B-save', async (o) => {
                await openWf(S.B.id, `publication_${S.B.draft}_${ENTRY.key}`);
                o.typedEn = await typeSummary(entryForm(), 'en', SUM_B);
                await saveEntry(o, 'B-07-saved');
                o.db = dbSummary(S.B.draft);
            });
            await step('E-B-publish', (o) => publish(S.B, S.B.draft, o));
            await visit('E-B-pub-signedout', page_('B'), SUM_B, {eidos: true, png: true});
        }

        // C: a summary saved on a draft left unpublished
        await signIn(page, U('mg'));
        await step('E-C-create', (o) => createVersion(S.C, null, o));
        if (S.C.draft) {
            await step('E-C-save', async (o) => {
                await openWf(S.C.id, `publication_${S.C.draft}_${ENTRY.key}`);
                await entryForm().locator('select[name="updateType"]').selectOption({label: 'Correction'});
                o.typedEn = await typeSummary(entryForm(), 'en', SUM_C);
                await saveEntry(o, 'C-07-saved');
                o.db = dbSummary(S.C.draft);
                o.readout = await readout();
            });
            await visit('E-C-draft-signedout', page_('C'), SUM_C, {eidos: true, png: true});
            await visit('E-C-draftaddr-signedout', page_('C', `/version/${S.C.draft}`), SUM_C, {eidos: true});
            await visit('E-C-draftaddr-manager', page_('C', `/version/${S.C.draft}`), SUM_C, {as: U('mg'), eidos: true, png: true});
        }
        await signOut(page).catch(() => {});
    }

    // ================================================================== PART=default (three apps)
    if (on('default')) {
        const t = tag('u49i15d');
        const U = (k) => `${t}${k}`;
        const users = [
            {username: U('mg'), roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U('au'), roles: ['author'], givenName: 'Ada', familyName: 'Author'},
            {username: U('rd'), roles: ['reader'], givenName: 'Rosa', familyName: 'Reader'},
        ];
        const c = await app.api.createContext({tag: t, users, context: {acronym: 'ID', contactName: 'Pat Principal', contactEmail: `${t}pc@mail.test`}});
        S = {path: c.path || t, t};
        const r = await app.api.createSubmission({tag: `${t}P`, context: S.path, submitter: U('au'), title: `I1215 P ${t}`, published: true, datePublished: REAL});
        S.P = {k: 'P', id: r.submissionId, pub: r.publicationId};
        const issuesCount = isOJS ? sql(`select count(*) from issues i join journals j on j.journal_id=i.journal_id where j.path='${S.path}'`) : 'n/a';
        fact('default-seed', {path: S.path, P: S.P, issues: issuesCount, db: dbPubs(S.P.id), pIssue: isOJS ? sql(`select coalesce(issue_id::text,'null') from publications where publication_id=${S.P.pub}`) : 'n/a'});
        note(`ccI1215 [${app.name}] ${RUN}: default-theme context ${S.path}${isOJS ? ' (no issues)' : ''}; P=${S.P.id} published ${REAL}; users ${t}{mg,au,rd}`);
        const SUM = `U49I ${RUN} default-theme correction note.`;
        const url = cu(`/${READER}/${S.P.id}`);
        await visit('D-P-before', url, SUM, {png: true});
        await signIn(page, U('mg'), {contextPath: S.path});
        await step('D-P-create', (o) => createVersion(S.P, 'Minor Revision', o));
        if (S.P.draft) {
            await visit('D-P-draft-signedout', url, SUM, {png: true});
            await visit('D-P-draft-reader', url, SUM, {as: U('rd')});
            await step('D-P-save', async (o) => {
                await openWf(S.P.id, `publication_${S.P.draft}_${ENTRY.key}`);
                await readEntry(o, 'arrived');
                await snap('P-05-entry', o.arrived, {png: true});
                await entryForm().locator('select[name="updateType"]').selectOption({label: 'Correction'});
                o.typedEn = await typeSummary(entryForm(), 'en', SUM);
                await saveEntry(o, 'P-07-saved');
                await page.reload(); await idle(page); await sleep(1200);
                await readEntry(o, 'afterReload');
                o.afterReloadEn = await editorHtml(await summaryReady(entryForm(), 'en'));
                o.db = dbSummary(S.P.draft);
            });
            await step('D-P-publish', (o) => publish(S.P, S.P.draft, o));
            await visit('D-P-pub-signedout', url, SUM, {png: true});
            await visit('D-P-pub-reader', url, SUM, {as: U('rd')});
            await visit('D-P-pub-newaddr', cu(`/${READER}/${S.P.id}/version/${S.P.draft}`), SUM);
        }
        if (isOPS && on('insert')) {
            await step('ops-insert-control', async (o) => {
                await openWf(S.P.id, `publication_${S.P.pub}_${ENTRY.key}`);
                await readEntry(o, 'entry');
                await snap('P-09-ops-entry', o.entry);
            });
        }
        await signOut(page).catch(() => {});
    }

    // ================================================================== PART=insert (OJS OMP)
    if (on('insert') && !isOPS) {
        const t = tag('u49i15r');
        const U = (k) => `${t}${k}`;
        const users = [
            {username: U('mg'), roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U('au'), roles: ['author'], givenName: 'Ada', familyName: 'Author'},
            {username: U('rv'), roles: ['externalReviewer'], givenName: 'Rex', familyName: 'Reviewer'},
        ];
        const c = await app.api.createContext({tag: t, users, context: {acronym: 'IR', contactName: 'Pat Principal', contactEmail: `${t}pc@mail.test`, supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']}});
        S = {path: c.path || t, t};
        const r = await app.api.createSubmission({tag: `${t}R`, context: S.path, submitter: U('au'), title: `I1215 R ${t}`,
            decisions: ['sendExternalReview', 'requestRevisions'], reviewRounds: [{reviewers: [{username: U('rv'), status: 'completed'}]}]});
        S.R = {k: 'R', id: r.submissionId, pub: r.publicationId};
        fact('insert-seed', {path: S.path, R: S.R, stage: sql(`select stage_id from submissions where submission_id=${S.R.id}`)});
        note(`ccI1215 [${app.name}] ${RUN}: Insert Content context ${S.path}; R=${S.R.id} (revisions requested); users ${t}{mg,au,rv}`);
        const K = require('../../issues/revision-summary-markup-runs-on-insert-content/lib.js');
        const view = Object.assign(Object.create(app), {contextPath: S.path});
        const SUM1 = `U49I ${RUN} first revision summary.`;
        const SUM2 = `U49I ${RUN} second revision summary.`;
        const MARK = `<p>U49I ${RUN} pasted <b>bold</b> <img src="u49i-none.png" onerror="window.__u49iRan=(window.__u49iRan||0)+1"></p>`;

        if (isOMP) {
            await signIn(page, U('mg'), {contextPath: S.path});
            await step('R-insert-empty', async (o) => {
                await openWf(S.R.id, `publication_${S.R.pub}_${ENTRY.key}`);
                await readEntry(o, 'entry');
                await insertContent(entryForm(), o, 'insertEmpty');
            });
        }
        // the author's two revision uploads
        await signIn(page, U('au'), {contextPath: S.path});
        await step('R-author-upload-1', async (o) => {
            await K.openAuthor(page, view, S.R.id, {author: true});
            await snap('R-01-author-round', null, {png: true});
            Object.assign(o, await K.uploadWithSummary(page, COMPONENT, K.smallFile('u49i-rev-one.txt'), SUM1, 'type'));
            await snap('R-02-author-after-1');
        });
        await sleep(1500); // distinct upload times for the newest-first order
        await step('R-author-upload-2', async (o) => {
            await K.openAuthor(page, view, S.R.id, {author: true});
            Object.assign(o, await K.uploadWithSummary(page, COMPONENT, K.smallFile('u49i-rev-two.txt'), SUM2, 'type'));
        });
        await sleep(1500);
        await step('R-author-upload-3-pasted', async (o) => {
            await K.openAuthor(page, view, S.R.id, {author: true});
            Object.assign(o, await K.uploadWithSummary(page, COMPONENT, K.smallFile('u49i-rev-three.txt'), MARK, 'paste'));
            o.stored = K.storedSummaries(app, S.R.id);
        });
        // the manager's entry page
        await signIn(page, U('mg'), {contextPath: S.path});
        await step('R-entry-insert', async (o) => {
            await openWf(S.R.id, `publication_${S.R.pub}_${ENTRY.key}`);
            await readEntry(o, 'entry');
            await showFrench(entryForm(), o);
            if (await summaryFrame(entryForm(), 'fr_CA').isVisible().catch(() => false)) {
                const fid = await summaryReady(entryForm(), 'fr_CA');
                await page.frameLocator(`#${fid}_ifr`).locator('body').click();
                await sleep(400);
            }
            o.withFrench = {insertContentButtons: await page.getByRole('button', {name: 'Insert Content', exact: true}).count(),
                boxes: await page.locator('iframe[id*="summaryOfChanges-control"]').evaluateAll((els) => els.map((e) => ({id: e.id.replace(/_ifr$/, ''), visible: !!(e.offsetWidth || e.offsetHeight)})))};
            await snap('R-03-entry-french', o.withFrench, {png: true});
            o.typed = await typeSummary(entryForm(), 'en', 'Editor prefix.');
            const panel = await insertContent(entryForm(), o, 'insertFull', {keep: true});
            const first = panel.locator('.insertContent__item').first();
            o.insertedItem = flat(await first.innerText().catch(() => null), 200);
            await first.getByRole('button', {name: 'Insert', exact: true}).click();
            await panel.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page); await sleep(700);
            const id = await summaryReady(entryForm(), 'en');
            o.afterInsert = await editorHtml(id);
            o.frAfterInsert = await page.evaluate(() => { const e = window.tinymce?.editors?.find?.((x) => /summaryOfChanges-control-fr_CA/.test(x.id)); return e ? e.getContent() : null; }).catch(() => null);
            o.markupRanAfterInsert = await page.evaluate(() => window.__u49iRan || 0);
            await snap('R-04-after-insert', {afterInsert: o.afterInsert}, {png: true});
            // left unsaved by the side menu, then back
            const t0 = Date.now();
            await page.getByRole('link', {name: 'Title & Abstract', exact: true}).last().click();
            await idle(page); await sleep(2500);
            o.leftUnsaved = {dialogs: dialogsSince(t0), calls: netSince(t0), notices: (await snap('R-05-left')).notices};
            await page.getByRole('link', {name: ENTRY.label, exact: true}).last().click();
            await idle(page); await sleep(1200);
            o.onReturn = await editorHtml(await summaryReady(entryForm(), 'en'));
            o.db = dbSummary(S.R.pub);
        });
        if (isOJS) {
            await step('R-panel-insert', async (o) => {
                await openWf(S.R.id, `publication_${S.R.pub}_titleAbstract`);
                o.before = await readout();
                const header = controls().getByRole('button', {name: PUBLISH_RE}).first();
                await header.waitFor({state: 'visible', timeout: T});
                o.button = flat(await header.innerText(), 60);
                await header.click();
                await panelLoc().or(windowLoc()).first().waitFor({timeout: T}).catch(() => {});
                await idle(page); await sleep(1500);
                if (!(await panelLoc().count())) { o.noPanel = flat(await windowLoc().innerText().catch(() => null), 300); return; }
                const p = panelLoc().last();
                await p.locator('select[name="versionStage"]').waitFor({timeout: T}).catch(() => {});
                const pt = flat(await p.innerText(), 3000);
                o.panelPromise = pt.includes(PROMISE);
                o.panelBoxes = await p.locator('iframe[id*="summaryOfChanges-control"]').evaluateAll((els) => els.map((e) => e.id.replace(/_ifr$/, '')));
                await insertContent(p, o, 'panelInsert');
                const t0 = Date.now();
                await p.getByRole('button', {name: 'Cancel', exact: true}).click();
                await sleep(2500);
                o.cancel = {dialogs: dialogsSince(t0), calls: netSince(t0), panelsLeft: await panelLoc().count(), notices: (await snap('R-06-panel-cancelled')).notices};
                o.db = dbPubs(S.R.id);
            });
        }
        await loc(page, 'Insert Content (summary editor toolbar)', page.getByRole('button', {name: 'Insert Content', exact: true})).catch(() => {});
        await signOut(page).catch(() => {});
    }

    await close();
});
