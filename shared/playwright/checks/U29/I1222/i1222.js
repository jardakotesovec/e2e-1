// U29 claim check, chunk I1222 (housekeeping 2026-12-22): the incidentals row of 2026-12-21 on "Modify Review" ›
// "Save Changes" for a review whose radio or checkbox answer sits on the row after a deleted one, and the spec
// lines it bears on: Rule 14b and register A22 of docs/specs/U29-review-setup-and-review-forms.md.
//
// OJS and OMP `main`, the slot's campaign fleet (OPS has no review stage: the script records its Workflow Settings
// tabs and returns). Each run seeds its own scratch context (open review mode) through the test API: mg (manager), ed
// (editor), se (section/series editor, a participant of S1), au (author), reviewers rN and r1 to r6. The forms, each
// choice question with the options Alpha Beta Gamma Delta, mg deleting one on screen before any request carries them:
//   "I1222 Radio"  RQ radio (Beta deleted), RT line      "I1222 Check"  CQ checkboxes (Beta deleted), CT line
//   "I1222 Mixed"  MR radio, MC checkboxes, MD drop-down (Beta deleted), ML radio (Delta, the last row, deleted)
// S1, External Review round 1, the reviewers answering on screen (OJS: "Accept Submission"):
//   rN completed (seeded, no form)      r1 Radio: Gamma         r2 Check: Gamma       r3 Mixed: Delta, Gamma+Delta,
//   Delta, ML Gamma     r4 Radio: Delta      r5 Check: Delta       r6 Mixed: Alpha everywhere
// Then:
//   edited   mg: the Radio form's row controls once requests carry it; its "Copy" and the copy's item window
//   read     ed: "Read Review" of r1 to r6 (what Review Details shows per question)
//   xml      ed: rN's PDF first (U27 A49), then each review's "… All Review Sections (XML)" download
//   V1, V2   ed on r1, r2 (the answer on the row after the deleted one, radio alone, checkbox alone): "Save Changes"
//            with nothing changed; in the same window after the refusal Gamma picked, Alpha picked, the line
//            question changed, OJS the recommendation changed, "Save Changes" enabled or not after each; "Cancel" ›
//            "Yes"; a new window with only the line changed; a new window with Gamma picked again; V2 also a new
//            window with Gamma ticked and unticked, and one with Alpha ticked
//   K3       ed on r3 (Mixed): "Save Changes" with nothing changed
//   K4, K5   se on r4, r5 (the answer two rows after the deleted one): "Save Changes" with nothing changed, then with
//            the line changed;  K6 ed on r6 the same with nothing changed
//   log      ed: the Activity Log's review-form lines and their "View changes"
//   letter   ed: "Decline Submission"'s letter (read, then "Cancel" › "Cancel Decision")
//   own      r1 to r6: their own review pages; ed marks r1, r3, r4 complete; au: "Read Review" of the three
// PART=box instead runs build, r6's review and one save: ed ticks Gamma beside r6's Alpha on the checkboxes and saves; what
//   is stored, and what Review Details, r6's own page and au's "Read Review" (after "Mark as Complete") show.
// Run from the repo root, per app, twice (each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U29 PROBE_AGENT=ccI1222 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U29/I1222/i1222.js
//   … the same with omp (and once with ops), and again with PROBE_RUN=r2. No other script or file is read.
// Outputs: .reports/U29/ccI1222/u29i1222-<nnn>-<label>-<run>-<app>.json/.png, facts-<run>-<app>.json and the kit's
// run record. No assertions: the script records, the reader judges. Its helpers follow checks/U27/I1221/i1221.js.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, outFile} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const T = 30000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const OPTS = ['Alpha', 'Beta', 'Gamma', 'Delta'];
const NAMES = {mg: ['Mila', 'Manager'], ed: ['Eddie', 'Editor'], se: ['Selma', 'Sectioned'], au: ['Ana', 'Author'], rN: ['Nora', 'Noform'],
    r1: ['Ray', 'Radiogap'], r2: ['Chet', 'Checkgap'], r3: ['Max', 'Mixedgap'], r4: ['Rhea', 'Radiolast'], r5: ['Cher', 'Checklast'], r6: ['Mia', 'Mixedfirst']};
