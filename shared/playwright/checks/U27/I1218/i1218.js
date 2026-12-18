// U27 claim check, incidentals chunk I1218 (housekeeping 2026-12-18): the incidentals row U27 2026-12-14
// (sighted by U28's I1 check, shared/playwright/checks/U28/I1/i1.js phase H9): "the editor's 'Reviewer
// Files' in 'Review Details' lists the four files an accepted reviewer uploaded before the review is
// submitted, not 'No Items'". Spec lines (docs/specs/U27-reviewer-assignment-and-management.md): Rule 14c
// (the window on a request with no review, the "Save for Later" paragraph), Rule 14a's read-only
// "Reviewer Files", Rule 14b's "Upload" bullet, and the register entry 14c cites (A42).
// OJS and OMP drive; OPS (no review stage) is a read-only control that no "Reviewers" panel exists.
//
// One scratch context per app and run (tag u27i1218…), a competing-interests policy and one active review
// form "I1218 Form" (one optional textarea question). Accounts: ed (editor: Journal/Press editor, manager
// level), se (sectionEditor, sub-editor level, a participant), fc (funding, assistant level, a participant),
// au (author), reviewers (externalReviewer):
//   rA accepted            the files axis: 0 files, then 4 uploaded on step 3, then one deleted + "Save for Later"
//   rU invited             "Request Sent", a star pressed
//   rM invited             dates set to today in "Edit" (Overdue), "Send Reminder" sent: "Reviewer Reminded"
//   rD declined            "Request Declined"
//   rR declined            "Resend Review Request" on screen: "Request Resent" (A42)
//   rF accepted on the form
//   rS, rS2, rS3 completed  the "Modify Review" › "Upload" bullet, as ed, se and fc
// Phases, in order (PART=a,b narrows; the state is outFile('i1218-state.json'), so a later PART on the
// same PROBE_RUN reads the seed of an earlier one):
//   seed   the context, the submission, the requests
//   pre    ed: Review Details on rA (0 files), rU (+ star), rD, rF; rM reminded; rR re-sent; rows before/after
//   rev    rA: step 1 declares an interest, "Save and continue", step 3 uploads four files (no "Save for
//          Later"); the list after a reload; rA's and rU's "My Assignments as Reviewer" rows
//   files  ed, se, fc, admin: Review Details on rA (the sighting): "Reviewer Files", the dated line, the footer;
//          ed: the window after a page reload, a file name pressed
//   draft  rA: deletes the fourth file, types a comment, (OJS) picks a recommendation, "Save for Later"
//   dread  ed and se: Review Details on rA (the draft paragraph, three files)
//   upload ed on rS, se on rS2, fc on rS3: "Modify Review" › "Upload" (three steps), "Cancel", the view
//          window, after a reload; ed: the upload window left at step 1 with a file picked (sweep);
//          ed on rA (no review): the same upload, then rA's step 3 read (sweep)
//   cancel opt-in (PART=cancel, after a full run on the same PROBE_RUN): ed cancels rF, the row's menu read
//   ops    OPS control only
// In files, ed and fc also press a file row's "More Actions" › "More Information" in the view window (the window it
// opens read and closed); in upload, the step-1-left file is read in the view window on the same page, reopened
// and after a reload.
// Run per app under the slot's lock, twice (r1, r2), each seeding afresh:
//   PROBE_RUN=r1 PROBE_FEATURE=U27 PROBE_AGENT=cci1218f PROBE_NOTES_FEATURE=U27 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U27/I1218/i1218.js
//   … omp and ops likewise; PROBE_RUN=r2 the second run. No other script or input file is needed.
//   PART=cancel PROBE_RUN=r2 … (same line) after the full run, for the cancelled row's menu.
// Outputs: .reports/U27/cci1218f/ (facts outFile('i1218-facts.json'), snapshots i1218-NNN-…, run records).
// No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, idle, tag, outFile} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const ALL = ['seed', 'pre', 'rev', 'files', 'draft', 'dread', 'upload'];   // opt-in: cancel
const PARTS = process.env.PART ? process.env.PART.split(',') : ALL;
const on = (p) => PARTS.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const T = 30000;
const NAMES = {
    ed: ['Edda', 'Chief'], se: ['Seb', 'Subeditor'], fc: ['Fran', 'Funder'], au: ['Ada', 'Author'],
    rA: ['Rita', 'Uploader'], rU: ['Una', 'Unanswered'], rM: ['Mona', 'Reminded'], rD: ['Dee', 'Declined'],
    rR: ['Remy', 'Resent'], rF: ['Faye', 'Formuser'], rS: ['Sara', 'Submitted'], rS2: ['Stan', 'Subupload'], rS3: ['Suki', 'Assistup'],
};
const full = (k) => NAMES[k].join(' ');
const POLICY = 'I1218 competing interests policy: disclose any relationship with the authors.';
const CI_REV = 'I1218 reviewer interest: I co-authored with the first author.';
const DRAFT = 'I1218 draft comment saved for later.';
const FORM = 'I1218 Form';
const FILES = ['i1218-one.txt', 'i1218-two.txt', 'i1218-three.txt', 'i1218-four.txt'];
const DATED = /(Request Sent|Reviewer Reminded|Request Accepted|Request Declined|Review Submitted|Review Completed|Reviewer Thanked):\s*[^\n]*?[AP]M/g;

