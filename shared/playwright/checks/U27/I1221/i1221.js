// U27 claim check, chunk I1221 (housekeeping 2026-12-21): two incidentals rows on Rule 14b "Modifying a
// review" (docs/specs/U27-reviewer-assignment-and-management.md):
//   row 2026-12-18  "Modify Review" on a review-form review whose radio or checkbox question lost a row
//                   (U29 Rule 14b, U29 A22): the window opens with that answer blank or unticked, "Save
//                   Changes" is refused (page notice, 422); the editor's own re-pick saved reaches the
//                   reviewer and the decision email as the row below it.
//   row 2026-12-20  "Save Changes" saves and closes the edit window "with no notice": the page notice
//                   after each save, with and without a review form, a change and no change.
//
// OJS and OMP `main`, the slot's campaign fleet. OPS has no review stage (U27 {OJS OMP}): the script
// returns at once there. Each run seeds its own scratch context through the test API:
//   users  mg (manager), ed (editor), au (author), reviewers rN, rC, rG1, rG2 (externalReviewer)
//   forms  "I1221 Clean <tag>": CQ1 radio Alpha Beta Gamma Delta, CQ2 single line (nothing deleted)
//          "I1221 Gap <tag>":   GQ1 radio, GQ2 checkboxes (both Alpha Beta Gamma Delta), GQ3 single line;
//          mg deletes Beta from GQ1 and GQ2 on screen (each item's "Edit", the row's red "×", "Save")
//          before any request carries the form
//   S1     External Review, round 1: rN completed (seeded, no form, a comment), rC accepted on Clean,
//          rG1 and rG2 accepted on Gap; rC, rG1, rG2 answer on screen (wizard step 3):
//          rC CQ1 Gamma, CQ2 text; rG1 GQ1 Gamma (the row right after the deleted one), GQ2 Alpha;
//          rG2 GQ1 Alpha, GQ2 Gamma; OJS: recommendation "Accept Submission".
// The editor (ed), each save read through the page notices polled for 5 s after the press (earlier notices
// waited out first), the save's POST …/reviewAssignments/{id}/review status, the next screen() notices,
// and the view window's text after the save:
//   N0 rN: "Modify Review" (its "Download Review Form" pressed, the menu read, pressed again), no change,
//      "Save Changes" (the view window then read again after a reload)
//   N1 rN: the comment typed into, "Save Changes";
//      then a reload and "Review Details" again (the "Last modified by" line after the reload)
//   C0 rC: no change, "Save Changes"                       C1 rC: CQ1 Alpha picked, "Save Changes"
//   CX rC: CQ1 Delta picked, the window's "Cancel" (the "Warning" question), "Yes"
//   G1 rG1: the answers shown; no change, "Save Changes"; the refusal's "Jump to next error"; GQ1 Gamma picked in the same window, "Save
//      Changes"; a fresh window when still refused
//   G2 rG2: the same with GQ2's Gamma ticked; a fresh window with Gamma ticked when still refused
//   then the Activity Log and each review-form line's "View changes"; rG1 and rG2: their own review pages (step 3); ed: "Decline Submission"'s letter
//   (read, then "Cancel" › "Cancel Decision")
//
// PART=required (opt-in, its own context): the form "I1221 Required <tag>" (RQ1 single line, required; RQ2
// radio), rR accepted on it answers on screen; ed: "Modify Review", RQ1 emptied, "Save Changes" (Rule 14b's
// "This field is required." under the question, nothing saved), the window's "Cancel" › "Yes", the view
// window again after a reload. Nothing else runs in that part.
// Run from the repo root, per app, twice (each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U27 PROBE_AGENT=ccI1221 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U27/I1221/i1221.js
//   … the same with omp, and again with PROBE_RUN=r2 (later runs add the N0 reload read, the "Jump to next
//   error" press and the edit window's "Download Review Form", which the first runs lacked). PART=required runs as PROBE_RUN=q1 and q2. No other script or file is read.
// Outputs: .reports/U27/ccI1221/u27i1221-<nnn>-<label>-<run>-<app>.json/.png, facts-<run>-<app>.json
// and the kit's run record (its `notices` list carries every page notice with its time; facts carry each
// save's start time `at`). No assertions: the script records, the reader judges.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const T = 30000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const OPTS = ['Alpha', 'Beta', 'Gamma', 'Delta'];
const NAMES = {mg: ['Mila', 'Manager'], ed: ['Eddie', 'Editor'], au: ['Ana', 'Author'], rN: ['Nora', 'Noform'],
    rC: ['Cleo', 'Clean'], rG1: ['Gus', 'Radio'], rG2: ['Gwen', 'Checkbox'], rR: ['Rita', 'Required']};
const ROLES = {mg: ['manager'], ed: ['editor'], au: ['author'], rN: ['externalReviewer'], rC: ['externalReviewer'],
    rG1: ['externalReviewer'], rG2: ['externalReviewer'], rR: ['externalReviewer']};
