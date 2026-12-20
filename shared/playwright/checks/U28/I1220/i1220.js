// U28 claim check, incidentals chunk I1220 (housekeeping 2026-12-20): the two U28 incidentals rows of 2026-12-18.
//   Row 1 (from U29 I1218-4): on a review form with a required question, after "Submit Review" › "OK" was refused,
//         the answer typed, the first press of "Submit Review" with the cursor still in the box does nothing.
//   Row 2 (from U27 I1218-3 / I1218-7): Rule 13's "Save for Later … nothing reaches the editor" against U27 Rule 14c
//         (the editor's "Review Details" shows the Declaration and the files before any save, the comment and
//         {OJS} recommendation after it), and an editor's "Modify Review" upload on an unsubmitted request
//         showing on the reviewer's own step 3.
// Spec lines (docs/specs/U28-reviewers-review.md): Rule 13 (#save-submit), the Fields step 3 row "The review
// form's questions", footnote i.
// OJS and OMP `main` (the slot's campaign fleet). OPS has no reviewer wizard (the spec's absence paragraph).
//
// One scratch context per app and run (tag u28i1220…), a competing-interests policy and four active review
// forms: "I1220 Line" (required single line + optional extended), "I1220 Area" (required extended),
// "I1220 Radio" (required radio Yes/No + optional single line), "I1220 Draft" (optional extended + optional
// radio). Accounts: ed (editor: manager level), se (sectionEditor, a participant of both submissions), au,
// reviewers (externalReviewer), all seeded `accepted`:
//   S1 "press": (each press follows the typing at once; a press that brings no confirmation is followed by another)
//               pL  Line, refused, answer typed from the keyboard, the cursor left in the box, "Submit Review" pressed
//               pK  Line, the same, the marks and the button's place read over 2.5 s before the press (the timeline)
//               pP  Line, refused, the answer put in with fill() (an input event and no key event: a paste from
//                   the mouse's menu or the browser's autofill; U29 I1218's drive), cursor in the box, the press
//               pI  Line, refused, the answer committed with keyboard.insertText() (an input event, no key event: an
//                   input method or dictation), cursor in the box, the press
//               pSP Line, refused, the answer put in with fill(), cursor in the box, "Save for Later" (sweep), then submitted
//               pLs Line, typed, the press held 250 ms (mouse down to up), the human-paced end
//               pT  Line, refused, answer typed, Tab, then "Submit Review" (the control)
//               pN  Line, NOT refused first: answer typed, cursor in the box, "Submit Review" (the control)
//               pA  Area (an extended box), refused, typed, cursor in the box, "Submit Review"
//               pR  Radio, refused, "Yes" picked (focus on the radio), "Submit Review"
//               pS  Line, refused, typed, cursor in the box, "Save for Later" (sweep), then submitted
//               pC  free form, "Submit Review" › "Cancel", then "Submit Review" again on the same page (fn-i)
//   S2 "draft": rD free form: the draft read by the editor at each stage; rF on "I1220 Draft"
// Phases (PART=a,b narrows; the state is outFile('i1220-state.json'), read by the later phases of the same
// PROBE_RUN):
//   seed   the context, S1, S2
//   press  row 1: the S1 reviewers above, each on step 3
//   draft  row 2: ed/se "Review Details" on rD before anything; rD declares an interest, uploads a file,
//          types both boxes and (OJS) a recommendation, leaves unsaved; ed reads; rD types again and
//          "Save for Later" (same page, then reload); ed and se read, "Modify Review" opened and cancelled;
//          rF answers the form and saves, ed reads; the editors' mailboxes since the save
//   upload row 2's second half: ed "Modify Review" › "Upload" on rD (not submitted), "Cancel"; rD's step 3
//          (the row's arrow, its controls, "Edit" opened and cancelled, "Delete" › "OK"); ed reads again;
//          rD submits (the mail control)
//   a16    opt-in (PART=a16, any PROBE_RUN; seeds a context of its own): Fields step 3's marks after a refused
//          submit on a form whose only required question is a radio group, beside one optional box ("I1220 Radio")
//          and in scenario 8's make-up ("I1220 S8"); OJS also with a recommendation chosen first; then "Save for
//          Later" with the question still unanswered, read on the page and after a reload
// Run from the repo root, per app, twice (r1, r2; each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U28 PROBE_AGENT=ccI1220 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U28/I1220/i1220.js
//   … the same with omp, and again with PROBE_RUN=r2. No other script or input file is needed.
//   PART=a16 PROBE_RUN=r4 (and r5) … (same line), per app, for the A16 reads.
// Outputs: .reports/U28/ccI1220/ (facts outFile('i1220-facts.json'), snapshots i1220-NNN-…, run records).
// No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, sql, outFile} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const ALL = ['seed', 'press', 'draft', 'upload'];
const PARTS = process.env.PART ? process.env.PART.split(',') : ALL;
const on = (p) => PARTS.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const T = 30000;
const NAMES = {
    ed: ['Edna', 'Chief'], se: ['Sami', 'Subeditor'], au: ['Ari', 'Author'],
    pL: ['Lia', 'Linefocus'], pK: ['Kim', 'Linetimeline'], pP: ['Pia', 'Linepaste'], pI: ['Ivo', 'Lineinsert'], pSP: ['Sue', 'Savepaste'], pLs: ['Lou', 'Lineslow'], pT: ['Tom', 'Linetab'], pN: ['Nia', 'Nofirst'],
    pA: ['Ada', 'Areafocus'], pR: ['Rex', 'Radiopick'], pS: ['Sol', 'Savelater'], pC: ['Cat', 'Cancelfirst'],
    rD: ['Dora', 'Drafter'], rF: ['Finn', 'Formdraft'],
};
const full = (k) => NAMES[k].join(' ');
const POLICY = 'I1220 competing interests policy: disclose any tie to the authors.';
const CI_REV = 'I1220 reviewer interest: I once shared a grant with the second author.';
const F = {line: 'I1220 Line', area: 'I1220 Area', radio: 'I1220 Radio', draft: 'I1220 Draft'};
const Q = {line: 'I1220 required line', lineOpt: 'I1220 optional remark', area: 'I1220 required area', radio: 'I1220 required choice',
    radioOpt: 'I1220 optional line', dArea: 'I1220 draft remark', dRadio: 'I1220 draft choice'};
