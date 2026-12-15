// U23 claim check, chunk I1215 (2026-12-15): the incidentals row "a delete of an incomplete submission answers 500"
// (OJS main 8e9a4c06ac / lib/pkp 6d030f98dd, seen by the pkp-lib session's live check on pkp/pkp-lib#7539).
// Spec: docs/specs/U23-submissions-dashboard.md, Actors row "Delete incomplete submissions in bulk", Rule 12
// (bulk cleanup), Rule 13 (counts stay current), the Side effects bullet on deleting incomplete submissions; fn-m, fn-d.
//
//   PROBE_FEATURE=U23 PROBE_AGENT=ccI1215 PROBE_NOTES_FEATURE=U23 PROBE_RUN=r1 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <ojs|omp|ops> shared/playwright/checks/U23/I1215/i1215.js
//   (then PROBE_RUN=r2). PHASES=<comma list> narrows (default: every phase below). Every run seeds its own scratch
//   contexts (tag prefix u23i); the state file is outFile('i1215-state.json') (RESEED=1 seeds afresh). No other
//   script or env part is needed. Outputs land in .reports/U23/ccI1215/: i1215-<phase>-<step>-<run>-<app>.json
//   (screen() snapshots plus a dashboard read), i1215-facts-<run>-<app>.json (one key per leg), PNGs, and the kit's
//   run-<run>-<app>-<time>.json (crashes). publicknowledge and the roster users are not touched.
//
// Phases (users: mg Journal/Press/Server Manager, se Section/Series editor or Moderator, as an assistant (OJS/OMP
// Copyeditor, OPS Editorial Board Member), a1..a3 authors):
//   bulk    Rule 12 + Side effects: selection mode, the delete button, Cancel above, dialog Cancel, a view change,
//           a search and a filter change in selection mode; then Confirm on ONE draft, then on TWO drafts (the
//           incidental), each read without a reload (notice, list, heading total, sidebar badges, a timeline) and
//           after a reload; "More Actions" afterwards; the deleted id's workflow address; the authors' own lists
//           and mail; the Section Editor's and assistant's dashboards (no "More Actions").
//   page    Rule 12 "grayed out while the current page has no incomplete rows": 30 submitted + 1 incomplete, the
//           menu on page 1 and on page 2, and on a view with no incomplete row.
//   panel   Rule 13 + the incidental's "delete from inside the workflow panel": an incomplete submission's workflow
//           panel opened by typing its address (the row has no "View"); a row "Assign Editor" (OJS/OMP); a decline
//           taken in the panel; the declined submission's "Delete" in the panel; badge timelines with no reload.
//   roles   Actors row: a Site Administrator holding Journal Manager (default in a scratch context) deletes a draft;
//           a Site Administrator left with Section Editor only (manager role ended on Users & Roles); the
//           author's own list (My Submissions) "More Actions" and its delete.
//   incdecide  the sweep of an incomplete submission's workflow panel (opened by its typed address, as "panel"
//           does): "Decline Submission" pressed alone and its wizard completed, then the panel's "Delete" (which
//           shows on a declined submission) pressed and confirmed; the list, badges, the author's own list.
//   api     the incidental's own request, which no screen sends (fn-m), checked directly as the Journal Manager in
//           the dashboard's session (apiAs: form token): DELETE submissions/<id> on an incomplete and on a submitted
//           submission, and DELETE _submissions/<id> (the request the workflow panel's "Delete" sends) on an
//           incomplete one; status, body, the row in the database, the server log, then the dashboard reloaded.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql, apiAs, serverLog} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const ALL = 'bulk,page,panel,roles,api,incdecide';
const PHASES = (process.env.PHASES || ALL).split(',');
const on = (p) => PHASES.includes(p);
const T0 = Date.now();
const log = (...a) => console.log(`[i1215 ${RUN} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 2000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const appPages = (app, f) => path.resolve(__dirname, '../../../../../apps', app.name, 'playwright/pages', f);
const sharedPages = (f) => path.resolve(__dirname, '../../../pages', f);

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const statePath = outFile('i1215-state.json');
    const S = fs.existsSync(statePath) && process.env.RESEED !== '1' ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1215-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const strip = (x) => (x || '').replace(/^https?:\/\/127\.0\.0\.1:\d+/, '');
    const short = (x) => strip(x).replace(/^\/index\.php\/[^/]+\/en\/dashboard\/editorial/, '…dash').replace(/^\/index\.php\//, '');
    const u = (t, k, roles, givenName, familyName) => ({username: `${t}${k}`, givenName, familyName, email: `${t}${k}@mail.test`, roles});
    const assistantRole = isOPS ? 'editorialBoardMember' : 'copyeditor';
    const seRole = 'sectionEditor';

    const {page, close} = await launch(app);
    page.setDefaultTimeout(20_000);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 300)}); d.accept().catch(() => {}); });
    const traffic = [];
    page.context().on('response', (r) => {
        const x = r.url();
        if (r.status() >= 400 || /\/api\/v1\/|\$\$\$call\$\$\$/.test(x)) traffic.push({at: Date.now(), m: r.request().method(), s: r.status(), u: short(x).slice(0, 220)});
    });
    const bodies = [];
    page.context().on('response', async (r) => {
        if (r.request().method() === 'DELETE' || (r.status() >= 500 && /\/api\//.test(r.url()))) {
            const b = await r.text().catch(() => null);
            bodies.push({at: Date.now(), m: r.request().method(), s: r.status(), u: short(r.url()).slice(0, 200), body: flat(b, 400)});
        }
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push({at: Date.now(), msg: flat(e.message, 300)}));
    page.on('console', (m) => { if (m.type() === 'error') errors.push({at: Date.now(), console: true, msg: flat(m.text(), 300)}); });
    const mark = () => Date.now();
    const net = (t0, re = /_submissions|submissions\/|decisions|stageAssignments|\$\$\$call\$\$\$/) => traffic.filter((x) => x.at >= t0 && (x.s >= 400 || re.test(x.u))).map((x) => `${x.m} ${x.s} ${x.u.replace(/assignedWithRoles%5B%5D=/g, 'r=').slice(0, 200)}`);
    const fails = (t0) => ({server: traffic.filter((x) => x.at >= t0 && x.s >= 500).map((x) => `${x.m} ${x.s} ${x.u}`), script: errors.filter((e) => e.at >= t0).map((e) => e.msg), dialogs: dialogs.filter((d) => d.at >= t0), deletes: bodies.filter((b) => b.at >= t0).map(({at, ...b}) => b)});

    // ------------------------------------------------------------------ reading the page
    async function readDash() {
        return page.evaluate(() => {
            const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
            const main = document.querySelector('#app-main') || document.body;
            const rows = [...main.querySelectorAll('table tbody tr')].map((tr) => {
                const cells = [...tr.children].map(t);
                const buttons = [...tr.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || t(b) || '').slice(0, 120));
                const cb = tr.querySelector('input[type="checkbox"]');
                return {cells, buttons, checkbox: cb ? {checked: cb.checked, disabled: cb.disabled} : null};
            });
            const nav = [...document.querySelectorAll('#app-nav a')].map((a) => {
                const badge = [...a.querySelectorAll('span')].find((s) => /^\s*\d+\s*$/.test(s.innerText || ''));
                return {text: t(a), href: (a.getAttribute('href') || '').replace(/^.*index\.php\/[^/]+\/(en\/)?/, ''), badge: badge ? badge.innerText.trim() : null};
            });
            const btn = (name) => [...document.querySelectorAll('button')].filter((b) => (b.getAttribute('aria-label') || b.innerText || '').trim() === name);
            const mainBtn = (name) => [...main.querySelectorAll('button')].filter((b) => (b.getAttribute('aria-label') || b.innerText || '').trim() === name).map((b) => ({disabled: b.disabled || b.getAttribute('aria-disabled') === 'true'}));
            const sm = (main.innerText || '').match(/Showing \d+ to \d+ of \d+/);
            const dlg = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.offsetWidth || d.offsetHeight).map((d) => t(d).slice(0, 300));
            return {url: location.pathname.replace(/^.*\/dashboard/, '…/dashboard') + location.search, h1: t(main.querySelector('h1')), rows, nav,
                moreActions: btn('More Actions').length, filtersButton: btn('Filters').length,
                delButtons: mainBtn('Delete Incomplete Submissions'), cancelButtons: mainBtn('Cancel'),
                showing: sm ? sm[0] : null, dialogs: dlg,
                denied: (document.body.innerText || '').includes('The current role does not have access to this operation.')};
        });
    }
    async function snap(name, extra = {}, {png = false} = {}) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        let d;
        try { d = await readDash(); } catch (e) { d = {error: flat(e.message, 200)}; }
        record(`i1215-${name}`, {...s, read: d, ...extra});
        if (png) await shot(page, `i1215-${name}`).catch(() => {});
        return {...d, notices: s.notices};
    }
    const rowsBrief = (d) => (d.rows || []).map((r) => [r.cells && r.cells.slice(0, 5).join(' | '), r.buttons && r.buttons.join(' / '), r.checkbox ? `cb:${r.checkbox.checked ? 'on' : 'off'}` : ''].join(' ⟂ ').slice(0, 260));
    const navBrief = (d) => (d.nav || []).filter((n) => /dashboard\//.test(n.href)).map((n) => n.text);

    async function sect(name, fn) {
        log(`== ${name}`);
        const t0 = mark();
        try { await fn(); } catch (e) {
            fact(`${name}.FAILED`, flat(String(e.stack || e).split('\n').slice(0, 5).join(' | '), 900));
            await snap(`zz-failed-${name}`, {}, {png: true}).catch(() => {});
        }
        fact(`${name}.fails`, fails(t0));
    }
    async function go(url) {
        const r = await page.goto(url).catch((e) => ({err: flat(e.message, 200)}));
        await idle(page).catch(() => {});
        await page.locator('#app-main h1').first().waitFor({timeout: 15_000}).catch(() => {});
        await idle(page).catch(() => {});
        return r && typeof r.status === 'function' ? r.status() : r;
    }
    const dash = (ctx, q = '') => app.url(`/index.php/${ctx}/en/dashboard/editorial${q}`);
    const mine = (ctx, q = '') => app.url(`/index.php/${ctx}/en/dashboard/mySubmissions${q}`);
    const as = async (user, ctx) => { await signIn(page, user, ctx ? {contextPath: ctx} : {}); await idle(page).catch(() => {}); await page.locator('#app-main h1').first().waitFor({timeout: 15_000}).catch(() => {}); await idle(page).catch(() => {}); };
    const navLink = (name) => page.locator('#app-nav a[href*="dashboard/"]').filter({has: page.getByText(name, {exact: true})}).first();
    async function openView(name) {
        const l = navLink(name);
        if (!(await l.isVisible().catch(() => false))) {
            await page.locator('#app-nav a').filter({has: page.getByText('Editor Dashboard', {exact: true})}).first().click().catch(() => {});
            await sleep(300);
        }
        await l.click();
        await idle(page).catch(() => {});
        await page.waitForFunction((n) => { const e = document.querySelector('#app-main h1'); return e && e.innerText.trim().startsWith(n + ' ('); }, name, {timeout: 15_000}).catch(() => {});
        await idle(page).catch(() => {});
    }
    const inPage = () => page.locator('#app-main').getByRole('searchbox', {name: /Search submissions, ID/});
    async function commit(box, phrase) {
        await box.click();
        await box.fill('');
        await box.pressSequentially(String(phrase), {delay: 15});
        await box.press('Enter');
        await idle(page).catch(() => {}); await sleep(500); await idle(page).catch(() => {});
    }
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const row = (text) => page.locator('#app-main table tbody tr').filter({has: page.getByText(new RegExp(`(^|— )${esc(text)}\\s*$`))}).first();
    const filtersModal = () => page.locator('[data-cy="active-modal"]').filter({has: page.getByRole('button', {name: 'Apply Filters', exact: true})});
    const topDialogText = async () => flat(await page.locator('[role="dialog"]:visible').last().innerText().catch(() => null), 500);
    async function moreActionsItems() {
        const b = page.getByRole('button', {name: 'More Actions', exact: true});
        if (!(await b.count())) return {count: 0};
        await b.first().click(); await sleep(500);
        const items = await page.getByRole('menuitem').evaluateAll((els) => els.map((e) => ({text: e.innerText.trim(), ariaDisabled: e.getAttribute('aria-disabled'), dataDisabled: e.hasAttribute('data-disabled')}))).catch(() => []);
        return {count: await b.count(), items};
    }
    async function closeMenu() {
        const menu = page.locator('[role="menu"]');
        if (await menu.count()) { await page.keyboard.press('Escape').catch(() => {}); await sleep(300); }
    }
    const delBtn = () => page.locator('#app-main').getByRole('button', {name: 'Delete Incomplete Submissions', exact: true});
    const cancelAbove = () => page.locator('#app-main').getByRole('button', {name: 'Cancel', exact: true});
    const confirmDlg = () => page.locator('[role="dialog"]:visible').filter({hasText: 'Confirm Delete of Incomplete Submissions'}).last();
    async function enter() {
        const m = await moreActionsItems();
        await page.getByRole('menuitem', {name: 'Delete Incomplete Submissions'}).click();
        await sleep(600);
        return m;
    }
    // the row's box is visually hidden (sr-only): checked as MySubmissionsPage.checkRowCheckbox does
    const tick = async (ti) => { await row(ti).getByRole('checkbox').check({force: true}); await sleep(300); };
    const selRead = (d) => ({h1: d.h1, rows: rowsBrief(d), delButtons: d.delButtons, cancelButtons: d.cancelButtons});
    // a read every second for n seconds, no reload
    async function timeline(t0, n = 8) {
        const tl = [];
        for (let k = 0; k < n; k++) {
            await sleep(1000);
            const x = await readDash().catch((e) => ({error: flat(e.message, 100)}));
            tl.push({ms: Date.now() - t0, h1: x.h1, rows: (x.rows || []).length, nav: navBrief(x), dialogs: x.dialogs});
        }
        return tl;
    }
    const jobsSince = (sec) => { try { return sql(app, `select substring(payload from '"displayName":"([^"]+)"') from jobs where created_at >= ${sec}`).split('\n').filter(Boolean); } catch (e) { return `err ${flat(e.message, 120)}`; } };
    const subExists = (id) => { try { return sql(app, `select submission_id, submission_progress, status from submissions where submission_id = ${Number(id)}`); } catch (e) { return `err ${flat(e.message, 120)}`; } };
    const mailCount = async (to, since) => app.mail.count({to, since}).catch((e) => `err ${flat(e.message, 80)}`);

    async function mkCtx(key, users, extra = {}) {
        const t = tag(`u23i${key}`);
        const c = await app.api.createContext({tag: t, context: {name: `U23 I1215 ${key} ${t}`, acronym: 'I1215', contactName: 'I1215 Contact', contactEmail: `${t}c@mail.test`},
            users: users(t), ...extra});
        return {tag: t, path: c.path || t, ids: {}};
    }
    async function mkSub(C, k, spec) {
        try {
            const r = await app.api.createSubmission({tag: `${C.tag}${k}`, context: C.path, ...spec});
            C.ids[k] = r.submissionId;
        } catch (e) { C.ids[k] = `error ${flat(e.message, 300)}`; }
        save();
    }
    // Confirm in the "Confirm Delete of Incomplete Submissions" dialog, then read the screen without a reload
    async function confirmAndRead(label, ids) {
        const o = {};
        const since = new Date(); const sec = Math.floor(Date.now() / 1000) - 1;
        const t0 = mark();
        await confirmDlg().getByRole('button', {name: 'Confirm', exact: true}).click();
        await idle(page).catch(() => {});
        const first = await snap(`${label}-a-after-confirm`, {}, {png: true});
        o.immediately = {h1: first.h1, rows: rowsBrief(first), nav: navBrief(first), notices: first.notices, dialogs: first.dialogs, delButtons: first.delButtons};
        o.timeline = await timeline(t0, 7);
        const later = await snap(`${label}-b-after-7s`);
        o.after7s = {h1: later.h1, rows: rowsBrief(later), nav: navBrief(later), notices: later.notices};
        o.net = net(t0);
        o.fails = fails(t0);
        o.db = ids.map((id) => ({id, row: subExists(id)}));
        o.jobs = jobsSince(sec);
        await page.reload(); await idle(page).catch(() => {}); await page.locator('#app-main h1').first().waitFor({timeout: 15_000}).catch(() => {}); await idle(page).catch(() => {});
        const rl = await snap(`${label}-c-after-reload`);
        o.afterReload = {h1: rl.h1, rows: rowsBrief(rl), nav: navBrief(rl)};
        o.since = since.toISOString();
        return o;
    }

    try {
        // ============================================================ bulk
        if (on('bulk')) await sect('bulk', async () => {
            if (!S.J) {
                const C = await mkCtx('j', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'se', [seRole], 'Sela', 'Section'),
                    u(t, 'as', [assistantRole], 'Asta', 'Assistant'), u(t, 'a1', ['author'], 'Ada', 'Author'), u(t, 'a2', ['author'], 'Bo', 'Writer'), u(t, 'a3', ['author'], 'Cy', 'Scribe')]);
                S.J = C; save();
                await mkSub(C, 'd1', {submitter: `${C.tag}a1`, title: 'Draft one', submitted: false});
                await mkSub(C, 'd2', {submitter: `${C.tag}a2`, title: 'Draft two', submitted: false});
                await mkSub(C, 'd3', {submitter: `${C.tag}a3`, title: 'Draft three', submitted: false});
                await mkSub(C, 's1', {submitter: `${C.tag}a1`, title: 'Submitted one', participants: [{username: `${C.tag}se`, role: seRole}, ...(isOPS ? [] : [{username: `${C.tag}as`, role: assistantRole}])]});
            }
            const C = S.J, P = C.path;
            const since = new Date();
            const o = {ids: C.ids};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('b01-active', {}, {png: true});
            o.start = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            await loc(page, 'dashboard "More Actions" button', page.getByRole('button', {name: 'More Actions', exact: true}));
            o.menu = await moreActionsItems();
            await snap('b02-more-actions-menu', {}, {png: true});
            await loc(page, 'More Actions menu item "Delete Incomplete Submissions"', page.getByRole('menuitem', {name: 'Delete Incomplete Submissions'}));
            await page.getByRole('menuitem', {name: 'Delete Incomplete Submissions'}).click(); await sleep(600);
            d = await snap('b03-selection', {}, {png: true});
            o.selection = selRead(d);
            o.delDisabledBeforeTick = await delBtn().isDisabled().catch(() => null);
            await loc(page, 'selection mode "Delete Incomplete Submissions" button', delBtn());
            await loc(page, 'selection mode "Cancel" button', cancelAbove());
            await loc(page, 'row checkbox of "Draft one"', row('Draft one').getByRole('checkbox'));
            await tick('Draft one');
            o.delEnabledAfterTick = await delBtn().isEnabled().catch(() => null);
            await cancelAbove().click(); await sleep(600);
            d = await snap('b04-cancel-above');
            o.cancelAbove = selRead(d);
            // dialog Cancel
            await enter(); await tick('Draft one');
            await delBtn().click(); await sleep(800);
            o.confirmDialog = await topDialogText();
            await snap('b05-confirm-dialog', {}, {png: true});
            await loc(page, 'confirm dialog "Confirm" button', confirmDlg().getByRole('button', {name: 'Confirm', exact: true}));
            await confirmDlg().getByRole('button', {name: 'Cancel', exact: true}).click(); await sleep(800);
            d = await snap('b06-dialog-cancel');
            o.dialogCancel = selRead(d);
            // view change
            await enter(); await tick('Draft one');
            await openView('Published'); await openView('Active submissions');
            d = await snap('b07-view-switch');
            o.viewSwitch = selRead(d);
            // search change
            await enter(); await tick('Draft one');
            await commit(inPage(), 'Draft');
            d = await snap('b08-search-change');
            o.searchChange = selRead(d);
            // filter change: "Days since last activity" slider, one step
            await go(dash(P, '?currentViewId=active'));
            await enter(); await tick('Draft one');
            await page.getByRole('button', {name: 'Filters', exact: true}).click();
            await filtersModal().getByRole('button', {name: 'Apply Filters', exact: true}).waitFor();
            await idle(page).catch(() => {}); await sleep(300);
            const slider = filtersModal().getByRole('slider');
            await slider.focus(); await slider.press('Home'); await slider.press('ArrowRight');
            await filtersModal().getByRole('button', {name: 'Apply Filters', exact: true}).click();
            await filtersModal().waitFor({state: 'detached', timeout: 15_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(600);
            d = await snap('b09-filter-change');
            o.filterChange = selRead(d);
            fact('bulk.legs', o);

            // ---- delete ONE draft
            await go(dash(P, '?currentViewId=active'));
            d = await snap('b10-before-one');
            const one = {before: {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d)}};
            await enter(); await tick('Draft three');
            await delBtn().click(); await confirmDlg().waitFor({timeout: 10_000}).catch(() => {});
            Object.assign(one, await confirmAndRead('b11-one', [C.ids.d3]));
            fact('bulk.deleteOne', one);

            // ---- delete TWO drafts
            d = await snap('b12-before-two');
            const two = {before: {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d)}};
            await enter(); await tick('Draft one'); await tick('Draft two');
            await delBtn().click(); await confirmDlg().waitFor({timeout: 10_000}).catch(() => {});
            Object.assign(two, await confirmAndRead('b13-two', [C.ids.d1, C.ids.d2]));
            two.menuAfter = await moreActionsItems(); await snap('b14-more-after', {}, {png: true}); await closeMenu();
            fact('bulk.deleteTwo', two);

            // ---- afterwards: no undo, gone from every list
            const r = {};
            await commit(page.locator('#app-nav').getByRole('searchbox', {name: /^Search submissions/}), 'Draft');
            d = await snap('b15-global-search-draft');
            r.globalSearch = {h1: d.h1, rows: rowsBrief(d)};
            await go(dash(P, `?currentViewId=active&workflowSubmissionId=${C.ids.d1}`)); await sleep(1500);
            d = await snap('b16-deleted-workflow-address', {}, {png: true});
            r.deletedAddress = {url: d.url, dialogs: d.dialogs, notices: d.notices, h1: d.h1};
            for (const who of ['a1', 'a2', 'a3']) {
                await as(`${C.tag}${who}`, P);
                await go(mine(P));
                d = await snap(`b17-${who}-my-submissions`);
                r[who] = {h1: d.h1, url: d.url, rows: rowsBrief(d), nav: navBrief(d)};
            }
            for (const who of ['se', 'as']) {
                await as(`${C.tag}${who}`, P);
                await go(dash(P, '?currentViewId=active'));
                d = await snap(`b18-${who}-active`, {}, {png: true});
                r[who] = {h1: d.h1, url: d.url, moreActions: d.moreActions, filtersButton: d.filtersButton, rows: rowsBrief(d), nav: navBrief(d)};
            }
            await sleep(4000);
            r.mail = {a1: await mailCount(`${C.tag}a1@mail.test`, since), a2: await mailCount(`${C.tag}a2@mail.test`, since), a3: await mailCount(`${C.tag}a3@mail.test`, since), mg: await mailCount(`${C.tag}mg@mail.test`, since)};
            fact('bulk.after', r);
        });

        // ============================================================ page
        if (on('page')) await sect('page', async () => {
            if (!S.P) {
                const C = await mkCtx('p', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author')]);
                S.P = C; save();
                await mkSub(C, 'inc', {submitter: `${C.tag}au`, title: 'Lone draft', submitted: false});
                for (let i = 1; i <= 30; i++) await mkSub(C, `s${i}`, {submitter: `${C.tag}au`, title: `Paged study ${String(i).padStart(2, '0')}`});
            }
            const C = S.P, P = C.path;
            const o = {};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('p01-page1');
            o.page1 = {h1: d.h1, showing: d.showing, incompleteRowsOnPage: (d.rows || []).filter((r) => /Lone draft/.test((r.cells || []).join(' '))).length, rows: (d.rows || []).length};
            o.page1.menu = await moreActionsItems(); await snap('p02-page1-menu', {}, {png: true}); await closeMenu();
            const next = page.locator('nav[aria-label="View additional pages"]').getByRole('button', {name: /^(Next|Go to next page|2)/}).first();
            o.nextButton = await next.count();
            await page.locator('nav[aria-label="View additional pages"]').getByRole('button', {name: '2', exact: false}).filter({hasText: /^\s*2\s*$/}).first().click().catch(async () => { await next.click(); });
            await idle(page).catch(() => {}); await sleep(600);
            d = await snap('p03-page2');
            o.page2 = {h1: d.h1, url: d.url, showing: d.showing, incompleteRowsOnPage: (d.rows || []).filter((r) => /Lone draft/.test((r.cells || []).join(' '))).length, rows: rowsBrief(d)};
            o.page2.menu = await moreActionsItems(); await snap('p04-page2-menu', {}, {png: true}); await closeMenu();
            await openView('Published');
            d = await snap('p05-published');
            o.published = {h1: d.h1, rows: (d.rows || []).length};
            o.published.menu = await moreActionsItems(); await snap('p06-published-menu'); await closeMenu();
            fact('page', o);
        });

        // ============================================================ panel
        if (on('panel')) await sect('panel', async () => {
            if (!S.K) {
                const C = await mkCtx('k', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'se', [seRole], 'Sela', 'Section'), u(t, 'au', ['author'], 'Ada', 'Author')]);
                S.K = C; save();
                await mkSub(C, 'inc', {submitter: `${C.tag}au`, title: 'Panel draft', submitted: false});
                await mkSub(C, 'fresh', {submitter: `${C.tag}au`, title: 'Fresh study'});
                await mkSub(C, 'dec', {submitter: `${C.tag}au`, title: 'Decide study', participants: [{username: `${C.tag}se`, role: seRole}]});
            }
            const C = S.K, P = C.path;
            const o = {ids: C.ids};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('k01-active');
            o.start = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            // (1) the incomplete submission's workflow address, typed
            let t0 = mark();
            await go(dash(P, `?currentViewId=active&workflowSubmissionId=${C.ids.inc}`)); await sleep(2500); await idle(page).catch(() => {});
            d = await snap('k02-incomplete-panel', {}, {png: true});
            const wfDlg = page.locator('[role="dialog"]:visible').last();
            o.incPanel = {url: d.url, dialogs: d.dialogs, notices: d.notices,
                buttons: await wfDlg.getByRole('button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []),
                links: await wfDlg.getByRole('link').evaluateAll((els) => els.map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []),
                fails: fails(t0)};
            const incDelete = wfDlg.getByRole('button', {name: 'Delete', exact: true});
            o.incPanel.deleteButtons = await incDelete.count();
            if (o.incPanel.deleteButtons) {
                t0 = mark();
                await incDelete.first().click(); await sleep(800);
                o.incPanel.deleteDialog = await topDialogText();
                await snap('k03-incomplete-delete-dialog', {}, {png: true});
                await page.locator('[role="dialog"]:visible').last().getByRole('button', {name: 'Confirm', exact: true}).click();
                await idle(page).catch(() => {});
                d = await snap('k04-incomplete-after-delete', {}, {png: true});
                o.incPanel.afterDelete = {url: d.url, notices: d.notices, dialogs: d.dialogs, h1: d.h1, rows: rowsBrief(d), nav: navBrief(d), timeline: await timeline(t0, 7), net: net(t0), fails: fails(t0), db: subExists(C.ids.inc)};
            } else {
                // close what opened, if anything
                const closeB = page.getByRole('dialog').getByRole('button', {name: 'Close', exact: true}).first();
                if (await closeB.count()) { await closeB.click().catch(() => {}); await idle(page).catch(() => {}); await sleep(600); }
                d = await snap('k03-incomplete-panel-closed');
                o.incPanel.afterClose = {url: d.url, dialogs: d.dialogs, h1: d.h1};
            }
            fact('panel.incomplete', o);

            // (2) Rule 13: "Assign Editor" from a row (OJS, OMP)
            const a = {};
            await go(dash(P, '?currentViewId=active'));
            d = await snap('k05-before-assign');
            a.before = {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d)};
            const b = row('Fresh study').getByRole('button', {name: 'Assign Editor', exact: true});
            a.assignButton = await b.count();
            if (a.assignButton) {
                await b.click();
                const dlg = page.getByRole('dialog').filter({has: page.locator('select[name="filterUserGroupId"]')});
                await dlg.locator('select[name="filterUserGroupId"]').waitFor({timeout: 20_000});
                await idle(page).catch(() => {});
                await snap('k06-assign-window');
                const opts = await dlg.locator('select[name="filterUserGroupId"] option').allInnerTexts();
                const lbl = opts.find((x) => /Section editor|Series editor/i.test(x));
                if (lbl) await dlg.locator('select[name="filterUserGroupId"]').selectOption({label: lbl.trim()});
                await idle(page).catch(() => {});
                await dlg.locator('input[id^="namegrid-users-userselect-userselectgrid-"]').fill('Section');
                await dlg.locator('form[id="searchUserFilter-grid-users-userselect-userselectgrid"]').locator('button[id^="submitFormButton-"]').click();
                await idle(page).catch(() => {}); await sleep(600);
                await dlg.getByRole('row').filter({hasText: 'Sela'}).locator('input[name="userId"]').check();
                t0 = mark();
                await dlg.getByRole('button', {name: 'OK', exact: true}).click();
                await dlg.waitFor({state: 'detached', timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {});
                d = await snap('k07-after-assign', {}, {png: true});
                a.after = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d), notices: d.notices, timeline: await timeline(t0, 7), net: net(t0), fails: fails(t0)};
            }
            fact('panel.assign', a);

            // (3) Rule 13: a decision taken in the workflow panel before closing it
            const w3 = {};
            await go(dash(P, '?currentViewId=active'));
            d = await readDash(); w3.before = {h1: d.h1, nav: navBrief(d)};
            await row('Decide study').getByRole('button', {name: 'View', exact: true}).click();
            const workflowHeading = () => page.getByRole('heading', {name: /^Workflow:/});
            await workflowHeading().waitFor({timeout: 20_000}).catch(() => {}); await idle(page).catch(() => {}); await sleep(1500);
            const wf = page.getByRole('dialog').filter({has: workflowHeading()});
            await snap('k08-decide-panel');
            await wf.getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
            await page.getByRole('heading', {level: 1, name: /^Decline Submission/}).waitFor({timeout: 20_000}).catch(() => {});
            if (isOMP) {
                const {walkDecisionWizard} = require(appPages(app, 'ReviewStagePages.js'));
                await walkDecisionWizard(page);
                await page.getByRole('link', {name: /^View Submission/}).first().click();
            } else {
                const {DecisionPage} = require(appPages(app, isOJS ? 'ReviewStagePages.js' : 'DecisionPage.js'));
                await new DecisionPage(page).completeAll();
            }
            await page.waitForURL((x) => !!x.searchParams.get('workflowSubmissionId'), {timeout: 30_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(1500);
            t0 = mark();
            await page.getByRole('dialog').filter({has: page.getByRole('button', {name: 'Close', exact: true})}).last().getByRole('button', {name: 'Close', exact: true}).first().click();
            await page.waitForURL((x) => !x.searchParams.get('workflowSubmissionId'), {timeout: 15_000}).catch(() => {});
            await idle(page).catch(() => {});
            d = await snap('k09-after-decline-close', {}, {png: true});
            w3.afterClose = {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d), timeline: await timeline(t0, 7), net: net(t0), fails: fails(t0)};
            fact('panel.decision', w3);

            // (4) Rule 13: a submission deleted from inside its workflow panel (the declined one)
            const w4 = {};
            await go(dash(P, '?currentViewId=declined'));
            d = await snap('k10-declined-before');
            w4.before = {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d)};
            await row('Decide study').getByRole('button', {name: 'View', exact: true}).click();
            await page.getByRole('dialog').first().waitFor({timeout: 20_000}).catch(() => {}); await idle(page).catch(() => {}); await sleep(1500);
            const {WorkflowPage} = require(sharedPages('WorkflowPage.js'));
            const w = new WorkflowPage(page, P, isOPS ? {labels: {publicationGroup: 'Preprint'}} : {});
            if (isOPS) await w.selectStage('Production').catch(() => {});
            await snap('k11-declined-panel');
            await w.actionButton('Delete').click();
            await sleep(800);
            w4.dialog = await topDialogText();
            await snap('k12-declined-delete-dialog', {}, {png: true});
            t0 = mark();
            await page.locator('[role="dialog"]:visible').last().getByRole('button', {name: 'Confirm', exact: true}).click();
            await idle(page).catch(() => {});
            d = await snap('k13-after-panel-delete', {}, {png: true});
            w4.after = {url: d.url, notices: d.notices, dialogs: d.dialogs, h1: d.h1, rows: rowsBrief(d), nav: navBrief(d), timeline: await timeline(t0, 8), net: net(t0), fails: fails(t0), db: subExists(C.ids.dec)};
            await page.reload(); await idle(page).catch(() => {}); await sleep(800);
            d = await snap('k14-after-panel-delete-reload');
            w4.afterReload = {h1: d.h1, nav: navBrief(d), rows: rowsBrief(d)};
            fact('panel.delete', w4);
        });

        // ============================================================ roles
        if (on('roles')) await sect('roles', async () => {
            // A: admin holding Journal Manager (auto-enrolled) deletes a draft
            if (!S.A) {
                const C = await mkCtx('a', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author'), u(t, 'a2', ['author'], 'Bo', 'Writer')]);
                S.A = C; save();
                await mkSub(C, 'd1', {submitter: `${C.tag}au`, title: 'Admin draft', submitted: false});
                await mkSub(C, 'd2', {submitter: `${C.tag}a2`, title: 'Author draft', submitted: false});
                await mkSub(C, 's1', {submitter: `${C.tag}au`, title: 'Plain study'});
            }
            const C = S.A, P = C.path;
            const o = {ids: C.ids};
            await as('admin', P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('r01-admin-mgr-active', {}, {png: true});
            o.adminMgr = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d), moreActions: d.moreActions};
            o.adminMgr.menu = await moreActionsItems(); await closeMenu();
            await enter(); await tick('Admin draft');
            d = await snap('r02-admin-mgr-selection');
            o.adminMgr.selection = selRead(d);
            await delBtn().click(); await confirmDlg().waitFor({timeout: 10_000}).catch(() => {});
            o.adminMgr.deleted = await confirmAndRead('r03-admin-mgr', [C.ids.d1]);
            fact('roles.adminManager', o);

            // the author's own list: "More Actions" and its delete (U22's surface, the same machinery)
            const au = {};
            await as(`${C.tag}a2`, P);
            await go(mine(P));
            d = await snap('r04-author-my-submissions', {}, {png: true});
            au.start = {h1: d.h1, url: d.url, rows: rowsBrief(d), moreActions: d.moreActions};
            au.menu = await moreActionsItems();
            if (au.menu.count && (au.menu.items || []).some((i) => i.text === 'Delete Incomplete Submissions')) {
                await page.getByRole('menuitem', {name: 'Delete Incomplete Submissions'}).click(); await sleep(600);
                d = await snap('r05-author-selection');
                au.selection = selRead(d);
                await tick('Author draft');
                await delBtn().click(); await confirmDlg().waitFor({timeout: 10_000}).catch(() => {});
                au.dialog = await topDialogText();
                au.deleted = await confirmAndRead('r06-author', [C.ids.d2]);
            } else await closeMenu();
            fact('roles.author', au);

            // E: admin left with Section Editor only (manager role ended on its own Users & Roles › Edit page)
            if (!S.E) {
                const C2 = await mkCtx('e', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author'), {username: 'admin', roles: [seRole]}]);
                S.E = C2; save();
                await mkSub(C2, 'd1', {submitter: `${C2.tag}au`, title: 'Unseen draft', submitted: false});
                await mkSub(C2, 's1', {submitter: `${C2.tag}au`, title: 'Assigned study', participants: [{username: 'admin', role: seRole}]});
            }
            const E = S.E, PE = E.path;
            const e = {ids: E.ids};
            await as('admin', PE);
            if (!E.roleEnded) {
                await go(app.url(`/index.php/${PE}/en/management/settings/access`));
                const table = page.locator('table').filter({hasText: /\badmin\b/}).first();
                await table.waitFor({state: 'visible', timeout: 20_000}).catch(() => {});
                const adminRow = table.locator('tr').filter({hasText: /\badmin\b/}).first();
                await adminRow.locator('button').last().click().catch(() => {}); await idle(page).catch(() => {});
                await page.getByRole('menuitem', {name: /^Edit$/}).first().click().catch(() => {});
                await page.waitForURL(/management\/settings\/user\/\d+/, {timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {});
                await page.getByRole('button', {name: /Remove Role/i}).first().waitFor({state: 'visible', timeout: 15_000}).catch(() => {});
                e.rolesBefore = await page.locator('tr').filter({has: page.getByRole('button', {name: /Remove Role/i})}).evaluateAll((els) => els.map((x) => x.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
                const roleRow = page.locator('tr').filter({hasText: /manager/i}).filter({has: page.getByRole('button', {name: /Remove Role/i})}).first();
                if (await roleRow.count()) {
                    await roleRow.getByRole('button', {name: /Remove Role/i}).click(); await idle(page).catch(() => {});
                    const dlg = page.locator('[role="dialog"]:visible').filter({hasText: /Remove Role/i}).last();
                    await dlg.waitFor({state: 'visible', timeout: 15_000}).catch(() => {});
                    await dlg.getByRole('button', {name: /^Remove Role$/i}).click().catch(() => {});
                    await idle(page).catch(() => {}); await sleep(1200);
                }
                e.rolesAfter = await page.locator('tr').filter({has: page.getByRole('button', {name: /Remove Role/i})}).evaluateAll((els) => els.map((x) => x.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
                E.roleEnded = true; save();
                await signOut(page).catch(() => {});
                await as('admin', PE);
            }
            await go(dash(PE, '?currentViewId=active'));
            d = await snap('r07-admin-se-active', {}, {png: true});
            e.active = {h1: d.h1, url: d.url, rows: rowsBrief(d), nav: navBrief(d), moreActions: d.moreActions, filtersButton: d.filtersButton};
            e.menu = await moreActionsItems(); await snap('r08-admin-se-menu', {}, {png: true}); await closeMenu();
            fact('roles.adminWithoutManager', e);
        });

        // ============================================================ incdecide (sweep of the incomplete panel)
        if (on('incdecide')) await sect('incdecide', async () => {
            if (!S.Z) {
                const C = await mkCtx('z', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author')]);
                S.Z = C; save();
                await mkSub(C, 'inc', {submitter: `${C.tag}au`, title: 'Odd draft', submitted: false});
                await mkSub(C, 's1', {submitter: `${C.tag}au`, title: 'Plain study'});
            }
            const C = S.Z, P = C.path;
            const o = {ids: C.ids};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('z01-active');
            o.start = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            let t0 = mark();
            await go(dash(P, `?currentViewId=active&workflowSubmissionId=${C.ids.inc}`)); await sleep(2500); await idle(page).catch(() => {});
            d = await snap('z02-incomplete-panel', {}, {png: true});
            const panel = () => page.locator('[role="dialog"]:visible').filter({has: page.getByRole('button', {name: 'Close', exact: true})}).last();
            o.panel = {url: d.url, header: flat(await panel().innerText().catch(() => null), 260)};
            await loc(page, 'incomplete panel "Decline Submission"', panel().getByRole('button', {name: 'Decline Submission', exact: true}));
            await panel().getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
            await page.getByRole('heading', {level: 1, name: /^Decline Submission/}).waitFor({timeout: 20_000}).catch(() => {});
            await idle(page).catch(() => {});
            d = await snap('z03-decline-wizard', {}, {png: true});
            o.wizard = {url: d.url, h1: flat(await page.getByRole('heading', {level: 1}).first().innerText().catch(() => null), 120)};
            // "Record Decision" pressed alone (the wizard's one step on every app is the author email), the email left
            // as the template fills it; what the page says is read in place, then after a reload
            const record = page.getByRole('button', {name: 'Record Decision', exact: true});
            await record.waitFor({timeout: 20_000}).catch(() => {});
            await sleep(2500); await idle(page).catch(() => {});
            await loc(page, 'decision wizard "Record Decision"', record);
            t0 = mark();
            await record.click();
            await idle(page).catch(() => {}); await sleep(2500); await idle(page).catch(() => {});
            d = await snap('z03b-after-record', {}, {png: true});
            o.record = {url: d.url, notices: d.notices, net: net(t0, /decisions|_submissions|submissions\//), fails: fails(t0), db: subExists(C.ids.inc),
                text: flat(await page.locator('main, #app-main, body').first().innerText().catch(() => null), 900), dialogs: d.dialogs};
            await page.reload(); await idle(page).catch(() => {}); await sleep(1500);
            d = await snap('z03c-wizard-reload');
            o.recordReload = {url: d.url, text: flat(await page.locator('main, #app-main, body').first().innerText().catch(() => null), 400)};
            await go(dash(P, `?currentViewId=active&workflowSubmissionId=${C.ids.inc}`)); await sleep(2500); await idle(page).catch(() => {});
            await page.waitForURL((x) => !!x.searchParams.get('workflowSubmissionId'), {timeout: 30_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(1500);
            d = await snap('z04-after-decline', {}, {png: true});
            o.afterDecline = {url: d.url, notices: d.notices, header: flat(await panel().innerText().catch(() => null), 400), db: subExists(C.ids.inc), fails: fails(t0),
                buttons: await panel().getByRole('button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => [])};
            if (isOPS) {
                const {WorkflowPage} = require(sharedPages('WorkflowPage.js'));
                await new WorkflowPage(page, P, {labels: {publicationGroup: 'Preprint'}}).selectStage('Production').catch(() => {});
                await idle(page).catch(() => {}); await sleep(800);
                o.afterDecline.opsProductionButtons = await panel().getByRole('button').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []);
            }
            const del = panel().getByRole('button', {name: 'Delete', exact: true});
            o.deleteButtons = await del.count();
            if (o.deleteButtons) {
                await del.first().click(); await sleep(800);
                o.deleteDialog = await topDialogText();
                t0 = mark();
                await page.locator('[role="dialog"]:visible').last().getByRole('button', {name: 'Confirm', exact: true}).click();
                await idle(page).catch(() => {});
                d = await snap('z05-after-panel-delete', {}, {png: true});
                o.afterDelete = {url: d.url, notices: d.notices, dialogs: d.dialogs, h1: d.h1, rows: rowsBrief(d), nav: navBrief(d), timeline: await timeline(t0, 7), net: net(t0), fails: fails(t0), db: subExists(C.ids.inc)};
            } else {
                await page.getByRole('dialog').getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await idle(page).catch(() => {}); await sleep(800);
            }
            await go(dash(P, '?currentViewId=active'));
            d = await snap('z06-active-end');
            o.activeEnd = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            await go(dash(P, '?currentViewId=declined'));
            d = await snap('z07-declined-end');
            o.declinedEnd = {h1: d.h1, rows: rowsBrief(d)};
            await as(`${C.tag}au`, P);
            await go(mine(P));
            d = await snap('z08-author-list');
            o.author = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            fact('incdecide', o);
        });

        // ============================================================ api (no screen sends these: fn-m)
        if (on('api')) await sect('api', async () => {
            if (!S.X) {
                const C = await mkCtx('x', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author')]);
                S.X = C; save();
                await mkSub(C, 'i1', {submitter: `${C.tag}au`, title: 'Api draft one', submitted: false});
                await mkSub(C, 'i2', {submitter: `${C.tag}au`, title: 'Api draft two', submitted: false});
                await mkSub(C, 's1', {submitter: `${C.tag}au`, title: 'Api submitted one'});
            }
            const C = S.X, P = C.path;
            const o = {ids: C.ids};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            let d = await snap('x01-active');
            o.start = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            const legs = [['submissions', 'i1', 'incomplete'], ['submissions', 's1', 'submitted'], ['_submissions', 'i2', 'incomplete']];
            o.legs = [];
            for (const [api, k, kind] of legs) {
                const log = serverLog(app); const from = log.mark();
                const r = await apiAs(page, 'DELETE', `${api}/${C.ids[k]}`);
                const body = flat(await r.text().catch(() => null), 500);
                await sleep(500);
                o.legs.push({request: `DELETE ${api}/<${kind}>`, id: C.ids[k], status: r.status(), body, db: subExists(C.ids[k]), log: log.since(from, {only: `/${P}/`}).slice(0, 8).map((x) => flat(typeof x === 'string' ? x : JSON.stringify(x), 400))});
            }
            await go(dash(P, '?currentViewId=active'));
            d = await snap('x02-active-after');
            o.after = {h1: d.h1, rows: rowsBrief(d), nav: navBrief(d)};
            fact('api', o);
        });
    } finally {
        fact('end', {crashes: traffic.filter((x) => x.s >= 500), deletes: bodies.map(({at, ...b}) => b), pageErrors: errors.filter((x) => !x.console).map((x) => x.msg), consoleErrors: errors.filter((x) => x.console).map((x) => x.msg).slice(0, 20), dialogs});
        await close();
    }
});
