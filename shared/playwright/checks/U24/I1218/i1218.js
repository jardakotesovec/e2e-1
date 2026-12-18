// U24 claim check, chunk I1218 (2026-12-18): two incidentals rows on the workflow screen.
//   Row 11  the workflow window at 400 % zoom (a 1280-pixel window laid out 320 wide): the window opens over the
//           whole page, ~298 px wide, but its own layout (SideModalLayoutMenu2Columns.vue: 16rem menu, content,
//           w-96 column under min-w-fit) is ~623 px wide and runs past the right edge, beside the header's row of
//           "View", "Activity Log", "Library", "Return to Workflow". (Seen on the PKP dataset's submission 1; driven
//           here on scratch submissions at the same states, main only: the 3.5 probe servers are not running.)
//   Row 26  a draft's panel opened by its typed dashboard address (Journal Manager): the stage's decision buttons
//           are offered; "Decline Submission" › "Record Decision" answers an "Error" window ("Workflow access for
//           incomplete submission is restricted.", POST submissions/<id>/decisions 401); no "Delete" on a draft.
// Spec lines: docs/specs/U24-workflow-screen-and-stage-access.md Rule 1, Rule 2c, Rule 6, Rule 7, Rule 19, A3, OPS5
// (footnotes a, b, f, g, n, f-a3, f-ops5).
//
//   PROBE_FEATURE=U24 PROBE_AGENT=cci1218b PROBE_NOTES_FEATURE=U24 PROBE_RUN=r1 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <ojs|omp|ops> shared/playwright/checks/U24/I1218/i1218.js
//   (then PROBE_RUN=r2: the second, independent run, with its own scratch contexts). PHASES=<comma list> narrows
//   (default: every phase, in order). The state file is outFile('i1218-state.json') (per run and app; RESEED=1
//   seeds afresh). No other script or env part is needed. Outputs land in .reports/U24/cci1218b/:
//   i1218-<phase>-<step>-<run>-<app>.json (screen() snapshot plus a panel read), i1218-facts-<run>-<app>.json
//   (one key per leg), PNGs, and the kit's run-<run>-<app>-<time>.json (crashes). publicknowledge and the roster
//   users are not touched; every phase works in the run's scratch contexts (tag prefix u24i1218).
//
// Users per scratch context: mg manager, ed editor (OJS/OMP: Journal/Press editor, manager level), se sectionEditor
// (OPS Moderator), as assistant (OJS/OMP copyeditor), au author (the submitter of every submission). admin is the
// installer's site administrator (enrolled as manager in every scratch context).
// Submissions: OJS/OMP S Submission (se assigned), R Review round 1 (OMP Internal Review), R2 (OMP) External Review
//   round 1, C Copyediting (se + as assigned), P Production, D and D2 published, X and X2 declined (se on X2),
//   I0 draft (se assigned), IS draft (se assigned), IA..ID drafts (one per decision button).
//   OPS: P queued (se assigned), D, D2 posted, X, X2 declined (se on X2), I0, IS (se), IA, IB drafts.
// Phases:
//   seed   the contexts and submissions (OJS also the payments journal Y: APC 50, manual payment with instructions,
//          a Copyediting submission with the copyeditor assigned)
//   zoom   row 11: mg on D at 100, 200 and 400 % (1280x1024 -> 320x256 at 400), C (OPS P) and S (OJS/OMP) at 400 %, the author on D at 400 %:
//          the window's, the layout's, the menu's, the w-96 column's and the header buttons' boxes; a sideways
//          scroll inside the window
//   draft  row 26 + Rule 2c + A3 + OPS5: mg on I0 by the dashboard address (landing, every stage entry, "Delete"
//          anywhere, "Title & Abstract"), workflow/access/I0, workflow/index/I0/<stage>; each decision button the
//          draft offers pressed alone on its own draft (IA..), its wizard driven to "Record Decision"; read in
//          place, the database, then the panel reopened; se on IS (the same press of "Decline Submission");
//          admin's read of I0
//   draftpv (OPS) the draft I0's header "Preview" pressed (a preprint server offers it on a draft)
//   draftau Rule 2c / OPS4: the Author opens their draft I0 by its My Submissions address (OJS/OMP: then "Title & Abstract")
//   assign A3: mg assigns a participant on the draft I0 (OJS/OMP the Journal/Press editor ed, OPS the manager mg)
//   frame  Rules 1, 6, 7: mg on every state (header buttons, bubble, menu, stripe, headings per entry, keys),
//          opened from the list's "View" and closed; "Preview", "View", "Activity Log", "Library", OMP work type;
//          a Title & Abstract change left unsaved; "Return to Workflow" confirmed on D2; ed, se, as and au views;
//          the French (fr_CA) menu/headings on D (and OPS P)
//   pay    (OJS) Rule 6 "Payments": mg, as and au on Y's Copyediting submission
//   del    Rule 19: mg on X (Delete: Cancel, then Confirm; list, Declined view, mail, stale addresses); se on X2
//          (no button; the API's own answer to the request the button sends, DELETE _submissions/<id>, as se);
//          ed on X2 (dialog, Cancel); admin on X2 (Confirm)
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, outFile, sql, apiAs, rawKeys} = require('../../../probe');
const {closeMenu} = require('../../../support/menus.js');