const ROLES = {mg: ['manager'], ed: ['editor'], se: ['sectionEditor'], au: ['author']};
const full = (k) => NAMES[k].join(' ');
const Q = {
    RQ: {question: 'I1222 RQ radio', kind: 'radio', del: 'Beta'}, RT: {question: 'I1222 RT line', kind: 'text'},
    CQ: {question: 'I1222 CQ checkboxes', kind: 'checkbox', del: 'Beta'}, CT: {question: 'I1222 CT line', kind: 'text'},
    MR: {question: 'I1222 MR radio', kind: 'radio', del: 'Beta'}, MC: {question: 'I1222 MC checkboxes', kind: 'checkbox', del: 'Beta'},
    MD: {question: 'I1222 MD dropdown', kind: 'drop', del: 'Beta'}, ML: {question: 'I1222 ML radio', kind: 'radio', del: 'Delta'},
};
const QS = Object.values(Q).map((x) => x.question);
const TYPES = {radio: 'radiobuttons', checkbox: 'checkboxes', drop: 'dropdownbox', text: 'textfield'};
const FORMS = {Radio: ['RQ', 'RT'], Check: ['CQ', 'CT'], Mixed: ['MR', 'MC', 'MD', 'ML']};
const FORM_OF = {r1: 'Radio', r2: 'Check', r3: 'Mixed', r4: 'Radio', r5: 'Check', r6: 'Mixed'};
const ANSWERS = {
    r1: {RQ: 'Gamma', RT: 'I1222 line one'}, r2: {CQ: ['Gamma'], CT: 'I1222 line two'},
    r3: {MR: 'Delta', MC: ['Gamma', 'Delta'], MD: 'Delta', ML: 'Gamma'},
    r4: {RQ: 'Delta', RT: 'I1222 line four'}, r5: {CQ: ['Delta'], CT: 'I1222 line five'},
    r6: {MR: 'Alpha', MC: ['Alpha'], MD: 'Alpha', ML: 'Alpha'},
};
const BOX = process.env.PART === 'box';
const RS_KEYS = BOX ? ['r6'] : Object.keys(ANSWERS);