forEachApp(async (app) => {
    const A = app.name;
    const isOMP = A === 'omp';
    const facts = fs.existsSync(outFile('i1218-facts.json')) && !on('seed') ? JSON.parse(fs.readFileSync(outFile('i1218-facts.json'), 'utf8')) : {app: A, run: RUN};
    const T0 = Date.now();
    const log = (...a) => console.log(`[i1218 ${RUN} ${A} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
    const fact = (k, v) => { facts[k] = v; fs.writeFileSync(outFile('i1218-facts.json'), JSON.stringify(facts, null, 2)); log(`[${k}]`, JSON.stringify(v).slice(0, 1600)); };
    async function sect(name, fn) {
        try { await fn(); } catch (e) { log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 5).join(' | ')); fact(`${name} FAILED`, flat(String(e.message || e), 800)); }
    }

    // ------------------------------------------------------------ OPS control
    if (A === 'ops') {
        const t = tag('u27i1218o');
        const ctx = await app.api.createContext({tag: t, context: {name: `I1218 O ${t}`}, users: [
            {username: `${t}mg`, roles: ['manager'], givenName: 'Olly', familyName: 'Manager'},
            {username: `${t}au`, roles: ['author'], givenName: 'Oona', familyName: 'Author'}]});
        const sub = await app.api.createSubmission({tag: `${t}a`, context: ctx.path, submitter: `${t}au`, submitted: true, title: `I1218 O ${t}`});
        const {page, close} = await launch(app);
        try {
            await signIn(page, `${t}mg`, {contextPath: ctx.path});
            await page.goto(`/index.php/${ctx.path}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}`); await idle(page); await sleep(1500); await idle(page);
            const s = await screen(page); record('i1218-ops-workflow', s); await shot(page, 'i1218-ops-workflow');
            fact('ops control', {reviewersTable: await page.getByRole('table', {name: 'Reviewers', exact: true}).count(),
                addReviewer: await page.getByRole('button', {name: 'Add Reviewer'}).count(), reviewDetails: await page.getByText('Review Details').count(),
                reviewerFiles: await page.getByText('Reviewer Files').count(), dialog: flat(s.text.dialog, 600)});
        } finally { await close(); }
        return;
    }

    // ------------------------------------------------------------ seed
    const sf = outFile('i1218-state.json');
    let st = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    if (on('seed')) {
        const t = tag('u27i1218');
        st = {t, u: Object.fromEntries(Object.keys(NAMES).map((k) => [k, `${t}${k.toLowerCase()}`]))};
        const u = st.u;
        const person = (k, roles) => ({username: u[k], roles, givenName: NAMES[k][0], familyName: NAMES[k][1]});
        const revs = ['rA', 'rU', 'rM', 'rD', 'rR', 'rF', 'rS', 'rS2', 'rS3'];
        const ctx = await app.api.createContext({
            tag: t, context: {name: `I1218 ${t}`, contactName: 'I1218 Contact', contactEmail: `${t}contact@mail.test`},
            users: [person('ed', ['editor']), person('se', ['sectionEditor']), person('fc', ['funding']), person('au', ['author']), ...revs.map((k) => person(k, ['externalReviewer']))],
            review: {competingInterests: {en: POLICY}},
            reviewForms: [{title: {en: FORM}, elements: [{question: {en: 'I1218 optional question'}, type: 'textarea'}]}],
        });
        st.ctx = ctx.path;
        const R = (k, status, more = {}) => ({username: u[k], status, ...more});
        const title = `I1218 ${t}`;
        const r = await app.api.createSubmission({
            tag: `${t}a`, context: st.ctx, submitter: u.au, submitted: true, title, decisions: ['sendExternalReview'],
            reviewRounds: [{files: [{file: 'article.pdf'}], reviewers: [R('rA', 'accepted'), R('rU', 'invited'), R('rM', 'invited'), R('rD', 'declined'), R('rR', 'declined'),
                R('rF', 'accepted', {reviewForm: FORM}), R('rS', 'completed', {comments: 'I1218 rS seeded comments.'}),
                R('rS2', 'completed', {comments: 'I1218 rS2 seeded comments.'}), R('rS3', 'completed', {comments: 'I1218 rS3 seeded comments.'})]}],
            participants: [{username: u.se, role: 'sectionEditor'}, {username: u.fc, role: 'funding'}],
        });
        st.sub = {id: r.submissionId, rounds: r.reviewRounds, ra: r.reviewAssignments, title};
        st.seededAt = new Date().toISOString();
        fs.writeFileSync(sf, JSON.stringify(st, null, 2));
        fact('seed', {ctx: st.ctx, sub: st.sub});
    }
    if (!st.t) { log('no state; run PART=seed first'); return; }
    const u = st.u;
    const S = st.sub;

    const {page, close} = await launch(app);
    const dialogsSeen = [];
    page.on('dialog', async (d) => { dialogsSeen.push({type: d.type(), message: flat(d.message(), 300), at: new Date().toISOString()}); log('[browser dialog]', d.type(), flat(d.message(), 160)); await d.accept().catch(() => {}); });
    const fileNet = [];
    page.on('response', (r) => {
        const url = r.url();
        if (/\/files(\/|\?|$)|file-upload-wizard|upload-file|download-file|delete-file|reviewerreviewattachments/i.test(url) && !/\.(js|css|png|svg|woff2?)(\?|$)/.test(url)) {
            fileNet.push({at: Date.now(), m: r.request().method(), override: r.request().headers()['x-http-method-override'] || null, url: url.replace(/^https?:\/\/[^/]+/, '').slice(0, 220), status: r.status()});
        }
    });
    const netSince = (t0) => fileNet.filter((x) => x.at >= t0).map(({at, ...x}) => x);
    let snapN = 0;
    async function snap(label) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200), text: {}}; }
        const name = `i1218-${String(++snapN).padStart(3, '0')}-${label}`;
        record(name, s);
        await shot(page, name).catch(() => {});
        return {name, s};
    }
    const as = async (who) => { if (who === 'admin') await signIn(page, 'admin'); else await signIn(page, u[who], {contextPath: st.ctx}); await idle(page); };
    const wfUrl = () => `/index.php/${st.ctx}/dashboard/editorial?workflowSubmissionId=${S.id}${S.rounds && S.rounds[0] ? `&workflowMenuKey=workflow_${S.rounds[0].stageId}_${S.rounds[0].id}` : ''}`;
    const table = () => page.getByRole('table', {name: 'Reviewers', exact: true});
    const row = (k) => table().getByRole('row').filter({hasText: full(k)}).first();
    async function openWf(rowOf) {
        await page.goto(wfUrl()); await idle(page);
        await table().waitFor({timeout: T}).catch(() => log('no Reviewers table'));
        if (rowOf) await row(rowOf).waitFor({timeout: T}).catch(() => log('no row', rowOf));
        await idle(page);
    }
    async function rowRead(k) {
        const r = row(k);
        if (!(await r.count())) return {absent: true};
        return r.evaluate((el) => {
            const cell = el.querySelector('td');
            const title = cell && cell.querySelector('span.text-base-bold');
            return {status: title ? title.innerText.trim() : null, statusCell: cell ? cell.innerText.replace(/\s+/g, ' ').trim() : null,
                buttons: [...el.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()).filter(Boolean)};
        });
    }
    async function menu(k) {
        await row(k).getByRole('button', {name: /More Actions/}).first().click();
        await page.getByRole('menuitem').first().waitFor({timeout: 10000}).catch(() => {});
        return (await page.getByRole('menuitem').allInnerTexts()).map((x) => x.trim());
    }
    async function menuAction(k, entry) {
        const items = await menu(k);
        if (!items.includes(entry)) { await page.locator('[data-reka-menu-content][role="menu"]').press('Escape').catch(() => {}); return {items, absent: true}; }
        await page.getByRole('menuitem', {name: entry, exact: true}).click();
        await idle(page);
        return {items};
    }
    const legacy = (formId) => page.getByRole('dialog').filter({has: page.locator(`form#${formId}`)}).last();
    async function mceReady(sel) {
        await page.waitForFunction((s) => { const ta = [...document.querySelectorAll(`${s} textarea`)].pop(); const m = window.tinyMCE || window.tinymce; return !ta || !!(m && m.get(ta.id) && m.get(ta.id).initialized); }, sel, {timeout: 20000}).catch(() => {});
    }
    const notices = async () => (await page.locator('.app__notifications .pkpNotification').allInnerTexts().catch(() => [])).map((x) => flat(x, 300));

    // ---- the Review Details / Modify Review windows
    const rd = () => page.getByRole('dialog', {name: /^Review Details:/}).last();
    const mr = () => page.getByRole('dialog', {name: 'Modify Review'}).last();
    async function settleRD() {
        await rd().waitFor({timeout: T});
        await page.waitForFunction(() => {
            const dd = [...document.querySelectorAll('[role=dialog]')].filter((x) => /Review Details:/.test(x.getAttribute('aria-label') || x.innerText)).pop();
            if (!dd) return false;
            const b = [...dd.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Modify Review');
            return b && !b.disabled && !/Loading/.test(dd.innerText);
        }, null, {timeout: T}).catch(() => log('RD not settled'));
        await idle(page); await sleep(800); await idle(page);
    }
    // the "Reviewer Files" group of a window: its text, the file names, its controls
    async function filesBlock(d) {
        const grp = d.getByRole('group', {name: 'Reviewer Files'});
        const n = await grp.count();
        const scope = n ? grp.first() : null;
        const text = scope ? await scope.innerText().catch(() => null)
            : await d.evaluate((el) => { const t = el.innerText; const i = t.indexOf('Reviewer Files'); return i >= 0 ? t.slice(i, i + 500) : null; });
        const controls = scope ? await scope.locator('button, a').evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => ({tag: e.tagName, t: (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), href: e.getAttribute('href')}))) : null;
        return {groupFound: n, text: flat(text, 600), files: (text || '').match(/i1218-[\w-]+\.txt/g) || [], noItems: /No Items/.test(text || ''), controls};
    }
    // a file row's "More Actions" in a window's "Reviewer Files": its entries; the ones that change nothing pressed
    async function fileMenu(d, label) {
        const grp = d.getByRole('group', {name: 'Reviewer Files'}).first();
        const b = grp.getByRole('button', {name: /More Actions/}).first();
        if (!(await b.count())) return {button: 0};
        await b.click();
        await page.getByRole('menuitem').first().waitFor({timeout: 10000}).catch(() => {});
        const items = (await page.getByRole('menuitem').allInnerTexts()).map((x) => x.trim());
        const sn = await snap(label);
        const out = {items, snap: sn.name, pressed: {}};
        await page.locator('[data-reka-menu-content][role="menu"]').press('Escape').catch(() => {});
        await sleep(600);
        for (const it of items.filter((x) => !/Delete|Remove|Edit|Upload|Send|Change/i.test(x))) {
            await b.click(); await page.getByRole('menuitem', {name: it, exact: true}).waitFor({timeout: 10000}).catch(() => {});
            await page.getByRole('menuitem', {name: it, exact: true}).click();
            await idle(page); await sleep(1500); await idle(page);
            const s2 = await snap(`${label}-${it.replace(/\W+/g, '')}`);
            // the window the entry opened is the last dialog not named "Review Details: …" (the workflow and RD sit under it)
            const top = page.getByRole('dialog').last();
            const topName = await top.evaluate((e) => (e.querySelector('h1') || {}).innerText || e.getAttribute('aria-label')).catch(() => null);
            out.pressed[it] = {topName: flat(topName, 120), top: flat(await top.innerText().catch(() => null), 700), notices: s2.s.notices, snap: s2.name};
            if (topName && !/^Review Details:/.test(topName)) {
                const nt = top.getByRole('tab', {name: 'Notes', exact: true});
                if (await nt.count()) { await nt.click(); await idle(page); await sleep(1200); const s3 = await snap(`${label}-${it.replace(/\W+/g, '')}-notes`); out.pressed[it].notesTab = {text: flat(await top.getByRole('tabpanel').last().innerText().catch(() => null), 500), snap: s3.name}; }
                await top.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await top.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
                await sleep(1200); await idle(page);
            }
            out.pressed[it].rdStillOpen = await rd().isVisible().catch(() => false);
        }
        return out;
    }
    async function rdRead(label) {
        const d = rd();
        const sn = await snap(label);
        const txt = (sn.s.text && sn.s.text.dialog) || await d.innerText().catch(() => '');
        const buttons = await d.locator('button').evaluateAll((els) => els.filter((b) => b.getClientRects().length).map((b) => ({t: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), disabled: b.disabled})).filter((b) => b.t));
        const ci = await d.getByRole('group', {name: 'Competing Interests'}).first().innerText().catch(() => null);
        const rec = isOMP ? null : await d.getByRole('group', {name: 'Reviewer Recommendation'}).first().innerText().catch(() => null);
        const quality = await d.locator('input[name="quality"]').evaluateAll((els) => els.map((q) => ({v: q.value, checked: q.checked})));
        const comments = await d.evaluate((el) => { const t = el.innerText; const i = t.indexOf('Reviewer Comments'); const j = t.indexOf('Reviewer Files'); return i >= 0 ? t.slice(i, j > i ? j : i + 500) : null; });
        return {snap: sn.name, dated: txt.match(DATED) || [], lastModified: (txt.match(/Last modified by[^\n]*/) || [null])[0], files: await filesBlock(d),
            comments: flat(comments, 600), ci: flat(ci, 400), rec: flat(rec, 300), quality, buttons,
            beside: txt.match(/This review is incomplete[^\n]*|A recommendation is required[^\n]*|[^\n]*cannot be marked as complete[^\n]*/g),
            downloadMenu: buttons.some((b) => /Download Review Form/.test(b.t)), ratingRow: /Reviewer rating/.test(txt), notices: sn.s.notices, text: flat(txt, 2500)};
    }
    async function openRD(k, via = 'menu') {
        if (via === 'button') await row(k).getByRole('button', {name: 'Read Review', exact: true}).click();
        else { const a = await menuAction(k, 'Review Details'); if (a.absent) throw new Error(`no Review Details for ${k}: ${a.items}`); }
        await settleRD();
    }
    async function closeRD() { await rd().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {}); await rd().waitFor({state: 'hidden', timeout: 15000}).catch(() => {}); await sleep(1200); await idle(page); }
    async function openMR() {
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).click();
        const conf = page.locator('[data-cy="dialog"]').filter({hasText: 'Modify this review?'}).last();
        await conf.waitFor({timeout: T});
        const confText = flat(await conf.innerText(), 400);
        await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
        await mr().waitFor({timeout: T});
        await mr().getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T}).catch(() => {});
        await page.waitForFunction(() => { const m = window.tinymce || window.tinyMCE; const eds = m ? m.get() : []; return eds.filter((e) => e.getContainer() && e.getContainer().getClientRects().length).every((e) => e.initialized); }, null, {timeout: T}).catch(() => {});
        await idle(page); await sleep(800);
        return confText;
    }
    async function cancelMR() {
        await mr().getByRole('button', {name: 'Cancel', exact: true}).last().click();
        await sleep(1500);
        const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        if (await warn.isVisible().catch(() => false)) {
            const w = flat(await warn.innerText(), 300);
            await warn.getByRole('button', {name: 'Yes', exact: true}).click().catch(() => {}); await sleep(1200);
            return {warning: w, closed: !(await mr().isVisible().catch(() => false))};
        }
        return {warning: null, closed: !(await mr().isVisible().catch(() => false))};
    }
    async function pickDate(scope, prefix, n) {
        const date = new Date(); date.setDate(date.getDate() + n);
        await scope.locator(`input.datepicker[id^="${prefix}"]`).click();
        const picker = page.locator('#ui-datepicker-div');
        await picker.waitFor({timeout: T});
        await picker.locator('select.ui-datepicker-year').selectOption(String(date.getFullYear())).catch(() => {});
        await picker.locator('select.ui-datepicker-month').selectOption(String(date.getMonth())).catch(() => {});
        await picker.locator('td:not(.ui-datepicker-other-month) a').filter({hasText: new RegExp(`^${date.getDate()}$`)}).first().click();
        await picker.waitFor({state: 'hidden', timeout: 5000}).catch(() => {});
    }
    async function history(k, label) {
        await menuAction(k, 'History');
        const h = page.getByRole('dialog').filter({has: page.locator('.pkp_review_history')}).last();
        await h.waitFor({timeout: T}).catch(() => {});
        await idle(page);
        const lines = (await h.locator('.pkp_review_history > div').allInnerTexts().catch(() => [])).map((x) => flat(x, 120));
        const sn = await snap(label);
        await h.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
        await h.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
        await sleep(800);
        return {lines, snap: sn.name};
    }
    // the reviewer's own wizard
    const {ReviewWizardPage} = require(path.resolve(__dirname, '../../../pages/ReviewerPages.js'));
    const PRIV = isOMP ? 'For editor only' : 'For editor';
    async function toStep3(w, {stay = false} = {}) {
        if (!stay) { await w.goto(S.id); await idle(page); }
        const sc = page.getByRole('button', {name: 'Save and continue', exact: true});
        const c3 = page.getByRole('button', {name: 'Continue to Step #3'});
        await sc.or(c3).or(page.locator('#reviewStep3Form')).first().waitFor({timeout: T}).catch(() => {});
        if (await sc.isVisible().catch(() => false)) { if (await w.privacyBox.count()) await w.privacyBox.check().catch(() => {}); await sc.click(); await w.expectStep(2); }
        if (await c3.isVisible().catch(() => false)) await w.continueToStep3();
        await w.expectReviewerFilesSettled().catch(() => {});
        await idle(page);
    }
    const stepFiles = async (w) => ({rows: await w.reviewerFilesGrid.locator('tbody tr.gridRow').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
        empty: await w.noReviewerFiles.isVisible().catch(() => false)});
    async function reviewerList(k) {
        const listed = page.waitForResponse((r) => /\/_submissions\/reviewerAssignments\b/.test(r.url()) && r.request().method() === 'GET', {timeout: T}).catch(() => null);
        await page.goto(`/index.php/${st.ctx}/dashboard/reviewAssignments`);
        await listed; await idle(page); await sleep(800);
        const vr = page.locator('main table tbody tr').filter({hasText: S.title}).first();
        const sn = await snap(`list-${k}`);
        return {row: await vr.count() ? flat(await vr.innerText(), 300) : '(no row)', buttons: await vr.count() ? (await vr.locator('button, a').allInnerTexts()).map((x) => x.trim()).filter(Boolean) : [], snap: sn.name};
    }
    // "Modify Review" › "Upload": the three-step window, completed; then the edit window, its "Cancel", the view window
    async function editorUpload(k, fileName, label, via) {
        const out = {};
        await openWf(k);
        out.rowBefore = await rowRead(k);
        await openRD(k, via);
        out.viewBefore = (await rdRead(`${label}-view-before`)).files;
        out.viewUploadButtons = await rd().getByRole('button', {name: 'Upload', exact: true}).count();
        out.confirm = await openMR();
        out.editBefore = await filesBlock(mr());
        const ub = mr().getByRole('button', {name: 'Upload', exact: true});
        out.editUploadButtons = await ub.count();
        if (!out.editUploadButtons) { out.cancel = await cancelMR(); await closeRD(); return out; }
        const t0 = Date.now();
        await ub.first().click();
        const wz = page.getByRole('dialog').filter({has: page.getByRole('tab', {name: '1. Upload File'})}).last();
        await wz.waitFor({timeout: T}).catch(() => {});
        await idle(page);
        out.tabs = (await wz.getByRole('tab').allInnerTexts().catch(() => [])).map((x) => x.trim());
        out.step1Snap = (await snap(`${label}-upload-step1`)).name;
        await page.locator('input[type="file"]').last().setInputFiles({name: fileName, mimeType: 'text/plain', buffer: Buffer.from(`I1218 editor upload ${fileName}`)});
        await wz.getByRole('button', {name: /Change File/}).waitFor({timeout: T}).catch(() => {});
        out.genre = await wz.locator('select[id^="genreId"]').count();
        await wz.getByRole('button', {name: 'Continue', exact: true}).click();
        await wz.getByRole('tab', {name: '2. Review Details'}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(1000);
        out.step2Snap = (await snap(`${label}-upload-step2`)).name;
        await wz.getByRole('button', {name: 'Continue', exact: true}).click();
        await wz.getByRole('tab', {name: '3. Confirm'}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(800);
        out.step3Snap = (await snap(`${label}-upload-step3`)).name;
        await wz.getByRole('button', {name: 'Complete', exact: true}).click();
        await wz.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page); await sleep(1500);
        const se = await snap(`${label}-edit-after-upload`);
        out.editAfter = await filesBlock(mr());
        out.noticesAfterUpload = se.s.notices;
        out.net = netSince(t0);
        out.cancel = await cancelMR();
        await settleRD();
        out.viewAfter = (await rdRead(`${label}-view-after-cancel`)).files;
        await closeRD();
        await page.reload(); await idle(page); await row(k).waitFor({timeout: T}).catch(() => {});
        out.rowAfterReload = await rowRead(k);
        await openRD(k, via);
        out.viewAfterReload = (await rdRead(`${label}-view-after-reload`)).files;
        await closeRD();
        return out;
    }

    try {
        // ======================================================== pre: the states with no review, as ed
        if (on('pre')) await sect('pre', async () => {
            await as('ed');
            await openWf('rA');
            const rows0 = {}; for (const k of ['rA', 'rU', 'rM', 'rD', 'rR', 'rF', 'rS']) rows0[k] = await rowRead(k);
            const s0 = await snap('pre-ed-round');
            fact('pre rows', {rows: rows0, snap: s0.name});
            await loc(page, 'Reviewers row by name', row('rA'));
            for (const k of ['rA', 'rU', 'rD', 'rF']) {
                await sect(`pre ${k}`, async () => {
                    const before = await rowRead(k);
                    const items = await menu(k);
                    await page.getByRole('menuitem', {name: 'Review Details', exact: true}).click();
                    await settleRD();
                    const r = await rdRead(`pre-ed-rd-${k}`);
                    if (k === 'rA') { await loc(page, 'Review Details › "Reviewer Files" group', rd().getByRole('group', {name: 'Reviewer Files'})); }
                    let star = null;
                    if (k === 'rU') {
                        const t0 = Date.now();
                        await rd().locator('input[name="quality"][value="3"]').check({force: true}).catch(() => {});
                        await page.getByText('Reviewer rating saved').first().waitFor({timeout: 10000}).catch(() => {});
                        star = {toast: await page.getByText('Reviewer rating saved').count(), ms: Date.now() - t0};
                    }
                    await closeRD();
                    const after = await rowRead(k);
                    fact(`pre RD ${k}`, {menu: items, rowBefore: before, rowAfter: after, star, ...r});
                });
            }
            // rM: both dates today in "Edit" (Overdue), then "Send Reminder"
            await sect('pre rM reminder', async () => {
                await menuAction('rM', 'Edit');
                const m = legacy('editReviewForm');
                await m.locator('input[name="isReviewPubliclyVisible"]').waitFor({timeout: T}); await idle(page);
                await pickDate(m, 'responseDueDate', 0);
                await pickDate(m, 'reviewDueDate', 0);
                await m.getByRole('button', {name: 'OK', exact: true}).click();
                await m.locator('form#editReviewForm').waitFor({state: 'hidden', timeout: 20000}).catch(() => log('edit form still open'));
                await sleep(1200); await idle(page);
                await page.reload(); await idle(page); await row('rM').waitFor({timeout: T});
                const overdue = await rowRead('rM');
                let sent = null;
                const b = row('rM').getByRole('button', {name: 'Send Reminder', exact: true});
                if (await b.count()) {
                    await b.click();
                    const w = legacy('sendReminderForm');
                    await w.locator('form#sendReminderForm').waitFor({timeout: T}); await mceReady('#sendReminderForm'); await idle(page);
                    await w.locator('form#sendReminderForm').getByRole('button', {name: 'Send Reminder', exact: true}).click();
                    await w.locator('form#sendReminderForm').waitFor({state: 'hidden', timeout: 20000}).catch(() => {});
                    await sleep(1200); await idle(page);
                    sent = await notices();
                }
                await page.reload(); await idle(page); await row('rM').waitFor({timeout: T});
                await openRD('rM');
                const r = await rdRead('pre-ed-rd-rM-reminded');
                await closeRD();
                fact('pre RD rM', {overdue, sent, ...r, history: await history('rM', 'pre-ed-history-rM')});
            });
            // rR: "Resend Review Request" on a declined request
            await sect('pre rR resend', async () => {
                const before = await rowRead('rR');
                const h0 = await history('rR', 'pre-ed-history-rR-before');
                await menuAction('rR', 'Resend Review Request');
                const rm = legacy('resendRequestReviewerForm');
                await rm.locator('form#resendRequestReviewerForm').waitFor({timeout: T}); await mceReady('#resendRequestReviewerForm'); await idle(page);
                await rm.getByRole('button', {name: 'Resend Review Request', exact: true}).click();
                await rm.locator('form#resendRequestReviewerForm').waitFor({state: 'hidden', timeout: 20000}).catch(() => {});
                await sleep(1500); await idle(page);
                await page.reload(); await idle(page); await row('rR').waitFor({timeout: T});
                const after = await rowRead('rR');
                await openRD('rR');
                const r = await rdRead('pre-ed-rd-rR-resent');
                await closeRD();
                fact('pre RD rR', {before, historyBefore: h0, after, resentAt: new Date().toISOString(), ...r, history: await history('rR', 'pre-ed-history-rR-after')});
            });
        });

        // ======================================================== rev: rA uploads four files, no "Save for Later"
        if (on('rev')) await sect('rev', async () => {
            await as('rA');
            const w = new ReviewWizardPage(page, st.ctx, {privateBoxLabel: PRIV});
            await w.goto(S.id); await idle(page);
            await w.expectStep(1).catch(() => {});
            const s1 = await snap('rev-rA-step1');
            await w.hasCompetingInterestsRadio.check();
            await w.competingInterestsFrame.first().waitFor({state: 'visible', timeout: 15000}).catch(() => {});
            await w.typeInto(w.competingInterestsBody.first(), CI_REV);
            await toStep3(w, {stay: true});
            const s3 = await snap('rev-rA-step3-before');
            const before = await stepFiles(w);
            const ups = [];
            for (const f of FILES) { const t0 = Date.now(); await w.uploadReviewerFile(f); ups.push({f, net: netSince(t0).filter((x) => x.m !== 'GET')}); }
            const same = await stepFiles(w);
            await snap('rev-rA-step3-four');
            await page.reload(); await idle(page);
            await w.expectReviewerFilesSettled().catch(() => {});
            const reloaded = await stepFiles(w);
            await snap('rev-rA-step3-four-reload');
            fact('rev rA', {step1Snap: s1.name, step3Snap: s3.name, before, uploads: ups, samePage: same, afterReload: reloaded,
                tab: await page.locator('[role=tab][aria-selected=true]').first().innerText().catch(() => null)});
            fact('rev rA list', await reviewerList('rA'));
            await as('rU');
            fact('rev rU list', await reviewerList('rU'));
        });

        // ======================================================== files: the sighting, one account per level
        if (on('files')) await sect('files', async () => {
            for (const who of ['ed', 'se', 'fc', 'admin']) {
                await sect(`files ${who}`, async () => {
                    await as(who);
                    await openWf('rA');
                    const before = await rowRead('rA');
                    await openRD('rA');
                    const r = await rdRead(`files-${who}-rd-rA`);
                    if (who === 'ed' || who === 'fc') r.fileMenu = await fileMenu(rd(), `files-${who}-rd-rA-file-menu`);
                    await closeRD();
                    fact(`files RD rA as ${who}`, {rowBefore: before, rowAfter: await rowRead('rA'), ...r});
                });
            }
            // ed: after a page reload, and a file name pressed
            await sect('files ed reload+press', async () => {
                await as('ed');
                await openWf('rA');
                await page.reload(); await idle(page); await row('rA').waitFor({timeout: T});
                await openRD('rA');
                const r = await rdRead('files-ed-rd-rA-reload');
                const grp = rd().getByRole('group', {name: 'Reviewer Files'}).first();
                const name = grp.getByText(FILES[0]).first();
                let press = null;
                if (await name.count()) {
                    const t0 = Date.now();
                    const dl = page.waitForEvent('download', {timeout: 15000}).catch(() => null);
                    const tag0 = await name.evaluate((e) => { const a = e.closest('a,button'); return a ? {tag: a.tagName, href: a.getAttribute('href'), text: a.innerText.trim()} : {tag: e.tagName}; });
                    await name.click().catch((e) => { press = {err: flat(e.message, 200)}; });
                    const d = await dl;
                    await sleep(1200);
                    const sn = await snap('files-ed-file-pressed');
                    press = {...(press || {}), element: tag0, download: d ? d.suggestedFilename() : null, net: netSince(t0), pages: page.context().pages().length, dialogOpen: await rd().isVisible().catch(() => false), notices: sn.s.notices};
                    for (const p of page.context().pages()) if (p !== page) await p.close().catch(() => {});
                }
                if (await rd().isVisible().catch(() => false)) await closeRD();
                fact('files ed reload+press', {...r, press});
            });
        });

        // ======================================================== draft: rA deletes one file, "Save for Later"
        if (on('draft')) await sect('draft', async () => {
            await as('rA');
            const w = new ReviewWizardPage(page, st.ctx, {privateBoxLabel: PRIV});
            await toStep3(w);
            const out = {before: await stepFiles(w)};
            const r4 = w.reviewerFileRow(FILES[3]).first();
            if (await r4.count()) {
                const ctl = await w.reviewerFileActions(r4);
                out.rowActions = (await ctl.getByRole('link').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
                await ctl.getByRole('link', {name: 'Delete', exact: true}).click();
                await sleep(1000);
                const conf = page.locator('[data-cy="dialog"]:visible, [role=dialog]:visible').last();
                out.confirm = flat(await conf.innerText().catch(() => null), 300);
                const ok = conf.getByRole('button', {name: /^(OK|Yes|Delete)$/});
                if (await ok.count()) await ok.first().click();
                await sleep(1500); await idle(page);
                out.afterDelete = await stepFiles(w);
            }
            await w.typeComments(DRAFT);
            if (!isOMP) await w.chooseRecommendation('Accept Submission').catch((e) => { out.recErr = flat(e.message, 200); });
            const t0 = Date.now();
            await w.saveForLaterButton.click();
            await page.getByText('Your changes have been saved.').first().waitFor({timeout: T}).catch(() => {});
            const sn = await snap('draft-rA-saved');
            out.saved = {notices: sn.s.notices, toast: await page.getByText('Your changes have been saved.').count(), net: netSince(t0).filter((x) => x.m !== 'GET')};
            await toStep3(w);
            out.reloaded = await stepFiles(w);
            await snap('draft-rA-step3-reload');
            fact('draft rA', out);
        });

        // ======================================================== dread: the draft read by ed and se
        if (on('dread')) await sect('dread', async () => {
            for (const who of ['ed', 'se']) {
                await sect(`dread ${who}`, async () => {
                    await as(who);
                    await openWf('rA');
                    const before = await rowRead('rA');
                    await openRD('rA');
                    const r = await rdRead(`dread-${who}-rd-rA`);
                    await closeRD();
                    fact(`dread RD rA as ${who}`, {rowBefore: before, rowAfter: await rowRead('rA'), draftShown: (r.comments || '').includes(DRAFT), ...r});
                });
            }
        });

        // ======================================================== upload: Rule 14b's "Upload" bullet
        if (on('upload')) await sect('upload', async () => {
            await sect('upload ed rS', async () => { await as('ed'); fact('upload ed rS', await editorUpload('rS', 'i1218-ed-upload.txt', 'up-ed-rS', 'button')); });
            await sect('upload se rS2', async () => { await as('se'); fact('upload se rS2', await editorUpload('rS2', 'i1218-se-upload.txt', 'up-se-rS2', 'button')); });
            await sect('upload fc rS3', async () => { await as('fc'); fact('upload fc rS3', await editorUpload('rS3', 'i1218-fc-upload.txt', 'up-fc-rS3', 'button')); });
            // sweep: the upload window left at step 1 with a file picked (ed on rS)
            await sect('upload ed rS left', async () => {
                await as('ed');
                await openWf('rS');
                await openRD('rS', 'button');
                await openMR();
                const t0 = Date.now();
                await mr().getByRole('button', {name: 'Upload', exact: true}).first().click();
                const wz = page.getByRole('dialog').filter({has: page.getByRole('tab', {name: '1. Upload File'})}).last();
                await wz.waitFor({timeout: T}); await idle(page);
                await page.locator('input[type="file"]').last().setInputFiles({name: 'i1218-left.txt', mimeType: 'text/plain', buffer: Buffer.from('I1218 left at step 1')});
                await wz.getByRole('button', {name: /Change File/}).waitFor({timeout: T}).catch(() => {});
                const d0 = dialogsSeen.length;
                const closeBtn = wz.getByRole('button', {name: 'Close', exact: true}).first();
                await closeBtn.click();
                await sleep(2000);
                const inPage = page.getByRole('dialog').filter({hasText: /changed|sure|unsaved/i}).last();
                const inPageText = await inPage.isVisible().catch(() => false) ? flat(await inPage.innerText(), 300) : null;
                if (inPageText) await inPage.getByRole('button', {name: /^(Yes|OK)$/}).first().click().catch(() => {});
                await wz.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
                await idle(page); await sleep(1200);
                const sn = await snap('up-ed-rS-left-step1');
                const editFiles = await filesBlock(mr());
                const cancel = await cancelMR();
                await settleRD();
                const view = (await rdRead('up-ed-rS-left-view')).files;
                await closeRD();
                await openRD('rS', 'button');
                const viewReopen = (await rdRead('up-ed-rS-left-view-reopen')).files;
                await closeRD();
                await page.reload(); await idle(page); await row('rS').waitFor({timeout: T});
                await openRD('rS', 'button');
                const viewReload = (await rdRead('up-ed-rS-left-view-reload')).files;
                await closeRD();
                fact('upload ed rS left at step 1', {browserDialogs: dialogsSeen.slice(d0), inPage: inPageText, notices: sn.s.notices, editFiles, cancel, view, viewReopen, viewReload, net: netSince(t0)});
            });
            // sweep: an upload on a request with no review (rA), then the reviewer's step 3
            await sect('upload ed rA', async () => {
                await as('ed');
                fact('upload ed rA', await editorUpload('rA', 'i1218-ed-on-draft.txt', 'up-ed-rA', 'menu'));
                await as('rA');
                const w = new ReviewWizardPage(page, st.ctx, {privateBoxLabel: PRIV});
                await toStep3(w);
                const sn = await snap('up-rA-step3-after-editor-upload');
                fact('upload rA step 3 after the editor upload', {...(await stepFiles(w)), snap: sn.name});
            });
        });
        // ======================================================== cancel (opt-in, after upload on the same PROBE_RUN): a cancelled row's menu
        if (on('cancel')) await sect('cancel', async () => {
            await as('ed');
            await openWf('rF');
            const before = await menu('rF');
            await page.getByRole('menuitem', {name: 'Cancel Reviewer', exact: true}).click();
            const form = page.locator('form#cancelReviewForm'); await form.waitFor({timeout: T}); await idle(page);
            await form.getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
            await form.waitFor({state: 'hidden', timeout: T}).catch(() => {}); await idle(page);
            await page.reload(); await idle(page); await row('rF').waitFor({timeout: T});
            const r = await rowRead('rF');
            const items = await menu('rF');
            const sn = await snap('cancel-ed-rF-menu');
            await page.locator('[data-reka-menu-content][role="menu"]').press('Escape').catch(() => {});
            fact('cancel rF', {menuBefore: before, row: r, menuAfter: items, snap: sn.name});
        });
    } finally {
        facts.dialogs = dialogsSeen;
        fs.writeFileSync(outFile('i1218-facts.json'), JSON.stringify(facts, null, 2));
        await close();
    }
});