const RUN = process.env.PROBE_RUN || 'r0';
const ALL = 'seed,zoom,draft,draftpv,draftau,assign,frame,pay,del';
const PHASES = (process.env.PHASES || ALL).split(',');
const on = (p) => PHASES.includes(p);
const T0 = Date.now();
const log = (...a) => console.log(`[i1218 ${RUN} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 2000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const statePath = outFile('i1218-state.json');
    const S = fs.existsSync(statePath) && process.env.RESEED !== '1' ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1218-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 3000)); };
    const strip = (x) => (x || '').replace(/^https?:\/\/127\.0\.0\.1:\d+/, '');
    const short = (x) => strip(x).replace(/^\/index\.php\/[^/]+\/(en|fr_CA)\/dashboard\/(editorial|mySubmissions)/, '…$2').replace(/^\/index\.php\//, '');

    // ------------------------------------------------------------------ seed
    async function mkCtx(key, extra = {}) {
        const t = tag(`u24i1218${key}`);
        const U = (k, roles, g, f) => ({username: `${t}${k}`, givenName: g, familyName: f, email: `${t}${k}@mail.test`, roles});
        const users = [U('mg', ['manager'], 'Mara', 'Manager'), U('se', ['sectionEditor'], 'Sela', 'Section'), U('au', ['author'], 'Ada', 'Author')];
        if (!isOPS) users.push(U('ed', ['editor'], 'Eda', 'Editor'), U('as', ['copyeditor'], 'Cora', 'Copy'));
        await app.api.createContext({tag: t, context: {name: `U24 I1218 ${key} ${t}`, acronym: 'I1218', contactName: 'I1218 Contact', contactEmail: `${t}c@mail.test`, supportedLocales: ['en', 'fr_CA']}, users, ...extra});
        return {tag: t, path: t, ids: {}};
    }
    async function mkSub(C, k, spec) {
        try {
            const r = await app.api.createSubmission({tag: `${C.tag}${k}`, context: C.path, submitter: `${C.tag}au`, title: `${k} i1218 study`, ...spec});
            C.ids[k] = r.submissionId; C.pubs = C.pubs || {}; C.pubs[k] = r.publicationId;
        } catch (e) { C.ids[k] = `error ${flat(e.message, 300)}`; }
        save();
    }
    if (on('seed') && !S.C) {
        const C = await mkCtx('');
        S.C = C; save();
        const se = (role = 'sectionEditor') => ({username: `${C.tag}se`, role});
        const decline = isOPS ? 'decline' : 'initialDecline';
        if (isOPS) {
            await mkSub(C, 'P', {participants: [se()]});
        } else {
            await mkSub(C, 'S', {participants: [se()]});
            await mkSub(C, 'R', {decisions: [isOMP ? 'sendInternalReview' : 'sendExternalReview'], participants: [se()]});
            if (isOMP) await mkSub(C, 'R2', {decisions: ['sendExternalReview']});
            await mkSub(C, 'C', {decisions: ['skipExternalReview'], participants: [se(), {username: `${C.tag}as`, role: 'copyeditor'}]});
            await mkSub(C, 'P', {decisions: ['skipExternalReview', 'sendToProduction']});
        }
        await mkSub(C, 'D', {published: true});
        await mkSub(C, 'D2', {published: true});
        await mkSub(C, 'X', {decisions: [decline]});
        await mkSub(C, 'X2', {decisions: [decline], participants: [se()]});
        await mkSub(C, 'I0', {submitted: false, participants: [se()]});
        await mkSub(C, 'IS', {submitted: false, participants: [se()]});
        for (const k of (isOPS ? ['IA', 'IB'] : ['IA', 'IB', 'IC', 'ID'])) await mkSub(C, k, {submitted: false});
        if (isOJS) {
            const Y = await mkCtx('y', {payments: {enabled: true, currency: 'USD', paymentPluginName: 'ManualPayment', manualInstructions: 'Pay by cheque.', publicationFee: 50}});
            S.Y = Y; save();
            await mkSub(Y, 'C', {decisions: ['skipExternalReview'], participants: [{username: `${Y.tag}as`, role: 'copyeditor'}]});
        }
        note(`I1218 [${app.name}] ${RUN}: scratch context ${C.tag} (UI en + fr_CA), users ${C.tag}{mg,se,au${isOPS ? '' : ',ed,as'}}; subs ${Object.entries(C.ids).map(([k, v]) => `${k}=${v}`).join(' ')}${S.Y ? `; payments journal ${S.Y.tag} C=${S.Y.ids.C}` : ''}`);
        fact('seed', S);
    }
    if (!S.C) { fact('noSeed', 'run PHASES=seed first'); return; }
    const C = S.C, P = C.path, id = C.ids;

    const {page, close} = await launch(app);
    page.setDefaultTimeout(20_000);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 300)}); d.accept().catch(() => {}); });
    const traffic = [];
    page.context().on('response', (r) => {
        const x = r.url();
        if (r.status() >= 400 || /\/api\/v1\/|\$\$\$call\$\$\$/.test(x)) {
            traffic.push({at: Date.now(), m: r.request().method(), o: r.request().headers()['x-http-method-override'] || null, s: r.status(), u: short(x).slice(0, 220)});
        }
    });
    const bodies = [];
    page.context().on('response', async (r) => {
        if (r.status() >= 400 && /\/api\//.test(r.url())) {
            const b = await r.text().catch(() => null);
            bodies.push({at: Date.now(), m: r.request().method(), s: r.status(), u: short(r.url()).slice(0, 200), body: flat(b, 300)});
        }
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push({at: Date.now(), msg: flat(e.message, 300)}));
    page.on('console', (m) => { if (m.type() === 'error') errors.push({at: Date.now(), console: true, msg: flat(m.text(), 300)}); });
    const mark = () => Date.now();
    const net = (t0, re = /_submissions|submissions\/|decisions|\$\$\$call\$\$\$/) => traffic.filter((x) => x.at >= t0 && (x.s >= 400 || re.test(x.u))).map((x) => `${x.m}${x.o ? '(' + x.o + ')' : ''} ${x.s} ${x.u.slice(0, 180)}`);
    const fails = (t0) => ({server: traffic.filter((x) => x.at >= t0 && x.s >= 500).map((x) => `${x.m} ${x.s} ${x.u}`), refused: bodies.filter((b) => b.at >= t0).map(({at, ...b}) => b), script: errors.filter((e) => e.at >= t0).map((e) => e.msg), dialogs: dialogs.filter((d) => d.at >= t0)});

    // ------------------------------------------------------------------ reading the panel
    const readPanel = () => page.evaluate(() => {
        const t = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
        const tc = (e) => (e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null);
        const vis = (e) => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));
        const url = location.pathname.replace(/^.*\/dashboard/, '…/dashboard') + location.search;
        const others = [...document.querySelectorAll('[role="dialog"]')].filter((d) => vis(d) && !d.querySelector('[data-cy="sidemodal-header"]')).map((d) => {
            const lb = d.getAttribute('aria-labelledby');
            return {name: lb && document.getElementById(lb) ? tc(document.getElementById(lb)) : null, text: t(d).slice(0, 400), buttons: [...d.querySelectorAll('button')].filter(vis).map((b) => ({label: t(b) || b.getAttribute('aria-label'), cls: b.className.slice(0, 160)}))};
        });
        const hdr = document.querySelector('[data-cy="sidemodal-header"]');
        const dlg = hdr && hdr.closest('[role="dialog"]');
        if (!dlg) return {open: false, url, others, h1: t(document.querySelector('#app-main h1')), body: t(document.body).slice(0, 300)};
        const btns = (root) => (root ? [...root.querySelectorAll('button')].filter(vis).map((b) => (t(b) || b.getAttribute('aria-label') || '').trim()).filter(Boolean) : null);
        const menu = [...dlg.querySelectorAll('nav a')].map((a) => {
            const c = a.className;
            let level = 1;
            if (/!px-(7|9)\b/.test(c)) level = 2;
            if (/!px-(10|12)\b/.test(c)) level = 3;
            if (/!px-(14|16)\b/.test(c)) level = 4;
            return {label: tc(a), level, striped: /!border-s-8/.test(c), selected: /bg-selection-dark/.test(c), shown: vis(a)};
        });
        const statusBox = [...dlg.querySelectorAll('[data-cy="workflow-primary-items"] div.border')].find((d) => d.querySelector('h3') && /status/i.test(tc(d.querySelector('h3'))));
        return {open: true, url, others,
            number: tc(hdr.querySelector('.text-xl-medium')), contributors: tc(hdr.querySelector('h1 span.underline')), title: tc(hdr.querySelector('p')),
            bubble: tc(hdr.querySelector('span[class*="bg-stage-"] + span')), headerButtons: btns(hdr),
            heading: tc(dlg.querySelector('.pkp-modal-scroll-container h2')),
            actions: btns(dlg.querySelector('[data-cy="workflow-action-items"]')),
            controlsLeft: btns(dlg.querySelector('[data-cy="workflow-controls-left"]')), controlsRight: btns(dlg.querySelector('[data-cy="workflow-controls-right"]')),
            controlsLeftText: t(dlg.querySelector('[data-cy="workflow-controls-left"]')),
            panels: [...dlg.querySelectorAll('[data-cy="workflow-primary-items"] h3')].map(tc).slice(0, 12),
            status: statusBox ? t(statusBox).slice(0, 300) : null,
            secondary: (t(dlg.querySelector('[data-cy="workflow-secondary-items"]')) || '').slice(0, 300),
            menu: menu.filter((m) => m.shown).map((m) => `${'  '.repeat(m.level - 1)}${m.label}${m.striped ? ' [stripe]' : ''}${m.selected ? ' [sel]' : ''}`),
            menuHidden: menu.filter((m) => !m.shown).map((m) => m.label)};
    }).catch((e) => ({error: flat(e.message, 200)}));
    async function snap(name, extra = {}, {png = false} = {}) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        const p = await readPanel();
        record(`i1218-${name}`, {...s, panel: p, ...extra});
        if (png) await shot(page, `i1218-${name}`).catch(() => {});
        return {...p, notices: s.notices};
    }
    async function sect(name, fn) {
        log(`== ${name}`);
        const t0 = mark();
        try { await fn(); } catch (e) {
            fact(`${name}.FAILED`, flat(String(e.stack || e).split('\n').slice(0, 6).join(' | '), 900));
            await snap(`zz-failed-${name}`, {}, {png: true}).catch(() => {});
        }
        fact(`${name}.fails`, fails(t0));
    }
    const lang = (l) => `/index.php/${P}/${l}`;
    const dash = (sid, q = '', l = 'en', ctx = P) => app.url(`/index.php/${ctx}/${l}/dashboard/editorial?${sid ? `workflowSubmissionId=${sid}` : ''}${q}`);
    const mine = (sid, q = '', ctx = P) => app.url(`/index.php/${ctx}/en/dashboard/mySubmissions?${sid ? `workflowSubmissionId=${sid}` : ''}${q}`);
    const panel = () => page.getByRole('dialog').filter({has: page.locator('[data-cy="sidemodal-header"]')}).first();
    async function waitPanel() {
        await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: 30_000}).catch(() => {});
        await idle(page).catch(() => {});
        await page.locator('[role="dialog"] nav a').first().waitFor({timeout: 20_000}).catch(() => {});
        await idle(page).catch(() => {});
        await sleep(800);
    }
    async function openPanel(url) {
        const r = await page.goto(url).catch((e) => ({err: flat(e.message, 200)}));
        await idle(page).catch(() => {});
        await waitPanel();
        return r && typeof r.status === 'function' ? r.status() : r;
    }
    const as = async (user, ctx = P) => { await signIn(page, user, {contextPath: ctx}); await idle(page).catch(() => {}); };
    const menuLink = (label) => panel().getByRole('navigation').getByRole('link', {name: label, exact: true});
    async function pressEntry(label, i = 0) {
        const l = menuLink(label);
        const n = await l.count();
        if (!n) return {label, found: 0};
        const target = i < 0 ? l.last() : l.nth(i);
        if (!(await target.isVisible())) return {label, found: n, visible: false};
        await target.click();
        await idle(page).catch(() => {}); await sleep(900); await idle(page).catch(() => {});
        const p = await readPanel();
        let key = null;
        try { key = new URL(page.url()).searchParams.get('workflowMenuKey'); } catch (e) { /* */ }
        return {label, key, heading: p.heading, actions: p.actions, controlsLeft: p.controlsLeft, controlsRight: p.controlsRight, status: p.status, others: p.others, stripe: (p.menu || []).filter((m) => /\[stripe\]/.test(m)).map((m) => m.trim())};
    }
    const stages = isOPS ? ['Production'] : isOMP ? ['Submission', 'Internal Review', 'External Review', 'Copyediting', 'Production'] : ['Submission', 'Review', 'Copyediting', 'Production'];
    const dbSub = (sid) => { try { return sql(app, `select submission_id, status, stage_id, submission_progress, date_submitted is not null from submissions where submission_id = ${Number(sid)}`); } catch (e) { return `err ${flat(e.message, 120)}`; } };
    const dbDecisions = (sid) => { try { return sql(app, `select decision, stage_id from edit_decisions where submission_id = ${Number(sid)} order by edit_decision_id`); } catch (e) { return `err ${flat(e.message, 120)}`; } };
    async function closeTopDialog() {
        const top = page.locator('[role="dialog"]:visible').filter({hasNot: page.locator('[data-cy="sidemodal-header"]')}).last();
        if (!(await top.count())) return false;
        const b = top.getByRole('button', {name: /^(Close|OK|Cancel)$/}).first();
        if (await b.count()) { await b.click().catch(() => {}); await sleep(700); await idle(page).catch(() => {}); return true; }
        return false;
    }
    async function sideModalTitle() {
        return page.evaluate(() => {
            const vis = (e) => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));
            const ds = [...document.querySelectorAll('[role="dialog"]')].filter(vis);
            const d = ds[ds.length - 1];
            if (!d) return null;
            const h = d.querySelector('h1, h2');
            return {count: ds.length, heading: h ? h.textContent.replace(/\s+/g, ' ').trim() : null, text: (d.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300)};
        });
    }

    try {
        // ============================================================ zoom (row 11)
        if (on('zoom')) await sect('zoom', async () => {
            const WINDOW = {width: 1280, height: 1024};
            const geometry = () => page.evaluate(() => {
                const vw = window.innerWidth;
                const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return {x: Math.round(r.left), w: Math.round(r.width), right: Math.round(r.right), y: Math.round(r.top), h: Math.round(r.height), inWindow: r.left >= -1 && r.right <= vw + 1}; };
                const vis = (e) => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));
                const hdr = document.querySelector('[data-cy="sidemodal-header"]');
                const dlg = hdr && hdr.closest('[role="dialog"]');
                if (!dlg) return {vw, open: false};
                const layout = dlg.querySelector('.min-w-fit');
                const nav = dlg.querySelector('nav');
                const col = layout && layout.querySelector('.w-96');
                const primary = dlg.querySelector('[data-cy="workflow-primary-items"]');
                const heading = dlg.querySelector('.pkp-modal-scroll-container h2');
                const sc = dlg.querySelector('.pkp-modal-scroll-container');
                const scroll = sc ? {...box(sc), ch: sc.clientHeight, sh: sc.scrollHeight, st: Math.round(sc.scrollTop), cw: sc.clientWidth, sw: sc.scrollWidth, sl: Math.round(sc.scrollLeft), bottomInWindow: sc.getBoundingClientRect().top < window.innerHeight} : null;
                const dlgStyle = getComputedStyle(dlg);
                const firstLink = nav && nav.querySelector('a');
                const scrollers = [dlg, ...dlg.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)).map((e) => ({tag: e.tagName.toLowerCase(), cls: String(e.className).slice(0, 80), sw: e.scrollWidth, cw: e.clientWidth, sl: Math.round(e.scrollLeft)}));
                return {vw, vh: window.innerHeight, open: true, docScrollWidth: document.documentElement.scrollWidth,
                    dialog: box(dlg), dialogScrollWidth: dlg.scrollWidth, dialogOverflowX: getComputedStyle(dlg).overflowX,
                    header: box(hdr), headerScrollWidth: hdr.scrollWidth,
                    headerButtons: [...hdr.querySelectorAll('button')].filter(vis).map((b) => ({label: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), ...box(b)})),
                    layout: box(layout), layoutScrollWidth: layout && layout.scrollWidth, nav: box(nav), col96: box(col), primary: box(primary),
                    heading: heading ? {text: heading.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), ...box(heading)} : null,
                    actions: [...dlg.querySelectorAll('[data-cy="workflow-action-items"] button')].filter(vis).map((b) => ({label: (b.innerText || '').trim(), ...box(b)})),
                    scroll, dialogOverflow: [dlgStyle.overflowX, dlgStyle.overflowY, dlgStyle.position], dialogScrollHeight: dlg.scrollHeight, dialogClientHeight: dlg.clientHeight,
                    firstMenuLink: firstLink ? {text: firstLink.textContent.trim().slice(0, 30), ...box(firstLink), visibleY: firstLink.getBoundingClientRect().top < window.innerHeight && firstLink.getBoundingClientRect().bottom > 0} : null,
                    scrollers};
            });
            const reads = {};
            const view = async (who, url, key, zoom, {author = false} = {}) => {
                await page.setViewportSize(WINDOW);
                await as(who);
                await page.setViewportSize({width: Math.round(WINDOW.width / zoom), height: Math.round(WINDOW.height / zoom)});
                await sleep(400);
                await openPanel(url);
                await sleep(800);
                const g = await geometry();
                const zname = `zoom-${key}-${Math.round(zoom * 100)}`;
                const p = await snap(zname, {geometry: g}, {png: true});
                await shot(page, `i1218-${zname}-viewport`, {viewport: true}).catch(() => {});
                const o = {geometry: g, headerButtons: p.headerButtons, bubble: p.bubble, heading: p.heading};
                if (zoom > 1 && g.open) {
                    // sideways: scroll every scroller inside the window to its far right, then read again
                    const moved = await page.evaluate(() => {
                        const hdr = document.querySelector('[data-cy="sidemodal-header"]');
                        const dlg = hdr.closest('[role="dialog"]');
                        const out = [];
                        for (const e of [dlg, ...dlg.querySelectorAll('*')]) {
                            if (e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)) { e.scrollLeft = e.scrollWidth; out.push({cls: String(e.className).slice(0, 60), sl: Math.round(e.scrollLeft)}); }
                        }
                        return out;
                    });
                    await sleep(400);
                    o.afterScroll = {moved, geometry: await geometry()};
                    await shot(page, `i1218-${zname}-scrolled-viewport`, {viewport: true}).catch(() => {});
                    // what a user can do to reach the rest: the wheel down over the window, then the page scrolled
                    // sideways, then keyboard focus on the header's last button and on the stage's first action
                    await page.evaluate(() => { const sc = document.querySelector('[role="dialog"] .pkp-modal-scroll-container'); if (sc) { sc.scrollLeft = 0; sc.scrollTop = 0; } });
                    await page.mouse.move(200, 200);
                    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 200);
                    await sleep(500);
                    const gw = await geometry();
                    o.wheelDown = {scroll: gw.scroll, header: gw.header, firstMenuLink: gw.firstMenuLink, heading: gw.heading};
                    await shot(page, `i1218-${zname}-wheel-viewport`, {viewport: true}).catch(() => {});
                    await page.evaluate(() => window.scrollTo(5000, 0));
                    await sleep(300);
                    const gp = await geometry();
                    o.pageScrolled = {scrollX: await page.evaluate(() => Math.round(window.scrollX)), dialog: gp.dialog, headerButtons: gp.headerButtons.map((b) => `${b.label}:${b.x}-${b.right}`)};
                    await page.evaluate(() => window.scrollTo(0, 0));
                    const hb = panel().locator('[data-cy="sidemodal-header"]').getByRole('button');
                    if (await hb.count()) {
                        await hb.last().focus();
                        await sleep(300);
                        const gf = await geometry();
                        o.focusLastHeaderButton = gf.headerButtons.map((b) => `${b.label}:${b.x}-${b.right}:${b.inWindow ? 'in' : 'OUT'}`);
                        await shot(page, `i1218-${zname}-focus-header-viewport`, {viewport: true}).catch(() => {});
                    }
                    const ab = panel().locator('[data-cy="workflow-action-items"]').getByRole('button');
                    if (await ab.count()) {
                        await ab.first().focus();
                        await sleep(300);
                        const ga = await geometry();
                        o.focusFirstAction = {actions: ga.actions.map((b) => `${b.label}:${b.x}-${b.right},y${b.y}:${b.inWindow ? 'in' : 'OUT'}`), scroll: ga.scroll};
                        await shot(page, `i1218-${zname}-focus-action-viewport`, {viewport: true}).catch(() => {});
                    }
                }
                reads[`${key}-${Math.round(zoom * 100)}`] = o;
                if (!author && zoom === 1) await loc(page, 'workflow window layout (SideModalLayoutMenu2Columns)', panel().locator('.min-w-fit').first());
                await page.setViewportSize(WINDOW);
            };
            await view(`${C.tag}mg`, dash(id.D), 'D-mg', 1);
            await view(`${C.tag}mg`, dash(id.D), 'D-mg', 4);
            await view(`${C.tag}mg`, dash(id.D), 'D-mg', 2);
            await view(`${C.tag}mg`, dash(isOPS ? id.P : id.C), 'C-mg', 4);
            if (!isOPS) await view(`${C.tag}mg`, dash(id.S), 'S-mg', 4);
            await view(`${C.tag}au`, mine(id.D), 'D-au', 4, {author: true});
            fact('zoom', reads);
            await page.setViewportSize({width: 1280, height: 900});
        });

        // ============================================================ draft (row 26, Rule 2c, A3, OPS5)
        if (on('draft')) await sect('draft', async () => {
            const o = {ids: {I0: id.I0, IS: id.IS, IA: id.IA, IB: id.IB, IC: id.IC, ID: id.ID}, db0: dbSub(id.I0)};
            await as(`${C.tag}mg`);
            let t0 = mark();
            await openPanel(dash(id.I0));
            let d = await snap('draft-01-I0-landing', {}, {png: true});
            o.landing = {...d, net: net(t0)};
            await loc(page, 'draft panel decision buttons ([data-cy=workflow-action-items])', panel().locator('[data-cy="workflow-action-items"]').getByRole('button'));
            // every stage entry: what each offers; "Delete" anywhere?
            o.entries = [];
            for (const s of stages) o.entries.push(await pressEntry(s));
            d = await snap('draft-02-I0-entries-done');
            o.deleteAnywhere = await panel().getByRole('button', {name: 'Delete', exact: true}).count();
            // "Title & Abstract": the publication page of the draft (A3, Rule 2c)
            await openPanel(dash(id.I0));
            t0 = mark();
            const ta = menuLink('Title & Abstract');
            if (!(await ta.first().isVisible().catch(() => false))) {
                const grp = menuLink(isOPS ? 'Preprint' : 'Publication');
                await grp.first().click().catch(() => {}); await sleep(500);
                const vn = panel().getByRole('navigation').getByRole('link', {name: /^(Unassigned version|Version of Record|Author(?:'s)? Original)/});
                if ((await vn.count()) && !(await ta.first().isVisible().catch(() => false))) { await vn.last().click().catch(() => {}); await sleep(500); }
            }
            await ta.last().click().catch((e) => { o.titleAbstractErr = flat(e.message, 200); });
            await idle(page).catch(() => {}); await sleep(1500);
            d = await snap('draft-03-I0-title-abstract', {}, {png: true});
            o.titleAbstract = {url: d.url, heading: d.heading, others: d.others, net: net(t0), refused: fails(t0).refused};
            await closeTopDialog();
            // the older doors (A3): workflow/access/<id> forwards; workflow/index/<id>/<stage> refuses
            const door = async (pathPart, name) => {
                const t1 = mark();
                const r = await page.goto(app.url(`${lang('en')}/${pathPart}`)).catch((e) => ({err: flat(e.message, 200)}));
                await idle(page).catch(() => {}); await waitPanel();
                const x = await snap(`draft-04-door-${name}`);
                return {status: r && typeof r.status === 'function' ? r.status() : r, url: short(page.url()), panelOpen: x.open, bubble: x.bubble, heading: x.heading, body: x.open ? null : x.body, net: net(t1).slice(0, 6)};
            };
            o.doors = {access: await door(`workflow/access/${id.I0}`, 'access'), index: await door(`workflow/index/${id.I0}/${isOPS ? 5 : 1}`, 'index')};
            if (!isOPS) o.doors.production = await door(`workflow/production/${id.I0}`, 'production');
            // each decision button the landing offers, pressed alone on its own draft
            const buttons = (o.landing.actions || []).filter((b) => b !== 'Delete');
            const spare = isOPS ? ['IA', 'IB'] : ['IA', 'IB', 'IC', 'ID'];
            // "Decline Submission" first, on IA, so the row's own claim is driven first in every run
            buttons.sort((a, b) => (a === 'Decline Submission' ? -1 : b === 'Decline Submission' ? 1 : 0));
            o.presses = [];
            for (let i = 0; i < buttons.length && i < spare.length; i++) {
                o.presses.push(await pressDecision(`${C.tag}mg`, spare[i], buttons[i], `draft-05-${spare[i]}`));
            }
            // the assigned Section Editor (Moderator) on IS: the panel, then "Decline Submission" pressed alone
            await as(`${C.tag}se`);
            await openPanel(dash(id.IS));
            d = await snap('draft-06-IS-se-landing', {}, {png: true});
            o.se = {landing: d};
            if ((d.actions || []).includes('Decline Submission')) o.se.press = await pressDecision(`${C.tag}se`, 'IS', 'Decline Submission', 'draft-07-IS-se', {signedIn: true});
            // the Site Administrator's read of I0
            await as('admin');
            await openPanel(dash(id.I0));
            d = await snap('draft-08-I0-admin');
            o.admin = {bubble: d.bubble, headerButtons: d.headerButtons, actions: d.actions, menu: d.menu, others: d.others};
            o.dbEnd = Object.fromEntries(['I0', 'IS', ...spare].map((k) => [k, {sub: dbSub(id[k]), decisions: dbDecisions(id[k])}]));
            fact('draft', o);
        });

        async function pressDecision(user, k, label, name, {signedIn = false} = {}) {
            const sid = id[k];
            const out = {draft: k, id: sid, button: label, before: {sub: dbSub(sid), decisions: dbDecisions(sid)}};
            if (!signedIn) await as(user);
            await openPanel(dash(sid));
            const p0 = await readPanel();
            out.offered = p0.actions;
            const btn = panel().locator('[data-cy="workflow-action-items"]').getByRole('button', {name: label, exact: true});
            if (!(await btn.count())) { out.notOffered = true; return out; }
            let t0 = mark();
            await btn.first().click();
            await idle(page).catch(() => {}); await sleep(2500); await idle(page).catch(() => {});
            out.afterPress = {url: short(page.url()), net: net(t0)};
            const onWizard = /\/decision\//.test(page.url());
            let d = await snap(`${name}-a-pressed`, {}, {png: true});
            out.afterPress.panel = d.open ? {heading: d.heading, others: d.others, bubble: d.bubble} : null;
            out.afterPress.h1 = await page.getByRole('heading', {level: 1}).first().innerText().catch(() => null);
            out.afterPress.notices = d.notices;
            if (onWizard) {
                out.wizard = {title: flat(await page.locator('h1').first().innerText().catch(() => null), 200), steps: []};
                for (let i = 0; i < 8; i++) {
                    await page.locator('.composer__loadingTemplateMask').first().waitFor({state: 'detached', timeout: 20_000}).catch(() => {});
                    await sleep(1500); await idle(page).catch(() => {});
                    const rec = page.getByRole('button', {name: 'Record Decision', exact: true});
                    const cont = page.getByRole('button', {name: 'Continue', exact: true});
                    if (await rec.isVisible().catch(() => false)) {
                        if (i === 0) await loc(page, `decision wizard "Record Decision" (${label})`, rec);
                        t0 = mark();
                        await rec.click();
                        await idle(page).catch(() => {}); await sleep(3000); await idle(page).catch(() => {});
                        out.wizard.steps.push('Record Decision');
                        d = await snap(`${name}-b-recorded`, {}, {png: true});
                        const errDlg = page.getByRole('dialog', {name: 'Error', exact: true});
                        out.recorded = {url: short(page.url()), notices: d.notices, others: d.others, errorDialog: (await errDlg.count()) ? flat(await errDlg.first().innerText().catch(() => null), 300) : null,
                            net: net(t0, /decisions|submissions\//), refused: fails(t0).refused, server: fails(t0).server, script: fails(t0).script,
                            wizardText: flat(await page.locator('main, body').first().innerText().catch(() => null), 500)};
                        out.recorded.db = {sub: dbSub(sid), decisions: dbDecisions(sid)};
                        if (out.recorded.errorDialog) {
                            await errDlg.first().getByRole('button', {name: 'OK', exact: true}).click().catch(() => {});
                            await sleep(800);
                            d = await snap(`${name}-c-after-ok`);
                            out.afterOk = {url: short(page.url()), others: d.others, text: flat(await page.locator('main, body').first().innerText().catch(() => null), 300)};
                        }
                        // the same page after a reload
                        await page.reload().catch(() => {}); await idle(page).catch(() => {}); await sleep(1500);
                        d = await snap(`${name}-d-reload`);
                        out.reload = {url: short(page.url()), others: d.others, text: flat(await page.locator('main, body').first().innerText().catch(() => null), 300)};
                        break;
                    }
                    if (await cont.isVisible().catch(() => false)) { out.wizard.steps.push('Continue'); await cont.click(); await idle(page).catch(() => {}); continue; }
                    out.wizard.steps.push('none'); break;
                }
            } else {
                // a press that stayed in the panel (a jump to a publication page)
                const errDlg = page.getByRole('dialog', {name: 'Error', exact: true});
                out.inPanel = {key: (() => { try { return new URL(page.url()).searchParams.get('workflowMenuKey'); } catch (e) { return null; } })(), heading: d.heading, errorDialog: (await errDlg.count()) ? flat(await errDlg.first().innerText().catch(() => null), 300) : null, refused: fails(t0).refused};
                if (out.inPanel.errorDialog) await errDlg.first().getByRole('button', {name: 'OK', exact: true}).click().catch(() => {});
            }
            // the panel reopened
            await openPanel(dash(sid));
            d = await snap(`${name}-e-reopened`);
            out.reopened = {bubble: d.bubble, actions: d.actions, heading: d.heading, others: d.others, db: {sub: dbSub(sid), decisions: dbDecisions(sid)}};
            return out;
        }

        // ============================================================ draftpv (OPS: the draft's header "Preview", pressed)
        if (on('draftpv') && isOPS) await sect('draftpv', async () => {
            await as(`${C.tag}mg`);
            await openPanel(dash(id.I0));
            const b = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: 'Preview', exact: true});
            const o = {offered: await b.count()};
            if (o.offered) {
                const t0 = mark();
                const resp = page.waitForResponse((r) => /\/preprint\/view\//.test(r.url()) && r.request().resourceType() === 'document', {timeout: 30_000}).catch(() => null);
                await b.click();
                const r = await resp;
                await page.waitForLoadState('domcontentloaded').catch(() => {}); await idle(page).catch(() => {}); await sleep(1000);
                await snap('draftpv-01-I0-preview', {}, {png: true});
                o.after = {url: strip(page.url()), status: r && r.status(), tabs: page.context().pages().length, title: await page.title(), previewNotice: await page.getByText(/This is a preview and has not been published\./).count(),
                    h1: flat(await page.locator('h1').first().innerText().catch(() => null), 200), body: flat(await page.locator('body').innerText().catch(() => null), 400), net: net(t0).slice(0, 6)};
            }
            fact('draftpv', o);
        });

        // ============================================================ draftau (Rule 2c / OPS4: the Author's own draft by My Submissions)
        if (on('draftau')) await sect('draftau', async () => {
            await as(`${C.tag}au`);
            const t0 = mark();
            await openPanel(mine(id.I0));
            await sleep(1500);
            let d = await snap('draftau-01-I0-author', {}, {png: true});
            const o = {open: d.open, url: d.url, bubble: d.bubble, heading: d.heading, headerButtons: d.headerButtons, menu: d.menu, actions: d.actions, others: d.others, refused: fails(t0).refused};
            await closeTopDialog();
            if (!isOPS) {
                const t1 = mark();
                const ta = menuLink('Title & Abstract');
                if (await ta.first().isVisible().catch(() => false)) {
                    await ta.last().click(); await idle(page).catch(() => {}); await sleep(1500);
                    d = await snap('draftau-02-I0-author-title-abstract');
                    o.titleAbstract = {heading: d.heading, others: d.others, refused: fails(t1).refused};
                    await closeTopDialog();
                } else o.titleAbstract = 'no visible Title & Abstract entry';
            }
            fact('draftau', o);
        });

        // ============================================================ assign (A3: "can, for instance, assign a participant there")
        if (on('assign')) await sect('assign', async () => {
            const {ParticipantsPanel} = require(path.resolve(__dirname, '../../../pages/StageParticipantsPages.js'));
            await as(`${C.tag}mg`);
            const pp = new ParticipantsPanel(page, P, isOPS ? {labels: {publicationGroup: 'Preprint'}} : {});
            await pp.goto(id.I0, {menuKey: isOPS ? 'workflow_5' : 'workflow_1'});
            await idle(page).catch(() => {});
            const o = {before: (await readPanel()).secondary};
            const win = await pp.openAssign();
            o.roles = await win.roleOptions().catch((e) => flat(e.message, 100));
            const role = (Array.isArray(o.roles) ? o.roles : []).find((r) => isOPS ? /manager/i.test(r) : /^(Journal|Press) editor$/i.test(r));
            o.role = role;
            const who = isOPS ? 'Mara Manager' : 'Eda Editor';
            if (role) {
                await win.chooseRole(role);
                await win.search(who.split(' ')[1]).catch(() => {});
                o.people = await win.peopleNames().catch(() => null);
                await win.choosePerson(who);
                const t0 = mark();
                const saved = page.waitForResponse((r) => r.url().includes('save-participant'), {timeout: 30_000}).catch(() => null);
                await win.root.getByRole('button', {name: 'OK', exact: true}).click();
                const r = await saved;
                o.save = {status: r && r.status(), json: r ? flat(await r.text().catch(() => null), 200) : null};
                await idle(page).catch(() => {}); await sleep(1500);
                const d = await snap('assign-01-after', {}, {png: true});
                o.after = {secondary: d.secondary, others: d.others, notices: d.notices, net: net(t0, /participant|stageAssignments|\$\$\$call\$\$\$/)};
                o.db = sql(app, `select sa.user_id, u.username from stage_assignments sa join users u on u.user_id = sa.user_id where sa.submission_id = ${Number(id.I0)} order by sa.stage_assignment_id`);
            }
            fact('assign', o);
        });

        // ============================================================ frame (Rules 1, 6, 7)
        if (on('frame')) await sect('frame', async () => {
            const o = {};
            await as(`${C.tag}mg`);
            // Rule 1: from the list's "View", the address, a menu entry, "Close"
            await page.goto(dash(null, 'currentViewId=active')); await idle(page).catch(() => {});
            await page.locator('#app-main table tbody tr').first().waitFor({timeout: 20_000}).catch(() => {});
            const first = isOPS ? 'P' : 'S';
            const row = page.locator('#app-main table tbody tr').filter({hasText: new RegExp(`\\b${first} i1218 study`)}).first();
            let t0 = mark();
            const view = row.getByRole('button', {name: 'View', exact: true});
            o.rule1 = {rowFound: await row.count(), viewButtons: await view.count(), rowText: flat(await row.innerText().catch(() => null), 200)};
            if (await view.count()) {
                await view.first().click(); await waitPanel();
                let d = await snap('frame-01-from-view', {}, {png: true});
                o.rule1.opened = {url: d.url, bubble: d.bubble, heading: d.heading, net: net(t0).slice(0, 6)};
                o.rule1.press = await pressEntry(stages[stages.length - 1]);
                o.rule1.urlAfterPress = short(page.url());
                t0 = mark();
                await panel().getByRole('button', {name: 'Close', exact: true}).first().click();
                await idle(page).catch(() => {}); await sleep(1200);
                d = await snap('frame-02-closed');
                o.rule1.closed = {open: d.open, url: d.url, h1: d.h1, listRequests: net(t0, /_submissions/)};
                await loc(page, 'workflow panel "Close"', page.getByRole('button', {name: 'Close', exact: true}));
            }
            // every state: header buttons, bubble, landing, menu, each stage entry's key and heading
            const keys = isOPS ? ['P', 'D', 'X'] : (isOMP ? ['S', 'R', 'R2', 'C', 'P', 'D', 'X'] : ['S', 'R', 'C', 'P', 'D', 'X']);
            o.states = {};
            for (const k of keys) {
                await openPanel(dash(id[k]));
                const d = await snap(`frame-03-${k}-mg`, {}, {png: k === 'D'});
                const s = {bubble: d.bubble, headerButtons: d.headerButtons, landing: d.heading, actions: d.actions, menu: d.menu, status: d.status, others: d.others};
                if (k === 'R' || k === 'R2') { s.round = await pressEntry('Review Round 1'); s.stageEntry = await pressEntry(isOJS ? 'Review' : k === 'R' ? 'Internal Review' : 'External Review'); }
                if (k === 'S' || (isOPS && k === 'P')) { s.entries = []; for (const st of stages) s.entries.push(await pressEntry(st)); }
                o.states[k] = s;
            }
            if (isOJS) await loc(page, 'workflow header buttons', panel().locator('[data-cy="sidemodal-header"]').getByRole('button'));
            // Preview / View: same tab, the public page, the notice
            const goPublic = async (k, label) => {
                await openPanel(dash(id[k]));
                const b = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: label, exact: true});
                if (!(await b.count())) return {offered: false};
                const pages0 = page.context().pages().length;
                await b.click();
                await page.waitForLoadState('domcontentloaded').catch(() => {}); await idle(page).catch(() => {}); await sleep(1200);
                const d = await snap(`frame-04-${k}-${label}`, {}, {png: true});
                return {offered: true, url: strip(page.url()), tabs: [pages0, page.context().pages().length], previewNotice: await page.getByText(/This is a preview and has not been published\./).count(), title: await page.title()};
            };
            o.preview = await goPublic(isOPS ? 'P' : 'C', 'Preview');
            o.view = await goPublic('D', 'View');
            // the header's windows: Activity Log, Library, OMP work type
            await openPanel(dash(isOPS ? id.P : id.C));
            o.headerWindows = {};
            for (const label of ['Activity Log', 'Library']) {
                const b = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: label, exact: true});
                if (!(await b.count())) { o.headerWindows[label] = 'not offered'; continue; }
                await b.click(); await idle(page).catch(() => {}); await sleep(1200);
                o.headerWindows[label] = await sideModalTitle();
                await snap(`frame-05-${label.replace(/ /g, '')}`);
                // the window is a side modal of its own (it carries a side-modal header too): its own "Close"
                await page.locator('[role="dialog"]:visible').last().getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await sleep(1200); await idle(page).catch(() => {});
                o.headerWindows[`${label}.dialogsAfterClose`] = await page.locator('[role="dialog"]:visible').count();
                o.headerWindows[`${label}.closedBackTo`] = (await readPanel()).heading;
            }
            if (isOMP) {
                const wt = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: /^(Monograph|Edited Volume)$/});
                o.workType = {buttons: await wt.allInnerTexts().catch(() => [])};
                if (await wt.count()) {
                    await wt.first().click(); await sleep(600);
                    o.workType.items = await page.getByRole('menuitem').allInnerTexts().catch(() => []);
                    await closeMenu(page).catch(() => {});
                }
            }
            // leave a publication page with a change unsaved (sweep): P's Title & Abstract, then a stage entry
            await openPanel(dash(id.P));
            const ta = menuLink('Title & Abstract');
            if (!(await ta.first().isVisible().catch(() => false))) {
                const vn = panel().getByRole('navigation').getByRole('link', {name: /^(Unassigned version|Version of Record|Author(?:'s)? Original)/});
                if (await vn.count()) { await vn.last().click().catch(() => {}); await sleep(500); }
            }
            if (await ta.first().isVisible().catch(() => false)) {
                await ta.last().click(); await idle(page).catch(() => {}); await sleep(2000);
                const ed = page.frameLocator('[role="dialog"] .tox-edit-area__iframe').first().locator('body');
                const d0 = dialogs.length;
                let typed = false;
                try { await ed.click({timeout: 8000}); await page.keyboard.press('End'); await page.keyboard.type(' unsaved', {delay: 20}); typed = true; } catch (e) { /* */ }
                await sleep(500);
                const typedRead = flat(await ed.innerText({timeout: 5000}).catch(() => null), 200);
                const back = await pressEntry('Production');
                await sleep(1500);
                const d = await snap('frame-06-left-unsaved');
                o.leaveUnsaved = {typed, typedRead, heading: back.heading, browserDialogs: dialogs.slice(d0), others: d.others};
                await closeTopDialog();
                // back on the page: is the unsaved text still in the box?
                await ta.last().click().catch(() => {}); await idle(page).catch(() => {}); await sleep(2000);
                o.leaveUnsaved.backOnPage = flat(await page.frameLocator('[role="dialog"] .tox-edit-area__iframe').first().locator('body').innerText({timeout: 8000}).catch(() => null), 200);
            }
            // Return to Workflow confirmed on D2: the header after, in place and after a reload
            await openPanel(dash(id.D2));
            let d = await snap('frame-07-D2-before');
            o.rtw = {before: {bubble: d.bubble, headerButtons: d.headerButtons}};
            const rtw = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: 'Return to Workflow', exact: true});
            if (await rtw.count()) {
                await rtw.click(); await sleep(800);
                const cd = page.getByRole('dialog', {name: 'Return to Workflow', exact: true});
                o.rtw.dialog = flat(await cd.innerText().catch(() => null), 300);
                t0 = mark();
                await cd.getByRole('button', {name: 'Confirm', exact: true}).click().catch(() => {});
                await idle(page).catch(() => {}); await sleep(2500); await idle(page).catch(() => {});
                d = await snap('frame-08-D2-after', {}, {png: true});
                o.rtw.after = {bubble: d.bubble, headerButtons: d.headerButtons, heading: d.heading, others: d.others, net: net(t0, /decisions/)};
                await page.reload(); await waitPanel();
                d = await snap('frame-09-D2-reload');
                o.rtw.reload = {bubble: d.bubble, headerButtons: d.headerButtons, heading: d.heading};
                o.rtw.db = dbSub(id.D2);
            }
            // the other roles' headers and menus
            const roleRead = async (user, keysToRead, author = false) => {
                const out = {};
                await as(user);
                for (const k of keysToRead) {
                    await openPanel(author ? mine(id[k]) : dash(id[k]));
                    const x = await snap(`frame-10-${k}-${user.replace(C.tag, '')}`);
                    out[k] = {open: x.open, bubble: x.bubble, headerButtons: x.headerButtons, landing: x.heading, menu: x.menu, others: x.others};
                }
                return out;
            };
            o.roles = {};
            if (!isOPS) o.roles.ed = await roleRead(`${C.tag}ed`, ['C', 'D']);
            o.roles.se = await roleRead(`${C.tag}se`, isOPS ? ['P'] : ['S', 'C']);
            if (!isOPS) o.roles.as = await roleRead(`${C.tag}as`, ['C']);
            o.roles.au = await roleRead(`${C.tag}au`, isOPS ? ['P', 'D'] : ['C', 'D'], true);
            // French: the menu, heading and controls of D (and OPS P's Title & Abstract)
            await as(`${C.tag}mg`);
            o.fr = {};
            for (const k of isOPS ? ['D', 'P'] : ['D']) {
                await openPanel(dash(id[k], '', 'fr_CA'));
                let x = await snap(`frame-11-fr-${k}`);
                o.fr[k] = {menu: x.menu, heading: x.heading, headerButtons: x.headerButtons, raw: await rawKeys(page).catch((e) => flat(e.message, 100))};
                // the version's first page (by its position under the version node)
                const pageLinks = panel().getByRole('navigation').getByRole('link');
                const labels = await pageLinks.allTextContents();
                const iv = labels.findIndex((l) => /##publication\.versionStage|Version|version/.test(l));
                if (iv >= 0 && iv + 1 < labels.length) {
                    await pageLinks.nth(iv + 1).click().catch(() => {}); await idle(page).catch(() => {}); await sleep(1500);
                    x = await snap(`frame-12-fr-${k}-page1`);
                    o.fr[k].page1 = {heading: x.heading, controlsLeft: x.controlsLeftText, controlsRight: x.controlsRight, raw: await rawKeys(page).catch(() => null)};
                    await closeTopDialog();
                }
            }
            fact('frame', o);
        });

        // ============================================================ pay (OJS: Rule 6 "Payments")
        if (on('pay') && isOJS && S.Y) await sect('pay', async () => {
            const Y = S.Y, o = {};
            for (const [who, author] of [['mg', false], ['as', false], ['au', true]]) {
                await as(`${Y.tag}${who}`, Y.path);
                await openPanel(author ? mine(Y.ids.C, '', Y.path) : dash(Y.ids.C, '', 'en', Y.path));
                const d = await snap(`pay-${who}`, {}, {png: who === 'mg'});
                o[who] = {open: d.open, headerButtons: d.headerButtons, others: d.others};
                if (who === 'mg') {
                    const pb = panel().locator('[data-cy="sidemodal-header"]').getByRole('button', {name: /^Payments/});
                    if (await pb.count()) {
                        await pb.first().click(); await sleep(700);
                        o.mg.menuItems = await page.getByRole('menuitem').allInnerTexts().catch(() => []);
                        o.mg.popup = await page.evaluate(() => [...document.querySelectorAll('[data-reka-menu-content], [role="menu"], .pkpDropdown__content, [data-reka-popper-content-wrapper]')].filter((e) => e.offsetWidth || e.offsetHeight).map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300)));
                        await shot(page, 'i1218-pay-mg-menu', {viewport: true}).catch(() => {});
                        await closeMenu(page).catch(() => {});
                    }
                }
            }
            fact('pay', o);
        });

        // ============================================================ del (Rule 19)
        if (on('del')) await sect('del', async () => {
            const o = {};
            const auMail = `${C.tag}au@mail.test`;
            const delBtn = () => panel().locator('[data-cy="workflow-action-items"]').getByRole('button', {name: 'Delete', exact: true});
            const delDlg = () => page.getByRole('dialog', {name: 'Delete', exact: true});
            const dlgRead = () => page.evaluate(() => {
                const vis = (e) => !!(e && (e.offsetWidth || e.offsetHeight || e.getClientRects().length));
                const d = [...document.querySelectorAll('[role="dialog"]')].filter((x) => vis(x) && !x.querySelector('[data-cy="sidemodal-header"]')).pop();
                if (!d) return null;
                return {text: (d.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300), buttons: [...d.querySelectorAll('button')].filter(vis).map((b) => ({label: (b.innerText || b.getAttribute('aria-label') || '').trim(), cls: b.className.replace(/\s+/g, ' ').slice(0, 200), color: getComputedStyle(b).color, bg: getComputedStyle(b).backgroundColor}))};
            });
            // mg on X
            await as(`${C.tag}mg`);
            await openPanel(dash(id.X));
            let d = await snap('del-01-X-mg', {}, {png: true});
            o.mg = {landing: d.heading, actions: d.actions, bubble: d.bubble};
            if (isOPS && !(await delBtn().count())) { o.mg.production = await pressEntry('Production'); }
            if (await delBtn().count()) {
                await loc(page, 'stage "Delete" button', delBtn());
                await delBtn().click(); await sleep(800);
                o.mg.dialog = await dlgRead();
                await snap('del-02-dialog', {}, {png: true});
                await delDlg().getByRole('button', {name: 'Cancel', exact: true}).click(); await sleep(1000);
                d = await snap('del-03-cancelled');
                o.mg.afterCancel = {open: d.open, url: d.url, deleteButton: await delBtn().count(), others: d.others};
                const since = new Date();
                await delBtn().click(); await sleep(800);
                let t0 = mark();
                await delDlg().getByRole('button', {name: 'Confirm', exact: true}).click();
                await idle(page).catch(() => {}); await sleep(2500);
                d = await snap('del-04-confirmed', {}, {png: true});
                o.mg.afterConfirm = {open: d.open, url: d.url, h1: d.h1, notices: d.notices, others: d.others, net: net(t0), db: dbSub(id.X)};
                o.mg.listHasIt = await page.locator('#app-main table tbody tr').filter({hasText: 'X i1218 study'}).count();
                await page.goto(dash(null, 'currentViewId=declined')); await idle(page).catch(() => {}); await sleep(1000);
                d = await snap('del-05-declined-view');
                o.mg.declinedView = {h1: d.h1, hasIt: await page.locator('#app-main table tbody tr').filter({hasText: 'X i1218 study'}).count(), hasX2: await page.locator('#app-main table tbody tr').filter({hasText: 'X2 i1218 study'}).count()};
                await sleep(6000);
                o.mg.mail = {to: auMail, count: await app.mail.count({to: auMail, since}).catch((e) => `err ${flat(e.message, 100)}`)};
                // stale addresses
                t0 = mark();
                await openPanel(dash(id.X));
                d = await snap('del-06-stale-dashboard', {}, {png: true});
                o.mg.staleDashboard = {open: d.open, number: d.number, others: d.others, net: net(t0).slice(0, 5)};
                await closeTopDialog();
                const r = await page.goto(app.url(`${lang('en')}/workflow/access/${id.X}`)).catch(() => null);
                await idle(page).catch(() => {});
                o.mg.staleAccess = {status: r && r.status(), url: short(page.url()), body: flat(await page.locator('body').innerText().catch(() => null), 200)};
                await snap('del-07-stale-access');
            }
            // se on X2: no button; the API's answer to the button's own request
            await as(`${C.tag}se`);
            await openPanel(dash(id.X2));
            d = await snap('del-08-X2-se');
            o.se = {open: d.open, actions: d.actions, others: d.others, deleteButtons: await delBtn().count()};
            if (isOPS) { o.se.production = await pressEntry('Production'); o.se.deleteButtonsProduction = await delBtn().count(); }
            try {
                const r = await apiAs(page, 'DELETE', `_submissions/${id.X2}`);
                o.se.api = {request: 'DELETE _submissions/<X2>', status: r.status(), body: flat(await r.text().catch(() => null), 300), db: dbSub(id.X2)};
            } catch (e) { o.se.api = {error: flat(e.message, 200)}; }
            // ed (OJS/OMP) on X2: offered, dialog, Cancel
            if (!isOPS) {
                await as(`${C.tag}ed`);
                await openPanel(dash(id.X2));
                d = await snap('del-09-X2-ed');
                o.ed = {actions: d.actions, deleteButtons: await delBtn().count()};
                if (o.ed.deleteButtons) {
                    await delBtn().click(); await sleep(800);
                    o.ed.dialog = await dlgRead();
                    await delDlg().getByRole('button', {name: 'Cancel', exact: true}).click(); await sleep(800);
                    o.ed.afterCancel = {deleteButtons: await delBtn().count(), open: (await readPanel()).open};
                }
            }
            // admin on X2: Confirm
            await as('admin');
            await openPanel(dash(id.X2));
            d = await snap('del-10-X2-admin');
            o.admin = {actions: d.actions};
            if (isOPS && !(await delBtn().count())) o.admin.production = await pressEntry('Production');
            o.admin.deleteButtons = await delBtn().count();
            if (o.admin.deleteButtons) {
                await delBtn().click(); await sleep(800);
                const t0 = mark();
                await delDlg().getByRole('button', {name: 'Confirm', exact: true}).click();
                await idle(page).catch(() => {}); await sleep(2000);
                d = await snap('del-11-X2-admin-confirmed');
                o.admin.afterConfirm = {open: d.open, url: d.url, net: net(t0), db: dbSub(id.X2)};
            }
            fact('del', o);
        });
    } finally {
        fact('end', {crashes: traffic.filter((x) => x.s >= 500), refused: bodies.map(({at, ...b}) => b).slice(0, 40), pageErrors: errors.filter((x) => !x.console).map((x) => x.msg), consoleErrors: errors.filter((x) => x.console).map((x) => x.msg).slice(0, 30), dialogs});
        await close();
    }
});