const full = (k) => NAMES[k].join(' ');
const Q = {
    CQ1: {question: 'I1221 CQ1 radio', kind: 'radio'}, CQ2: {question: 'I1221 CQ2 line', kind: 'text'},
    GQ1: {question: 'I1221 GQ1 radio', kind: 'radio'}, GQ2: {question: 'I1221 GQ2 checkboxes', kind: 'checkbox'},
    GQ3: {question: 'I1221 GQ3 line', kind: 'text'},
    RQ1: {question: 'I1221 RQ1 required line', kind: 'text'}, RQ2: {question: 'I1221 RQ2 radio', kind: 'radio'},
};
const QS = Object.values(Q).map((x) => x.question);
const ANSWERS = {
    rC: {CQ1: 'Gamma', CQ2: 'I1221 clean answer'},
    rG1: {GQ1: 'Gamma', GQ2: ['Alpha'], GQ3: 'I1221 radio victim answer'},
    rG2: {GQ1: 'Alpha', GQ2: ['Gamma'], GQ3: 'I1221 checkbox victim answer'},
    rR: {RQ1: 'I1221 required answer', RQ2: 'Gamma'},
};
const PART = process.env.PART || 'all';
const REQ = PART === 'required';

forEachApp(async (app) => {
    const N = app.name;
    if (N === 'ops') { console.log('[ops] no review stage (U27 {OJS OMP}): nothing to drive'); return; }
    const ojs = N === 'ojs';
    const log = (...a) => console.log(`[${RUN} ${N}]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {run: RUN, app: N, failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { facts.failed[name] = flat(e.message, 600); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | ')); }
    };

    // ------------------------------------------------------------ seed: the context and its two forms
    const t = tag('u27i1221');
    const U = {};
    for (const k of Object.keys(NAMES)) U[k] = `${t}${k.toLowerCase()}`;
    const clean = `I1221 Clean ${t}`, gap = `I1221 Gap ${t}`, req = `I1221 Required ${t}`;
    const C = await app.api.createContext({
        tag: t, context: {name: `I1221 ${t}`, contactName: 'I1221 Contact', contactEmail: `${t}contact@mail.test`},
        users: Object.keys(NAMES).map((k) => ({username: U[k], roles: ROLES[k], givenName: NAMES[k][0], familyName: NAMES[k][1]})),
        reviewForms: REQ ? [
            {title: {en: req}, elements: [
                {question: {en: Q.RQ1.question}, type: 'textfield', required: true},
                {question: {en: Q.RQ2.question}, type: 'radiobuttons', options: OPTS}]},
        ] : [
            {title: {en: clean}, elements: [
                {question: {en: Q.CQ1.question}, type: 'radiobuttons', options: OPTS},
                {question: {en: Q.CQ2.question}, type: 'textfield'}]},
            {title: {en: gap}, elements: [
                {question: {en: Q.GQ1.question}, type: 'radiobuttons', options: OPTS},
                {question: {en: Q.GQ2.question}, type: 'checkboxes', options: OPTS},
                {question: {en: Q.GQ3.question}, type: 'textfield'}]},
        ],
    });
    const cp = C.path || t;
    const ctxTable = ojs ? 'journal_id from journals' : 'press_id from presses';
    fact('seed', {context: cp, users: U, part: PART, forms: REQ ? [req] : [clean, gap]});
    const storedOptions = () => sql(app, `select e.review_form_element_id||'|'||coalesce((select setting_value from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='question' limit 1),'')||'|'||coalesce((select string_agg(locale||'='||setting_value, ';') from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='possibleResponses'),'(none)') from review_forms f join review_form_elements e on e.review_form_id=f.review_form_id where f.assoc_id=(select ${ctxTable} where path='${cp}') order by f.review_form_id, e.seq`).split('\n');

    const {page} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({type: d.type(), message: flat(d.message(), 300)});
        await d.accept().catch(() => {});
    });
    const net = [];
    page.on('response', async (r) => {
        const u = r.url();
        if (r.request().method() === 'GET' || !/reviewAssignments\/\d+\/review|update-review-form-element|saveStep/.test(u)) return;
        let resp = null;
        try { resp = flat(await r.text(), 600); } catch (e) { resp = '(unread)'; }
        net.push({at: new Date().toISOString(), m: r.request().method(), u: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 200), s: r.status(), body: flat(r.request().postData(), 900), resp});
    });
    const takeNet = () => net.splice(0);

    let n = 0;
    const snap = async (name) => {
        const label = `u27i1221-${String(++n).padStart(3, '0')}-${name}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        record(label, s); await shot(page, label).catch(() => {});
        return {label: `${label}-${RUN}-${N}`, notices: s.notices, dialog: s.text && s.text.dialog ? flat(s.text.dialog, 3000) : null};
    };
    const as = async (k) => { await signIn(page, U[k], {contextPath: cp}); await idle(page); };
    const out = async () => { await signOut(page).catch(() => {}); };
    // page notices on screen (the toast stack, never a notice inside a window), polled
    const toasts = () => page.evaluate(() => [...document.querySelectorAll('.app__notifications .pkpNotification')]
        .filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
    const watch = async (ms = 5000) => {
        const seen = new Set();
        const end = Date.now() + ms;
        while (Date.now() < end) { (await toasts()).forEach((x) => x && seen.add(flat(x, 300))); await sleep(250); }
        return [...seen];
    };
    const noticesGone = async () => { for (let i = 0; i < 40; i++) { if (!(await toasts()).length) return true; await sleep(300); } return false; };

    const {ReviewSettingsPage} = require('../../../pages/ReviewSettingsPages.js');
    const {pastLegacyModalCleanup, waitForJQueryIdle} = require('../../../support/legacy.js');
    const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');
    const RS = require('../../../../../apps/ojs/playwright/pages/ReviewStagePages.js');
    const {expect} = require('@playwright/test');
    const settings = new ReviewSettingsPage(page, cp);
    const forms = settings.forms;

    // ------------------------------------------------------------ the form editor (I1218's idiom)
    const optionRows = () => forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('input[type="text"]')].map((i) => i.value).filter(Boolean).join(' | ') || tr.innerText.trim().replace(/\s+/g, ' ')));
    const openItemEdit = async (question) => {
        await pastLegacyModalCleanup(page).catch(() => {});
        const ctrls = await forms.rowControls(forms.itemRow(question).first());
        await forms.control(ctrls, 'Edit').click();
        await forms.itemForm.waitFor({timeout: T});
        await forms.awaitItemWindowReady();
        await forms.itemForm.locator('#elementOptionsListbuilderContainer table, #elementOptionsListbuilderContainer .pkp_controllers_grid').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(400);
    };
    const deleteOption = async (question, option, label) => {
        await openItemEdit(question);
        const o = {before: await optionRows()};
        const del = forms.responseOptionRemove(option);
        await forms.responseOptionRow(option).first().hover().catch(() => {});
        dialogs.splice(0);
        await del.click();
        await idle(page); await sleep(300);
        o.dialogsOnDelete = dialogs.splice(0);
        o.afterDelete = await optionRows();
        o.snap = (await snap(`${label}-deleted`)).label;
        const saved = page.waitForResponse((r) => r.url().includes('/update-review-form-element') && r.request().method() === 'POST', {timeout: 15000}).catch(() => null);
        await forms.itemSaveButton.click();
        const resp = await saved;
        const body = resp ? await resp.json().catch(() => null) : null;
        o.save = {status: resp && resp.status(), refused: body && body.status === false};
        await forms.itemForm.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page);
        return o;
    };

    // ------------------------------------------------------------ the reviewer's step 3 (I1218's idiom)
    const wizard = () => new ReviewWizardPage(page, cp, {privateBoxLabel: ojs ? 'For editor' : 'For editor only'});
    const step3Read = async () => page.locator('#reviewStep3Form').evaluate((f, qs) => {
        const res = {};
        for (const q of qs) {
            const secs = [...f.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
            const s = secs[secs.length - 1];
            if (!s) continue;
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = {offered: [...s.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}${i.checked ? ' [x]' : ''}${i.disabled ? ' (disabled)' : ''}`),
                text: [...s.querySelectorAll('input[type=text], textarea')].map((x) => `${x.name}=${JSON.stringify(x.value)}`)};
        }
        return res;
    }, QS).catch((e) => ({error: flat(e.message, 200)}));
    const answer = async (k) => {
        const f = page.locator('#reviewStep3Form');
        for (const [key, val] of Object.entries(ANSWERS[k])) {
            const q = Q[key];
            const sec = f.locator('.section').filter({hasText: q.question}).last();
            if (q.kind === 'radio') await sec.getByRole('radio', {name: val, exact: true}).check();
            else if (q.kind === 'checkbox') for (const v of val) await sec.getByRole('checkbox', {name: v, exact: true}).check();
            else await sec.locator('input[type=text]').first().fill(val);
        }
    };
    const toStep3 = async () => {
        const w = wizard();
        for (let i = 0; i < 5; i++) {
            if (await page.getByRole('button', {name: 'Submit Review', exact: true}).isVisible().catch(() => false)) break;
            if (await w.acceptButton.isVisible().catch(() => false)) await w.accept();
            else if (await w.saveAndContinueButton.isVisible().catch(() => false)) { await w.saveAndContinueButton.click(); await idle(page); await sleep(600); }
            else if (await w.continueToStep3Button.isVisible().catch(() => false)) { await w.continueToStep3Button.click(); await idle(page); await sleep(600); }
            else await sleep(1000);
        }
        await page.getByRole('button', {name: 'Submit Review', exact: true}).waitFor({timeout: T});
        await idle(page);
    };
    const submitReview = async (label) => {
        dialogs.splice(0); takeNet();
        await page.getByRole('button', {name: 'Submit Review', exact: true}).click();
        const confirm = page.getByRole('dialog').filter({hasText: 'Are you sure you want to submit this review?'});
        if (await confirm.waitFor({timeout: 8000}).then(() => true).catch(() => false)) await confirm.getByRole('button', {name: 'OK', exact: true}).click();
        const notices = await watch(3500);
        await idle(page); await sleep(1200);
        return {notices, completed: await page.getByRole('heading', {name: 'Review Submitted'}).isVisible().catch(() => false),
            posted: takeNet().filter((x) => x.body && /reviewFormResponses/.test(x.body)).map((x) => decodeURIComponent((x.body || '').replace(/\+/g, ' ')).split('&').filter((kv) => /^reviewFormResponses/.test(kv))),
            snap: (await snap(label)).label};
    };
    const ownPage = async (k, label) => {
        await as(k);
        await page.goto(app.url(`/index.php/${cp}/en/reviewer/submission/${S1}`)); await idle(page);
        const tab3 = page.getByRole('tab', {name: /3\.|Step 3|Download & Review/}).first();
        if (await tab3.count()) { await tab3.click().catch(() => {}); await idle(page); await sleep(800); }
        const o = {step3: await step3Read(), snap: (await snap(label)).label};
        await out();
        return o;
    };
    const responsesOf = (k) => sql(app, `select r.review_form_element_id||'|'||coalesce(r.response_type,'null')||'|'||coalesce(r.response_value,'null') from review_form_responses r where r.review_id=(select review_id from review_assignments where submission_id=${S1} and reviewer_id=(select user_id from users where username='${U[k]}') order by review_id desc limit 1) order by r.review_form_element_id`).split('\n');
    const assignmentOf = (k) => sql(app, `select review_id||'|form='||coalesce(review_form_id::text,'null')||'|completed='||coalesce(date_completed::text,'null')||'|modified='||coalesce(last_modified::text,'null')||'|by='||coalesce(last_modified_by_id::text,'null')||'|rec='||coalesce(reviewer_recommendation_id::text,'null') from review_assignments where submission_id=${S1} and reviewer_id=(select user_id from users where username='${U[k]}') order by review_id desc limit 1`);
    const commentOf = (k) => sql(app, `select coalesce(c.comments,'') from submission_comments c where c.submission_id=${S1} and c.author_id=(select user_id from users where username='${U[k]}') order by c.comment_id`);

    // ------------------------------------------------------------ the editor's windows
    const wfUrl = () => app.url(`/index.php/${cp}/en/dashboard/editorial?workflowSubmissionId=${S1}`);
    const reviewersTable = () => page.getByRole('table', {name: 'Reviewers', exact: true});
    const openWf = async () => {
        await page.goto('about:blank'); await page.goto(wfUrl()); await idle(page);
        await reviewersTable().waitFor({timeout: T}).catch(() => log('no Reviewers table'));
        await idle(page);
    };
    const revRow = (k) => reviewersTable().getByRole('row').filter({hasText: full(k)}).first();
    const rd = () => page.getByRole('dialog', {name: /^Review Details:/}).last();
    const mr = () => page.getByRole('dialog', {name: 'Modify Review'}).last();
    const settleRD = async () => {
        await rd().waitFor({timeout: T});
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).and(page.locator(':enabled')).waitFor({timeout: T}).catch(() => log('RD not settled'));
        await idle(page); await sleep(800);
    };
    const openRD = async (k) => {
        const row = revRow(k);
        await row.waitFor({timeout: T});
        const o = {row: flat(await row.innerText(), 300)};
        const read = row.getByRole('button', {name: 'Read Review', exact: true});
        if (await read.count()) { o.via = 'Read Review'; await read.click(); } else { o.via = 'More Actions › Review Details'; await RS.clickRowAction(page, row, 'Review Details'); }
        await settleRD();
        return o;
    };
    const closeRD = async () => {
        await rd().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
        await rd().waitFor({state: 'hidden', timeout: 15000}).catch(() => {});
        await sleep(1000); await idle(page);
    };
    const openMR = async () => {
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).click();
        const conf = page.locator('[data-cy="dialog"]').filter({hasText: 'Modify this review?'}).last();
        if (await conf.waitFor({timeout: 8000}).then(() => true).catch(() => false)) await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
        await mr().waitFor({timeout: T});
        await mr().getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T}).catch(() => {});
        await page.waitForFunction(() => { const m = window.tinymce || window.tinyMCE; const eds = m ? m.get() : []; return eds.filter((e) => e.getContainer() && e.getContainer().getClientRects().length).every((e) => e.initialized); }, null, {timeout: T}).catch(() => {});
        await idle(page); await sleep(800);
    };
    const mrField = (q) => mr().locator('fieldset, .pkpFormField, [role=group]').filter({hasText: q}).last();
    const mrAnswers = () => mr().evaluate((el, qs) => {
        const res = {};
        for (const q of qs) {
            const groups = [...el.querySelectorAll('fieldset, .pkpFormField, [role=group]')].filter((g) => g.innerText.includes(q));
            const g = groups[groups.length - 1];
            if (!g) continue;
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = [...g.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}${i.checked ? ' [x]' : ''}`);
        }
        const rec = el.querySelector('select');
        return {answers: res, recommendation: rec ? (rec.selectedOptions[0] ? rec.selectedOptions[0].textContent.trim() : `(index ${rec.selectedIndex})`) : null};
    }, QS).catch((e) => ({error: flat(e.message, 200)}));
    // "Save Changes" pressed alone; the notices polled for 5 s, the POST, the windows after
    const saveMR = async (label) => {
        const gone = await noticesGone();
        takeNet(); dialogs.splice(0);
        const btn = mr().getByRole('button', {name: 'Save Changes', exact: true});
        const o = {at: new Date().toISOString(), earlierNoticesGone: gone, disabled: await btn.isDisabled().catch(() => null)};
        const notices = watch(5000);
        await btn.click({timeout: 10000}).catch((e) => { o.clickError = flat(e.message, 120); });
        o.notices = await notices;
        await idle(page); await sleep(800);
        o.mrOpen = await mr().isVisible().catch(() => false);
        o.fieldErrors = (await mr().locator('.pkpFormField__error, .pkpFieldError, .pkpFormErrors').allInnerTexts().catch(() => [])).map((x) => flat(x, 300)).filter(Boolean);
        o.net = takeNet().map((x) => ({m: x.m, u: x.u, s: x.s, body: x.body, resp: x.resp}));
        o.dialogs = dialogs.splice(0);
        const s = await snap(label);
        o.snap = s.label; o.screenNotices = s.notices;
        o.rdOpen = await rd().isVisible().catch(() => false);
        o.rdText = o.mrOpen ? null : (o.rdOpen ? flat(await rd().innerText().catch(() => null), 2500) : null);
        return o;
    };
    const cancelMR = async ({answer = 'Yes'} = {}) => {
        if (!(await mr().isVisible().catch(() => false))) return {open: false};
        dialogs.splice(0);
        await mr().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
        await sleep(1200);
        const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        const o = {warning: (await warn.isVisible().catch(() => false)) ? flat(await warn.innerText(), 300) : null};
        if (o.warning) {
            o.buttons = (await warn.getByRole('button').allInnerTexts()).map((x) => x.trim());
            o.snap = (await snap('mr-cancel-warning')).label;
            await warn.getByRole('button', {name: answer, exact: true}).click().catch(() => {});
            o.answered = answer;
            await sleep(1000);
        }
        o.dialogs = dialogs.splice(0);
        o.closed = !(await mr().isVisible().catch(() => false));
        return o;
    };
    const typeComment = async (text) => {
        const fr = mr().locator('iframe[id^="reviewDetailsForm-comments-control"]').first();
        await loc(page, 'Modify Review: the "For author and editor" comment box', fr);
        await fr.contentFrame().locator('body').click();
        await page.keyboard.press('Control+End');
        await page.keyboard.type(text, {delay: 40});
        await sleep(400);
        // blur the box, as a person moving to the button does
        await mr().getByRole('heading').first().click().catch(() => {});
        await sleep(300);
    };

    let S1 = null;
    try {
        // ============================================================ mg deletes Beta from GQ1 and GQ2
        if (!REQ) await sect('build', async () => {
            await as('mg');
            await settings.goto('Review Forms'); await idle(page); await forms.grid.waitFor({timeout: T}); await idle(page);
            await snap('mg-review-forms');
            await pastLegacyModalCleanup(page).catch(() => {});
            await waitForJQueryIdle(page).catch(() => {});
            const controls = await forms.rowControls(forms.row(gap).first());
            await forms.control(controls, 'Edit').click();
            await forms.windowHeading().waitFor({timeout: T});
            await idle(page);
            await forms.openWindowTab('Form Items');
            await idle(page);
            const B = {};
            B.GQ1 = await deleteOption(Q.GQ1.question, 'Beta', 'mg-gq1');
            B.GQ2 = await deleteOption(Q.GQ2.question, 'Beta', 'mg-gq2');
            B.stored = storedOptions();
            fact('build', B);
            await out();
        });

        // ============================================================ S1 with its four requests
        const sub = await app.api.createSubmission({tag: `${t}s1`, context: cp, submitter: U.au, title: `I1221 S1 ${t}`,
            decisions: ['sendExternalReview'], reviewRounds: [{reviewers: REQ ? [{username: U.rR, status: 'accepted', reviewForm: req}] : [
                {username: U.rN, status: 'completed', comments: 'I1221 reviewer comment N.', ...(ojs ? {recommendation: 'accept'} : {})},
                {username: U.rC, status: 'accepted', reviewForm: clean},
                {username: U.rG1, status: 'accepted', reviewForm: gap},
                {username: U.rG2, status: 'accepted', reviewForm: gap}]}]});
        S1 = sub.submissionId;
        fact('S1', {id: S1});

        // ============================================================ rC, rG1, rG2 answer on screen
        await sect('review', async () => {
            const R = {};
            for (const k of REQ ? ['rR'] : ['rC', 'rG1', 'rG2']) {
                await as(k);
                await wizard().goto(S1);
                await toStep3();
                R[k] = {step3: await step3Read()};
                await answer(k);
                if (ojs) await page.locator('select#reviewerRecommendationId').selectOption({label: 'Accept Submission'});
                R[k].submit = await submitReview(`review-${k}-submitted`);
                R[k].stored = responsesOf(k);
                await out();
            }
            fact('review', R);
        });

        await as('ed');
        // ============================================================ PART=required: the required question emptied
        if (REQ) {
            await sect('R', async () => {
                const o = {before: responsesOf('rR')};
                await openWf();
                o.rd = await openRD('rR');
                o.rdSnap = (await snap('R-rd')).label;
                await openMR();
                o.open = {snap: (await snap('R-mr-open')).label, field: flat(await mrField(Q.RQ1.question).innerText().catch(() => null), 300)};
                const box = mrField(Q.RQ1.question).locator('input[type=text], textarea').first();
                await loc(page, 'Modify Review: a required single-line question\'s box', box);
                await box.click();
                await page.keyboard.press('Control+a');
                await page.keyboard.press('Delete');
                await sleep(400);
                await mr().getByRole('heading').first().click().catch(() => {});
                await sleep(300);
                o.save = await saveMR('R-saved-empty');
                o.save.field = flat(await mrField(Q.RQ1.question).innerText().catch(() => null), 400);
                o.save.fieldErrorUnder = (await mrField(Q.RQ1.question).locator('.pkpFormField__error, .pkpFieldError').allInnerTexts().catch(() => [])).map((x) => flat(x, 200));
                o.storedAfter = responsesOf('rR');
                o.cancel = await cancelMR();
                await closeRD();
                await openWf();
                await openRD('rR');
                const r = await snap('R-rd-reloaded');
                o.reloaded = flat(r.dialog, 2500);
                await closeRD();
                fact('R', o);
            });
            await out();
            return;
        }
        // ============================================================ N: a review with no form
        await sect('N', async () => {
            const o = {};
            await openWf();
            await snap('ed-workflow');
            o.rd = await openRD('rN');
            o.rdSnap = (await snap('N-rd')).label;
            await openMR();
            o.mrSnap = (await snap('N-mr-open')).label;
            // the edit window's own "Download Review Form" (Rule 14b names no such control there): pressed, read, pressed again
            await sect('N-download', async () => {
                const dl = mr().getByRole('button', {name: 'Download Review Form', exact: true});
                o.download = {count: await dl.count()};
                if (!o.download.count) return;
                await loc(page, 'Modify Review: "Download Review Form"', dl);
                await dl.first().click();
                await page.getByRole('menuitem').first().waitFor({timeout: 10000}).catch(() => {});
                o.download.items = (await page.getByRole('menuitem').allInnerTexts().catch(() => [])).map((x) => flat(x, 80));
                o.download.snap = (await snap('N-mr-download-menu')).label;
                await dl.first().click();
                await sleep(600);
                o.download.closed = !(await page.getByRole('menuitem').first().isVisible().catch(() => false));
                o.download.mrStillOpen = await mr().isVisible().catch(() => false);
            });
            await loc(page, 'Modify Review: "Save Changes"', mr().getByRole('button', {name: 'Save Changes', exact: true}));
            o.N0 = await saveMR('N0-saved-nochange');
            if (o.N0.mrOpen) o.N0.cancel = await cancelMR();
            o.N0.stored = {assignment: assignmentOf('rN'), comment: commentOf('rN')};
            // the view window after the no-change save, read again after a reload
            await closeRD();
            await openWf();
            await openRD('rN');
            const r0 = await snap('N0-rd-reloaded');
            o.N0.reloaded = {snap: r0.label, text: r0.dialog};
            await openMR();
            await typeComment(' Edited by the editor.');
            o.N1 = await saveMR('N1-saved-change');
            if (o.N1.mrOpen) o.N1.cancel = await cancelMR();
            o.N1.stored = {assignment: assignmentOf('rN'), comment: commentOf('rN')};
            await closeRD();
            await page.reload(); await idle(page);
            await openWf();
            await openRD('rN');
            const r = await snap('N1-rd-reloaded');
            o.N1.reloaded = {snap: r.label, text: r.dialog};
            await closeRD();
            fact('N', o);
        });

        // ============================================================ C: a review on a form with nothing deleted
        await sect('C', async () => {
            const o = {};
            await openWf();
            o.rd = await openRD('rC');
            o.rdSnap = (await snap('C-rd')).label;
            await openMR();
            o.open = await mrAnswers();
            o.mrSnap = (await snap('C-mr-open')).label;
            o.C0 = await saveMR('C0-saved-nochange');
            if (o.C0.mrOpen) o.C0.cancel = await cancelMR();
            o.C0.stored = {responses: responsesOf('rC'), assignment: assignmentOf('rC')};
            if (!(await rd().isVisible().catch(() => false))) await openRD('rC');
            await openMR();
            await mrField(Q.CQ1.question).getByRole('radio', {name: 'Alpha', exact: true}).check({force: true});
            o.C1picked = await mrAnswers();
            o.C1 = await saveMR('C1-saved-change');
            if (o.C1.mrOpen) o.C1.cancel = await cancelMR();
            o.C1.stored = {responses: responsesOf('rC'), assignment: assignmentOf('rC')};
            // left unsaved: Delta picked, the window's "Cancel"
            if (!(await rd().isVisible().catch(() => false))) await openRD('rC');
            await openMR();
            await mrField(Q.CQ1.question).getByRole('radio', {name: 'Delta', exact: true}).check({force: true});
            await noticesGone();
            o.CX = await cancelMR({answer: 'Yes'});
            o.CX.after = (await snap('CX-cancelled')).label;
            o.CX.notices = await watch(1500);
            o.CX.stored = responsesOf('rC');
            await closeRD();
            fact('C', o);
        });

        // ============================================================ G1: the radio answer right after the deleted row
        await sect('G1', async () => {
            const o = {before: responsesOf('rG1')};
            await openWf();
            o.rd = await openRD('rG1');
            const r = await snap('G1-rd');
            o.rdSnap = r.label; o.rdText = r.dialog;
            await openMR();
            o.open = await mrAnswers();
            o.mrSnap = (await snap('G1-mr-open')).label;
            o.save0 = await saveMR('G1-saved-nochange');
            if (o.save0.mrOpen) {
                // the refusal summary's "Jump to next error", pressed alone
                const jump = mr().getByRole('button', {name: 'Jump to next error', exact: true});
                o.jump = {count: await jump.count()};
                if (o.jump.count) {
                    await loc(page, 'Modify Review: the refusal summary\'s "Jump to next error"', jump);
                    const before = await mr().evaluate((el) => ({focus: document.activeElement ? `${document.activeElement.tagName}#${document.activeElement.id || ''}` : null, scroll: [...el.querySelectorAll('*')].map((x) => x.scrollTop).reduce((a, b) => a + b, 0)}));
                    await jump.first().click().catch((e) => { o.jump.error = flat(e.message, 120); });
                    await sleep(800);
                    o.jump.before = before;
                    o.jump.after = await mr().evaluate((el) => ({focus: document.activeElement ? `${document.activeElement.tagName}#${document.activeElement.id || ''} ${(document.activeElement.innerText || document.activeElement.value || '').slice(0, 60)}` : null, scroll: [...el.querySelectorAll('*')].map((x) => x.scrollTop).reduce((a, b) => a + b, 0)}));
                    o.jump.snap = (await snap('G1-jump-to-error')).label;
                }
                await mrField(Q.GQ1.question).getByRole('radio', {name: 'Gamma', exact: true}).check({force: true});
                o.picked = await mrAnswers();
                o.save1 = await saveMR('G1-saved-gamma');
                o.stored1 = responsesOf('rG1');
                if (o.save1.mrOpen) {
                    o.cancel1 = await cancelMR();
                    if (!(await rd().isVisible().catch(() => false))) await openRD('rG1');
                    await openMR();
                    o.fresh = await mrAnswers();
                    await mrField(Q.GQ1.question).getByRole('radio', {name: 'Gamma', exact: true}).check({force: true});
                    o.save2 = await saveMR('G1-fresh-saved-gamma');
                    if (o.save2.mrOpen) o.cancel2 = await cancelMR();
                }
            }
            o.after = responsesOf('rG1');
            if (await rd().isVisible().catch(() => false)) await closeRD();
            await openWf();
            await openRD('rG1');
            const a = await snap('G1-rd-after');
            o.rdAfter = a.dialog;
            await closeRD();
            fact('G1', o);
        });

        // ============================================================ G2: the checkbox answer right after the deleted row
        await sect('G2', async () => {
            const o = {before: responsesOf('rG2')};
            await openWf();
            o.rd = await openRD('rG2');
            const r = await snap('G2-rd');
            o.rdSnap = r.label; o.rdText = r.dialog;
            await openMR();
            o.open = await mrAnswers();
            o.mrSnap = (await snap('G2-mr-open')).label;
            o.save0 = await saveMR('G2-saved-nochange');
            if (o.save0.mrOpen) {
                const box = mrField(Q.GQ2.question).getByRole('checkbox', {name: 'Gamma', exact: true});
                if (!(await box.isChecked().catch(() => true))) await box.check({force: true});
                o.ticked = await mrAnswers();
                o.save1 = await saveMR('G2-saved-gamma');
                o.stored1 = responsesOf('rG2');
                if (o.save1.mrOpen) {
                    o.cancel1 = await cancelMR();
                    if (!(await rd().isVisible().catch(() => false))) await openRD('rG2');
                    await openMR();
                    o.fresh = await mrAnswers();
                    const b2 = mrField(Q.GQ2.question).getByRole('checkbox', {name: 'Gamma', exact: true});
                    if (!(await b2.isChecked().catch(() => true))) await b2.check({force: true});
                    o.freshTicked = await mrAnswers();
                    o.save2 = await saveMR('G2-fresh-saved-gamma');
                    if (o.save2.mrOpen) o.cancel2 = await cancelMR();
                }
            }
            o.after = responsesOf('rG2');
            if (await rd().isVisible().catch(() => false)) await closeRD();
            fact('G2', o);
        });

        // ============================================================ the Activity Log
        await sect('log', async () => {
            await openWf();
            await page.getByRole('button', {name: 'Activity Log', exact: true}).click();
            const lg = page.getByRole('dialog').filter({hasText: 'Activity Log & Notes'}).last();
            await lg.locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
            await idle(page); await sleep(800);
            const lines = (await lg.locator('tr.gridRow').allInnerTexts().catch(() => [])).map((x) => flat(x, 300));
            const L = {lines, snap: (await snap('ed-activity-log')).label, vc: []};
            // each review-form line's "View changes" (the row's arrow, then the link): the newest is rG1's re-pick
            const rows = lg.locator('tr.gridRow').filter({hasText: 'Review Form. Select "View changes"'});
            const count = await rows.count();
            for (let i = 0; i < count; i++) {
                const v = {line: flat(await rows.nth(i).innerText(), 300)};
                await rows.nth(i).locator('a.show_extras').click().catch(() => {});
                await sleep(600);
                const link = rows.nth(i).locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'View changes'}).first();
                if (await link.count()) {
                    await link.click();
                    const w = page.getByRole('dialog').filter({hasText: /Updated Form Responses|Previous Form Responses/}).last();
                    await w.waitFor({timeout: T}).catch(() => {});
                    await idle(page); await sleep(800);
                    v.window = await w.evaluate((el) => {
                        const parts = {};
                        for (const h of el.querySelectorAll('h1')) {
                            const res = {};
                            for (const div of h.parentElement.querySelectorAll('form > div')) {
                                const q = (div.querySelector('label p, label') || {}).innerText?.trim();
                                if (!q) continue;
                                res[q] = {checked: [...div.querySelectorAll('input:checked')].map((x) => (x.closest('label') || x.parentElement).innerText.trim()),
                                    values: [...div.querySelectorAll('input[type=text], textarea')].map((x) => x.value)};
                            }
                            parts[h.innerText.trim()] = res;
                        }
                        return parts;
                    }).catch((e) => ({error: flat(e.message, 200)}));
                    v.snap = (await snap(`ed-log-view-changes-${i}`)).label;
                    await w.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                    await sleep(800);
                }
                L.vc.push(v);
            }
            fact('log', L);
            await lg.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
            await sleep(800);
        });

        // ============================================================ the decision letter
        await sect('letter', async () => {
            await openWf();
            await page.getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
            await page.waitForURL((u) => /\/decision\/record\//.test(u.pathname), {timeout: T});
            await idle(page);
            await expect(page.locator('.composer__loadingTemplateMask')).toHaveCount(0, {timeout: T});
            await page.waitForFunction(() => { const tm = window.tinymce; return !!(tm && (tm.get() || []).some((e) => e.initialized && e.getContainer() && e.getContainer().getClientRects().length && e.getContent().length > 20)); }, null, {timeout: T});
            await sleep(1500);
            const letter = await page.evaluate(() => { const e = (window.tinymce.get() || []).find((x) => x.getContainer() && x.getContainer().getClientRects().length); return e ? e.getContent({format: 'text'}) : null; });
            const s = await snap('ed-decline-letter');
            fact('letter', {snap: s.label, text: flat(letter, 6000)});
            await page.locator('.decision__footer').getByRole('button', {name: 'Cancel', exact: true}).click();
            const cdlg = page.getByRole('dialog').filter({hasText: /cancel/i}).last();
            await cdlg.waitFor({timeout: T});
            await cdlg.getByRole('button', {name: 'Cancel Decision', exact: true}).click();
            await page.waitForURL((u) => /\/dashboard\/editorial/.test(u.pathname), {timeout: T}).catch(() => {});
            await idle(page);
        });
        await out();

        // ============================================================ the reviewers' own pages
        await sect('own', async () => {
            fact('own', {rG1: await ownPage('rG1', 'own-rg1'), rG2: await ownPage('rG2', 'own-rg2')});
        });
        fact('events', sql(app, `select l.log_id||'|'||l.event_type||'|'||l.assoc_id||'|'||coalesce(l.message,'') from event_log l where l.assoc_type=517 and l.assoc_id in (select review_id from review_assignments where submission_id=${S1}) order by l.log_id`).split('\n'));
        if (RUN === 'r1') note(`[ccI1221 ${N}] Modify Review "Save Changes": read the page notice in the toast stack only (\`.app__notifications .pkpNotification\`), polled from the press for 5 s after the earlier ones are gone; the Review Details window carries .pkpNotification-styled lines of its own ("Review Submitted: …", "Submitted recommendation: …") that a page-wide .pkpNotification sweep takes for notices.`);
    } finally {
        record('facts', {failed: facts.failed}, {merge: true});
    }
});