forEachApp(async (app) => {
    const N = app.name;
    const ojs = N === 'ojs';
    const log = (...a) => console.log(`[${RUN} ${N}]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {run: RUN, app: N, failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 1200)); };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { facts.failed[name] = flat(e.message, 600); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | ')); }
    };
    if (N === 'ops') {
        const {page} = await launch(app);
        await signIn(page, 'manager.maya', {contextPath: 'publicknowledge'}); await idle(page);
        await page.goto(app.url('/index.php/publicknowledge/en/management/settings/workflow')); await idle(page);
        record('ops-workflow-settings', await screen(page)); await shot(page, 'ops-workflow-settings');
        fact('ops', {tabs: (await page.getByRole('tab').allInnerTexts()).map((x) => flat(x, 60)), review: await page.getByRole('tab', {name: 'Review', exact: true}).count()});
        return;
    }

    // ------------------------------------------------------------ seed
    const t = tag('i29i1222');
    const U = {};
    for (const k of Object.keys(NAMES)) U[k] = `${t}${k.toLowerCase()}`;
    const formTitle = (f) => `I1222 ${f} ${t}`;
    const C = await app.api.createContext({
        tag: t, context: {name: `I1222 ${t}`, contactName: 'I1222 Contact', contactEmail: `${t}contact@mail.test`},
        users: Object.keys(NAMES).map((k) => ({username: U[k], roles: ROLES[k] || ['externalReviewer'], givenName: NAMES[k][0], familyName: NAMES[k][1]})),
        review: {defaultReviewMode: 'open'},
        reviewForms: Object.entries(FORMS).map(([f, keys]) => ({title: {en: formTitle(f)}, elements: keys.map((k) => ({
            question: {en: Q[k].question}, type: TYPES[Q[k].kind], ...(Q[k].kind === 'text' ? {} : {options: OPTS})}))})),
    });
    const cp = C.path || t;
    const ctxTable = ojs ? 'journal_id from journals' : 'press_id from presses';
    fact('seed', {context: cp, users: U});
    const storedOptions = () => sql(app, `select e.review_form_element_id||'|'||coalesce((select setting_value from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='question' limit 1),'')||'|'||coalesce((select string_agg(locale||'='||setting_value, ';') from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='possibleResponses'),'(none)') from review_forms f join review_form_elements e on e.review_form_id=f.review_form_id where f.assoc_id=(select ${ctxTable} where path='${cp}') order by f.review_form_id, e.seq`).split('\n');

    const {page} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300)}); await d.accept().catch(() => {}); });
    const net = [];
    page.on('response', async (r) => {
        const u = r.url();
        if (r.request().method() === 'GET' || !/reviewAssignments\/\d+\/review/.test(u)) return;
        let resp = null;
        try { resp = flat(await r.text(), 500); } catch (e) { resp = '(unread)'; }
        net.push({s: r.status(), body: flat(r.request().postData(), 700), resp});
    });
    const takeNet = () => net.splice(0);

    let n = 0;
    const snap = async (name) => {
        const label = `u29i1222-${String(++n).padStart(3, '0')}-${name}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        record(label, s); await shot(page, label).catch(() => {});
        return {label: `${label}-${RUN}-${N}`, notices: s.notices, dialog: s.text && s.text.dialog ? flat(s.text.dialog, 3000) : null};
    };
    const as = async (k) => { await signIn(page, U[k], {contextPath: cp}); await idle(page); };
    const out = async () => { await signOut(page).catch(() => {}); };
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

    // ------------------------------------------------------------ the form editor
    const optionRows = () => forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('input[type="text"]')].map((i) => i.value).filter(Boolean).join(' | ') || tr.innerText.trim().replace(/\s+/g, ' ')));
    const openFormItems = async (row) => {
        const ctrls = await forms.rowControls(row);
        await forms.control(ctrls, 'Edit').click();
        await forms.windowHeading().waitFor({timeout: T}); await idle(page);
        await forms.openWindowTab('Form Items'); await idle(page);
    };
    const gotoForms = async () => {
        await page.goto('about:blank'); await settings.goto('Review Forms'); await idle(page);
        await forms.grid.waitFor({timeout: T}); await idle(page);
        await pastLegacyModalCleanup(page).catch(() => {}); await waitForJQueryIdle(page).catch(() => {});
    };
    const openItemEdit = async (question) => {
        await pastLegacyModalCleanup(page).catch(() => {});
        const ctrls = await forms.rowControls(forms.itemRow(question).first());
        await forms.control(ctrls, 'Edit').click();
        await forms.itemForm.waitFor({timeout: T});
        await forms.awaitItemWindowReady();
        await forms.itemForm.locator('#elementOptionsListbuilderContainer .pkp_controllers_grid, #elementOptionsListbuilderContainer table').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(400);
    };
    const deleteOption = async (k) => {
        const {question, del} = Q[k];
        await openItemEdit(question);
        const o = {before: await optionRows()};
        await forms.responseOptionRow(del).first().hover().catch(() => {});
        dialogs.splice(0);
        await forms.responseOptionRemove(del).click();
        await forms.itemForm.locator('tr.gridRowDeleted').waitFor({state: 'detached', timeout: 5000}).catch(() => {});
        await sleep(900); await idle(page);
        o.dialogs = dialogs.splice(0); o.after = await optionRows(); o.snap = (await snap(`mg-${k}-deleted`)).label;
        await forms.saveOpenItem();
        return o;
    };

    // ------------------------------------------------------------ the reviewer's step 3
    const wizard = () => new ReviewWizardPage(page, cp, {privateBoxLabel: ojs ? 'For editor' : 'For editor only'});
    const readForm = (sel) => page.locator(sel).last().evaluate((f, qs) => {
        const res = {};
        for (const q of qs) {
            const secs = [...f.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
            const s = secs[secs.length - 1];
            if (!s) continue;
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = {offered: [...s.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}${i.checked ? ' [x]' : ''}`),
                select: [...s.querySelectorAll('select')].map((x) => (x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null)),
                text: [...s.querySelectorAll('input[type=text], textarea')].map((x) => x.value)};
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
            else if (q.kind === 'drop') await sec.locator('select').first().selectOption({label: val});
            else await sec.locator('input[type=text]').first().fill(val);
        }
    };
    const submitVisible = () => page.getByRole('button', {name: 'Submit Review', exact: true}).isVisible().catch(() => false);
    const toStep3 = async () => {
        const w = wizard();
        for (let i = 0; i < 6 && !(await submitVisible()); i++) {
            if (await w.acceptButton.isVisible().catch(() => false)) await w.accept();
            else if (await w.saveAndContinueButton.isVisible().catch(() => false)) { await w.saveAndContinueButton.click(); await idle(page); await sleep(600); }
            else if (await w.continueToStep3Button.isVisible().catch(() => false)) { await w.continueToStep3Button.click(); await idle(page); await sleep(600); }
            else await sleep(1000);
        }
        await page.getByRole('button', {name: 'Submit Review', exact: true}).waitFor({timeout: T});
        await idle(page);
    };
    const submitReview = async (label) => {
        await page.getByRole('button', {name: 'Submit Review', exact: true}).click();
        const confirm = page.getByRole('dialog').filter({hasText: 'Are you sure you want to submit this review?'});
        if (await confirm.waitFor({timeout: 8000}).then(() => true).catch(() => false)) await confirm.getByRole('button', {name: 'OK', exact: true}).click();
        await page.getByRole('heading', {name: 'Review Submitted'}).waitFor({timeout: 20000}).catch(() => {});
        await idle(page);
        return {completed: await page.getByRole('heading', {name: 'Review Submitted'}).isVisible().catch(() => false), snap: (await snap(label)).label};
    };
    const ownPage = async (k) => {
        await as(k);
        await page.goto(app.url(`/index.php/${cp}/en/reviewer/submission/${S1}`)); await idle(page);
        const tab3 = page.getByRole('tab', {name: /3\.|Step 3|Download & Review/}).first();
        if (await tab3.count()) { await tab3.click().catch(() => {}); await idle(page); await sleep(800); }
        const o = {answers: await readForm('#reviewStep3Form'), snap: (await snap(`own-${k}`)).label};
        await out();
        return o;
    };
    const responsesOf = (k) => sql(app, `select (select setting_value from review_form_element_settings x where x.review_form_element_id=r.review_form_element_id and x.setting_name='question' limit 1)||'|'||coalesce(r.response_value,'null') from review_form_responses r where r.review_id=(select review_id from review_assignments where submission_id=${S1} and reviewer_id=(select user_id from users where username='${U[k]}') order by review_id desc limit 1) order by r.review_form_element_id`).split('\n').map((x) => flat(x.replace(/<[^>]+>/g, ''), 200));

    // ------------------------------------------------------------ the editor's windows
    const reviewersTable = () => page.getByRole('table', {name: 'Reviewers', exact: true});
    const openWf = async () => {
        await page.goto('about:blank'); await page.goto(app.url(`/index.php/${cp}/en/dashboard/editorial?workflowSubmissionId=${S1}`)); await idle(page);
        await reviewersTable().waitFor({timeout: T}).catch(() => log('no Reviewers table'));
        await idle(page);
    };
    const rd = () => page.getByRole('dialog', {name: /^Review Details:/}).last();
    const mr = () => page.getByRole('dialog', {name: 'Modify Review'}).last();
    const openRD = async (k) => {
        const row = reviewersTable().getByRole('row').filter({hasText: full(k)}).first();
        await row.waitFor({timeout: T});
        const read = row.getByRole('button', {name: 'Read Review', exact: true});
        if (await read.count()) await read.click(); else await RS.clickRowAction(page, row, 'Review Details');
        await rd().waitFor({timeout: T});
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).and(page.locator(':enabled')).waitFor({timeout: T}).catch(() => log('RD not settled'));
        await idle(page); await sleep(800);
    };
    const closeRD = async () => {
        await rd().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
        await rd().waitFor({state: 'hidden', timeout: 15000}).catch(() => {});
        await sleep(1000); await idle(page);
    };
    // the Review Details text cut at each question
    const perQuestion = (text) => {
        const res = {};
        const at = QS.map((q) => ({q, i: String(text || '').indexOf(q)})).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
        at.forEach((x, i) => { res[x.q] = flat(text.slice(x.i + x.q.length, i + 1 < at.length ? at[i + 1].i : x.i + x.q.length + 80), 120); });
        return res;
    };
    const readRD = async (label) => { const s = await snap(label); return {snap: s.label, shows: perQuestion(s.dialog), text: s.dialog}; };
    const openMR = async () => {
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).click();
        const conf = page.locator('[data-cy="dialog"]').filter({hasText: 'Modify this review?'}).last();
        if (await conf.waitFor({timeout: 8000}).then(() => true).catch(() => false)) await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
        await mr().waitFor({timeout: T});
        await saveBtn().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(1000);
    };
    const saveBtn = () => mr().getByRole('button', {name: 'Save Changes', exact: true});
    const mrField = (k) => mr().locator('fieldset, .pkpFormField, [role=group]').filter({hasText: Q[k].question}).last();
    const mrAnswers = () => mr().evaluate((el, qs) => {
        const res = {};
        for (const q of qs) {
            const groups = [...el.querySelectorAll('fieldset, .pkpFormField, [role=group]')].filter((g) => g.innerText.includes(q));
            const g = groups[groups.length - 1];
            if (!g) continue;
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = [...g.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${lab(i)}${i.checked ? ' [x]' : ''}`)
                .concat([...g.querySelectorAll('select')].map((x) => `select: ${x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : '(none)'}`))
                .concat([...g.querySelectorAll('input[type=text]')].map((x) => `text: ${x.value}`));
        }
        return res;
    }, QS).catch((e) => ({error: flat(e.message, 200)}));
    const footer = () => mr().evaluate((el) => ({
        summary: [...el.querySelectorAll('.pkpFormErrors, .pkpFormPage__footer [class*=rror]')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
        marks: [...el.querySelectorAll('.pkpFieldError, .pkpFormField__error')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
    })).catch(() => null);
    const saveMR = async (label) => {
        await noticesGone();
        takeNet(); dialogs.splice(0);
        const o = {enabledBefore: await saveBtn().isEnabled().catch(() => null)};
        const notices = watch(5000);
        await saveBtn().click({timeout: 10000}).catch((e) => { o.clickError = flat(e.message, 120); });
        o.notices = await notices;
        await idle(page); await sleep(800);
        o.mrOpen = await mr().isVisible().catch(() => false);
        if (o.mrOpen) { o.enabledAfter = await saveBtn().isEnabled().catch(() => null); o.footer = await footer(); }
        o.net = takeNet(); o.dialogs = dialogs.splice(0);
        o.snap = (await snap(label)).label;
        return o;
    };
    const cancelMR = async () => {
        if (!(await mr().isVisible().catch(() => false))) return {open: false};
        dialogs.splice(0);
        await mr().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
        await sleep(1200);
        const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        const o = {warning: (await warn.isVisible().catch(() => false)) ? flat(await warn.innerText(), 300) : null};
        if (o.warning) { await warn.getByRole('button', {name: 'Yes', exact: true}).click().catch(() => {}); await sleep(1000); }
        o.dialogs = dialogs.splice(0);
        o.closed = !(await mr().isVisible().catch(() => false));
        return o;
    };
    const freshMR = async (k) => { await openWf(); await openRD(k); await openMR(); };
    const pick = async (qk, label, on = true) => {
        const role = Q[qk].kind === 'radio' ? 'radio' : 'checkbox';
        const box = mrField(qk).getByRole(role, {name: label, exact: true});
        if (on) await box.check({force: true}); else await box.uncheck({force: true});
        await sleep(400);
    };
    const line = async (qk, text) => {
        const box = mrField(qk).locator('input[type=text]').first();
        await box.click(); await page.keyboard.press('Control+a'); await page.keyboard.type(text, {delay: 15});
        await mr().getByRole('heading').first().click().catch(() => {});
        await sleep(400);
    };

    let S1 = null;
    try {
        await sect('build', async () => {
            await as('mg');
            const B = {};
            for (const [f, keys] of Object.entries(FORMS)) {
                await gotoForms();
                await openFormItems(forms.row(formTitle(f)).first());
                for (const k of keys.filter((x) => Q[x].del)) B[k] = await deleteOption(k);
            }
            B.stored = storedOptions();
            fact('build', B);
            await out();
        });

        const sub = await app.api.createSubmission({tag: `${t}s1`, context: cp, submitter: U.au, title: `I1222 S1 ${t}`,
            decisions: ['sendExternalReview'], participants: [{username: U.se, role: 'sectionEditor'}], reviewRounds: [{reviewers: [
                {username: U.rN, status: 'completed', comments: 'I1222 reviewer comment N.', ...(ojs ? {recommendation: 'accept'} : {})},
                ...RS_KEYS.map((k) => ({username: U[k], status: 'accepted', reviewForm: formTitle(FORM_OF[k])}))]}]});
        S1 = sub.submissionId;
        fact('S1', {id: S1});

        await sect('review', async () => {
            const R = {};
            for (const k of RS_KEYS) await sect(`review-${k}`, async () => {
                await as(k);
                await wizard().goto(S1);
                await toStep3();
                R[k] = {offered: await readForm('#reviewStep3Form')};
                await answer(k);
                if (ojs) await page.locator('select#reviewerRecommendationId').selectOption({label: 'Accept Submission'});
                R[k].submit = await submitReview(`review-${k}-submitted`);
                R[k].stored = responsesOf(k);
                await out();
            });
            fact('review', R);
        });

        if (BOX) {
            await out(); await as('ed');
            await sect('box', async () => {
                const o = {stored: responsesOf('r6')};
                await freshMR('r6');
                await pick('MC', 'Gamma');
                o.picked = await mrAnswers();
                o.save = await saveMR('box-gamma-ticked'); o.save.stored = responsesOf('r6');
                await cancelMR();
                await openWf(); await openRD('r6'); o.after = await readRD('box-rd-after');
                await rd().getByRole('button', {name: 'Mark as Complete', exact: true}).click();
                await page.locator('[data-cy="dialog"]').filter({hasText: 'Mark this review as complete?'}).getByRole('button', {name: 'Mark as Complete', exact: true}).click();
                await watch(2500); await idle(page);
                await out();
                o.own = await ownPage('r6');
                await as('au');
                await page.goto(app.url(`/index.php/${cp}/en/dashboard/mySubmissions?workflowSubmissionId=${S1}`)); await idle(page);
                await reviewersTable().waitFor({timeout: T}); await idle(page); await sleep(800);
                await reviewersTable().getByRole('row').filter({hasText: full('r6')}).first().getByRole('button', {name: 'Read Review', exact: true}).click();
                await page.locator('form#readReviewForm').last().waitFor({timeout: T}); await idle(page); await sleep(800);
                o.author = {answers: await readForm('form#readReviewForm'), snap: (await snap('box-author')).label};
                fact('box', o);
            });
            await out();
            return;
        }

        await sect('edited', async () => {
            await as('mg');
            await gotoForms();
            const o = {};
            const ctrls = await forms.rowControls(forms.row(formTitle('Radio')).first());
            o.inUseControls = (await ctrls.getByRole('link').allInnerTexts()).map((x) => flat(x, 40));
            o.snap = (await snap('mg-in-use-controls')).label;
            await forms.control(ctrls, 'Copy').click();
            await forms.answerConfirm(/create a copy of this review form/i);
            await gotoForms();
            const copy = forms.row(formTitle('Radio')).last();
            o.rows = await forms.row(formTitle('Radio')).count();
            o.copyControls = (await (await forms.rowControls(copy)).getByRole('link').allInnerTexts()).map((x) => flat(x, 40));
            await gotoForms();
            await openFormItems(forms.row(formTitle('Radio')).last());
            await openItemEdit(Q.RQ.question);
            o.copyOptions = await optionRows();
            o.removeOffered = await forms.responseOptionRemove('Gamma').count();
            o.copySnap = (await snap('mg-copy-item')).label;
            fact('edited', o);
        });
        await out();

        await as('ed');
        await sect('read', async () => {
            const o = {};
            await openWf();
            await snap('ed-workflow');
            for (const k of RS_KEYS) await sect(`read-${k}`, async () => { await openRD(k); o[k] = await readRD(`read-${k}`); await closeRD(); });
            fact('read', o);
        });

        await sect('xml', async () => {
            const o = {};
            const download = async (k, re) => {
                await openWf(); await openRD(k);
                await rd().getByRole('button', {name: /Download Review Form/}).first().click();
                await page.getByRole('menuitem').first().waitFor({timeout: 10000}).catch(() => {});
                const item = page.getByRole('menuitem').filter({hasText: re}).first();
                const answered = page.waitForResponse((r) => /\/reviews\/\d+\/\d+\/export-(pdf|xml)/.test(r.url()), {timeout: 60000}).catch(() => null);
                const arrived = page.waitForEvent('download', {timeout: 20000}).catch(() => null);
                const res = {pressed: flat(await item.innerText(), 80)};
                await item.click();
                const a = await answered; res.status = a && a.status();
                const d = await arrived;
                if (d) {
                    res.file = d.suggestedFilename();
                    if (/xml$/i.test(res.file)) {
                        const keep = outFile(`review-${k}.xml`);
                        fs.copyFileSync(await d.path(), keep);
                        const xml = fs.readFileSync(keep, 'utf8');
                        res.values = {};
                        for (const q of QS) { const m = new RegExp(`<meta-name>[^<]*${q}[^<]*</meta-name>\\s*(?:<meta-value>([^<]*)</meta-value>|<meta-value\\s*/>)?`).exec(xml); if (m) res.values[q] = m[1] ?? '(no value)'; }
                    }
                } else res.errorWindow = await page.getByRole('dialog', {name: 'Error', exact: true}).count();
                return res;
            };
            await sect('xml-pdf', async () => { o.rNpdf = await download('rN', /All Review Sections.*PDF/i); });
            for (const k of RS_KEYS) await sect(`xml-${k}`, async () => { o[k] = await download(k, /All Review Sections.*XML/i); });
            fact('xml', o);
        });

        // ============================================================ V1, V2: the answer on the row after the deleted one, alone
        const victim = async (name, k, qk, tk) => sect(name, async () => {
            const o = {stored: responsesOf(k)};
            await freshMR(k);
            o.opens = await mrAnswers(); o.opensSnap = (await snap(`${name}-mr-open`)).label;
            o.enabledAtOpen = await saveBtn().isEnabled();
            await loc(page, 'Modify Review: "Save Changes"', saveBtn());
            o.nothingChanged = await saveMR(`${name}-nothing-changed`);
            // the same window, after the refusal
            const same = [];
            const state = async (what) => same.push({after: what, enabled: await saveBtn().isEnabled().catch(() => null), footer: await footer()});
            await pick(qk, 'Gamma'); await state('Gamma picked'); o.sameSnap = (await snap(`${name}-same-window-gamma`)).label;
            await pick(qk, 'Alpha'); await state('Alpha picked');
            await line(tk, 'I1222 line changed'); await state('the line question changed');
            if (ojs) {
                const rec = mr().locator('select').last();
                o.recOptions = (await rec.locator('option').allInnerTexts()).map((x) => flat(x, 60));
                await rec.selectOption({label: 'Decline Submission'}).catch((e) => { o.recError = flat(e.message, 200); });
                await sleep(400); await state('the recommendation changed');
            }
            await sleep(6000); await state('six seconds later');
            o.same = same;
            o.storedAfterSame = responsesOf(k);
            o.cancel = await cancelMR();
            // a new window: only another question changed
            await freshMR(k);
            await line(tk, 'I1222 line changed');
            o.lineOnly = await saveMR(`${name}-new-window-line-only`); o.lineOnly.stored = responsesOf(k);
            await cancelMR();
            if (Q[qk].kind === 'checkbox') {
                await freshMR(k);
                await pick(qk, 'Gamma'); await pick(qk, 'Gamma', false);
                o.untick = await saveMR(`${name}-new-window-ticked-unticked`); o.untick.stored = responsesOf(k);
                await cancelMR();
                await freshMR(k);
                await pick(qk, 'Alpha');
                o.alpha = await saveMR(`${name}-new-window-alpha`); o.alpha.stored = responsesOf(k);
                await cancelMR();
            }
            // a new window: the answer picked again
            await freshMR(k);
            await pick(qk, 'Gamma'); o.picked = await mrAnswers();
            o.gamma = await saveMR(`${name}-new-window-gamma`); o.gamma.stored = responsesOf(k);
            await cancelMR();
            await openWf(); await openRD(k);
            o.after = await readRD(`${name}-rd-after`);
            await closeRD();
            fact(name, o);
        });
        await victim('V1', 'r1', 'RQ', 'RT');
        await victim('V2', 'r2', 'CQ', 'CT');

        // ============================================================ the controls
        const control = async (name, k, tk) => sect(name, async () => {
            const o = {stored: responsesOf(k)};
            await freshMR(k);
            o.opens = await mrAnswers(); o.opensSnap = (await snap(`${name}-mr-open`)).label;
            o.nothingChanged = await saveMR(`${name}-nothing-changed`); o.nothingChanged.stored = responsesOf(k);
            await cancelMR();
            if (tk) {
                await freshMR(k);
                await line(tk, `I1222 line changed by ${name}`);
                o.lineOnly = await saveMR(`${name}-line-only`); o.lineOnly.stored = responsesOf(k);
                await cancelMR();
            }
            await openWf(); await openRD(k);
            o.after = await readRD(`${name}-rd-after`);
            await closeRD();
            fact(name, o);
        });
        await control('K3', 'r3', null);
        await control('K6', 'r6', null);
        await out(); await as('se');
        await control('K4', 'r4', 'RT');
        await control('K5', 'r5', 'CT');
        await out(); await as('ed');

        await sect('log', async () => {
            await openWf();
            await page.getByRole('button', {name: 'Activity Log', exact: true}).click();
            const lg = page.getByRole('dialog').filter({hasText: 'Activity Log & Notes'}).last();
            await lg.locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
            await idle(page); await sleep(800);
            const L = {lines: (await lg.locator('tr.gridRow').allInnerTexts()).map((x) => flat(x, 300)), snap: (await snap('ed-activity-log')).label, vc: []};
            const rows = lg.locator('tr.gridRow').filter({hasText: 'Select "View changes"'});
            for (let i = 0; i < await rows.count(); i++) {
                const v = {line: flat(await rows.nth(i).innerText(), 300)};
                await rows.nth(i).locator('a.show_extras').click().catch(() => {});
                await sleep(600);
                const link = rows.nth(i).locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'View changes'}).first();
                if (await link.count()) {
                    await link.click();
                    const w = page.getByRole('dialog').filter({hasText: /Updated Form Responses|Previous Form Responses/i}).last();
                    await w.waitFor({timeout: T}).catch(() => {});
                    await idle(page); await sleep(800);
                    v.window = await w.evaluate((el) => {
                        const parts = {};
                        for (const h of el.querySelectorAll('h1')) {
                            const res = {};
                            for (const div of h.parentElement.querySelectorAll('form > div')) {
                                const q = (div.querySelector('label p, label') || {}).innerText?.trim();
                                if (!q) continue;
                                res[q] = {checked: [...div.querySelectorAll('input:checked')].map((x) => (x.closest('label') || x.parentElement).innerText.trim()), values: [...div.querySelectorAll('input[type=text], textarea')].map((x) => x.value)};
                            }
                            parts[h.innerText.trim()] = res;
                        }
                        return parts;
                    }).catch((e) => ({error: flat(e.message, 200)}));
                    v.snap = (await snap(`ed-view-changes-${i}`)).label;
                    await w.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                    await sleep(800);
                }
                L.vc.push(v);
            }
            fact('log', L);
        });

        await sect('letter', async () => {
            await openWf();
            await page.getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
            await page.waitForURL((u) => /\/decision\/record\//.test(u.pathname), {timeout: T});
            await idle(page);
            await expect(page.locator('.composer__loadingTemplateMask')).toHaveCount(0, {timeout: T});
            await page.waitForFunction(() => { const tm = window.tinymce; return !!(tm && (tm.get() || []).some((e) => e.initialized && e.getContainer() && e.getContainer().getClientRects().length && e.getContent().length > 20)); }, null, {timeout: T});
            await sleep(1500);
            const letter = await page.evaluate(() => { const e = (window.tinymce.get() || []).find((x) => x.getContainer() && x.getContainer().getClientRects().length); return e ? e.getContent({format: 'text'}) : null; });
            fact('letter', {snap: (await snap('ed-decline-letter')).label, text: flat(letter, 6000)});
            await page.locator('.decision__footer').getByRole('button', {name: 'Cancel', exact: true}).click();
            const cdlg = page.getByRole('dialog').filter({hasText: /cancel/i}).last();
            await cdlg.waitFor({timeout: T});
            await cdlg.getByRole('button', {name: 'Cancel Decision', exact: true}).click();
            await page.waitForURL((u) => /\/dashboard\/editorial/.test(u.pathname), {timeout: T}).catch(() => {});
            await idle(page);
        });

        const AU = ['r1', 'r3', 'r4'];
        for (const k of AU) await sect(`complete-${k}`, async () => {
            await openWf(); await openRD(k);
            await rd().getByRole('button', {name: 'Mark as Complete', exact: true}).click();
            const cd = page.locator('[data-cy="dialog"]').filter({hasText: 'Mark this review as complete?'});
            await cd.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
            await watch(2500); await idle(page);
        });
        await out();

        await sect('own', async () => {
            const o = {};
            for (const k of RS_KEYS) await sect(`own-${k}`, async () => { o[k] = await ownPage(k); });
            fact('own', o);
        });
        await as('au');
        await sect('author', async () => {
            const o = {};
            for (const k of AU) await sect(`author-${k}`, async () => {
                await page.goto('about:blank'); await page.goto(app.url(`/index.php/${cp}/en/dashboard/mySubmissions?workflowSubmissionId=${S1}`)); await idle(page);
                await reviewersTable().waitFor({timeout: T}); await idle(page); await sleep(800);
                await reviewersTable().getByRole('row').filter({hasText: full(k)}).first().getByRole('button', {name: 'Read Review', exact: true}).click();
                await page.locator('form#readReviewForm').last().waitFor({timeout: T}); await idle(page); await sleep(800);
                o[k] = {answers: await readForm('form#readReviewForm'), snap: (await snap(`author-${k}`)).label};
            });
            fact('author', o);
        });
        await out();
        if (RUN === 'r1') note(`Modify Review on a review form (${N}): each step is taken in a new window (workflow reopened, "Read Review", "Modify Review" twice), since a refused "Save Changes" stays disabled in its window; the refusal reads in the window's foot (.pkpFormErrors), no mark beside a question (checks/U29/I1222/i1222.js).`);
    } finally {
        record('facts', {failed: facts.failed}, {merge: true});
        log('failed:', JSON.stringify(facts.failed));
    }
});