const UNSAVED_C = 'I1220 unsaved comment for author and editor.';
const UNSAVED_P = 'I1220 unsaved editor-only comment.';
const DRAFT_C = 'I1220 draft comment for author and editor.';
const DRAFT_P = 'I1220 draft editor-only comment.';
const FORM_ANS = 'I1220 draft form remark.';
const DATED = /(Request Sent|Reviewer Reminded|Request Accepted|Request Declined|Review Submitted|Review Completed|Reviewer Thanked):\s*[^\n]*?[AP]M/g;

forEachApp(async (app) => {
    const A = app.name;
    const isOMP = A === 'omp';
    if (A === 'ops') { console.log('OPS has no reviewer wizard; nothing to drive'); return; }
    const facts = fs.existsSync(outFile('i1220-facts.json')) && !on('seed') ? JSON.parse(fs.readFileSync(outFile('i1220-facts.json'), 'utf8')) : {app: A, run: RUN};
    const T0 = Date.now();
    const log = (...a) => console.log(`[i1220 ${RUN} ${A} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
    const fact = (k, v) => { facts[k] = v; fs.writeFileSync(outFile('i1220-facts.json'), JSON.stringify(facts, null, 2)); log(`[${k}]`, JSON.stringify(v).slice(0, 2000)); };
    async function sect(name, fn) {
        try { await fn(); } catch (e) { log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 5).join(' | ')); fact(`${name} FAILED`, flat(String(e.message || e), 800)); }
    }

    // ------------------------------------------------------------ seed
    const sf = outFile('i1220-state.json');
    let st = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    if (on('seed')) {
        const t = tag('u28i1220');
        st = {t, u: Object.fromEntries(Object.keys(NAMES).map((k) => [k, `${t}${k.toLowerCase()}`]))};
        const u = st.u;
        const person = (k, roles) => ({username: u[k], roles, givenName: NAMES[k][0], familyName: NAMES[k][1]});
        const revs = Object.keys(NAMES).filter((k) => /^[pr]/.test(k));
        const ctx = await app.api.createContext({
            tag: t, context: {name: `I1220 ${t}`, contactName: 'I1220 Contact', contactEmail: `${t}contact@mail.test`},
            users: [person('ed', ['editor']), person('se', ['sectionEditor']), person('au', ['author']), ...revs.map((k) => person(k, ['externalReviewer']))],
            review: {competingInterests: {en: POLICY}},
            reviewForms: [
                {title: {en: F.line}, elements: [{question: {en: Q.line}, type: 'textfield', required: true}, {question: {en: Q.lineOpt}, type: 'textarea'}]},
                {title: {en: F.area}, elements: [{question: {en: Q.area}, type: 'textarea', required: true}]},
                {title: {en: F.radio}, elements: [{question: {en: Q.radio}, type: 'radiobuttons', required: true, options: ['Yes', 'No']}, {question: {en: Q.radioOpt}, type: 'textfield'}]},
                {title: {en: F.draft}, elements: [{question: {en: Q.dArea}, type: 'textarea'}, {question: {en: Q.dRadio}, type: 'radiobuttons', options: ['Yes', 'No']}]},
            ],
        });
        st.ctx = ctx.path;
        const R = (k, form) => ({username: u[k], status: 'accepted', ...(form ? {reviewForm: form} : {})});
        const mk = async (key, reviewers) => {
            const title = `I1220 ${key} ${t}`;
            const r = await app.api.createSubmission({tag: `${t}${key.toLowerCase()}`, context: st.ctx, submitter: u.au, submitted: true, title, decisions: ['sendExternalReview'],
                reviewRounds: [{files: [{file: 'article.pdf'}], reviewers}], participants: [{username: u.se, role: 'sectionEditor'}]});
            return {id: r.submissionId, rounds: r.reviewRounds, title};
        };
        st.S1 = await mk('S1', [R('pL', F.line), R('pK', F.line), R('pP', F.line), R('pI', F.line), R('pSP', F.line), R('pLs', F.line), R('pT', F.line), R('pN', F.line), R('pA', F.area), R('pR', F.radio), R('pS', F.line), R('pC')]);
        st.S2 = await mk('S2', [R('rD'), R('rF', F.draft)]);
        st.seededAt = new Date().toISOString();
        fs.writeFileSync(sf, JSON.stringify(st, null, 2));
        fact('seed', {ctx: st.ctx, S1: st.S1, S2: st.S2});
    }
    if (!st.t && !(PARTS.length === 1 && on('a16'))) { log('no state; run PART=seed first'); return; }
    const u = st.u || {};
    const email = (k) => `${u[k]}@mail.test`;

    const {page, close} = await launch(app);
    const dialogsSeen = [];
    page.on('dialog', async (d) => { dialogsSeen.push({type: d.type(), message: flat(d.message(), 300), at: new Date().toISOString()}); log('[browser dialog]', d.type(), flat(d.message(), 160)); await d.accept().catch(() => {}); });
    const net = [];
    page.on('request', (r) => {
        const url = r.url();
        if (r.method() !== 'GET' && (/saveStep|\/api\/v1\/|\$\$\$call\$\$\$/.test(url))) net.push({at: Date.now(), m: r.method(), url: url.replace(/^https?:\/\/[^/]+/, '').slice(0, 200), isSave: /isSave=1/.test(r.postData() || '') ? true : (/saveStep/.test(url) ? false : null)});
    });
    const netSince = (t0) => net.filter((x) => x.at >= t0).map(({at, ...x}) => x);
    let snapN = 0;
    async function snap(label) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200), text: {}}; }
        const name = `i1220-${String(++snapN).padStart(3, '0')}-${label}`;
        record(name, s);
        await shot(page, name).catch(() => {});
        return {name, s};
    }
    const as = async (who) => { await signIn(page, u[who], {contextPath: st.ctx}); await idle(page); };
    const {ReviewWizardPage} = require(path.resolve(__dirname, '../../../pages/ReviewerPages.js'));
    const PRIV = isOMP ? 'For editor only' : 'For editor';
    const wizard = () => new ReviewWizardPage(page, st.ctx, {privateBoxLabel: PRIV});
    const submitBtn = () => page.getByRole('button', {name: 'Submit Review', exact: true});
    const saveBtn = () => page.getByRole('button', {name: 'Save for Later', exact: true});
    const confirmDlg = () => page.getByRole('dialog').filter({hasText: 'Are you sure you want to submit this review?'});
    async function toStep3(subId) {
        const w = wizard();
        await w.goto(subId); await idle(page);
        for (let i = 0; i < 5; i++) {
            if (await submitBtn().isVisible().catch(() => false)) break;
            if (await w.saveAndContinueButton.isVisible().catch(() => false)) { await w.saveAndContinueButton.click(); await w.expectStep(2).catch(() => {}); }
            else if (await w.continueToStep3Button.isVisible().catch(() => false)) { await w.continueToStep3Button.click(); await w.expectStep(3).catch(() => {}); }
            else await sleep(1000);
        }
        await submitBtn().waitFor({timeout: T});
        await w.expectReviewerFilesSettled().catch(() => {});
        await idle(page);
        return w;
    }
    const recommend = async () => { if (!isOMP) await page.locator('select#reviewerRecommendationId').selectOption({label: 'Accept Submission'}); };
    const section = (q) => page.locator('#reviewStep3Form .section').filter({hasText: q}).last();
    const marks = async () => ({
        fieldErrors: (await page.locator('#reviewStep3Form label.error:visible').allInnerTexts().catch(() => [])).map((x) => flat(x, 80)),
        box: await page.locator('#reviewStep3MessageBox').isVisible().catch(() => false) ? flat(await page.locator('#reviewStep3MessageBox').innerText(), 300) : null,
    });
    const btnY = async (b) => { const bb = await b.boundingBox().catch(() => null); return bb ? Math.round(bb.y) : null; };
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    const focused = () => page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName}${e.name ? `[name=${e.name}]` : ''}${e.type ? `[type=${e.type}]` : ''}` : null; });
    async function armEvents() {
        await page.evaluate(() => {
            window.__i1220ev = [];
            if (window.__i1220armed) return;
            window.__i1220armed = true;
            for (const t of ['mousedown', 'focusout', 'mouseup', 'click']) {
                document.addEventListener(t, (e) => {
                    const el = e.target;
                    window.__i1220ev.push({t, tag: el.tagName, id: el.id || null, name: el.name || null,
                        text: ((el.innerText || el.value || '') + '').replace(/\s+/g, ' ').trim().slice(0, 40), clientY: e.clientY != null ? Math.round(e.clientY) : null, ms: Math.round(performance.now())});
                }, true);
            }
        });
    }
    const events = () => page.evaluate(() => window.__i1220ev || []);
    // one press of a named control; then the confirmation answered "OK" when it asks
    async function pressOnce(btn, label, {delay = 0, answer = 'OK'} = {}) {
        const t0 = Date.now(); const d0 = dialogsSeen.length;
        await armEvents();
        const o = {yBefore: await btnY(btn), scrollBefore: await scrollY(), focusBefore: await focused()};
        await btn.click({delay});
        const asked = await confirmDlg().waitFor({timeout: 6000}).then(() => true).catch(() => false);
        o.asked = asked;
        o.events = await events();
        o.yAfterPress = await btnY(btn).catch(() => null);
        o.scrollAfterPress = await scrollY().catch(() => null);
        if (asked) {
            o.confirmSnap = (await snap(`${label}-confirm`)).name;
            await confirmDlg().getByRole('button', {name: answer, exact: true}).click();
            await confirmDlg().waitFor({state: 'hidden', timeout: T}).catch(() => {});
        }
        await idle(page); await sleep(1500); await idle(page);
        const sn = await snap(label);
        o.snap = sn.name;
        o.notices = sn.s.notices;
        o.marks = await marks().catch(() => null);
        o.completed = await page.getByRole('heading', {name: 'Review Submitted'}).isVisible().catch(() => false);
        o.tab = flat(await page.locator('[role=tab][aria-selected=true]').first().innerText().catch(() => ''), 60);
        o.net = netSince(t0);
        o.dialogs = dialogsSeen.slice(d0);
        return o;
    }
    const stored = (k, sub) => sql(app, `select coalesce(ra.date_completed::text,'not completed')||'|step='||ra.step from review_assignments ra join users us on us.user_id=ra.reviewer_id where us.username='${u[k]}' and ra.submission_id=${sub.id}`);

    // ---- the editor's side (from U27 I1218)
    const wfUrl = (S) => `/index.php/${st.ctx}/dashboard/editorial?workflowSubmissionId=${S.id}${S.rounds && S.rounds[0] ? `&workflowMenuKey=workflow_${S.rounds[0].stageId}_${S.rounds[0].id}` : ''}`;
    const table = () => page.getByRole('table', {name: 'Reviewers', exact: true});
    const row = (k) => table().getByRole('row').filter({hasText: full(k)}).first();
    async function openWf(S, k) {
        await page.goto(wfUrl(S)); await idle(page);
        await table().waitFor({timeout: T}).catch(() => log('no Reviewers table'));
        if (k) await row(k).waitFor({timeout: T}).catch(() => log('no row', k));
        await idle(page);
    }
    async function rowRead(k) {
        const r = row(k);
        if (!(await r.count())) return {absent: true};
        return r.evaluate((el) => {
            const cell = el.querySelector('td');
            const title = cell && cell.querySelector('span.text-base-bold');
            return {status: title ? title.innerText.trim() : null, buttons: [...el.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()).filter(Boolean)};
        });
    }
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
    async function openRD(k) {
        await row(k).getByRole('button', {name: /More Actions/}).first().click();
        await page.getByRole('menuitem', {name: 'Review Details', exact: true}).waitFor({timeout: 10000});
        await page.getByRole('menuitem', {name: 'Review Details', exact: true}).click();
        await settleRD();
    }
    async function closeRD() { await rd().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {}); await rd().waitFor({state: 'hidden', timeout: 15000}).catch(() => {}); await sleep(1200); await idle(page); }
    async function rdRead(label) {
        const d = rd();
        const sn = await snap(label);
        const txt = (sn.s.text && sn.s.text.dialog) || await d.innerText().catch(() => '');
        const grp = d.getByRole('group', {name: 'Reviewer Files'});
        const filesText = await grp.count() ? await grp.first().innerText().catch(() => null) : null;
        return {snap: sn.name, dated: txt.match(DATED) || [],
            ci: flat(await d.getByRole('group', {name: 'Competing Interests'}).first().innerText().catch(() => null), 400),
            rec: isOMP ? null : flat(await d.getByRole('group', {name: 'Reviewer Recommendation'}).first().innerText().catch(() => null), 300),
            files: (filesText || '').match(/i1220-[\w-]+\.txt/g) || [], filesText: flat(filesText, 400),
            has: {unsavedC: txt.includes(UNSAVED_C), unsavedP: txt.includes(UNSAVED_P), draftC: txt.includes(DRAFT_C), draftP: txt.includes(DRAFT_P), formAns: txt.includes(FORM_ANS), ciRev: txt.includes(CI_REV)},
            beside: txt.match(/This review is incomplete[^\n]*/g), notices: sn.s.notices, text: flat(txt, 2500)};
    }
    async function openMR() {
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).click();
        const conf = page.locator('[data-cy="dialog"]').filter({hasText: 'Modify this review?'}).last();
        await conf.waitFor({timeout: T});
        await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
        await mr().waitFor({timeout: T});
        await mr().getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T}).catch(() => {});
        await page.waitForFunction(() => { const m = window.tinymce || window.tinyMCE; const eds = m ? m.get() : []; return eds.filter((e) => e.getContainer() && e.getContainer().getClientRects().length).every((e) => e.initialized); }, null, {timeout: T}).catch(() => {});
        await idle(page); await sleep(800);
    }
    async function mrRead(label) {
        const sn = await snap(label);
        const eds = await page.evaluate(() => { const m = window.tinymce || window.tinyMCE; return (m ? m.get() : []).filter((e) => e.getContainer() && e.getContainer().getClientRects().length).map((e) => ({id: e.id, text: e.getContent({format: 'text'}).slice(0, 200)})); });
        const sel = await mr().locator('select').evaluateAll((els) => els.map((s) => ({name: s.name || s.id, selected: s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : null})));
        const radios = await mr().locator('input[type=radio]:checked').evaluateAll((els) => els.map((r) => `${r.name}=${r.value}`));
        const texts = await mr().locator('textarea, input[type=text]').evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => `${e.name}=${(e.value || '').slice(0, 120)}`));
        return {snap: sn.name, editors: eds, selects: sel, radios, texts, text: flat(sn.s.text && sn.s.text.dialog, 1500)};
    }
    async function cancelMR() {
        await mr().getByRole('button', {name: 'Cancel', exact: true}).last().click();
        await sleep(1500);
        const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        let w = null;
        if (await warn.isVisible().catch(() => false)) { w = flat(await warn.innerText(), 300); await warn.getByRole('button', {name: 'Yes', exact: true}).click().catch(() => {}); await sleep(1200); }
        return {warning: w, closed: !(await mr().isVisible().catch(() => false))};
    }
    const stepFiles = async (w) => ({rows: await w.reviewerFilesGrid.locator('tbody tr.gridRow').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim())),
        empty: await w.noReviewerFiles.isVisible().catch(() => false)});
    const mce = (prefix) => page.evaluate((p) => { const m = window.tinymce || window.tinyMCE; const e = (m ? m.get() : []).find((x) => x.id.startsWith(p) && (p !== 'comments' || !x.id.startsWith('commentsPrivate'))); return e ? e.getContent({format: 'text'}).slice(0, 200) : null; }, prefix);
    const step3Values = async () => ({comments: await mce('comments'), priv: await mce('commentsPrivate'),
        rec: isOMP ? null : await page.locator('select#reviewerRecommendationId').evaluate((s) => s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : null).catch(() => null)});
    const mailCount = async (k, since, contains) => app.mail.count({to: email(k), since, contains}).catch((e) => `err ${flat(e.message, 100)}`);

    try {
        // ======================================================== press: row 1
        if (on('press')) await sect('press', async () => {
            const S = st.S1;
            const fill = {
                line: async () => { const b = section(Q.line).locator('input[type=text]').first(); await b.click(); await b.pressSequentially('I1220 typed answer'); return b; },
                // fill(): the value arrives with an input event and no key event, as a paste from the mouse's menu or the browser's autofill does (U29 I1218's drive)
                // keyboard.insertText(): text committed with an input event and no key event, as an input method or a dictation does
                insert: async () => { const b = section(Q.line).locator('input[type=text]').first(); await b.click(); await page.keyboard.insertText('I1220 inserted answer'); return b; },
                paste: async () => { const b = section(Q.line).locator('input[type=text]').first(); await b.fill('I1220 pasted answer'); return b; },
                area: async () => { const b = section(Q.area).locator('textarea').first(); await b.click(); await b.pressSequentially('I1220 typed area answer'); return b; },
                radio: async () => { const b = section(Q.radio).getByRole('radio', {name: 'Yes', exact: true}); await b.check(); return b; },
            };
            const cases = [
                {k: 'pL', kind: 'line', refuse: true, mode: 'focus'},
                {k: 'pK', kind: 'line', refuse: true, mode: 'focus', timeline: true},
                {k: 'pP', kind: 'paste', refuse: true, mode: 'focus'},
                {k: 'pI', kind: 'insert', refuse: true, mode: 'focus'},
                {k: 'pSP', kind: 'paste', refuse: true, mode: 'focus', control: 'save'},
                {k: 'pLs', kind: 'line', refuse: true, mode: 'focus', delay: 250},
                {k: 'pT', kind: 'line', refuse: true, mode: 'tab'},
                {k: 'pN', kind: 'line', refuse: false, mode: 'focus'},
                {k: 'pA', kind: 'area', refuse: true, mode: 'focus'},
                {k: 'pR', kind: 'radio', refuse: true, mode: 'focus'},
                {k: 'pS', kind: 'line', refuse: true, mode: 'focus', control: 'save'},
            ];
            for (const c of cases) {
                await sect(`press ${c.k}`, async () => {
                    await as(c.k);
                    await toStep3(S.id);
                    await recommend();
                    const o = {case: c, step3Snap: (await snap(`press-${c.k}-step3`)).name, marksAtStart: await marks()};
                    if (c.refuse) o.refused = await pressOnce(submitBtn(), `press-${c.k}-refused`);
                    const box = await fill[c.kind]();
                    // the press follows the typing at once (a person's type-then-click); the reads below are a few ms each
                    o.marksTyped = await marks();
                    if (c.timeline) {
                        o.timeline = [];
                        const t0 = Date.now();
                        for (const at of [0, 150, 300, 600, 1000, 1500, 2500]) { while (Date.now() - t0 < at) await sleep(20); o.timeline.push({ms: Date.now() - t0, ...(await marks()), y: await btnY(submitBtn()), focus: await focused()}); }
                        o.typedSnap = (await snap(`press-${c.k}-typed`)).name;
                    }
                    if (c.mode === 'tab') { await box.press('Tab'); await sleep(500); o.focusAfterTab = await focused(); o.marksAfterTab = await marks(); o.yAfterTab = await btnY(submitBtn()); o.typedSnap = (await snap(`press-${c.k}-typed`)).name; }
                    if (c.control === 'save') {
                        o.save = await pressOnce(saveBtn(), `press-${c.k}-save-first`);
                        o.saveRequests = (o.save.net || []).filter((x) => /saveStep/.test(x.url)).length;
                        if (!o.saveRequests) o.saveAgain = await pressOnce(saveBtn(), `press-${c.k}-save-second`);
                        await page.reload(); await idle(page); await submitBtn().waitFor({timeout: T});
                        o.afterReload = {value: await section(Q.line).locator('input[type=text]').first().inputValue().catch(() => null), snap: (await snap(`press-${c.k}-reload`)).name};
                        await recommend();
                        o.first = await pressOnce(submitBtn(), `press-${c.k}-submit`);
                    } else {
                        o.first = await pressOnce(submitBtn(), `press-${c.k}-first`, {delay: c.delay || 0});
                        if (!o.first.completed) o.second = await pressOnce(submitBtn(), `press-${c.k}-second`);
                        if (o.second && !o.second.completed) o.third = await pressOnce(submitBtn(), `press-${c.k}-third`);
                    }
                    o.stored = stored(c.k, S);
                    fact(`press ${c.k}`, o);
                });
            }
            // fn-i: "Cancel" on the confirmation, then "Submit Review" again on the same page (free form)
            await sect('press pC', async () => {
                await as('pC');
                const w = await toStep3(S.id);
                await recommend();
                await w.typeComments('I1220 pC review text.');
                const o = {step3Snap: (await snap('press-pC-step3')).name};
                o.cancel = await pressOnce(submitBtn(), 'press-pC-cancel', {answer: 'Cancel'});
                o.valuesAfterCancel = await step3Values();
                o.again = await pressOnce(submitBtn(), 'press-pC-again');
                if (!o.again.completed) o.third = await pressOnce(submitBtn(), 'press-pC-third');
                o.stored = stored('pC', S);
                fact('press pC', o);
            });
            note('ccI1220: Step 3 review form: a required question\'s box is #reviewStep3Form .section filtered by the question text, then input[type=text] / textarea / getByRole(\'radio\'); the marks are #reviewStep3Form label.error:visible and #reviewStep3MessageBox; arm document capture listeners (mousedown, focusout, mouseup, click) to see where a press lands.');
        });

        // ======================================================== a16 (opt-in): which questions a refused submit marks
        // Fields step 3 (line 91, register A16). A context of its own with two forms: "I1220 Radio" (a required radio,
        // an optional single line) and "I1220 S8" (scenario 8's make-up: a required radio, a text box, a checkbox group,
        // a drop-down). On each, "Submit Review" › "OK" with nothing answered and, on OJS, "Recommendation" left at
        // "Choose One" (no change event before the press, so no A14 marks are up yet); then, OJS, the same after
        // choosing a recommendation first. The marks are read where they sit (which question's block holds each).
        if (on('a16')) await sect('a16', async () => {
            const t = tag('u28i1220a');
            const ux = {}; const ppl = [];
            for (const k of ['au', 'q1', 'q2', 'q3', 'q4']) { ux[k] = `${t}${k}`; ppl.push({username: ux[k], roles: [k === 'au' ? 'author' : 'externalReviewer'], givenName: `A16${k}`, familyName: 'Reader'}); }
            const ctx = await app.api.createContext({tag: t, context: {name: `I1220 A16 ${t}`}, users: ppl, reviewForms: [
                {title: {en: F.radio}, elements: [{question: {en: Q.radio}, type: 'radiobuttons', required: true, options: ['Yes', 'No']}, {question: {en: Q.radioOpt}, type: 'textfield'}]},
                {title: {en: 'I1220 S8'}, elements: [{question: {en: 'I1220 S8 radio'}, type: 'radiobuttons', required: true, options: ['Yes', 'No']}, {question: {en: 'I1220 S8 text'}, type: 'textfield'},
                    {question: {en: 'I1220 S8 checks'}, type: 'checkboxes', options: ['Figures', 'Tables']}, {question: {en: 'I1220 S8 drop'}, type: 'dropdownbox', options: ['Biology', 'Physics']}]}]});
            const r = await app.api.createSubmission({tag: `${t}s`, context: ctx.path, submitter: ux.au, submitted: true, title: `I1220 A16 ${t}`, decisions: ['sendExternalReview'],
                reviewRounds: [{files: [{file: 'article.pdf'}], reviewers: [{username: ux.q1, status: 'accepted', reviewForm: F.radio}, {username: ux.q2, status: 'accepted', reviewForm: 'I1220 S8'},
                    {username: ux.q3, status: 'accepted', reviewForm: F.radio}, {username: ux.q4, status: 'accepted', reviewForm: 'I1220 S8'}]}]});
            const cases = [{k: 'q1', form: F.radio, q: Q.radio, rec: false}, {k: 'q2', form: 'I1220 S8', q: 'I1220 S8 radio', rec: false}];
            if (!isOMP) cases.push({k: 'q3', form: F.radio, q: Q.radio, rec: true}, {k: 'q4', form: 'I1220 S8', q: 'I1220 S8 radio', rec: true});
            for (const c of cases) await sect(`a16 ${c.k}`, async () => {
                await signIn(page, ux[c.k], {contextPath: ctx.path}); await idle(page);
                const w = new ReviewWizardPage(page, ctx.path, {privateBoxLabel: PRIV});
                await w.goto(r.submissionId); await idle(page);
                for (let i = 0; i < 5; i++) {
                    if (await submitBtn().isVisible().catch(() => false)) break;
                    if (await w.saveAndContinueButton.isVisible().catch(() => false)) { await w.saveAndContinueButton.click(); await w.expectStep(2).catch(() => {}); }
                    else if (await w.continueToStep3Button.isVisible().catch(() => false)) { await w.continueToStep3Button.click(); await w.expectStep(3).catch(() => {}); }
                    else await sleep(1000);
                }
                await submitBtn().waitFor({timeout: T}); await idle(page);
                if (c.rec) await recommend();
                const o = {case: c, marksAtStart: await marks()};
                o.press = await pressOnce(submitBtn(), `a16-${c.k}-refused`);
                // where each visible mark sits: the question block (or the Recommendation area) that holds it, and whether it is in the window
                o.where = await page.locator('#reviewStep3Form label.error:visible').evaluateAll((els) => els.map((e) => {
                    const sec = e.closest('.section'); const r = e.getBoundingClientRect();
                    return {in: sec ? (sec.querySelector('label, legend, .label') || sec).innerText.replace(/\s+/g, ' ').trim().slice(0, 60) : (e.closest('fieldset') || {}).id || null, for: e.getAttribute('for') || e.id, inWindow: r.top >= 0 && r.bottom <= window.innerHeight};
                }));
                // Rule 13 / Fields step 3: "Save for Later" with the required question still unanswered (same page, then a reload)
                o.save = await pressOnce(saveBtn(), `a16-${c.k}-save`);
                await page.reload(); await idle(page); await submitBtn().waitFor({timeout: T});
                o.saveReload = {marks: await marks(), rec: isOMP ? null : await page.locator('select#reviewerRecommendationId').evaluate((x) => x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null).catch(() => null), snap: (await snap(`a16-${c.k}-save-reload`)).name};
                fact(`a16 ${c.k}`, o);
            });
        });

        // ======================================================== draft: row 2, the editor's reads around "Save for Later"
        if (on('draft')) await sect('draft', async () => {
            const S = st.S2;
            for (const who of ['ed', 'se']) await sect(`draft base ${who}`, async () => {
                await as(who); await openWf(S, 'rD');
                const before = await rowRead('rD');
                await openRD('rD'); const r = await rdRead(`draft-base-${who}-rd-rD`); await closeRD();
                fact(`draft base RD rD as ${who}`, {row: before, ...r});
            });
            // rD: step 1 declared, a file, both boxes and the recommendation typed, nothing saved
            await sect('draft unsaved', async () => {
                await as('rD');
                const w = wizard();
                await w.goto(S.id); await w.expectStep(1).catch(() => {});
                await w.hasCompetingInterestsRadio.check();
                await w.competingInterestsFrame.first().waitFor({state: 'visible', timeout: 15000}).catch(() => {});
                await w.typeInto(w.competingInterestsBody.first(), CI_REV);
                await w.saveAndContinueButton.click(); await w.expectStep(2);
                await w.continueToStep3Button.click(); await w.expectStep(3);
                await w.expectReviewerFilesSettled().catch(() => {});
                await w.uploadReviewerFile('i1220-draft-one.txt');
                await w.typeComments(UNSAVED_C);
                await w.typePrivateComments(UNSAVED_P);
                await recommend();
                const sn = await snap('draft-rD-unsaved');
                const d0 = dialogsSeen.length;
                const t0 = Date.now();
                await page.goto(`/index.php/${st.ctx}/dashboard/reviewAssignments`); await idle(page);
                fact('draft rD unsaved', {snap: sn.name, files: await page.url(), leaveDialogs: dialogsSeen.slice(d0), net: netSince(t0)});
            });
            await sect('draft read unsaved ed', async () => {
                await as('ed'); await openWf(S, 'rD');
                await openRD('rD'); const r = await rdRead('draft-unsaved-ed-rd-rD'); await closeRD();
                fact('draft RD rD unsaved as ed', {row: await rowRead('rD'), ...r});
            });
            // rD: back on step 3, typed again, "Save for Later"
            await sect('draft save', async () => {
                await as('rD');
                const w = await toStep3(S.id);
                const o = {back: {values: await step3Values(), files: await stepFiles(w), snap: (await snap('draft-rD-back')).name}};
                await w.typeComments(DRAFT_C);
                await w.typePrivateComments(DRAFT_P);
                await recommend();
                o.savedAt = new Date();
                const t0 = Date.now();
                await saveBtn().click();
                await page.getByText('Your changes have been saved.').first().waitFor({timeout: T}).catch(() => {});
                await idle(page);
                const sn = await snap('draft-rD-saved');
                o.samePage = {notices: sn.s.notices, tab: flat(await page.locator('[role=tab][aria-selected=true]').first().innerText().catch(() => ''), 60), values: await step3Values(), net: netSince(t0), snap: sn.name};
                await page.reload(); await idle(page); await submitBtn().waitFor({timeout: T}); await w.expectReviewerFilesSettled().catch(() => {});
                await page.waitForFunction(() => { const m = window.tinymce || window.tinyMCE; return m && m.get().length && m.get().every((e) => e.initialized); }, null, {timeout: T}).catch(() => {});
                o.reload = {values: await step3Values(), files: await stepFiles(w), snap: (await snap('draft-rD-saved-reload')).name};
                st.savedAt = o.savedAt.toISOString(); fs.writeFileSync(sf, JSON.stringify(st, null, 2));
                fact('draft rD save', o);
            });
            for (const who of ['ed', 'se']) await sect(`draft read saved ${who}`, async () => {
                await as(who); await openWf(S, 'rD');
                const before = await rowRead('rD');
                await openRD('rD'); const r = await rdRead(`draft-saved-${who}-rd-rD`);
                let m = null;
                if (who === 'ed') { await openMR(); m = await mrRead('draft-saved-ed-mr-rD'); m.cancel = await cancelMR(); await settleRD().catch(() => {}); }
                await closeRD();
                fact(`draft RD rD saved as ${who}`, {row: before, ...r, modify: m});
            });
            // rF: a review form answered and saved
            await sect('draft rF', async () => {
                await as('ed'); await openWf(S, 'rF');
                await openRD('rF'); const base = await rdRead('draft-base-ed-rd-rF'); await closeRD();
                await as('rF');
                await toStep3(S.id);
                await recommend();
                await section(Q.dArea).locator('textarea').first().fill(FORM_ANS);
                await section(Q.dRadio).getByRole('radio', {name: 'No', exact: true}).check();
                const t0 = Date.now();
                await saveBtn().click();
                await page.getByText('Your changes have been saved.').first().waitFor({timeout: T}).catch(() => {});
                await idle(page);
                const sn = await snap('draft-rF-saved');
                const saved = {notices: sn.s.notices, net: netSince(t0), marks: await marks(), snap: sn.name};
                await page.reload(); await idle(page); await submitBtn().waitFor({timeout: T});
                saved.reload = {area: await section(Q.dArea).locator('textarea').first().inputValue().catch(() => null), radio: await section(Q.dRadio).locator('input[type=radio]:checked').evaluateAll((e) => e.map((x) => x.value)), snap: (await snap('draft-rF-saved-reload')).name};
                await as('ed'); await openWf(S, 'rF');
                await openRD('rF'); const after = await rdRead('draft-saved-ed-rd-rF');
                await openMR(); const m = await mrRead('draft-saved-ed-mr-rF'); m.cancel = await cancelMR(); await settleRD().catch(() => {});
                await closeRD();
                fact('draft rF', {base, saved, after, modify: m, row: await rowRead('rF')});
            });
            await sect('draft mail', async () => {
                const since = st.savedAt ? new Date(st.savedAt) : new Date(T0);
                fact('draft mail since the save', {since: since.toISOString(), ed: await mailCount('ed', since), se: await mailCount('se', since), edS2: await mailCount('ed', since, S.title), seS2: await mailCount('se', since, S.title)});
            });
        });

        // ======================================================== upload: the editor's upload on rD (not submitted), rD's step 3
        if (on('upload')) await sect('upload', async () => {
            const S = st.S2;
            await sect('upload ed rD', async () => {
                await as('ed'); await openWf(S, 'rD');
                await openRD('rD');
                const o = {viewBefore: (await rdRead('up-ed-rd-rD-before')).files};
                await openMR();
                await mr().getByRole('button', {name: 'Upload', exact: true}).first().click();
                const wz = page.getByRole('dialog').filter({has: page.getByRole('tab', {name: '1. Upload File'})}).last();
                await wz.waitFor({timeout: T}); await idle(page);
                await page.locator('input[type="file"]').last().setInputFiles({name: 'i1220-ed-upload.txt', mimeType: 'text/plain', buffer: Buffer.from('I1220 editor upload on a draft')});
                await wz.getByRole('button', {name: /Change File/}).waitFor({timeout: T}).catch(() => {});
                await wz.getByRole('button', {name: 'Continue', exact: true}).click();
                await wz.getByRole('tab', {name: '2. Review Details'}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T}).catch(() => {});
                await idle(page); await sleep(1000);
                await wz.getByRole('button', {name: 'Continue', exact: true}).click();
                await wz.getByRole('tab', {name: '3. Confirm'}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T}).catch(() => {});
                await idle(page); await sleep(800);
                await wz.getByRole('button', {name: 'Complete', exact: true}).click();
                await wz.waitFor({state: 'hidden', timeout: T}).catch(() => {});
                await idle(page); await sleep(1500);
                o.editAfter = (await mrRead('up-ed-mr-rD-after-upload')).text;
                o.cancel = await cancelMR();
                await settleRD();
                o.viewAfter = (await rdRead('up-ed-rd-rD-after')).files;
                await closeRD();
                fact('upload ed rD', o);
            });
            await sect('upload rD step 3', async () => {
                await as('rD');
                const w = await toStep3(S.id);
                const o = {files: await stepFiles(w), snap: (await snap('up-rD-step3')).name};
                const r = w.reviewerFileRow('i1220-ed-upload.txt').first();
                o.rowFound = await r.count();
                if (o.rowFound) {
                    o.arrow = await r.locator('a.show_extras').count();
                    const ctl = await w.reviewerFileActions(r);
                    o.controls = (await ctl.getByRole('link').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
                    o.controlsSnap = (await snap('up-rD-step3-controls')).name;
                    await loc(page, 'step 3 Reviewer Files: a row\'s controls (next tr after a.show_extras)', ctl.getByRole('link'));
                    if (o.controls.includes('Edit')) {
                        await ctl.getByRole('link', {name: 'Edit', exact: true}).click();
                        const ew = page.getByRole('dialog', {name: 'Edit a file'});
                        await ew.waitFor({timeout: T}).catch(() => {}); await idle(page); await sleep(800);
                        o.edit = {snap: (await snap('up-rD-step3-edit')).name, name: await ew.locator('input[type=text]').first().inputValue().catch(() => null)};
                        o.edit.text = flat(await ew.innerText().catch(() => null), 300);
                        o.edit.buttons = (await ew.getByRole('button').allInnerTexts().catch(() => [])).map((x) => x.trim()).filter(Boolean);
                        // the window holds only the refusal or the form: its own "Cancel" when there is one, else its "Close"
                        const cancel = ew.getByRole('link', {name: 'Cancel', exact: true});
                        if (await cancel.count()) await cancel.first().click(); else await ew.getByRole('button', {name: 'Close', exact: true}).first().click();
                        await ew.waitFor({state: 'hidden', timeout: 10000}).catch(() => {}); await sleep(1500);
                        o.edit.closed = !(await ew.isVisible().catch(() => false));
                    }
                    if (o.controls.includes('Delete')) {
                        await page.reload(); await idle(page); await w.expectReviewerFilesSettled().catch(() => {});
                        const ctl2 = await w.reviewerFileActions(w.reviewerFileRow('i1220-ed-upload.txt').first()).catch(() => null);
                        if (ctl2) {
                            await ctl2.getByRole('link', {name: 'Delete', exact: true}).click();
                            const q = page.getByRole('dialog').filter({hasText: 'Are you sure you wish to delete this item?'}).last();
                            const asked = await q.waitFor({timeout: 10000}).then(() => true).catch(() => false);
                            o.del = {asked, question: asked ? flat(await q.innerText(), 200) : null};
                            if (asked) { await q.getByRole('button', {name: 'OK', exact: true}).click(); await q.waitFor({state: 'hidden', timeout: T}).catch(() => {}); }
                            await idle(page); await sleep(1500);
                            const sn = await snap('up-rD-step3-deleted');
                            o.del.notices = sn.s.notices; o.del.files = await stepFiles(w);
                            await page.reload(); await idle(page); await w.expectReviewerFilesSettled().catch(() => {});
                            o.del.afterReload = await stepFiles(w);
                        }
                    }
                }
                fact('upload rD step 3', o);
            });
            await sect('upload ed reads after', async () => {
                await as('ed'); await openWf(S, 'rD');
                await openRD('rD'); const r = await rdRead('up-ed-rd-rD-final'); await closeRD();
                fact('upload ed RD rD final', r);
            });
            // the mail control: rD submits, the assigned Section Editor is mailed
            await sect('upload rD submit', async () => {
                const before = new Date();
                await as('rD');
                await toStep3(S.id);
                await recommend();
                const o = await pressOnce(submitBtn(), 'up-rD-submit');
                await sleep(4000);
                o.mail = {se: await mailCount('se', before, S.title), ed: await mailCount('ed', before, S.title)};
                o.stored = stored('rD', S);
                fact('upload rD submit (mail control)', o);
            });
        });
    } finally {
        facts.dialogs = dialogsSeen;
        fs.writeFileSync(outFile('i1220-facts.json'), JSON.stringify(facts, null, 2));
        await close();
    }
});
