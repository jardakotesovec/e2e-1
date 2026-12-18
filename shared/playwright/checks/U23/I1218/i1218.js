// U23 claim check, chunk I1218 (2026-12-18): the incidentals row "a book's row in Assigned to me / Active
// submissions while it is in External review round 1 after an Internal review round 1 mixes in the internal
// round's reviewers" (read in the code by the regression reader of the PR review of pkp/pkp-lib#14027:
// ui-library `getCurrentReviewAssignments()` matches an assignment's `round` number, not its `roundId`),
// and the spec lines it bears on: Rule 9e, Rule 10 (its table, its role sentence, the browser time zone of
// A21), fn-k. A20 (declined-only and cancelled-only rounds) is read on the way.
// Spec: docs/specs/U23-submissions-dashboard.md.
//
//   PROBE_FEATURE=U23 PROBE_AGENT=cci1218j PROBE_NOTES_FEATURE=U23 PROBE_RUN=r1 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <ojs|omp|ops> shared/playwright/checks/U23/I1218/i1218.js
//   (then PROBE_RUN=r2). PHASES=<comma list> narrows (default: every phase below); LINES_WHO=<mg,se,fc> narrows the
//   "lines" phase to those readers (mg is the one that seeds the on-screen states the others read). Every run seeds its own scratch
//   contexts (tag prefix u23i1218); the state file is outFile('i1218-state.json') (RESEED=1 seeds afresh). No other
//   script or env part is needed: the helpers of the kept check shared/playwright/checks/U26/K13b/lib.js (the
//   decision wizard) and the apps' ReviewStagePages.js (the upload wizard, the Add Reviewer form's settle wait) are
//   required from the repo. Outputs land in .reports/U23/cci1218j/: i1218-<phase>-<step>-<run>-<app>.json
//   (screen() snapshots plus a dashboard read), i1218-facts-<run>-<app>.json (one key per leg), PNGs, and the kit's
//   run-<run>-<app>-<time>.json (crashes). publicknowledge and the roster users are not touched.
//
// Phases (users: ed Press/Journal editor assigned to the submissions, mg Manager not assigned, se Series/Section
// editor, fc Funding coordinator (an assistant whose role has the review stages), au author, i1..i4 internal reviewers (OMP), r1..r8 external reviewers):
//   mix      OMP: the incidental. Books in External review round 1 after Internal review round 1 (the row's walk:
//            an internal declined reviewer, one unanswered external one; a richer internal round; an external round
//            with no reviewer yet; External round 2 as the control of "round number"); one book walked on screen:
//            internal reviewer cancelled from the row's popover, "Send to External Review" in the panel, the row's
//            "Assign Reviewers" and the Add Reviewer form. Read as ed (Assigned to me, Active submissions), mg, se,
//            fc; the row's popovers; the panel's Reviewers list of the round; the `_submissions` answer the
//            page itself fetched (round, roundId). OJS: the round-2 analogue (round 1's reviewers on round 2's row).
//   lines    OJS, OMP: Rule 9e and Rule 10 on one external round per state (no reviewer, invited, declined, accepted,
//            completed, confirmed, declined only, cancelled on screen), the overdue states by "Edit Due Date", every
//            popover button pressed (manager, Section editor, Funding coordinator), the
//            journal's recommendation line, the workflow Reviewers panel's own menu for the same reviewer.
//   resend   OJS, OMP (after lines, on its context): a declined reviewer's "Resend Review Request" sent from the
//            row's popover: the indicator after, on the page and after a reload.
//   badge    OJS, OMP (after lines): the computed color of the "Reviews overdue" badge beside the overdue ring's
//            stroke and the overdue disc's fill.
//   quick    OJS, OMP (after lines): a completed review's "View unread recommendation" window closed the moment it
//            shows; the popover on the page and after a reload.
//   revs     OJS, OMP: "Request Revisions" on screen with each "Require New Review Round" choice, then the author's
//            "Upload revisions": the four 9e sentences.
//   minimum  OJS, OMP: "Minimum Confirmed Reviews Required" 1 (one confirmed; one confirmed + one invited) and 2 (one
//            confirmed).
//   tz       OJS, OMP: the "lines" rows re-read from a browser at UTC+14 and at UTC-11 (CDP time zone override).
//   ops      OPS: read-only control, no review indicators and no review views on a preprint server.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, idle, tag, outFile} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const ALL = 'mix,lines,resend,badge,quick,revs,minimum,tz,ops';
const PHASES = (process.env.PHASES || ALL).split(',');
const on = (p) => PHASES.includes(p);
const WHO = (process.env.LINES_WHO || 'mg,se,fc').split(',');
const T0 = Date.now();
const log = (...a) => console.log(`[i1218 ${RUN} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 2000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const REPO = path.resolve(__dirname, '../../../../..');
const appPages = (name, f) => path.join(REPO, 'apps', name, 'playwright/pages', f);
const ymd = (d) => d.toISOString().slice(0, 10);
const daysFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const statePath = outFile('i1218-state.json');
    const S = fs.existsSync(statePath) && process.env.RESEED !== '1' ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1218-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 1200)); };
    const strip = (x) => (x || '').replace(/^https?:\/\/127\.0\.0\.1:\d+/, '');
    const short = (x) => strip(x).replace(/^\/index\.php\/[^/]+\/en\/dashboard\/editorial/, '…dash').replace(/^\/index\.php\//, '');
    const u = (t, k, roles, givenName, familyName) => ({username: `${t}${k}`, givenName, familyName, email: `${t}${k}@mail.test`, roles});
    const extDecision = isOMP ? 'skipInternalReview' : 'sendExternalReview';
    const GENRE = isOMP ? 'Book Manuscript' : 'Article Text';

    const {page, close} = await launch(app);
    page.setDefaultTimeout(20_000);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 300)}); d.accept().catch(() => {}); });
    const traffic = [];
    // the `_submissions` answers the page itself fetched: per submission its stage, rounds and review assignments
    const seen = {};
    page.context().on('response', (r) => {
        const x = r.url();
        if (r.status() >= 400 || /\/api\/v1\/|\$\$\$call\$\$\$/.test(x)) traffic.push({at: Date.now(), m: r.request().method(), s: r.status(), u: short(x).slice(0, 220)});
        if (/\/api\/v1\/_submissions(\/assigned)?\?/.test(x) && r.request().method() === 'GET' && r.status() === 200) {
            r.json().then((j) => {
                for (const it of (j && j.items) || []) {
                    seen[it.id] = {stageId: it.stageId, rounds: (it.reviewRounds || []).map((q) => ({id: q.id, round: q.round, stageId: q.stageId, statusId: q.statusId})),
                        assignments: (it.reviewAssignments || []).map((a) => ({id: a.id, round: a.round, roundId: a.roundId, statusId: a.statusId, name: a.reviewerFullName}))};
                }
            }).catch(() => {});
        }
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push({at: Date.now(), msg: flat(e.message, 300)}));
    page.on('console', (m) => { if (m.type() === 'error') errors.push({at: Date.now(), console: true, msg: flat(m.text(), 300)}); });
    const mark = () => Date.now();
    const net = (t0, re = /_submissions|reviewAssignments|decisions|reviewRound|\$\$\$call\$\$\$/) => traffic.filter((x) => x.at >= t0 && (x.s >= 400 || re.test(x.u))).map((x) => `${x.m} ${x.s} ${x.u.replace(/assignedWithRoles%5B%5D=/g, 'r=').slice(0, 200)}`);
    const fails = (t0) => ({server: traffic.filter((x) => x.at >= t0 && x.s >= 500).map((x) => `${x.m} ${x.s} ${x.u}`), script: errors.filter((e) => e.at >= t0).map((e) => e.msg), dialogs: dialogs.filter((d) => d.at >= t0)});

    // ------------------------------------------------------------------ reading the page
    async function readDash() {
        return page.evaluate(() => {
            const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
            const main = document.querySelector('#app-main') || document.body;
            const rows = [...main.querySelectorAll('table tbody tr')].map((tr) => ({cells: [...tr.children].map(t), buttons: [...tr.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || t(b) || '').slice(0, 160))}));
            const nav = [...document.querySelectorAll('#app-nav a')].map((a) => ({text: t(a), href: (a.getAttribute('href') || '').replace(/^.*index\.php\/[^/]+\/(en\/)?/, '')}));
            return {url: location.pathname.replace(/^.*\/dashboard/, '…/dashboard') + location.search, h1: t(main.querySelector('h1')), rows, nav,
                denied: (document.body.innerText || '').includes('The current role does not have access to this operation.')};
        });
    }
    async function snap(name, extra = {}, {png = false} = {}) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        let d;
        try { d = await readDash(); } catch (e) { d = {error: flat(e.message, 200)}; }
        record(`i1218-${name}`, {...s, read: d, ...extra});
        if (png) await shot(page, `i1218-${name}`).catch(() => {});
        return {...d, notices: s.notices, dialogText: s.text && s.text.dialog};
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
    async function step(o, key, fn) {
        try { o[key] = await fn(); } catch (e) { o[key] = `FAILED ${flat(String(e.stack || e).split('\n').slice(0, 3).join(' | '), 400)}`; log('step failed', key, o[key]); }
    }
    async function go(url) {
        const r = await page.goto(url).catch((e) => ({err: flat(e.message, 200)}));
        await idle(page).catch(() => {});
        await page.locator('#app-main h1').first().waitFor({timeout: 15_000}).catch(() => {});
        await idle(page).catch(() => {});
        await page.waitForFunction(() => ![...document.querySelectorAll('#app-main table tbody tr')].some((tr) => /^\s*Loading/.test(tr.innerText)), null, {timeout: 15_000}).catch(() => {});
        await sleep(400);
        return r && typeof r.status === 'function' ? r.status() : r;
    }
    const dash = (ctx, q = '') => app.url(`/index.php/${ctx}/en/dashboard/editorial${q}`);
    const as = async (user, ctx) => { for (const k of Object.keys(seen)) delete seen[k]; await signIn(page, user, ctx ? {contextPath: ctx} : {}); await idle(page).catch(() => {}); };
    const h1 = () => page.locator('#app-main h1').first();
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // a row by its title, matched whole and case-sensitively (screen-notes: a hasText filter is a substring)
    const row = (text) => page.locator('#app-main table tbody tr').filter({has: page.getByText(new RegExp(`(^|— )${esc(text)}\\s*$`))}).first();
    const IND = 'button[id^="headlessui-popover-button"], button[aria-haspopup]';
    async function indicators(title) {
        return row(title).locator(IND).evaluateAll((els) => els.map((b) => {
            const cls = [...new Set([...b.querySelectorAll('*')].concat([b]).flatMap((e) => String(e.getAttribute('class') || '').split(/\s+/)).filter((c) => /attention|negative|success|stroke-|fill-/.test(c)))].slice(0, 12);
            const num = b.querySelector('span[aria-hidden="true"]');
            return {name: (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 200), ring: num ? num.innerText.trim() : null, cls};
        })).catch((e) => [`err ${String(e.message).slice(0, 80)}`]);
    }
    const popPanel = (title) => row(title).locator('[id^="headlessui-popover-panel"]');
    async function openPopover(title, i) {
        await row(title).locator(IND).nth(i).click();
        await popPanel(title).first().waitFor({timeout: 10_000}).catch(() => {});
        await sleep(300);
        const p = popPanel(title).first();
        return {text: flat(await p.innerText().catch(() => null), 600), buttons: await p.getByRole('button').evaluateAll((els) => els.map((b) => (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim())).catch(() => [])};
    }
    async function closePopover(title) {
        if (await popPanel(title).count()) { await h1().click().catch(() => {}); await sleep(400); }
    }
    async function readAllPopovers(title) {
        const inds = await indicators(title);
        const out = [];
        for (let i = 0; i < inds.length; i++) {
            const p = await openPopover(title, i).catch((e) => ({err: flat(e.message, 120)}));
            out.push({...inds[i], popover: p});
            await closePopover(title);
        }
        return out;
    }
    const cellOf = async (title) => flat(await row(title).locator('td').nth(3).innerText().catch(() => null), 400);
    async function readRows(titles) {
        const out = {};
        for (const ti of titles) out[ti] = (await row(ti).count()) ? {cell: await cellOf(ti), buttons: await row(ti).getByRole('button').evaluateAll((els) => els.map((b) => (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80))).catch(() => []), ind: await indicators(ti)} : null;
        return out;
    }
    const topDialogText = async () => flat(await page.locator('[role="dialog"]:visible').last().innerText().catch(() => null), 500);
    const topDialogName = async () => page.locator('[role="dialog"]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || (e.querySelector('h1,h2') ? e.querySelector('h1,h2').innerText.trim() : ''))).catch(() => []);
    async function closeTopDialog() {
        // an "Error" window over the opened one (a refused review assignment) is answered with its "OK" first
        for (let i = 0; i < 2; i++) {
            const err = page.locator('[role="dialog"]:visible').filter({has: page.getByRole('button', {name: 'OK', exact: true})}).filter({hasText: /^\s*Error/});
            if (!(await err.count())) break;
            await err.last().getByRole('button', {name: 'OK', exact: true}).click().catch(() => {});
            await sleep(800);
        }
        const d = page.locator('[role="dialog"]:visible').last();
        const btn = d.getByRole('button', {name: /^(Close|Cancel)$/}).first();
        if (await btn.count()) await btn.click().catch(() => {});
        else await d.getByRole('link', {name: 'Cancel', exact: true}).first().click().catch(() => {});
        await sleep(1200); await idle(page).catch(() => {});
    }
    async function pickDate(scope, fieldPrefix, date) {
        const input = scope.locator(`input.datepicker[id^="${fieldPrefix}"]`).first();
        await input.click();
        const picker = page.locator('#ui-datepicker-div');
        await picker.waitFor({state: 'visible'});
        await picker.locator('select.ui-datepicker-year').selectOption(String(date.getFullYear()));
        await picker.locator('select.ui-datepicker-month').selectOption(String(date.getMonth()));
        // screen-notes (tomp1118): from the second such window the calendar is aria-hidden; pick the day by CSS
        await picker.locator(`td:not(.ui-datepicker-other-month) a[data-date="${date.getDate()}"]`).first().click();
        await picker.waitFor({state: 'hidden'}).catch(() => {});
    }
    async function mkCtx(key, users, extra = {}) {
        const t = tag(`u23i1218${key}`);
        const c = await app.api.createContext({tag: t, context: {name: `U23 I1218 ${key} ${t}`, acronym: 'I1218', contactName: 'I1218 Contact', contactEmail: `${t}c@mail.test`},
            users: users(t), ...extra});
        return {tag: t, path: c.path || t, ids: {}};
    }
    async function mkSub(C, k, spec) {
        try {
            const r = await app.api.createSubmission({tag: `${C.tag}${k}`, context: C.path, ...spec});
            C.ids[k] = r.submissionId;
            C.rounds = {...(C.rounds || {}), [k]: r.reviewRounds};
        } catch (e) { C.ids[k] = `error ${flat(e.message, 300)}`; }
        save();
    }
    const idxOf = async (ti, re) => (await indicators(ti)).findIndex((x) => re.test(x.name));
    // a popover button pressed alone: the window it opens, then closed by its own Close/Cancel; the refetch after
    async function pressIn(ti, idx, btn, key) {
        await openPopover(ti, idx);
        const t0 = mark();
        await popPanel(ti).first().getByRole('button', {name: btn, exact: true}).click();
        await sleep(2500); await idle(page).catch(() => {});
        const w = {pressed: btn, title: await topDialogText(), names: await topDialogName()};
        await snap(key);
        const t1 = mark();
        await closeTopDialog();
        await closePopover(ti);
        await sleep(800);
        w.netOpen = net(t0).filter((x) => !/\$\$\$call/.test(x) || /fetch|Review|reviewer/i.test(x)).slice(0, 6);
        w.netClose = net(t1).slice(0, 6);
        return w;
    }
    async function pressAllButtons(ti, re, key) {
        const k = await idxOf(ti, re);
        if (k < 0) return 'no indicator';
        const p = await openPopover(ti, k);
        await closePopover(ti);
        const out = {popover: p, windows: {}};
        for (const b of p.buttons.filter((x) => x && !/Reviewer\/|Anonymous|Open$|^Open /.test(x))) {
            const kk = await idxOf(ti, re);
            out.windows[b] = await pressIn(ti, kk, b, `${key}-${b.replace(/\W+/g, '-').toLowerCase()}`).catch((e) => `err ${flat(e.message, 120)}`);
        }
        return out;
    }
    // a list answer not caught yet (none since the sign-in): reload the view once
    const subBrief = async (id) => {
        if (!seen[id]) { await go(page.url()); await sleep(1500); }
        return seen[id] || null;
    };
    const allBriefs = async (ids) => { const out = {}; for (const [k, id] of Object.entries(ids)) out[k] = await subBrief(id); return out; };
    const workflowHeading = () => page.getByRole('heading', {name: /^Workflow:/});
    async function closeWorkflow() {
        await page.getByRole('dialog').filter({has: workflowHeading()}).getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
        await page.waitForURL((x) => !x.searchParams.get('workflowSubmissionId'), {timeout: 15_000}).catch(() => {});
        await idle(page).catch(() => {}); await sleep(600);
    }
    // the workflow panel's Reviewers list as the panel shows it (the round the panel lands on)
    async function readPanelReviewers(id, key) {
        await go(dash(S.cur, `?currentViewId=active&workflowSubmissionId=${id}`));
        await workflowHeading().first().waitFor({timeout: 30_000}).catch(() => {});
        await idle(page).catch(() => {}); await sleep(1200);
        const d = await snap(key, {}, {png: true});
        const tbl = page.getByRole('table', {name: 'Reviewers', exact: true}).first();
        const rows = await tbl.locator('tbody tr').allInnerTexts().then((a) => a.map((x) => flat(x, 200))).catch(() => []);
        const nav = await page.getByRole('dialog').filter({has: workflowHeading()}).locator('nav a, nav button').allInnerTexts().then((a) => a.map((x) => flat(x, 60)).filter(Boolean)).catch(() => []);
        const heading = flat(await workflowHeading().first().innerText().catch(() => null), 200);
        return {heading, rows, nav, dialog: flat(d.dialogText, 900)};
    }
    // the dashboard's "Assign Reviewers" opens the Add Reviewer form: search, select, add (as ReviewStagePages addReviewer)
    async function addReviewerFromRow(ti, name, key) {
        const {waitForLegacyFormSettled} = require(appPages('ojs', 'ReviewStagePages.js'));
        const o = {};
        await row(ti).getByRole('button', {name: 'Assign Reviewers', exact: true}).click();
        const modal = page.getByRole('dialog').filter({has: page.locator('.listPanel--selectReviewer')});
        const search = modal.locator('.listPanel--selectReviewer input.pkpSearch__input');
        await search.waitFor({timeout: 30_000});
        await idle(page).catch(() => {});
        o.window = await topDialogName();
        await snap(`${key}-a-add-reviewer`, {}, {png: true});
        o.locate = flat(await modal.locator('.listPanel--selectReviewer').innerText().catch(() => null), 900);
        await search.fill(name);
        await search.press('Enter');
        await page.waitForFunction(() => {
            const ta = document.querySelector('#reviewerFormFooter textarea[name="personalMessage"]');
            const mce = window.tinyMCE || window.tinymce;
            return !!(ta && mce && mce.get(ta.id) && mce.get(ta.id).initialized);
        }, undefined, {timeout: 30_000});
        await sleep(800);
        await modal.getByText(`Select ${name}`).click();
        await idle(page).catch(() => {});
        await modal.frameLocator('iframe[id^="personalMessage"]').locator('body').filter({hasText: /\S/}).waitFor({timeout: 30_000}).catch(() => {});
        await waitForLegacyFormSettled(page, modal);
        const t0 = mark();
        await modal.getByRole('button', {name: 'Add Reviewer', exact: true}).click();
        await modal.waitFor({state: 'detached', timeout: 30_000}).catch(() => {});
        await idle(page).catch(() => {}); await sleep(2500);
        o.net = net(t0).slice(0, 8);
        return o;
    }

    try {
        // ============================================================ mix (the incidental)
        if (on('mix') && isOMP) await sect('mix', async () => {
            if (!S.X) {
                const C = await mkCtx('x', (t) => [u(t, 'ed', ['editor'], 'Dana', 'Barnes'), u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'se', ['sectionEditor'], 'Sela', 'Series'),
                    u(t, 'fc', ['funding'], 'Fern', 'Funding'), u(t, 'au', ['author'], 'Ada', 'Author'),
                    u(t, 'i1', ['internalReviewer'], 'Ida', 'Inward'), u(t, 'i2', ['internalReviewer'], 'Ivo', 'Inward'), u(t, 'i3', ['internalReviewer'], 'Isa', 'Inward'), u(t, 'i4', ['internalReviewer'], 'Ike', 'Inward'),
                    u(t, 'e1', ['externalReviewer'], 'Eli', 'Outward'), u(t, 'e2', ['externalReviewer'], 'Eva', 'Outward'), u(t, 'e3', ['externalReviewer'], 'Ezra', 'Outward')]);
                S.X = C; save();
                const t = C.tag, au = `${t}au`;
                const team = [{username: `${t}ed`, role: 'editor'}, {username: `${t}se`, role: 'sectionEditor'}, {username: `${t}fc`, role: 'funding'}];
                const R = (k, status) => ({username: `${t}${k}`, status});
                const both = ['sendInternalReview', 'sendExternalReview'];
                await mkSub(C, 'walk', {submitter: au, title: 'Walk study', decisions: both, participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i1', 'declined')]}, {stage: 'external', reviewers: [R('e1', 'invited')]}]});
                await mkSub(C, 'rich', {submitter: au, title: 'Rich study', decisions: both, participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i1', 'declined'), R('i2', 'invited'), R('i3', 'accepted'), R('i4', 'completed')]}, {stage: 'external', reviewers: [R('e1', 'invited')]}]});
                await mkSub(C, 'noext', {submitter: au, title: 'Noext study', decisions: both, participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i1', 'declined'), R('i2', 'invited')]}, {stage: 'external', reviewers: []}]});
                await mkSub(C, 'ext2', {submitter: au, title: 'Second external study', decisions: both, participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i1', 'declined')]}, {stage: 'external', reviewers: [R('e1', 'invited')]}, {stage: 'external', reviewers: [R('e2', 'invited')]}]});
                await mkSub(C, 'intonly', {submitter: au, title: 'Internal only study', decisions: ['sendInternalReview'], participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i1', 'declined'), R('i2', 'invited')]}]});
                await mkSub(C, 'scr', {submitter: au, title: 'Screen walk study', decisions: ['sendInternalReview'], participants: team,
                    reviewRounds: [{stage: 'internal', reviewers: [R('i3', 'accepted')]}]});
            }
            const C = S.X, P = C.path; S.cur = P;
            fact('mix.seed', {ctx: P, ids: C.ids, rounds: C.rounds});
            const titles = ['Walk study', 'Rich study', 'Noext study', 'Second external study', 'Internal only study', 'Screen walk study'];
            const o = {};
            // the row's walk, read as the assigned editor (dbarnes's place): Assigned to me, then Active submissions
            await as(`${C.tag}ed`, P);
            for (const v of ['assigned-to-me', 'active']) {
                await go(dash(P, `?currentViewId=${v}`));
                const d = await snap(`x01-ed-${v}`, {}, {png: true});
                o[`ed.${v}`] = {h1: d.h1, rows: await readRows(titles)};
            }
            o['ed.popovers'] = {};
            for (const ti of ['Walk study', 'Rich study', 'Second external study', 'Internal only study']) o['ed.popovers'][ti] = await readAllPopovers(ti);
            await snap('x02-ed-popovers-read');
            o.api = await allBriefs(C.ids);
            fact('mix.ed', o);
            // the panel's own Reviewers list for the round the row describes
            const pn = {};
            await step(pn, 'walk', () => readPanelReviewers(C.ids.walk, 'x03-ed-panel-walk'));
            await step(pn, 'rich', () => readPanelReviewers(C.ids.rich, 'x04-ed-panel-rich'));
            await step(pn, 'ext2', () => readPanelReviewers(C.ids.ext2, 'x05-ed-panel-ext2'));
            fact('mix.panel', pn);
            // the mixed-in indicators' buttons: what each opens, from the external round's row
            const pr = {};
            await go(dash(P, '?currentViewId=active'));
            await step(pr, 'walkDeclinedButtons', () => pressAllButtons('Walk study', /declined/i, 'x06-walk-declined'));
            await step(pr, 'richInvitedButtons', () => pressAllButtons('Rich study', /Awaiting Response.*View more details/i, 'x07-rich-awaiting'));
            await step(pr, 'richCompleted', async () => {
                const k = await idxOf('Rich study', /completed/i);
                if (k < 0) return 'no indicator';
                const p = await openPopover('Rich study', k); await closePopover('Rich study');
                const b = p.buttons.find((x) => /recommendation/.test(x));
                return {popover: p, window: b ? await pressIn('Rich study', k, b, 'x08-rich-completed') : null};
            });
            await step(pr, 'after', async () => ({walk: await readAllPopovers('Walk study'), rich: await indicators('Rich study')}));
            fact('mix.press', pr);
            // the on-screen walk: internal reviewer cancelled from the row, "Send to External Review", "Assign Reviewers"
            const w = {};
            await go(dash(P, '?currentViewId=active'));
            await step(w, 'before', async () => ({cell: await cellOf('Screen walk study'), pops: await readAllPopovers('Screen walk study')}));
            await step(w, 'cancel', async () => {
                const k = await idxOf('Screen walk study', /Ongoing/);
                if (k < 0) return 'no Ongoing indicator';
                await openPopover('Screen walk study', k);
                await popPanel('Screen walk study').first().getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
                const win = page.getByRole('dialog').filter({has: page.locator('form#cancelReviewForm')});
                await win.locator('form#cancelReviewForm').waitFor({timeout: 20_000});
                await idle(page).catch(() => {}); await sleep(2500);
                const t0 = mark();
                await win.locator('form#cancelReviewForm').getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
                await win.locator('form#cancelReviewForm').waitFor({state: 'hidden', timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {}); await sleep(2500);
                await closePopover('Screen walk study');
                await snap('x10-scr-cancelled');
                return {net: net(t0).slice(0, 6), cell: await cellOf('Screen walk study'), pops: await readAllPopovers('Screen walk study')};
            });
            await step(w, 'decision', async () => {
                await row('Screen walk study').getByRole('button', {name: 'View', exact: true}).click();
                await workflowHeading().first().waitFor({timeout: 30_000});
                await idle(page).catch(() => {}); await sleep(1200);
                const wf = page.getByRole('dialog').filter({has: workflowHeading()});
                const buttons = await wf.getByRole('button').allInnerTexts().then((a) => a.map((x) => flat(x, 60)).filter(Boolean).slice(0, 40)).catch(() => []);
                await snap('x11-scr-panel-internal', {}, {png: true});
                await wf.getByRole('button', {name: 'Send to External Review', exact: true}).first().click();
                await page.getByRole('heading', {level: 1, name: /Send to External Review/}).first().waitFor({timeout: 30_000}).catch(() => {});
                await snap('x12-scr-decision-wizard');
                const {walkDecisionWizard} = require(appPages('omp', 'ReviewStagePages.js'));
                await walkDecisionWizard(page);
                await snap('x13-scr-decision-done');
                return {panelButtons: buttons};
            });
            await go(dash(P, '?currentViewId=active'));
            await step(w, 'afterDecision', async () => { await snap('x14-scr-after-decision', {}, {png: true}); return {cell: await cellOf('Screen walk study'), ind: await readAllPopovers('Screen walk study'), api: await subBrief(C.ids.scr)}; });
            await step(w, 'assign', () => addReviewerFromRow('Screen walk study', 'Ezra Outward', 'x15-scr'));
            await go(dash(P, '?currentViewId=active'));
            await step(w, 'afterAssign', async () => { await snap('x16-scr-after-assign', {}, {png: true}); return {cell: await cellOf('Screen walk study'), pops: await readAllPopovers('Screen walk study'), api: await subBrief(C.ids.scr)}; });
            await step(w, 'panel', () => readPanelReviewers(C.ids.scr, 'x17-scr-panel'));
            fact('mix.screenWalk', w);
            // the other readers: unassigned manager, Series editor, Funding coordinator (review stages)
            for (const who of ['mg', 'se', 'fc']) {
                const r = {};
                await as(`${C.tag}${who}`, P);
                await go(dash(P, `?currentViewId=${who === 'mg' ? 'active' : 'assigned-to-me'}`));
                const d = await snap(`x20-${who}`, {}, {png: who !== 'mg'});
                r.h1 = d.h1;
                r.rows = await readRows(titles);
                r.walk = await readAllPopovers('Walk study');
                r.scr = await readAllPopovers('Screen walk study');
                r.api = {walk: await subBrief(C.ids.walk), scr: await subBrief(C.ids.scr)};
                fact(`mix.${who}`, r);
            }
        });

        // OJS analogue of the incidental: round 1's reviewers on round 2's row (one review stage)
        if (on('mix') && isOJS) await sect('mix', async () => {
            if (!S.X) {
                const C = await mkCtx('x', (t) => [u(t, 'ed', ['editor'], 'Dana', 'Barnes'), u(t, 'au', ['author'], 'Ada', 'Author'),
                    u(t, 'r1', ['externalReviewer'], 'Rae', 'Reviewer'), u(t, 'r2', ['externalReviewer'], 'Ron', 'Reviewer'), u(t, 'r3', ['externalReviewer'], 'Ria', 'Reviewer')]);
                S.X = C; save();
                const t = C.tag;
                await mkSub(C, 'r2', {submitter: `${t}au`, title: 'Round two study', decisions: ['sendExternalReview'], participants: [{username: `${t}ed`, role: 'editor'}],
                    reviewRounds: [{reviewers: [{username: `${t}r1`, status: 'declined'}, {username: `${t}r2`, status: 'invited'}]}, {reviewers: [{username: `${t}r3`, status: 'invited'}]}]});
            }
            const C = S.X, P = C.path; S.cur = P;
            fact('mix.seed', {ctx: P, ids: C.ids, rounds: C.rounds});
            await as(`${C.tag}ed`, P);
            const o = {};
            await go(dash(P, '?currentViewId=assigned-to-me'));
            const d = await snap('x01-ed-assigned', {}, {png: true});
            o.h1 = d.h1;
            o.rows = await readRows(['Round two study']);
            o.pops = await readAllPopovers('Round two study');
            o.api = await subBrief(C.ids.r2);
            await step(o, 'panel', () => readPanelReviewers(C.ids.r2, 'x03-ed-panel-r2'));
            fact('mix.ojs', o);
        });

        // ============================================================ lines (9e, Rule 10)
        if (on('lines') && !isOPS) await sect('lines', async () => {
            if (!S.G) {
                const rv = (t, k, g) => u(t, k, ['externalReviewer'], g, 'Reviewer');
                const C = await mkCtx('g', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'se', ['sectionEditor'], 'Sela', 'Section'),
                    u(t, 'fc', ['funding'], 'Fern', 'Funding'), u(t, 'au', ['author'], 'Ada', 'Author'),
                    rv(t, 'r1', 'Rae'), rv(t, 'r2', 'Ron'), rv(t, 'r3', 'Ria'), rv(t, 'r4', 'Rob'), rv(t, 'r5', 'Rua'), rv(t, 'r6', 'Rik'), rv(t, 'r7', 'Rio'), rv(t, 'r8', 'Rex')]);
                S.G = C; save();
                const t = C.tag, au = `${t}au`;
                const team = [{username: `${t}se`, role: 'sectionEditor'}, {username: `${t}fc`, role: 'funding'}];
                const R = (k, status, x = {}) => ({username: `${t}${k}`, status, ...x});
                const one = (reviewers) => ({decisions: [extDecision], reviewRounds: [isOMP ? {stage: 'external', reviewers} : {reviewers}], participants: team});
                await mkSub(C, 'bare', {submitter: au, title: 'Bare study', ...one([])});
                await mkSub(C, 'pend', {submitter: au, title: 'Pending study', ...one([R('r1', 'invited'), R('r2', 'invited'), R('r3', 'declined')])});
                await mkSub(C, 'acc', {submitter: au, title: 'Accepted study', ...one([R('r4', 'accepted')])});
                await mkSub(C, 'done', {submitter: au, title: 'Completed study', ...one([R('r5', 'completed')])});
                await mkSub(C, 'conf', {submitter: au, title: 'Confirmed study', ...one([R('r6', 'completed', {confirmed: true})])});
                await mkSub(C, 'mixd', {submitter: au, title: 'Mixed study', ...one([R('r6', 'completed', {confirmed: true}), R('r8', 'invited')])});
                await mkSub(C, 'donly', {submitter: au, title: 'Declinedonly study', ...one([R('r7', 'declined')])});
                await mkSub(C, 'canc', {submitter: au, title: 'Cancel study', ...one([R('r8', 'accepted'), R('r2', 'completed')])});
            }
            const C = S.G, P = C.path; S.cur = P;
            fact('lines.seed', {ctx: P, ids: C.ids});
            const titles = ['Bare study', 'Pending study', 'Accepted study', 'Completed study', 'Confirmed study', 'Mixed study', 'Declinedonly study', 'Cancel study'];
            const o = {};
            if (WHO.includes('mg')) {
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            await snap('g01-mg-active', {}, {png: true});
            o.rows = await readRows(titles);
            o.pops = {};
            for (const ti of titles.slice(1)) o.pops[ti] = await readAllPopovers(ti);
            await step(o, 'assignReviewers', async () => {
                await row('Bare study').getByRole('button', {name: 'Assign Reviewers', exact: true}).click();
                await page.locator('.listPanel--selectReviewer').first().waitFor({timeout: 30_000}).catch(() => {});
                await idle(page).catch(() => {}); await sleep(1500);
                const r = {names: await topDialogName(), text: await topDialogText()};
                await snap('g02-add-reviewer-window', {}, {png: true});
                await closeTopDialog();
                return r;
            });
            // cancel one accepted reviewer on screen: the cancelled indicator; then every button of every state
            await step(o, 'cancel', async () => {
                const k = await idxOf('Cancel study', /Ongoing/);
                await openPopover('Cancel study', k);
                await popPanel('Cancel study').first().getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
                const win = page.getByRole('dialog').filter({has: page.locator('form#cancelReviewForm')});
                await win.locator('form#cancelReviewForm').waitFor({timeout: 20_000});
                await idle(page).catch(() => {}); await sleep(2500);
                const title = await topDialogText();
                const t0 = mark();
                await win.locator('form#cancelReviewForm').getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
                await win.locator('form#cancelReviewForm').waitFor({state: 'hidden', timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {}); await sleep(2500);
                await closePopover('Cancel study');
                await snap('g03-cancelled', {}, {png: true});
                return {window: title, net: net(t0).slice(0, 6), cell: await cellOf('Cancel study'), pops: await readAllPopovers('Cancel study')};
            });
            const btns = {};
            await step(btns, 'awaiting', () => pressAllButtons('Pending study', /Awaiting Response/, 'g04-awaiting'));
            await step(btns, 'declined', () => pressAllButtons('Pending study', /declined/i, 'g05-declined'));
            await step(btns, 'accepted', () => pressAllButtons('Accepted study', /Ongoing/, 'g06-accepted'));
            await step(btns, 'completed', () => pressAllButtons('Completed study', /completed/i, 'g07-completed'));
            await step(btns, 'completedAfter', async () => { const k = await idxOf('Completed study', /completed/i); const p = await openPopover('Completed study', k); await closePopover('Completed study'); return p; });
            await step(btns, 'confirmed', () => pressAllButtons('Confirmed study', /confirmed/i, 'g08-confirmed'));
            await step(btns, 'cancelled', () => pressAllButtons('Cancel study', /cancelled/i, 'g09-cancelled'));
            o.buttons = btns;
            // overdue: "Edit Due Date" to yesterday (request) and to yesterday (review); one request due tomorrow
            const editDates = async (ti, re, dates, key) => {
                const k = await idxOf(ti, re);
                if (k < 0) return 'no indicator';
                await openPopover(ti, k);
                await popPanel(ti).first().getByRole('button', {name: 'Edit Due Date', exact: true}).click();
                const w = page.getByRole('dialog').filter({has: page.locator('form#editReviewForm')});
                await w.locator('form#editReviewForm').waitFor({timeout: 20_000});
                await idle(page).catch(() => {}); await sleep(800);
                for (const [f, dt] of dates) await pickDate(w, f, dt);
                const t0 = mark();
                await w.getByRole('button', {name: 'OK', exact: true}).click();
                await w.locator('form#editReviewForm').waitFor({state: 'hidden', timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {}); await sleep(2500);
                await closePopover(ti);
                await snap(`g10-${key}`);
                return {net: net(t0).slice(0, 6), after: await indicators(ti)};
            };
            o.due = {};
            await step(o.due, 'tomorrow', () => editDates('Pending study', /Awaiting Response/, [['responseDueDate', daysFromNow(1)]], 'due-tomorrow'));
            await step(o.due, 'respYesterday', async () => {
                // the second awaiting indicator (the first now reads 1)
                const inds = await indicators('Pending study');
                const k = inds.findIndex((x) => /Awaiting Response/.test(x.name) && x.ring !== '1');
                if (k < 0) return {inds};
                return editDates('Pending study', new RegExp(`^${esc(inds[k].name)}$`), [['responseDueDate', daysFromNow(-1)]], 'due-resp-overdue');
            });
            await step(o.due, 'reviewYesterday', () => editDates('Accepted study', /Ongoing/, [['responseDueDate', daysFromNow(-3)], ['reviewDueDate', daysFromNow(-1)]], 'due-review-overdue'));
            await go(dash(P, '?currentViewId=active'));
            await snap('g11-after-due', {}, {png: true});
            o.afterDue = {pend: await readAllPopovers('Pending study'), acc: await readAllPopovers('Accepted study')};
            await step(o, 'overdueButtons', async () => ({req: await pressAllButtons('Pending study', /overdue/i, 'g12-req-overdue'), rev: await pressAllButtons('Accepted study', /overdue/i, 'g13-rev-overdue')}));
            o.rowsEnd = await readRows(titles);
            o.api = await allBriefs(C.ids);
            // the workflow Reviewers panel's own menu for the same reviewer (the windows the popover claims to share)
            await step(o, 'panelMenu', async () => {
                const p = await readPanelReviewers(C.ids.pend, 'g14-panel-pend');
                const tbl = page.getByRole('table', {name: 'Reviewers', exact: true}).first();
                const r = tbl.locator('tbody tr').filter({hasText: 'Ria Reviewer'}).first();
                await r.getByRole('button', {name: /More Actions/}).first().click();
                await sleep(600);
                const items = await page.locator('[data-reka-menu-content][role="menu"] [role="menuitem"]').allInnerTexts().then((a) => a.map((x) => flat(x, 60))).catch(() => []);
                await snap('g15-panel-menu-declined');
                const menu = page.locator('[data-reka-menu-content][role="menu"]');
                if (await menu.count()) await menu.first().press('Escape').catch(() => {});
                await sleep(400);
                await closeWorkflow();
                return {panel: p, declinedMenu: items};
            });
            fact('lines.mg', o);
            }
            // assigned Section editor, Funding coordinator (review stage)
            for (const who of ['se', 'fc'].filter((x) => WHO.includes(x))) {
                const r = {};
                await as(`${C.tag}${who}`, P);
                await go(dash(P, '?currentViewId=assigned-to-me'));
                const d = await snap(`g20-${who}-assigned`, {}, {png: true});
                r.h1 = d.h1;
                r.rows = await readRows(titles);
                r.pops = {};
                for (const ti of ['Pending study', 'Accepted study', 'Completed study', 'Confirmed study', 'Cancel study']) r.pops[ti] = await readAllPopovers(ti);
                r.buttons = {};
                {
                    await step(r.buttons, 'reqOverdue', () => pressAllButtons('Pending study', /overdue/i, `g21-${who}-req-overdue`));
                    await step(r.buttons, 'declined', () => pressAllButtons('Pending study', /declined/i, `g22-${who}-declined`));
                    await step(r.buttons, 'revOverdue', () => pressAllButtons('Accepted study', /overdue/i, `g23-${who}-rev-overdue`));
                    await step(r.buttons, 'completed', () => pressAllButtons('Completed study', /completed/i, `g24-${who}-completed`));
                    await step(r.buttons, 'confirmed', () => pressAllButtons('Confirmed study', /confirmed/i, `g25-${who}-confirmed`));
                    await step(r.buttons, 'cancelled', () => pressAllButtons('Cancel study', /cancelled/i, `g26-${who}-cancelled`));
                }
                r.api = {pend: await subBrief(C.ids.pend), canc: await subBrief(C.ids.canc)};
                fact(`lines.${who}`, r);
            }
        });

        // ============================================================ resend (Rule 10 table row 1, "or resent")
        if (on('resend') && !isOPS && S.G) await sect('resend', async () => {
            const C = S.G, P = C.path;
            const o = {};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            o.before = {cell: await cellOf('Declinedonly study'), pops: await readAllPopovers('Declinedonly study')};
            const k = await idxOf('Declinedonly study', /declined/i);
            await openPopover('Declinedonly study', k);
            await popPanel('Declinedonly study').first().getByRole('button', {name: 'Resend Review Request', exact: true}).click();
            const form = page.locator('form#resendRequestReviewerForm');
            await form.waitFor({timeout: 30_000});
            await page.waitForFunction(() => {
                const ta = document.querySelector('form#resendRequestReviewerForm textarea[name="personalMessage"]');
                const mce = window.tinyMCE || window.tinymce;
                return !!(ta && mce && mce.get(ta.id) && mce.get(ta.id).initialized);
            }, undefined, {timeout: 30_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(1500);
            o.window = await topDialogText();
            await snap('r01-resend-window', {}, {png: true});
            const t0 = mark();
            await form.getByRole('button', {name: 'Resend Review Request', exact: true}).click();
            await form.waitFor({state: 'hidden', timeout: 30_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(2500);
            await closePopover('Declinedonly study');
            o.net = net(t0).slice(0, 6);
            const d = await snap('r02-resent-on-page', {}, {png: true});
            o.notices = d.notices;
            o.onPage = {cell: await cellOf('Declinedonly study'), pops: await readAllPopovers('Declinedonly study')};
            await go(dash(P, '?currentViewId=active'));
            await snap('r03-resent-reload');
            o.afterReload = {cell: await cellOf('Declinedonly study'), pops: await readAllPopovers('Declinedonly study'), api: await subBrief(C.ids.donly)};
            fact('resend', o);
        });

        // ============================================================ badge (Rule 10: the attention color is the "Reviews overdue" badge's)
        if (on('badge') && !isOPS && S.G) await sect('badge', async () => {
            const C = S.G, P = C.path;
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            await snap('b01-badge');
            const o = await page.evaluate(() => {
                const col = (e, prop) => (e ? getComputedStyle(e)[prop] : null);
                const link = [...document.querySelectorAll('#app-nav a')].find((a) => /Reviews overdue/.test(a.innerText));
                const badge = link ? [...link.querySelectorAll('span')].find((x) => /^\s*\d+\s*$/.test(x.innerText || '')) : null;
                const other = [...document.querySelectorAll('#app-nav a')].find((a) => /Active submissions/.test(a.innerText));
                const ob = other ? [...other.querySelectorAll('span')].find((x) => /^\s*\d+\s*$/.test(x.innerText || '')) : null;
                const ring = document.querySelector('#app-main .stroke-attention');
                const disc = document.querySelector('#app-main .fill-attention');
                return {badge: badge ? {n: badge.innerText.trim(), bg: col(badge, 'backgroundColor'), cls: badge.className} : null, activeBadge: ob ? {bg: col(ob, 'backgroundColor')} : null,
                    ring: ring ? {stroke: col(ring, 'stroke'), tag: ring.tagName} : null, disc: disc ? {fill: col(disc, 'fill'), tag: disc.tagName} : null};
            });
            fact('badge', o);
        });

        // ============================================================ quick (Rule 10 table, "View unread recommendation" closed at once)
        if (on('quick') && !isOPS && S.G) await sect('quick', async () => {
            const C = S.G, P = C.path, ti = 'Cancel study';
            const o = {};
            await as(`${C.tag}mg`, P);
            await go(dash(P, '?currentViewId=active'));
            const k = await idxOf(ti, /completed/i);
            o.before = await openPopover(ti, k);
            const t0 = mark();
            await popPanel(ti).first().getByRole('button', {name: 'View unread recommendation', exact: true}).click();
            const modal = page.getByRole('dialog', {name: /^Review Details:/});
            await modal.waitFor({timeout: 20_000});
            // closed the moment it shows, before its content (and its mark as read) has loaded
            await modal.getByRole('button', {name: 'Close', exact: true}).first().click();
            await modal.waitFor({state: 'hidden', timeout: 20_000}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(1500);
            await closePopover(ti);
            o.net = net(t0).slice(0, 8);
            await snap('q01-quick-closed');
            const k2 = await idxOf(ti, /completed/i);
            o.onPage = await openPopover(ti, k2); await closePopover(ti);
            await go(dash(P, '?currentViewId=active'));
            const k3 = await idxOf(ti, /completed/i);
            o.afterReload = await openPopover(ti, k3); await closePopover(ti);
            fact('quick', o);
        });

        // ============================================================ tz (A21's browser time zone axis)
        if (on('tz') && !isOPS && S.G) await sect('tz', async () => {
            const C = S.G, P = C.path;
            const o = {nodeNow: new Date().toISOString()};
            await as(`${C.tag}mg`, P);
            const cdp = await page.context().newCDPSession(page);
            for (const tz of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
                await cdp.send('Emulation.setTimezoneOverride', {timezoneId: tz});
                await go(dash(P, '?currentViewId=active'));
                const browserNow = await page.evaluate(() => ({iso: new Date().toISOString(), local: new Date().toString(), offset: new Date().getTimezoneOffset()}));
                await snap(`t01-${tz.replace(/\W+/g, '-')}`);
                o[tz] = {browserNow, pend: await readAllPopovers('Pending study'), acc: await indicators('Accepted study')};
            }
            await cdp.send('Emulation.setTimezoneOverride', {timezoneId: ''}).catch(() => {});
            fact('tz', o);
        });

        // ============================================================ revs (Request Revisions on screen, the author's upload)
        if (on('revs') && !isOPS) await sect('revs', async () => {
            const L = require('../../U26/K13b/lib');
            const RP = require(appPages('ojs', 'ReviewStagePages.js'));
            L.startPart(`i1218-revs-${RUN}`);
            if (!S.V) {
                const C = await mkCtx('v', (t) => [u(t, 'ed', ['editor'], 'Edda', 'Editorly'), u(t, 'au', ['author'], 'Avery', 'Authorly'), u(t, 'rv', ['externalReviewer'], 'Rhea', 'Revone')]);
                S.V = C; save();
                for (const k of ['rq', 'rs']) {
                    await mkSub(C, k, {submitter: `${C.tag}au`, title: k === 'rq' ? 'Request study' : 'Resubmit study', decisions: [extDecision], participants: [{username: `${C.tag}ed`, role: 'editor'}],
                        reviewRounds: [isOMP ? {stage: 'external', reviewers: [{username: `${C.tag}rv`, status: 'completed'}]} : {reviewers: [{username: `${C.tag}rv`, status: 'completed'}]}]});
                }
            }
            const C = S.V, P = C.path; S.cur = P;
            fact('revs.seed', {ctx: P, ids: C.ids});
            const o = {};
            const a = {page, ctx: P, app};
            await as(`${C.tag}ed`, P);
            for (const [k, newRound] of [['rq', false], ['rs', true]]) {
                await step(o, `${k}.decision`, async () => {
                    await L.openEditorial(a, C.ids[k], `${k}-ed-before`);
                    const c = await L.openChoice(a, `${k}-choice`);
                    await c.modal.getByRole('radio', {name: newRound ? /will be subject/ : /will not be subject/}).check();
                    await c.modal.getByRole('button', {name: 'Next', exact: true}).click();
                    const steps = await L.finishDecision(RP, a, `${k}-decision`);
                    return {radios: c.radios, steps};
                });
            }
            await go(dash(P, '?currentViewId=active'));
            await snap('v01-ed-after-requests', {}, {png: true});
            o.afterRequest = await readRows(['Request study', 'Resubmit study']);
            o.afterRequestApi = {rq: await subBrief(C.ids.rq), rs: await subBrief(C.ids.rs)};
            await as(`${C.tag}au`, P);
            for (const k of ['rq', 'rs']) {
                await step(o, `${k}.upload`, async () => {
                    await L.openAuthor(a, C.ids[k], `${k}-au-before`);
                    await page.getByRole('button', {name: 'Upload revisions', exact: true}).first().click();
                    await RP.uploadViaWizard(page, {genre: GENRE, file: L.txtNamed(`${C.tag}${k}-rev.txt`)});
                    const info = await L.reread(a, `${k}-au-after`);
                    return L.statusText(info);
                });
            }
            await as(`${C.tag}ed`, P);
            await go(dash(P, '?currentViewId=active'));
            await snap('v02-ed-after-uploads', {}, {png: true});
            o.afterUpload = await readRows(['Request study', 'Resubmit study']);
            o.afterUploadPops = {rq: await readAllPopovers('Request study'), rs: await readAllPopovers('Resubmit study')};
            o.afterUploadApi = {rq: await subBrief(C.ids.rq), rs: await subBrief(C.ids.rs)};
            await go(dash(P, '?currentViewId=active'));
            o.afterReload = await readRows(['Request study', 'Resubmit study']);
            fact('revs', o);
        });

        // ============================================================ minimum
        if (on('minimum') && !isOPS) await sect('minimum', async () => {
            for (const [key, min] of [['M1', 1], ['M2', 2]]) {
                if (!S[key]) {
                    const C = await mkCtx(key.toLowerCase(), (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'au', ['author'], 'Ada', 'Author'),
                        u(t, 'r1', ['externalReviewer'], 'Rex', 'Reviewer'), u(t, 'r2', ['externalReviewer'], 'Rua', 'Reviewer')], {review: {numReviewsPerSubmission: min}});
                    S[key] = C; save();
                    const R = (k, status, x = {}) => ({username: `${C.tag}${k}`, status, ...x});
                    const one = (reviewers) => ({decisions: [extDecision], reviewRounds: [isOMP ? {stage: 'external', reviewers} : {reviewers}]});
                    await mkSub(C, 'one', {submitter: `${C.tag}au`, title: 'Min one study', ...one([R('r1', 'completed', {confirmed: true})])});
                    if (min === 1) await mkSub(C, 'two', {submitter: `${C.tag}au`, title: 'Min mixed study', ...one([R('r1', 'completed', {confirmed: true}), R('r2', 'invited')])});
                }
                const C = S[key], P = C.path; S.cur = P;
                await as(`${C.tag}mg`, P);
                await go(dash(P, '?currentViewId=active'));
                await snap(`n01-${key}`, {}, {png: true});
                fact(`minimum.${key}`, {ctx: P, min, ids: C.ids, rows: await readRows(['Min one study', 'Min mixed study'])});
            }
        });

        // ============================================================ ops (read-only control)
        if (on('ops') && isOPS) await sect('ops', async () => {
            if (!S.O) {
                const C = await mkCtx('o', (t) => [u(t, 'mg', ['manager'], 'Mara', 'Manager'), u(t, 'se', ['sectionEditor'], 'Mo', 'Derator'), u(t, 'au', ['author'], 'Ada', 'Author')]);
                S.O = C; save();
                await mkSub(C, 'p', {submitter: `${C.tag}au`, title: 'Preprint study', participants: [{username: `${C.tag}se`, role: 'sectionEditor'}]});
            }
            const C = S.O, P = C.path;
            const o = {};
            for (const who of ['mg', 'se']) {
                await as(`${C.tag}${who}`, P);
                await go(dash(P, `?currentViewId=${who === 'mg' ? 'active' : 'assigned-to-me'}`));
                const d = await snap(`o01-${who}`, {}, {png: true});
                o[who] = {h1: d.h1, nav: (d.nav || []).filter((n) => /dashboard\/editorial/.test(n.href)).map((n) => n.text), rows: await readRows(['Preprint study']), api: await subBrief(C.ids.p)};
            }
            fact('ops', o);
        });
    } finally {
        await close();
    }
});
