// U29 claim check, chunk I1218 (housekeeping 2026-12-18): the incidentals row of 2026-12-11 for U29,
// "a submission's activity log after a reviewer submits a review form with a radio or checkbox answer,
// on a form whose manager had deleted one of the element's options" (pkp/pkp-lib#2477 read in the code),
// and the spec lines it bears on: Rule 12 with 12a-12d (a review form's life), Rule 14 with 14a (items),
// Rule 15 (what an item does for the reviewer) and the Fields row "Response Options".
//
// OJS and OMP `main`, the slot's campaign fleet; each run seeds its own scratch context through the test
// API (open review mode) with: mg (Journal/Press Manager), ed (Journal/Press editor, manager level), se
// (Section/Series editor, sub-editor level, a participant of S1 and S3), au (author), reviewers rA (added
// on screen, answers on the option right after the deleted one), rB (seeded accepted, answers on the last
// option), rY (seeded accepted, the A9 victim), rX (seeded declined), rZ (spare, for Add Reviewer reads).
// Submissions, all in External Review: S1 (no reviewer; rA added on screen), S2 (rB, rY accepted and rX
// declined on the form, seeded after "build"), S3 (no reviewer; Add Reviewer reads only).
// OPS: the read-only control (a manager's Workflow Settings tabs: no "Review").
//
// The form "I1218 Main <tag>" carries, in order:
//   Q1 radio, Q2 radio, Q3 checkboxes, Q4 drop-down: options Alpha Beta Gamma Delta, then Beta deleted
//   Q5 radio (control, nothing deleted), Q6 single line (required), Q7 extended ("Included in message to
//   author" off), Q8 single word.
// Answers: rA Q1 Gamma, Q2 Delta, Q3 Gamma+Delta, Q4 Delta, Q5 Delta; rB Q1 Delta, Q2 Delta, Q3 Delta,
// Q4 Delta, Q5 Delta (every stored radio/checkbox value is then an existing key).
//
// PARTS (default all, in this order; a later part reads the earlier ones' state from outFile('state.json'),
// written and read through the kit's outFile() on both sides):
//   seed     the scratch context and S1, S3
//   build    mg: the empty list; "Create Review Form" (Main, then Spare); "Form Items" built one item at a
//            time (notice, bottom, "Order" at 2); Beta deleted from Q1-Q4 (each item's "Edit"); "Preview
//            Form"; an item's "Delete"; 14a (Cancel, Close after a type change, Close after typed text only);
//            Spare's items: a radio saved with no row (A16), a radio with two rows switched to a text type
//            (A5); the stored options (database)
//   offer    ed: Add Reviewer on S3 with no active form; mg: Main's "Active" › Cancel, then › OK; Spare
//            activated, its untick question › Cancel; "Order" › drag › Done (no notice; reload), the order in
//            Add Reviewer; "Order" › drag › Cancel ordering; OJS: a section's "Review Form" list (OMP: the
//            series window, control); ed and se: Add Reviewer on S1/S3 ("None / Free Form Review" first);
//            ed adds rA on S1 with Main; S2 seeded
//   inuse    mg: the counts (rX declined), the in-use row's controls, its "Preview" (greyed tabs pressed),
//            ed: rA's "Edit" window (the form selected); mg: Main unticked (A2) › OK; ed: Add Reviewer on S3,
//            rY's "Edit" window › OK (A9: detached?); rA: accepts, step 3 with Main inactive; mg: Main ticked
//   review   rA: step 3, "Submit Review" with Q6 blank, then answered; rB the same answered; the posts and
//            the stored answers; each reviewer's own page after submitting
//   editor   ed: counts; rA's completed "Edit" window (no list); the Activity Log; "Read Review" of rA and
//            rB (what Review Details shows per question); "Modify Review" on rB: Q6 changed › Save Changes;
//            on rA: Q6 changed › Save Changes, then Q1 re-picked, then Q3 re-ticked; the Activity Log's
//            "View changes" of each form line; Review Details again; the stored answers
//   after    rA and rB: their own review pages after the editor's changes; ed: "Mark as Complete" on both,
//            "Decline Submission"'s letter on S1 and S2 (read, then "Cancel" › "Cancel Decision"); au: the
//            "Read Review" windows on S1 and S2
//   copy     mg: Main (in use) "Copy" › OK; the copy's row, controls, items and Q1's options (and the stored
//            keys); the copy's "Delete" › OK
//   ops      OPS: manager.maya's Workflow Settings tabs on publicknowledge (read only)
//   sect     (opt-in, on a run's state: PARTS=sect) mg: Spare deactivated, then OJS: Settings › Journal ›
//            Sections › the first section's "Edit" window ("Review Form" list); OMP: Settings › Press › Series
//            › the first series' "Edit" window (control; the "Add Series" window when the press has none); Spare
//            activated again
//   noactive (opt-in, on a run's state, before extra) mg: Main and Spare unticked; ed: Add Reviewer on S3 and
//            rY's "Edit" window (in progress) with no active form; mg: both ticked again
//   extra    (opt-in, on a run's state, after noactive) mg on Spare: a description; "Add Item" before a type;
//            rows added before a save refused for an empty "Item" (A17); a drop-down and checkboxes with no row
//            and a required radio with no row; the items' "Order" › drag › Done, then a reload; Spare copied
//            (the copy's description and items) and the copy deleted (its items in the database); S4 seeded
//            with rZ accepted on Spare: rZ's step 3 (description, the no-row items) and "Submit Review"
//   press    (opt-in, on a run's state) S5 seeded with rY accepted on Main: "Submit Review" › OK refused for
//            the empty required Q6; Q6 typed and left by Tab; "Submit Review" again (the button's place read
//            before and after each step)
//            rY answers Q1 Gamma (right after the deleted option) and Q3 Delta (an existing key) with Q6
//   mr2      (opt-in, after press) ed: rA's "Modify Review" opened afresh, Q1 and Q3 picked again before the
//            first "Save Changes"; rY's Review Details, "Modify Review" › Q6 changed › "Save Changes", then
//            reopened › Q1 picked › "Save Changes"; the Activity Log's "View changes"; Review Details again;
//            the "Decline Submission" letter on S5 (read, cancelled); rY's own review page
//   The opt-in parts run on the state an earlier run left: PARTS=sect,noactive,extra,press,mr2 PROBE_RUN=r2
//   (and r3; r1 takes sect,noactive,extra).
//
// Run from the repo root, per app, twice (each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U29 PROBE_AGENT=cci1218c PROBE_NOTES_FEATURE=U29 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U29/I1218/i1218.js
//   … the same with omp (and ops for the control), and again with PROBE_RUN=r2.
// No other script or file is read. Outputs: .reports/U29/cci1218c/<nnn>-<label>-<run>-<app>.json/.png,
// facts-<run>-<app>.json, state-<run>-<app>.json and the kit's run record. No assertions: the script
// records, the reader judges.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, outFile} =
    require('../../../probe');
const fs = require('fs');

const RUN = process.env.PROBE_RUN || 'r0';
const PARTS = process.env.PARTS ? process.env.PARTS.split(',') : ['seed', 'build', 'offer', 'inuse', 'review', 'editor', 'after', 'copy', 'ops'];
const part = (p) => PARTS.includes(p);
const T = 30000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

const NAMES = {mg: ['Mira', 'Manager'], ed: ['Edda', 'Editor'], se: ['Seth', 'Sectioned'], au: ['Ava', 'Author'],
    rA: ['Ada', 'Answerer'], rB: ['Bea', 'Lastoption'], rY: ['Yan', 'Victim'], rX: ['Xia', 'Declined'], rZ: ['Zed', 'Spare']};
const ROLES = {mg: ['manager'], ed: ['editor'], se: ['sectionEditor'], au: ['author'],
    rA: ['externalReviewer'], rB: ['externalReviewer'], rY: ['externalReviewer'], rX: ['externalReviewer'], rZ: ['externalReviewer']};
const full = (k) => NAMES[k].join(' ');
const TYPE = {word: 'Single word text box', line: 'Single line text box', ext: 'Extended text box',
    check: 'Checkboxes (you can choose one or more)', radio: 'Radio buttons (you can only choose one)', drop: 'Drop-down box'};
const OPTS = ['Alpha', 'Beta', 'Gamma', 'Delta'];
const Q = {
    q1: {question: 'I1218 Q1 radio', type: TYPE.radio, options: OPTS, del: 'Beta', kind: 'radio'},
    q2: {question: 'I1218 Q2 radio', type: TYPE.radio, options: OPTS, del: 'Beta', kind: 'radio'},
    q3: {question: 'I1218 Q3 checkboxes', type: TYPE.check, options: OPTS, del: 'Beta', kind: 'checkbox'},
    q4: {question: 'I1218 Q4 drop-down', type: TYPE.drop, options: OPTS, del: 'Beta', kind: 'drop'},
    q5: {question: 'I1218 Q5 radio control', type: TYPE.radio, options: OPTS, kind: 'radio'},
    q6: {question: 'I1218 Q6 line', type: TYPE.line, required: true, kind: 'text'},
    q7: {question: 'I1218 Q7 hidden', type: TYPE.ext, included: false, kind: 'textarea'},
    q8: {question: 'I1218 Q8 word', type: TYPE.word, kind: 'text'},
};
const QS = Object.values(Q).map((x) => x.question);
const ANSWERS = {
    rA: {q1: 'Gamma', q2: 'Delta', q3: ['Gamma', 'Delta'], q4: 'Delta', q5: 'Delta', q6: 'I1218 first answer A', q7: 'I1218 hidden remark A', q8: 'wordA'},
    rB: {q1: 'Delta', q2: 'Delta', q3: ['Delta'], q4: 'Delta', q5: 'Delta', q6: 'I1218 first answer B', q7: 'I1218 hidden remark B', q8: 'wordB'},
};
const ACTIVATE_Q = /activate this review form/i;
const DEACTIVATE_Q = /deactivate this review form/i;

forEachApp(async (app) => {
    const N = app.name;
    const ojs = N === 'ojs';
    const log = (...a) => console.log(`[${RUN} ${N}]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {run: RUN, app: N, failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { facts.failed[name] = flat(e.message, 600); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | ')); }
    };

    // ============================================================ ops: the read-only control
    if (N === 'ops') {
        if (!part('ops')) return;
        const {page} = await launch(app);
        await signIn(page, 'manager.maya', {contextPath: 'publicknowledge'}); await idle(page);
        await page.goto(app.url('/index.php/publicknowledge/en/management/settings/workflow')); await idle(page);
        const s = await screen(page); record('ops-workflow-settings', s); await shot(page, 'ops-workflow-settings');
        const tabs = (await page.getByRole('tab').allInnerTexts()).map((x) => flat(x, 60));
        fact('ops', {tabs, reviewTab: await page.getByRole('tab', {name: 'Review', exact: true}).count(), url: page.url()});
        return;
    }

    const stateFile = outFile('state.json');
    let S = fs.existsSync(stateFile) && !part('seed') ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;
    const saveState = () => fs.writeFileSync(stateFile, JSON.stringify(S, null, 2));
    const ctxTable = ojs ? 'journal_id from journals' : 'press_id from presses';

    // ------------------------------------------------------------ seed
    if (part('seed')) {
        const t = tag('u29i1218');
        const U = {};
        for (const k of Object.keys(NAMES)) U[k] = `${t}${k.toLowerCase()}`;
        const C = await app.api.createContext({
            tag: t, context: {name: `I1218 ${t}`, contactName: 'I1218 Contact', contactEmail: `${t}contact@mail.test`},
            users: Object.keys(NAMES).map((k) => ({username: U[k], roles: ROLES[k], givenName: NAMES[k][0], familyName: NAMES[k][1]})),
            review: {defaultReviewMode: 'open'},
        });
        S = {tag: t, cp: C.path || t, users: U, main: `I1218 Main ${t}`, spare: `I1218 Spare ${t}`, subs: {}};
        const seP = {participants: [{username: U.se, role: 'sectionEditor'}]};
        for (const k of ['S1', 'S3']) {
            const r = await app.api.createSubmission({tag: `${t}${k.toLowerCase()}`, context: S.cp, submitter: U.au, title: `I1218 ${k} ${t}`,
                decisions: ['sendExternalReview'], ...seP});
            S.subs[k] = {id: r.submissionId, rounds: r.reviewRounds, title: `I1218 ${k} ${t}`};
        }
        saveState();
        fact('seed', {context: S.cp, users: U, subs: S.subs});
    }
    if (!S) { log('no state: run the seed part first'); return; }
    const cp = S.cp;
    const U = S.users;

    const {page} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({type: d.type(), message: flat(d.message(), 300)});
        await d.accept().catch(() => {});
    });
    const net = [];
    page.on('request', (r) => {
        const u = r.url();
        if (r.method() === 'GET') return;
        if (!/reviewAssignments\/\d+\/review|saveStep|update-review-form|reviewFormElement|activate|deactivate|copy|delete|saveSequence|update-review|updateReview|add-review|addReviewer/i.test(u)) return;
        net.push({m: r.method(), u: u.replace(/^https?:\/\/[^/]+/, '').slice(0, 200), body: flat(r.postData(), 1500)});
    });
    page.on('response', async (r) => {
        const u = r.url();
        if (!/reviewAssignments\/\d+\/review/.test(u) || r.request().method() === 'GET') return;
        const rec = net.slice().reverse().find((x) => x.u === u.replace(/^https?:\/\/[^/]+/, '').slice(0, 200) && x.s == null);
        let body = null;
        try { body = flat(await r.text(), 1200); } catch (e) { body = '(unread)'; }
        if (rec) { rec.s = r.status(); rec.resp = body; } else net.push({m: r.request().method(), u: u.slice(0, 200), s: r.status(), resp: body});
    });
    const takeNet = () => net.splice(0);

    let n = 0;
    const snap = async (name, pg = page) => {
        const label = `${String(++n).padStart(3, '0')}-${name}`;
        let s;
        try { s = await screen(pg); } catch (e) { s = {url: pg.url(), error: flat(e.message, 200)}; }
        record(label, s); await shot(pg, label).catch(() => {});
        return {label: `${label}-${RUN}-${N}`, notices: s.notices, dialog: s.text && s.text.dialog ? flat(s.text.dialog, 3000) : null, main: s.text && s.text.main ? flat(s.text.main, 3000) : null};
    };
    const as = async (k) => { await signIn(page, U[k], {contextPath: cp}); await idle(page); };
    const out = async () => { await signOut(page).catch(() => {}); };
    const {ReviewSettingsPage} = require('../../../pages/ReviewSettingsPages.js');
    const {pastLegacyModalCleanup, waitForJQueryIdle} = require('../../../support/legacy.js');
    const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');
    const RS = require('../../../../../apps/ojs/playwright/pages/ReviewStagePages.js');
    const {expect} = require('@playwright/test');
    const settings = new ReviewSettingsPage(page, cp);
    const forms = settings.forms;
    const stored = () => sql(app, `select e.review_form_element_id||'|'||e.seq||'|'||e.element_type||'|req='||e.required||'|inc='||e.included||'|'||coalesce((select setting_value from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='question' limit 1),'')||'|'||coalesce((select string_agg(locale||'='||setting_value, ';') from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='possibleResponses'),'(none)') from review_forms f join review_form_elements e on e.review_form_id=f.review_form_id where f.assoc_id=(select ${ctxTable} where path='${cp}') order by f.review_form_id, e.seq`).split('\n');
    const formsStored = () => sql(app, `select f.review_form_id||'|seq='||f.seq||'|active='||f.is_active||'|'||coalesce((select setting_value from review_form_settings s where s.review_form_id=f.review_form_id and s.setting_name='title' limit 1),'') from review_forms f where f.assoc_id=(select ${ctxTable} where path='${cp}') order by f.seq, f.review_form_id`).split('\n');
    const responsesOf = (k, subKey) => sql(app, `select r.review_form_element_id||'|'||coalesce(r.response_type,'null')||'|'||coalesce(r.response_value,'null') from review_form_responses r where r.review_id=(select review_id from review_assignments where submission_id=${S.subs[subKey].id} and reviewer_id=(select user_id from users where username='${U[k]}') order by review_id desc limit 1) order by r.review_form_element_id`).split('\n');
    const assignmentOf = (k, subKey) => sql(app, `select review_id||'|form='||coalesce(review_form_id::text,'null')||'|declined='||declined||'|completed='||coalesce(date_completed::text,'null')||'|step='||step from review_assignments where submission_id=${S.subs[subKey].id} and reviewer_id=(select user_id from users where username='${U[k]}') order by review_id desc limit 1`);

    // polls for ms: visible page notices
    const watch = async (ms = 4000) => {
        const seen = new Set();
        const end = Date.now() + ms;
        while (Date.now() < end) {
            const r = await page.evaluate(() => [...document.querySelectorAll('.pkpNotification, .app__notifications [role=status], .app__notifications [role=alert]')].filter((e) => e.getClientRects().length).map((e) => `${e.closest('[role="dialog"]') ? '[in dialog] ' : ''}${e.innerText.trim()}`)).catch(() => []);
            r.forEach((x) => x && seen.add(flat(x, 200)));
            await sleep(300);
        }
        return [...seen];
    };
    const readGrid = (g) => g.evaluate((root) => {
        const vis = (e) => e.getClientRects().length > 0;
        return {
            columns: [...root.querySelectorAll('thead th')].filter(vis).map((th) => th.innerText.trim()),
            rows: [...root.querySelectorAll('tbody tr.gridRow')].filter(vis).map((tr) => ({text: tr.innerText.trim().replace(/\s+/g, ' '), active: (tr.querySelector('input[type=checkbox]') || {}).checked})),
            empty: [...root.querySelectorAll('tbody.empty, tbody .no_items, tr.empty')].filter(vis).map((e) => e.innerText.trim()),
            actions: [...root.querySelectorAll('.pkp_linkactions a, a.pkp_linkaction_orderItems, .actions a')].map((a) => ({text: a.innerText.trim(), visible: vis(a)})).filter((a) => a.text),
            finish: [...root.querySelectorAll('.order_finish_controls a, .order_finish_controls button')].filter(vis).map((a) => a.innerText.trim()),
        };
    });
    const gotoForms = async () => { await settings.goto('Review Forms'); await idle(page); await forms.grid.waitFor({timeout: T}); await idle(page); };
    const rowControlTexts = async (title, nth = 0) => {
        const ctrls = await forms.rowControls(forms.row(title).nth(nth));
        return (await ctrls.getByRole('link').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
    };
    const openFormWindow = async (title, action = 'Edit', nth = 0) => {
        await pastLegacyModalCleanup(page).catch(() => {});
        await waitForJQueryIdle(page).catch(() => {});
        const controls = await forms.rowControls(forms.row(title).nth(nth));
        await forms.control(controls, action).click();
        await forms.windowHeading().waitFor({timeout: T});
        await idle(page);
    };
    const windowTabs = () => forms.formWindow().evaluate((el) => [...el.querySelectorAll('#editReviewFormTabs [role=tab]')].map((li) => ({text: li.innerText.trim(), selected: li.getAttribute('aria-selected'), disabled: li.classList.contains('ui-state-disabled') || li.getAttribute('aria-disabled') === 'true'})));
    const optionRows = () => forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('input[type="text"]')].map((i) => i.value).filter(Boolean).join(' | ') || tr.innerText.trim().replace(/\s+/g, ' ')));
    const addOption = async (text) => {
        const inputs = forms.itemForm.locator('input[name^="newRowId[possibleResponse]"]');
        const before = await inputs.count();
        await forms.itemAddOptionLink.dispatchEvent('mousedown');
        await expect.poll(() => inputs.count(), {timeout: T}).toBeGreaterThan(before);
        const box = forms.itemForm.locator('input[name^="newRowId[possibleResponse]"][name$="[en]"]').last();
        await box.fill(text); await box.press('Enter'); await idle(page);
        await forms.responseOptionRow(text).first().waitFor({timeout: T});
    };
    const pressItemSave = async () => {
        dialogs.splice(0);
        const saved = page.waitForResponse((r) => r.url().includes('/update-review-form-element') && r.request().method() === 'POST', {timeout: 10000}).catch(() => null);
        await forms.itemSaveButton.click();
        const w = watch(4500);
        const resp = await saved;
        const body = resp ? await resp.json().catch(() => null) : null;
        const notices = await w;
        await idle(page);
        return {posted: !!resp, status: resp && resp.status(), refused: body && body.status === false ? flat(String(body.content || '').replace(/<[^>]+>/g, ' '), 300) : null,
            notices, windowOpen: await forms.itemForm.isVisible().catch(() => false), dialogs: dialogs.splice(0)};
    };
    const openItemEdit = async (question) => {
        await pastLegacyModalCleanup(page).catch(() => {});
        const ctrls = await forms.rowControls(forms.itemRow(question).first());
        const actions = (await ctrls.getByRole('link').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
        await forms.control(ctrls, 'Edit').click();
        await forms.itemForm.waitFor({timeout: T});
        await forms.awaitItemWindowReady();
        await forms.itemForm.locator('#elementOptionsListbuilderContainer table, #elementOptionsListbuilderContainer .pkp_controllers_grid').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(400);
        return actions;
    };
    const closeItemWindow = async () => {
        const w = forms.itemWindow();
        await w.getByRole('link', {name: 'Cancel', exact: true}).click().catch(() => {});
        await forms.itemForm.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
        await idle(page); await sleep(400);
    };
    const makeItem = async (item, label) => {
        await forms.openCreateItem();
        await forms.fillItem({question: item.question, required: !!item.required, included: item.included !== false, type: item.type});
        for (const o of item.options || []) await addOption(o);
        const o = {question: item.question, save: await pressItemSave()};
        o.list = (await readGrid(forms.itemsGrid()).catch((e) => ({error: flat(e.message, 100)})));
        o.snap = (await snap(label)).label;
        return o;
    };
    const deleteOption = async (question, option, label) => {
        const o = {actions: await openItemEdit(question)};
        o.before = await optionRows();
        const row = forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow').filter({has: page.locator(`input[value="${option}"]`)}).or(forms.responseOptionRow(option)).first();
        const del = row.locator('.pkp_linkaction_delete').first();
        o.control = {text: flat(await del.innerText().catch(() => ''), 40), title: await del.getAttribute('title').catch(() => null)};
        await row.hover().catch(() => {});
        dialogs.splice(0);
        await del.click();
        await idle(page); await sleep(300);
        o.dialogsOnDelete = dialogs.splice(0);
        o.afterDelete = await optionRows();
        o.snapDeleted = (await snap(`${label}-deleted`)).label;
        o.save = await pressItemSave();
        o.reopenActions = await openItemEdit(question);
        o.reopened = await optionRows();
        o.snapReopened = (await snap(`${label}-reopened`)).label;
        await closeItemWindow();
        return o;
    };
    const tickActive = async (title, question, button, label) => {
        await gotoForms();
        const box = forms.activeBox(forms.row(title).first());
        const before = await box.isChecked();
        await box.click();
        const dlg = forms.confirmWindow(question);
        await dlg.waitFor({timeout: T});
        const o = {before, heading: flat(await dlg.getByRole('heading').first().innerText().catch(() => null), 60), text: flat(await dlg.innerText(), 400),
            buttons: (await dlg.getByRole('button').allInnerTexts()).map((x) => x.trim()), snap: (await snap(`${label}-confirm`)).label};
        const notices = watch(4500);
        await dlg.getByRole('button', {name: button, exact: true}).click();
        await dlg.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        o.pressed = button;
        o.notices = await notices;
        await idle(page);
        o.after = await forms.activeBox(forms.row(title).first()).isChecked();
        o.grid = await readGrid(forms.grid);
        o.snapAfter = (await snap(`${label}-after`)).label;
        await page.reload(); await idle(page);
        await settings.openReviewTab().catch(() => {}); await settings.openSideTab('Review Forms').catch(() => {}); await idle(page);
        o.afterReload = await forms.activeBox(forms.row(title).first()).isChecked().catch((e) => flat(e.message, 80));
        o.stored = formsStored();
        return o;
    };

    // the editor's workflow, the Reviewers table and the request windows
    const wfUrl = (subKey) => app.url(`/index.php/${cp}/en/dashboard/editorial?workflowSubmissionId=${S.subs[subKey].id}`);
    const reviewersTable = () => page.getByRole('table', {name: 'Reviewers', exact: true});
    const openWf = async (subKey) => {
        await page.goto('about:blank'); await page.goto(wfUrl(subKey)); await idle(page);
        await reviewersTable().waitFor({timeout: T}).catch(() => log('no Reviewers table'));
        await idle(page);
    };
    const revRow = (k) => reviewersTable().getByRole('row').filter({hasText: full(k)}).first();
    const addReviewerRead = async (subKey, who, label, {choose = null, send = false} = {}) => {
        await openWf(subKey);
        const modal = await RS.openAddReviewerModal(page);
        await RS.selectReviewer(page, modal, full(who));
        await idle(page); await sleep(500);
        const sel = RS.reviewFormSelect(modal);
        const o = {lists: await sel.count()};
        if (o.lists) {
            o.label = flat(await modal.locator(`label[for="${await sel.first().getAttribute('id')}"]`).innerText().catch(() => null), 80);
            o.options = await sel.first().evaluate((s) => [...s.options].map((x) => `${x.selected ? '*' : ''}${x.text.trim()}`));
            await loc(page, 'Add Reviewer: the "Review Form" list', sel.first());
        }
        o.methods = (await modal.locator('#regularReviewerForm input[name="reviewMethod"]').count());
        o.snap = (await snap(label)).label;
        if (choose && o.lists) {
            await sel.first().selectOption({label: choose});
            o.chose = choose;
        }
        if (send) {
            await expect(modal.frameLocator('iframe[id^="personalMessage"]').locator('body')).not.toHaveText('', {timeout: T});
            await modal.getByRole('button', {name: 'Add Reviewer', exact: true}).click();
            await modal.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            o.sent = {snap: (await snap(`${label}-sent`)).label};
        } else {
            await modal.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
            await modal.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
        }
        return o;
    };
    const editWindowRead = async (subKey, who, label, {ok = false} = {}) => {
        await openWf(subKey);
        await RS.clickRowAction(page, revRow(who), 'Edit');
        const m = RS.legacyModal(page, 'editReviewForm');
        await m.locator('form#editReviewForm').waitFor({timeout: T});
        await idle(page); await sleep(800);
        const sel = RS.reviewFormSelect(m);
        const o = {lists: await sel.count()};
        if (o.lists) o.options = await sel.first().evaluate((s) => [...s.options].map((x) => `${x.selected ? '*' : ''}${x.text.trim()}`));
        o.snap = (await snap(label)).label;
        if (ok) {
            takeNet();
            await m.getByRole('button', {name: 'OK', exact: true}).click();
            await m.locator('form#editReviewForm').waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            o.ok = {net: takeNet().map((x) => `${x.m} ${x.u}`), assignment: assignmentOf(who, subKey)};
        } else {
            await m.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
            await m.locator('form#editReviewForm').waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
        }
        return o;
    };

    // the reviewer's step 3
    const wizard = () => new ReviewWizardPage(page, cp, {privateBoxLabel: ojs ? 'For editor' : 'For editor only'});
    const step3Read = async () => page.locator('#reviewStep3Form').evaluate((f, qs) => {
        const res = {};
        for (const q of qs) {
            const secs = [...f.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
            const s = secs[secs.length - 1];
            if (!s) { res[q] = null; continue; }
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = {
                offered: [...s.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}${i.checked ? ' [x]' : ''}${i.disabled ? ' (disabled)' : ''}`),
                select: [...s.querySelectorAll('select')].map((x) => ({value: x.value, selected: x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null, options: [...x.options].map((o) => `${o.value}=${o.textContent.trim()}`)})),
                text: [...s.querySelectorAll('input[type=text], textarea')].map((x) => `${x.name}=${JSON.stringify(x.value)} w=${Math.round(x.getBoundingClientRect().width)}${x.rows ? ` rows=${x.rows}` : ''}${x.readOnly ? ' (readonly)' : ''}`),
                required: !!s.querySelector('.req'),
            };
        }
        return {title: (f.querySelector('h3, h2, .pkp_form_title') || {}).innerText, freeTextBoxes: f.querySelectorAll('iframe[id^="comments"]').length, items: res};
    }, QS).catch((e) => ({error: flat(e.message, 200)}));
    const answer = async (k) => {
        const f = page.locator('#reviewStep3Form');
        const A = ANSWERS[k];
        for (const [key, val] of Object.entries(A)) {
            const q = Q[key];
            const sec = f.locator('.section').filter({hasText: q.question}).last();
            if (q.kind === 'radio') await sec.getByRole('radio', {name: val, exact: true}).check();
            else if (q.kind === 'checkbox') for (const v of val) await sec.getByRole('checkbox', {name: v, exact: true}).check();
            else if (q.kind === 'drop') await sec.locator('select').first().selectOption({label: val});
            else if (q.kind === 'textarea') await sec.locator('textarea').first().fill(val);
            else await sec.locator('input[type=text]').first().fill(val);
        }
    };
    const toStep3 = async () => {
        const w = wizard();
        for (let i = 0; i < 4; i++) {
            if (await page.getByRole('button', {name: 'Submit Review', exact: true}).isVisible().catch(() => false)) break;
            if (await w.acceptButton.isVisible().catch(() => false)) await w.accept();
            else if (await w.saveAndContinueButton.isVisible().catch(() => false)) { await w.saveAndContinueButton.click(); await idle(page); await sleep(600); }
            else if (await w.continueToStep3Button.isVisible().catch(() => false)) { await w.continueToStep3Button.click(); await idle(page); await sleep(600); }
            else await sleep(1000);
        }
        await page.getByRole('button', {name: 'Submit Review', exact: true}).waitFor({timeout: T});
        await idle(page);
    };
    const noticesGone = async () => { for (let i = 0; i < 30; i++) { const c = await page.locator('.pkpNotification').filter({visible: true}).count().catch(() => 0); if (!c) return; await sleep(300); } };
    const recommend = async () => { if (ojs) await page.locator('select#reviewerRecommendationId').selectOption({label: 'Accept Submission'}); };
    const submitReview = async (label) => {
        dialogs.splice(0); takeNet();
        await page.getByRole('button', {name: 'Submit Review', exact: true}).click();
        const confirm = page.getByRole('dialog').filter({hasText: 'Are you sure you want to submit this review?'});
        const asked = await confirm.waitFor({timeout: 8000}).then(() => true).catch(() => false);
        const o = {asked};
        if (asked) { o.confirmSnap = (await snap(`${label}-confirm`)).label; await confirm.getByRole('button', {name: 'OK', exact: true}).click(); }
        const w = await watch(3500);
        await idle(page); await sleep(1200);
        o.notices = w;
        o.errors = await page.locator('#reviewStep3Form label.error:visible, #reviewStep3Form .error:visible, #reviewStep3MessageBox:visible').allInnerTexts().catch(() => []);
        o.completed = await page.getByRole('heading', {name: 'Review Submitted'}).isVisible().catch(() => false);
        o.step = flat(await page.locator('[role=tab][aria-selected=true]').first().innerText().catch(() => ''), 60);
        o.posted = takeNet().filter((x) => x.body && /reviewFormResponses/.test(x.body)).map((x) => decodeURIComponent((x.body || '').replace(/\+/g, ' ')).split('&').filter((kv) => /^reviewFormResponses/.test(kv)));
        o.dialogs = dialogs.splice(0);
        o.snap = (await snap(label)).label;
        return o;
    };
    const ownPage = async (k, subKey, label) => {
        await as(k);
        await page.goto(app.url(`/index.php/${cp}/en/reviewer/submission/${S.subs[subKey].id}`)); await idle(page);
        const o = {landing: (await snap(`${label}-landing`)).label};
        // the completed review's step 3, read-only
        const tab3 = page.getByRole('tab', {name: /3\.|Step 3|Download & Review/}).first();
        if (await tab3.count()) { await tab3.click().catch(() => {}); await idle(page); await sleep(800); }
        o.step3 = await step3Read();
        o.snap = (await snap(`${label}-step3`)).label;
        await out();
        return o;
    };

    // Review Details, Modify Review and the Activity Log
    const rd = () => page.getByRole('dialog', {name: /^Review Details:/}).last();
    const mr = () => page.getByRole('dialog', {name: 'Modify Review'}).last();
    const settleRD = async () => {
        await rd().waitFor({timeout: T});
        await rd().getByRole('button', {name: 'Modify Review', exact: true}).and(page.locator(':enabled')).waitFor({timeout: T}).catch(() => log('RD not settled'));
        await idle(page); await sleep(600);
    };
    const winAnswers = (d) => d.evaluate((el, qs) => {
        const txt = el.innerText;
        const res = {};
        for (const q of qs) {
            const i = txt.indexOf(q);
            let rest = i >= 0 ? txt.slice(i + q.length) : '';
            let end = rest.length;
            for (const stop of [...qs.filter((x) => x !== q), 'Reviewer Files', 'Reviewer Recommendation', 'Reviewer rating', 'Competing Interests', 'Last modified']) {
                const j = rest.indexOf(stop);
                if (j >= 0 && j < end) end = j;
            }
            // the largest block holding this question and no other one
            const others = qs.filter((x) => x !== q);
            const heads = [...el.querySelectorAll('h1,h2,h3,h4,legend,label,p,span,div')].filter((h) => h.innerText && h.innerText.trim() === q);
            let block = heads.length ? heads[heads.length - 1] : null;
            while (block && block.parentElement && block.parentElement !== el && !others.some((o) => block.parentElement.innerText.includes(o))) block = block.parentElement;
            const lab = (inp) => ((inp.closest('label') || inp.parentElement || {}).innerText || '').trim();
            res[q] = {
                text: i >= 0 ? rest.slice(0, end).replace(/\s+/g, ' ').trim().slice(0, 300) : null,
                block: block ? block.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) : null,
                inputs: block ? [...block.querySelectorAll('input[type=radio], input[type=checkbox]')].map((x) => `${x.name}:${x.value}=${lab(x)}${x.checked ? ' [x]' : ''}`) : [],
                selects: block ? [...block.querySelectorAll('select')].map((x) => ({name: x.name, value: x.value, selected: x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null, options: [...x.options].map((o) => `${o.value}=${o.textContent.trim()}${o.selected ? ' [sel]' : ''}`)})) : [],
            };
        }
        return res;
    }, QS);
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
        const o = {};
        if (await conf.waitFor({timeout: 8000}).then(() => true).catch(() => false)) {
            o.conf = flat(await conf.innerText(), 300);
            await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
        }
        await mr().waitFor({timeout: T});
        await mr().getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T}).catch(() => {});
        await page.waitForFunction(() => { const m = window.tinymce || window.tinyMCE; const eds = m ? m.get() : []; return eds.filter((e) => e.getContainer() && e.getContainer().getClientRects().length).every((e) => e.initialized); }, null, {timeout: T}).catch(() => {});
        await idle(page); await sleep(600);
        return o;
    };
    const mrField = (q) => mr().locator('fieldset, .pkpFormField, [role=group]').filter({hasText: q}).last();
    const saveMR = async (label) => {
        takeNet(); dialogs.splice(0);
        const btn = mr().getByRole('button', {name: 'Save Changes', exact: true});
        const o = {disabled: await btn.isDisabled().catch(() => null)};
        const notices = watch(5000);
        await btn.click({timeout: 10000}).catch((e) => { o.clickError = flat(e.message, 120); });
        o.notices = await notices;
        await idle(page); await sleep(800);
        o.mrOpen = await mr().isVisible().catch(() => false);
        const errDlg = page.locator('[data-cy="dialog"]').filter({has: page.getByRole('heading', {name: 'Error', exact: true})}).last();
        o.errorDialog = (await errDlg.isVisible().catch(() => false)) ? flat(await errDlg.innerText(), 500) : null;
        o.fieldErrors = (await mr().locator('.pkpFormField__error, [id$="-error"], .pkpFormErrors, .pkpForm__errors').allInnerTexts().catch(() => [])).map((x) => flat(x, 200)).filter(Boolean);
        o.net = takeNet().map((x) => ({m: x.m, u: x.u, s: x.s, body: x.body, resp: x.resp}));
        o.dialogs = dialogs.splice(0);
        o.snap = (await snap(label)).label;
        if (o.errorDialog) { await errDlg.getByRole('button', {name: 'OK', exact: true}).click().catch(() => {}); await sleep(500); }
        return o;
    };
    const cancelMR = async () => {
        if (!(await mr().isVisible().catch(() => false))) return {open: false};
        await mr().getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
        await sleep(1000);
        const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        const o = {warning: (await warn.isVisible().catch(() => false)) ? flat(await warn.innerText(), 300) : null};
        if (o.warning) { o.buttons = (await warn.getByRole('button').allInnerTexts()).map((x) => x.trim()); await warn.getByRole('button').filter({hasText: /Yes|OK|Discard|Continue|Leave/}).first().click().catch(() => {}); await sleep(800); }
        o.closed = !(await mr().isVisible().catch(() => false));
        return o;
    };
    const typeMceIn = async (scope, text) => {
        const fr = scope.locator('iframe').first();
        const id = (await fr.getAttribute('id')) || '';
        const edId = id.replace(/_ifr$/, '');
        await page.evaluate(([i, v]) => { const e = (window.tinymce || window.tinyMCE).get(i); e.setContent(`<p>${v}</p>`); e.fire('change'); e.fire('input'); }, [edId, text]).catch(() => {});
    };
    const activityLog = async (label) => {
        await page.getByRole('button', {name: 'Activity Log', exact: true}).click();
        const lg = page.getByRole('dialog').filter({hasText: 'Activity Log & Notes'}).last();
        await lg.locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(600);
        const lines = (await lg.locator('tr.gridRow').allInnerTexts().catch(() => [])).map((x) => flat(x, 400));
        const sn = await snap(label);
        return {lg, lines, snap: sn.label};
    };
    const closeLog = async (lg) => { await lg.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {}); await lg.waitFor({state: 'hidden', timeout: 15000}).catch(() => {}); await sleep(800); };
    const viewChanges = async (lg, nth, label) => {
        const rows = lg.locator('tr.gridRow').filter({hasText: 'Review Form. Select "View changes"'});
        const count = await rows.count();
        if (nth >= count) return {absent: true, count};
        const r = rows.nth(nth);
        const o = {count, line: flat(await r.innerText(), 300)};
        await r.locator('a.show_extras').click().catch(() => {});
        await sleep(600);
        const ctl = r.locator('xpath=following-sibling::tr[1]');
        o.actions = (await ctl.getByRole('link').allInnerTexts().catch(() => [])).map((x) => x.trim()).filter(Boolean);
        const vc = ctl.getByRole('link', {name: 'View changes'}).first();
        if (await vc.count()) {
            await vc.click();
            const w = page.getByRole('dialog').filter({hasText: /Updated Form Responses|Previous Form Responses/}).last();
            await w.waitFor({timeout: T}).catch(() => {});
            await idle(page); await sleep(800);
            o.window = await w.evaluate((el, qs) => {
                const parts = {};
                const heads = [...el.querySelectorAll('h1')];
                for (const h of heads) {
                    const box = h.parentElement;
                    const res = {};
                    for (const div of box.querySelectorAll('form > div')) {
                        const q = (div.querySelector('label p, label') || {}).innerText?.trim();
                        if (!q) continue;
                        res[q] = {
                            checked: [...div.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked')].map((i) => (i.closest('label') || i.parentElement).innerText.trim()),
                            offered: [...div.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => (i.closest('label') || i.parentElement).innerText.trim()),
                            selected: [...div.querySelectorAll('select')].map((s) => [...s.options].filter((x) => x.selected || x.hasAttribute('selected')).map((x) => x.textContent.trim())),
                            selectOptions: [...div.querySelectorAll('select')].map((s) => [...s.options].map((x) => x.textContent.trim())),
                            values: [...div.querySelectorAll('input[type=text], textarea')].map((x) => x.value),
                            html: div.innerHTML.replace(/\s+/g, ' ').slice(0, 400),
                            text: div.innerText.replace(/\s+/g, ' ').trim().slice(0, 200),
                        };
                    }
                    parts[h.innerText.trim()] = res;
                }
                return {title: (el.querySelector('h1, h2') || {}).innerText, parts, text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 3000)};
            }, QS).catch((e) => ({error: flat(e.message, 200)}));
            o.snap = (await snap(label)).label;
            await w.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
            await sleep(800);
        }
        return o;
    };

    try {
        // ============================================================ build (Rule 12 opening, Rule 14, 14a, Fields "Response Options")
        if (part('build')) await sect('build', async () => {
            const B = {};
            await as('mg');
            await gotoForms();
            B.empty = {grid: await readGrid(forms.grid), snap: (await snap('build-list-empty')).label};
            await loc(page, 'Review Forms: the list', forms.grid);
            // "Create Review Form": the new form's row
            await forms.openCreateForm();
            await forms.titleInput.fill(S.main);
            const saved = page.waitForResponse((r) => r.url().includes('/update-review-form') && r.request().method() === 'POST', {timeout: T});
            const nt = watch(4500);
            await forms.formSaveButton.click(); await saved;
            await forms.formFields.waitFor({state: 'hidden', timeout: T});
            B.mainCreated = {notices: await nt, grid: await readGrid(forms.grid), snap: (await snap('build-main-created')).label};
            await openFormWindow(S.main);
            B.mainWindow = {tabs: await windowTabs()};
            await forms.openWindowTab('Form Items');
            B.itemsEmpty = {grid: await readGrid(forms.itemsGrid()), snap: (await snap('build-items-empty')).label};
            B.items = {};
            let i = 0;
            for (const [k, item] of Object.entries(Q)) B.items[k] = await makeItem(item, `build-item-${++i}-${k}`);
            // Beta deleted from Q1-Q4
            B.deleted = {};
            for (const k of ['q1', 'q2', 'q3', 'q4']) B.deleted[k] = await deleteOption(Q[k].question, Q[k].del, `build-del-${k}`);
            // an item's "Delete" (Rule 14)
            await forms.openCreateItem();
            await forms.fillItem({question: 'I1218 scratch item', type: TYPE.word});
            B.scratch = {save: await pressItemSave()};
            await noticesGone();
            B.scratch.noticesBefore = await page.locator('.pkpNotification').filter({visible: true}).count();
            const ctrls = await forms.rowControls(forms.itemRow('I1218 scratch item').first());
            B.scratch.controls = (await ctrls.getByRole('link').allInnerTexts()).map((x) => x.trim()).filter(Boolean);
            await forms.control(ctrls, 'Delete').click();
            const cd = page.getByRole('dialog').filter({hasText: 'Confirm delete of a published form item'}).last();
            await cd.waitFor({timeout: T});
            B.scratch.confirm = {heading: flat(await cd.getByRole('heading').first().innerText().catch(() => null), 60), text: flat(await cd.innerText(), 300), snap: (await snap('build-item-delete-confirm')).label};
            const dn = watch(5500);
            await cd.getByRole('button', {name: 'OK', exact: true}).click();
            await cd.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            B.scratch.notices = await dn;
            await idle(page);
            B.scratch.after = {grid: await readGrid(forms.itemsGrid()), snap: (await snap('build-item-deleted')).label};
            // 14a: Cancel with typed text and a type; Close after a type change; Close after typed text only
            dialogs.splice(0);
            await forms.openCreateItem();
            await forms.fillItem({question: 'I1218 never saved 1', type: TYPE.line});
            await forms.cancelItemWindow().catch(() => {});
            B.leave = {cancel: {dialogs: dialogs.splice(0), rows: (await readGrid(forms.itemsGrid())).rows.length}};
            await pastLegacyModalCleanup(page).catch(() => {});
            await forms.openCreateItem();
            await forms.fillItem({question: 'I1218 never saved 2', type: TYPE.line});
            await forms.itemWindow().getByRole('button', {name: /^Close/}).first().click();
            await forms.itemForm.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            B.leave.closeTyped = {dialogs: dialogs.splice(0), rows: (await readGrid(forms.itemsGrid())).rows.length};
            await pastLegacyModalCleanup(page).catch(() => {});
            await forms.openCreateItem();
            await forms.fillItem({question: 'I1218 never saved 3'});
            await forms.itemWindow().getByRole('button', {name: /^Close/}).first().click();
            await forms.itemForm.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            B.leave.closeTextOnly = {dialogs: dialogs.splice(0), rows: (await readGrid(forms.itemsGrid())).rows.length, snap: (await snap('build-items-after-leave')).label};
            // "Preview Form"
            await forms.openWindowTab('Preview Form'); await idle(page);
            B.preview = {snap: (await snap('build-preview')).label,
                items: await forms.formWindow().locator('.ui-tabs-panel:visible').first().evaluate((p, qs) => {
                    const res = {};
                    for (const q of qs) {
                        const secs = [...p.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
                        const s = secs[secs.length - 1];
                        if (!s) { res[q] = null; continue; }
                        const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
                        res[q] = {offered: [...s.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}`),
                            select: [...s.querySelectorAll('select')].map((x) => [...x.options].map((o) => `${o.value}=${o.textContent.trim()}`)),
                            boxes: [...s.querySelectorAll('input[type=text], textarea')].map((x) => `${x.tagName.toLowerCase()} w=${Math.round(x.getBoundingClientRect().width)}${x.rows ? ` rows=${x.rows}` : ''}`),
                            star: !!s.querySelector('.req')};
                    }
                    return res;
                }, QS).catch((e) => ({error: flat(e.message, 200)}))};
            await forms.closeWindow().catch(() => {});
            B.stored = stored();
            // the second form, Spare: A16 (no row) and A5 (a radio turned text)
            await gotoForms();
            await forms.createForm(S.spare);
            B.spareCreated = {grid: await readGrid(forms.grid), snap: (await snap('build-spare-created')).label};
            await openFormWindow(S.spare);
            await forms.openWindowTab('Form Items');
            B.spare = {};
            B.spare.noRow = await makeItem({question: 'I1218 S1 radio no row', type: TYPE.radio}, 'build-spare-norow');
            await openItemEdit('I1218 S1 radio no row');
            B.spare.noRowReopened = {rows: await optionRows(), lb: flat(await forms.itemForm.locator('#elementOptionsListbuilderContainer').innerText().catch(() => ''), 200)};
            await closeItemWindow();
            B.spare.toText = await makeItem({question: 'I1218 S2 radio to text', type: TYPE.radio, options: ['One', 'Two']}, 'build-spare-radio');
            await openItemEdit('I1218 S2 radio to text');
            dialogs.splice(0);
            await forms.itemTypeSelect.selectOption({label: TYPE.line});
            B.spare.typeChange = {dialogs: dialogs.splice(0), rowsShown: await optionRows()};
            B.spare.typeChange.save = await pressItemSave();
            await openItemEdit('I1218 S2 radio to text');
            B.spare.typeChange.reopened = {type: await forms.itemTypeSelect.evaluate((s) => s.options[s.selectedIndex].text.trim()), rows: await optionRows()};
            await forms.itemTypeSelect.selectOption({label: TYPE.radio});
            B.spare.typeChange.backToRadio = await optionRows();
            await closeItemWindow();
            await forms.closeWindow().catch(() => {});
            B.storedAll = stored();
            B.forms = formsStored();
            fact('build', B);
            await out();
        });

        // ============================================================ offer (Rule 12, 12a, 12d; the editors' lists)
        if (part('offer')) await sect('offer', async () => {
            const O = {};
            await as('ed');
            O.addNoActive = await addReviewerRead('S3', 'rZ', 'offer-add-none-active');
            await out();
            await as('mg');
            O.mainCancel = await tickActive(S.main, ACTIVATE_Q, 'Cancel', 'offer-main-activate-cancel');
            O.mainOk = await tickActive(S.main, ACTIVATE_Q, 'OK', 'offer-main-activate-ok');
            O.spareOk = await tickActive(S.spare, ACTIVATE_Q, 'OK', 'offer-spare-activate-ok');
            O.spareDeactCancel = await tickActive(S.spare, DEACTIVATE_Q, 'Cancel', 'offer-spare-deactivate-cancel');
            // 12d: Order › drag Spare above Main › Done; reload
            await gotoForms();
            const g = forms.grid;
            const drag = async (moving, target) => {
                const mb = await forms.row(moving).first().boundingBox(); const tb = await forms.row(target).first().boundingBox();
                await page.mouse.move(mb.x + 40, mb.y + mb.height / 2); await page.mouse.down();
                await page.mouse.move(mb.x + 40, mb.y + mb.height / 2 - 6, {steps: 4});
                await page.mouse.move(tb.x + 40, tb.y + 4, {steps: 20});
                await page.mouse.move(tb.x + 40, tb.y - 8, {steps: 6});
                await sleep(200); await page.mouse.up(); await sleep(500);
            };
            O.order = {before: await readGrid(g)};
            await forms.orderLink.click(); await sleep(600);
            O.order.ordering = {grid: await readGrid(g), above: (await page.getByRole('link', {name: 'Create Review Form', exact: true}).isVisible().catch(() => null)), snap: (await snap('offer-ordering')).label};
            await drag(S.spare, S.main);
            O.order.dragged = (await readGrid(g)).rows;
            const dn = watch(4000);
            await g.locator('.order_finish_controls a, .order_finish_controls button').filter({hasText: 'Done'}).first().click();
            O.order.done = {notices: await dn, grid: await readGrid(g), snap: (await snap('offer-order-done')).label, stored: formsStored()};
            await gotoForms();
            O.order.reloaded = (await readGrid(g)).rows;
            await forms.orderLink.click(); await sleep(600);
            await drag(S.main, S.spare);
            O.order.dragged2 = (await readGrid(g)).rows;
            await g.locator('.order_finish_controls a, .order_finish_controls button').filter({hasText: 'Cancel ordering'}).first().click();
            await sleep(800); await idle(page);
            O.order.cancelled = {grid: await readGrid(g), snap: (await snap('offer-order-cancelled')).label, stored: formsStored()};
            await gotoForms();
            O.order.cancelledReloaded = (await readGrid(g)).rows;
            // a journal section's "Review Form" list; a press series window (control)
            await sect('offer-section', async () => {
                await page.goto(app.url(`/index.php/${cp}/en/management/settings/context`)); await idle(page);
                await page.getByRole('tab', {name: ojs ? 'Sections' : 'Series', exact: true}).first().click(); await idle(page);
                const grid = page.locator(ojs ? '#sectionsGridContainer' : '#seriesGridContainer, [id^="seriesGrid"]').first();
                await grid.locator('tbody tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
                const row = grid.locator('tbody tr.gridRow').first();
                const o = {row: flat(await row.innerText().catch(() => ''), 160)};
                if (await row.count()) {
                    const controls = row.locator('xpath=following-sibling::tr[1][contains(@class,"row_controls")]');
                    if (!(await controls.isVisible().catch(() => false))) { await row.locator('.show_extras').first().click(); await idle(page); }
                    await controls.getByRole('link', {name: 'Edit', exact: true}).first().click();
                    const d = page.getByRole('dialog').last();
                    await d.locator('form').first().waitFor({timeout: T}); await idle(page); await sleep(800);
                    const sel = d.locator('select[name="reviewFormId"]');
                    o.lists = await sel.count();
                    if (o.lists) o.options = await sel.first().evaluate((s) => [...s.options].map((x) => `${x.selected ? '*' : ''}${x.text.trim()}`));
                    o.snap = (await snap('offer-section-window')).label;
                    await d.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
                    await idle(page);
                }
                O.section = o;
            });
            await out();
            // the editors' lists, by level
            await as('ed');
            O.addEdS3 = await addReviewerRead('S3', 'rZ', 'offer-add-ed-s3');
            await out();
            await as('se');
            O.addSeS3 = await addReviewerRead('S3', 'rZ', 'offer-add-se-s3');
            await out();
            // rA added on S1 with Main
            await as('ed');
            O.addRA = await addReviewerRead('S1', 'rA', 'offer-add-ra', {choose: S.main, send: true});
            O.addRA.assignment = assignmentOf('rA', 'S1');
            await out();
            // S2 seeded: rB, rY accepted on Main, rX declined on Main
            const r = await app.api.createSubmission({tag: `${S.tag}s2`, context: cp, submitter: U.au, title: `I1218 S2 ${S.tag}`,
                decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [
                    {username: U.rB, status: 'accepted', reviewForm: S.main},
                    {username: U.rY, status: 'accepted', reviewForm: S.main},
                    {username: U.rX, status: 'declined', reviewForm: S.main},
                ]}]});
            S.subs.S2 = {id: r.submissionId, rounds: r.reviewRounds, title: `I1218 S2 ${S.tag}`};
            saveState();
            O.S2 = {id: r.submissionId, rB: assignmentOf('rB', 'S2'), rY: assignmentOf('rY', 'S2'), rX: assignmentOf('rX', 'S2')};
            fact('offer', O);
        });

        // ============================================================ inuse (Rule 12 counts and the in-use row, A2, A9)
        if (part('inuse')) await sect('inuse', async () => {
            const I = {};
            await as('mg');
            await gotoForms();
            I.list = {grid: await readGrid(forms.grid), snap: (await snap('inuse-list')).label};
            I.mainControls = await rowControlTexts(S.main);
            I.spareControls = await rowControlTexts(S.spare);
            await openFormWindow(S.main, 'Preview');
            I.preview = {heading: flat(await forms.windowHeading().innerText().catch(() => null), 40), tabs: await windowTabs(), snap: (await snap('inuse-preview')).label};
            for (const t of ['Review Form', 'Form Items']) {
                await forms.pressGreyedWindowTab(t).catch(() => {});
                await sleep(500);
            }
            I.preview.afterPress = await windowTabs();
            await forms.closeWindow().catch(() => {});
            await out();
            await as('ed');
            I.editRA = await editWindowRead('S1', 'rA', 'inuse-edit-ra');
            await out();
            // A2: the in-use form unticked
            await as('mg');
            I.mainDeact = await tickActive(S.main, DEACTIVATE_Q, 'OK', 'inuse-main-deactivate');
            await out();
            await as('ed');
            I.addDeact = await addReviewerRead('S3', 'rZ', 'inuse-add-deactivated');
            I.editRYDeact = await editWindowRead('S2', 'rY', 'inuse-edit-ry-deactivated', {ok: true});
            I.editRBDeact = await editWindowRead('S2', 'rB', 'inuse-edit-rb-deactivated');
            await out();
            // rA accepts and reads step 3 while the form is inactive
            await as('rA');
            const w = wizard();
            await w.goto(S.subs.S1.id);
            await w.accept();
            await w.continueToStep3();
            await idle(page);
            I.rAStep3Inactive = {read: await step3Read(), snap: (await snap('inuse-ra-step3-inactive')).label};
            await out();
            await as('mg');
            I.mainReact = await tickActive(S.main, ACTIVATE_Q, 'OK', 'inuse-main-reactivate');
            await gotoForms();
            I.listAfter = {grid: await readGrid(forms.grid), snap: (await snap('inuse-list-after')).label};
            fact('inuse', I);
            await out();
        });

        // ============================================================ review (Rule 15; the answers stored)
        if (part('review')) await sect('review', async () => {
            const R = {};
            // rA: required item blank, then answered
            await as('rA');
            let w = wizard();
            await w.goto(S.subs.S1.id);
            await toStep3();
            R.rA = {step3: await step3Read(), snap: (await snap('review-ra-step3')).label};
            const A = {...ANSWERS.rA};
            const q6 = A.q6; delete A.q6;
            await (async () => { const saveA = ANSWERS.rA; ANSWERS.rA = A; await answer('rA'); ANSWERS.rA = saveA; })();
            await recommend();
            R.rA.submitBlank = await submitReview('review-ra-submit-q6-blank');
            await page.locator('#reviewStep3Form .section').filter({hasText: Q.q6.question}).last().locator('input[type=text]').first().fill(q6);
            // the first press after the refused one, the box still focused (what a person does), then once more if it sent nothing
            R.rA.focused = await page.evaluate(() => (document.activeElement || {}).name || null);
            R.rA.submit = await submitReview('review-ra-submit');
            if (!R.rA.submit.completed) R.rA.submitAgain = await submitReview('review-ra-submit-again');
            R.rA.stored = responsesOf('rA', 'S1');
            R.rA.assignment = assignmentOf('rA', 'S1');
            await out();
            // rB: every answer on the last option
            await as('rB');
            w = wizard();
            await w.goto(S.subs.S2.id);
            await toStep3();
            R.rB = {step3: await step3Read(), snap: (await snap('review-rb-step3')).label};
            await answer('rB');
            await recommend();
            R.rB.submit = await submitReview('review-rb-submit');
            R.rB.stored = responsesOf('rB', 'S2');
            await out();
            R.rAOwn = await ownPage('rA', 'S1', 'review-ra-own');
            R.rBOwn = await ownPage('rB', 'S2', 'review-rb-own');
            R.elements = stored();
            fact('review', R);
        });

        // ============================================================ editor (the incident: Review Details, Modify Review, the Activity Log)
        if (part('editor')) await sect('editor', async () => {
            const E = {};
            await as('mg');
            await gotoForms();
            E.counts = {grid: await readGrid(forms.grid), snap: (await snap('editor-counts')).label};
            await out();
            await as('ed');
            E.editRACompleted = await editWindowRead('S1', 'rA', 'editor-edit-ra-completed');
            // the Activity Log after the reviewers submitted
            for (const sk of ['S1', 'S2']) await sect(`editor-log0-${sk}`, async () => {
                await openWf(sk);
                const L = await activityLog(`editor-log0-${sk}`);
                E[`log0${sk}`] = {lines: L.lines, snap: L.snap, viewChanges: await viewChanges(L.lg, 0, `editor-log0-${sk}-vc`)};
                await closeLog(L.lg);
            });
            // Review Details of rB and rA
            for (const [k, sk] of [['rB', 'S2'], ['rA', 'S1']]) await sect(`editor-rd-${k}`, async () => {
                await openWf(sk);
                const o = await openRD(k);
                o.answers = await winAnswers(rd());
                const sn = await snap(`editor-rd-${k}`);
                o.snap = sn.label; o.text = sn.dialog;
                E[`rd${k}`] = o;
                await closeRD();
            });
            // Modify Review on rB: Q6 changed only
            await sect('editor-mr-rB', async () => {
                await openWf('S2');
                await openRD('rB');
                const o = {open: await openMR()};
                o.before = {answers: await winAnswers(mr()), snap: (await snap('editor-mr-rb-open')).label};
                await mrField(Q.q6.question).locator('input[type=text]').first().fill('I1218 changed by the editor B');
                o.save = await saveMR('editor-mr-rb-saved');
                o.cancel = await cancelMR();
                o.stored = responsesOf('rB', 'S2');
                E.mrB = o;
                await closeRD().catch(() => {});
            });
            // Modify Review on rA: Q6 changed only; then Q1 re-picked; then Q3 re-ticked
            await sect('editor-mr-rA', async () => {
                await openWf('S1');
                await openRD('rA');
                const o = {open: await openMR()};
                o.before = {answers: await winAnswers(mr()), snap: (await snap('editor-mr-ra-open')).label};
                await mrField(Q.q6.question).locator('input[type=text]').first().fill('I1218 changed by the editor A1');
                o.save1 = await saveMR('editor-mr-ra-saved1');
                if (o.save1.mrOpen) {
                    await mrField(Q.q1.question).getByRole('radio', {name: 'Gamma', exact: true}).check({force: true}).catch((e) => { o.q1pick = flat(e.message, 120); });
                    o.afterQ1 = await winAnswers(mr());
                    o.save2 = await saveMR('editor-mr-ra-saved2');
                }
                if (o.save2 && o.save2.mrOpen) {
                    const f3 = mrField(Q.q3.question);
                    for (const lab of ['Alpha', 'Gamma', 'Delta']) { const b = f3.getByRole('checkbox', {name: lab, exact: true}); if (await b.isChecked().catch(() => false)) await b.uncheck({force: true}).catch(() => {}); }
                    o.q3Cleared = await winAnswers(mr());
                    for (const lab of ['Gamma', 'Delta']) await f3.getByRole('checkbox', {name: lab, exact: true}).check({force: true}).catch(() => {});
                    o.afterQ3 = await winAnswers(mr());
                    o.save3 = await saveMR('editor-mr-ra-saved3');
                }
                o.cancel = await cancelMR();
                o.stored = responsesOf('rA', 'S1');
                E.mrA = o;
                await closeRD().catch(() => {});
            });
            // the Activity Log's form lines, "View changes"
            for (const sk of ['S2', 'S1']) await sect(`editor-log1-${sk}`, async () => {
                await openWf(sk);
                const L = await activityLog(`editor-log1-${sk}`);
                const o = {lines: L.lines, snap: L.snap, vc: []};
                for (let i = 0; i < 3; i++) { const v = await viewChanges(L.lg, i, `editor-log1-${sk}-vc${i}`); o.vc.push(v); if (v.absent) break; }
                E[`log1${sk}`] = o;
                await closeLog(L.lg);
            });
            // Review Details again
            for (const [k, sk] of [['rB', 'S2'], ['rA', 'S1']]) await sect(`editor-rd2-${k}`, async () => {
                await openWf(sk);
                const o = await openRD(k);
                o.answers = await winAnswers(rd());
                const sn = await snap(`editor-rd2-${k}`);
                o.snap = sn.label; o.text = sn.dialog;
                E[`rd2${k}`] = o;
                await closeRD();
            });
            E.log = sql(app, `select l.log_id||'|'||l.event_type||'|'||l.assoc_type||':'||l.assoc_id||'|'||coalesce(l.message,'') from event_log l where l.assoc_id in (select review_id from review_assignments where submission_id in (${S.subs.S1.id},${S.subs.S2.id})) and l.assoc_type=517 order by l.log_id`).split('\n');
            fact('editor', E);
            await out();
        });

        // ============================================================ after (the readers that count positions; Rule 15's "Included in message to author")
        if (part('after')) await sect('after', async () => {
            const F = {};
            F.rAOwn = await ownPage('rA', 'S1', 'after-ra-own');
            F.rBOwn = await ownPage('rB', 'S2', 'after-rb-own');
            await as('ed');
            for (const [k, sk] of [['rA', 'S1'], ['rB', 'S2']]) await sect(`after-complete-${k}`, async () => {
                await openWf(sk);
                await openRD(k);
                const btn = rd().getByRole('button', {name: 'Mark as Complete', exact: true});
                if (await btn.isEnabled().catch(() => false)) {
                    await btn.click();
                    const cd = page.locator('[data-cy="dialog"]').filter({hasText: 'Mark this review as complete?'});
                    await cd.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
                    F[`marked${k}`] = await watch(3000);
                }
                await closeRD().catch(() => {});
            });
            for (const sk of ['S1', 'S2']) await sect(`after-letter-${sk}`, async () => {
                await openWf(sk);
                await page.getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
                await page.waitForURL((u) => /\/decision\/record\//.test(u.pathname), {timeout: T});
                await idle(page);
                await expect(page.locator('.composer__loadingTemplateMask')).toHaveCount(0, {timeout: T});
                await page.waitForFunction(() => { const t = window.tinymce; return !!(t && (t.get() || []).some((e) => e.initialized && e.getContainer() && e.getContainer().getClientRects().length && e.getContent().length > 20)); }, null, {timeout: T});
                await sleep(1500);
                const letter = await page.evaluate(() => { const e = (window.tinymce.get() || []).find((x) => x.getContainer() && x.getContainer().getClientRects().length); return e ? e.getContent({format: 'text'}) : null; });
                const s = await snap(`after-letter-${sk}`);
                F[`letter${sk}`] = {snap: s.label, text: flat(letter, 5000)};
                await page.locator('.decision__footer').getByRole('button', {name: 'Cancel', exact: true}).click();
                const cdlg = page.getByRole('dialog').filter({hasText: /cancel/i}).last();
                await cdlg.waitFor({timeout: T});
                await cdlg.getByRole('button', {name: 'Cancel Decision', exact: true}).click();
                await page.waitForURL((u) => /\/dashboard\/editorial/.test(u.pathname), {timeout: T}).catch(() => {});
                await idle(page);
            });
            F.decisions = sql(app, `select count(*) from edit_decisions where submission_id in (${S.subs.S1.id},${S.subs.S2.id}) and decision not in (select decision from edit_decisions where 1=0)`);
            await out();
            await as('au');
            for (const [k, sk] of [['rA', 'S1'], ['rB', 'S2']]) await sect(`after-author-${k}`, async () => {
                await page.goto(app.url(`/index.php/${cp}/en/dashboard/mySubmissions?workflowSubmissionId=${S.subs[sk].id}`)); await idle(page);
                await reviewersTable().waitFor({timeout: T}).catch(() => {});
                await idle(page); await sleep(800);
                const o = {rows: (await reviewersTable().getByRole('row').allInnerTexts().catch(() => [])).map((x) => flat(x, 200))};
                const row = reviewersTable().getByRole('row').filter({hasText: full(k)}).first();
                await row.getByRole('button', {name: 'Read Review', exact: true}).click();
                const m = page.getByRole('dialog').filter({has: page.locator('form#readReviewForm')}).last();
                await m.waitFor({timeout: T}); await idle(page); await sleep(800);
                o.answers = await m.locator('form#readReviewForm').evaluate((f, qs) => {
                    const res = {};
                    for (const q of qs) {
                        const secs = [...f.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
                        const s = secs[secs.length - 1];
                        if (!s) { res[q] = null; continue; }
                        const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
                        res[q] = {checked: [...s.querySelectorAll('input:checked')].map(lab), select: [...s.querySelectorAll('select')].map((x) => (x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null)), text: [...s.querySelectorAll('input[type=text], textarea')].map((x) => x.value)};
                    }
                    return res;
                }, QS).catch((e) => ({error: flat(e.message, 200)}));
                const s = await snap(`after-author-${k}`);
                o.snap = s.label; o.text = s.dialog;
                F[`author${k}`] = o;
                await m.getByRole('button', {name: 'Close'}).first().click().catch(() => {});
                await m.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
                await sleep(600);
            });
            fact('after', F);
            await out();
        });

        // ============================================================ sect (Rule 12: a journal section's list with an inactive form; a press series window)
        if (part('sect')) await sect('sect', async () => {
            const X = {};
            await as('mg');
            X.spareOff = await tickActive(S.spare, DEACTIVATE_Q, 'OK', 'sect-spare-deactivate');
            await page.goto(app.url(`/index.php/${cp}/en/management/settings/context`)); await idle(page);
            await page.getByRole('tab', {name: ojs ? 'Sections' : 'Series', exact: true}).first().click(); await idle(page); await sleep(800);
            const grid = page.locator('[role=tabpanel]:visible .pkp_controllers_grid').first();
            await grid.locator('tbody tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
            const row = grid.locator('tbody tr.gridRow').first();
            X.rows = (await grid.locator('tbody tr.gridRow').allInnerTexts().catch(() => [])).map((x) => flat(x, 120));
            if (await row.count()) {
                const controls = row.locator('xpath=following-sibling::tr[1][contains(@class,"row_controls")]');
                if (!(await controls.isVisible().catch(() => false))) { await row.locator('.show_extras').first().click(); await idle(page); }
                await controls.getByRole('link', {name: 'Edit', exact: true}).first().click();
                const d = page.getByRole('dialog').last();
                await d.locator('form').first().waitFor({timeout: T}); await idle(page); await sleep(800);
                const sel = d.locator('select[name="reviewFormId"]');
                X.lists = await sel.count();
                if (X.lists) X.options = await sel.first().evaluate((s) => [...s.options].map((x) => `${x.selected ? '*' : ''}${x.text.trim()}`));
                X.labels = (await d.locator('label, legend').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)).filter(Boolean).slice(0, 40);
                X.snap = (await snap('sect-window')).label;
                await d.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
                await idle(page);
            } else {
                X.snap = (await snap('sect-no-row')).label;
                // no row (a scratch press has no series): the add window instead, closed unsaved
                const add = page.getByRole('link', {name: ojs ? 'Add Section' : 'Add Series', exact: true}).or(page.getByRole('button', {name: ojs ? 'Add Section' : 'Add Series', exact: true})).first();
                await add.click();
                const d = page.getByRole('dialog').last();
                await d.locator('form').first().waitFor({timeout: T}); await idle(page); await sleep(800);
                X.addWindow = {heading: flat(await d.getByRole('heading').first().innerText().catch(() => null), 60), lists: await d.locator('select[name="reviewFormId"]').count(),
                    labels: (await d.locator('label, legend').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)).filter(Boolean).slice(0, 40), snap: (await snap('sect-add-window')).label};
                await d.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
                await idle(page);
            }
            X.spareOn = await tickActive(S.spare, ACTIVATE_Q, 'OK', 'sect-spare-reactivate');
            delete X.spareOff.grid; delete X.spareOn.grid;
            fact('sect', X);
            await out();
        });

        // ============================================================ noactive (Rule 12: no active form at all)
        if (part('noactive')) await sect('noactive', async () => {
            const Z = {};
            await as('mg');
            Z.mainOff = await tickActive(S.main, DEACTIVATE_Q, 'OK', 'noactive-main-off');
            Z.spareOff = await tickActive(S.spare, DEACTIVATE_Q, 'OK', 'noactive-spare-off');
            await out();
            await as('ed');
            Z.add = await addReviewerRead('S3', 'rZ', 'noactive-add');
            Z.editRY = await editWindowRead('S2', 'rY', 'noactive-edit-ry');
            Z.rY = assignmentOf('rY', 'S2');
            await out();
            await as('mg');
            Z.mainOn = await tickActive(S.main, ACTIVATE_Q, 'OK', 'noactive-main-on');
            Z.spareOn = await tickActive(S.spare, ACTIVATE_Q, 'OK', 'noactive-spare-on');
            for (const k of ['mainOff', 'spareOff', 'mainOn', 'spareOn']) delete Z[k].grid;
            fact('noactive', Z);
            await out();
        });

        // ============================================================ extra (Rule 12b description, Rule 14 items "Order", the
        // three no-row types, "Add Item" before a type, A17; Rule 15 description and a required no-row item for the reviewer)
        if (part('extra')) await sect('extra', async () => {
            const X = {};
            const {typeRichText} = require('../../../pages/ReviewSettingsPages.js');
            const DESC = 'I1218 Spare description for reviewers.';
            await as('mg');
            await gotoForms();
            await openFormWindow(S.spare);
            await page.waitForFunction(() => { const ta = document.querySelector('form#reviewFormForm textarea[id^="description"]'); const m = window.tinyMCE || window.tinymce; return !!(ta && m && m.get(ta.id) && m.get(ta.id).initialized); }, null, {timeout: T});
            await typeRichText(page, page.frameLocator('form#reviewFormForm iframe[id^="description"]').first().locator('body'), DESC);
            const saved = page.waitForResponse((r) => r.url().includes('/update-review-form') && r.request().method() === 'POST', {timeout: T});
            await forms.formSaveButton.click(); await saved;
            await forms.formFields.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            X.descStored = sql(app, `select setting_value from review_form_settings where setting_name='description' and review_form_id=(select review_form_id from review_form_settings where setting_name='title' and setting_value='${S.spare}' limit 1)`);
            await openFormWindow(S.spare);
            await forms.openWindowTab('Form Items');
            // "Add Item" before a type is chosen
            await forms.openCreateItem(); await forms.awaitItemWindowReady();
            X.addBeforeType = {type: await forms.itemTypeSelect.evaluate((x) => x.options[x.selectedIndex].text.trim()), link: await forms.itemAddOptionLink.count(), visible: await forms.itemAddOptionLink.isVisible().catch(() => null)};
            await addOption('Pre1').catch((e) => { X.addBeforeType.error = flat(e.message, 120); });
            X.addBeforeType.rowsAfter = await optionRows();
            X.addBeforeType.openInputs = await forms.itemForm.locator('input[name^="newRowId[possibleResponse]"]').count();
            await addOption('Pre2').catch(() => {});
            X.addBeforeType.rowsAfter2 = await optionRows();
            X.addBeforeType.snap = (await snap('extra-add-before-type')).label;
            await closeItemWindow();
            // A17: rows added, a save refused for an empty "Item", then saved
            await forms.openCreateItem(); await forms.awaitItemWindowReady();
            await forms.itemTypeSelect.selectOption({label: TYPE.radio});
            await addOption('X1'); await addOption('X2');
            X.a17 = {refused: await pressItemSave()};
            await typeRichText(page, forms.itemQuestionBody, 'I1218 S3 refused first');
            X.a17.rowsBefore = await optionRows();
            X.a17.saved = await pressItemSave();
            await openItemEdit('I1218 S3 refused first');
            X.a17.reopened = await optionRows();
            await closeItemWindow();
            // the other two choice types with no row; a required radio with no row
            X.noRow = {};
            for (const it of [{question: 'I1218 S4 drop no row', type: TYPE.drop}, {question: 'I1218 S5 checks no row', type: TYPE.check}, {question: 'I1218 S6 radio no row required', type: TYPE.radio, required: true}]) {
                const o = await makeItem(it, `extra-${it.question.slice(6, 8)}`);
                await openItemEdit(it.question);
                o.reopened = {rows: await optionRows(), lb: flat(await forms.itemForm.locator('#elementOptionsListbuilderContainer').innerText().catch(() => ''), 160)};
                await closeItemWindow();
                X.noRow[it.question] = o;
            }
            // the items' "Order": the second dragged above the first, "Done"; then a reload
            const g = forms.itemsGrid();
            X.itemsOrder = {before: (await readGrid(g)).rows.map((r) => r.text)};
            await g.locator('.pkp_linkaction_orderItems').first().click(); await sleep(600);
            X.itemsOrder.ordering = (await readGrid(g)).finish;
            const rows = g.locator('tbody tr.gridRow');
            const mb = await rows.nth(1).boundingBox(); const tb = await rows.nth(0).boundingBox();
            await page.mouse.move(mb.x + 40, mb.y + mb.height / 2); await page.mouse.down();
            await page.mouse.move(mb.x + 40, mb.y + mb.height / 2 - 6, {steps: 4});
            await page.mouse.move(tb.x + 40, tb.y + 4, {steps: 20});
            await page.mouse.move(tb.x + 40, tb.y - 8, {steps: 6});
            await sleep(200); await page.mouse.up(); await sleep(500);
            X.itemsOrder.dragged = (await readGrid(g)).rows.map((r) => r.text);
            const dn = watch(4000);
            await g.locator('.order_finish_controls a, .order_finish_controls button').filter({hasText: 'Done'}).first().click();
            X.itemsOrder.notices = await dn;
            X.itemsOrder.done = (await readGrid(forms.itemsGrid())).rows.map((r) => r.text);
            X.itemsOrder.snap = (await snap('extra-items-order-done')).label;
            await forms.closeWindow().catch(() => {});
            await gotoForms();
            await openFormWindow(S.spare);
            await forms.openWindowTab('Form Items');
            X.itemsOrder.reloaded = (await readGrid(forms.itemsGrid())).rows.map((r) => r.text);
            await forms.closeWindow().catch(() => {});
            // 12b: the copy's description and items; 12c: its delete takes the items
            await gotoForms();
            const before = await forms.row(S.spare).count();
            await forms.control(await forms.rowControls(forms.row(S.spare).first()), 'Copy').click();
            await forms.answerConfirm(/create a copy of this review form/i, 'OK');
            await idle(page);
            X.copy = {grid: (await readGrid(forms.grid)).rows};
            await openFormWindow(S.spare, 'Edit', before);
            X.copy.description = flat(await page.evaluate(() => { const ta = document.querySelector('form#reviewFormForm textarea[id^="description"]'); const m = window.tinyMCE || window.tinymce; return ta ? (m && m.get(ta.id) ? m.get(ta.id).getContent({format: 'text'}) : ta.value) : null; }), 200);
            await forms.openWindowTab('Form Items');
            X.copy.items = (await readGrid(forms.itemsGrid())).rows.map((r) => r.text);
            X.copy.snap = (await snap('extra-copy-items')).label;
            await forms.closeWindow().catch(() => {});
            const ids = sql(app, `select f.review_form_id from review_forms f join review_form_settings t on t.review_form_id=f.review_form_id and t.setting_name='title' and t.setting_value='${S.spare}' order by f.review_form_id`).split('\n');
            const copyId = ids[ids.length - 1];
            X.copy.elementsBefore = sql(app, `select count(*) from review_form_elements where review_form_id=${copyId}`);
            await gotoForms();
            await forms.control(await forms.rowControls(forms.row(S.spare).nth(before)), 'Delete').click();
            await forms.answerConfirm(/delete this review form/i, 'OK');
            await idle(page);
            X.copy.after = (await readGrid(forms.grid)).rows;
            X.copy.elementsAfter = sql(app, `select count(*) from review_form_elements where review_form_id=${copyId}`);
            X.copy.formAfter = sql(app, `select count(*) from review_forms where review_form_id=${copyId}`);
            await out();
            // Rule 15: rZ on Spare: the description, the no-row items, a submit
            const r = await app.api.createSubmission({tag: `${S.tag}s4`, context: cp, submitter: U.au, title: `I1218 S4 ${S.tag}`,
                decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: U.rZ, status: 'accepted', reviewForm: S.spare}]}]});
            S.subs.S4 = {id: r.submissionId, title: `I1218 S4 ${S.tag}`};
            saveState();
            await as('rZ');
            await wizard().goto(S.subs.S4.id);
            await toStep3();
            X.rZ = {text: flat(await page.locator('#reviewStep3Form').innerText().catch(() => ''), 1500),
                noRowControls: await page.locator('#reviewStep3Form').evaluate((f) => [...f.querySelectorAll('.section')].filter((s) => /no row/.test(s.innerText)).map((s) => ({q: s.innerText.trim().split('\n')[0], inputs: s.querySelectorAll('input[type=radio], input[type=checkbox]').length, selectOptions: [...s.querySelectorAll('select option')].map((o) => o.textContent.trim())}))),
                snap: (await snap('extra-rz-step3')).label};
            await recommend();
            X.rZ.submit1 = await submitReview('extra-rz-submit');
            if (!X.rZ.submit1.completed) X.rZ.submit2 = await submitReview('extra-rz-submit-again');
            X.rZ.assignment = sql(app, `select coalesce(date_completed::text,'not completed')||'|step='||step from review_assignments where submission_id=${S.subs.S4.id}`);
            fact('extra', X);
            await out();
        });

        // ============================================================ press (the first "Submit Review" after a refused one)
        if (part('press')) await sect('press', async () => {
            const P = {};
            const r = await app.api.createSubmission({tag: `${S.tag}s5`, context: cp, submitter: U.au, title: `I1218 S5 ${S.tag}`,
                decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: U.rY, status: 'accepted', reviewForm: S.main}]}]});
            S.subs.S5 = {id: r.submissionId, title: `I1218 S5 ${S.tag}`};
            saveState();
            await as('rY');
            await wizard().goto(S.subs.S5.id);
            await toStep3();
            await recommend();
            const btn = page.getByRole('button', {name: 'Submit Review', exact: true});
            const y = async () => { const b = await btn.boundingBox(); return b ? Math.round(b.y) : null; };
            P.y0 = await y();
            P.refused = await submitReview('press-refused');
            P.y1 = await y();
            const box = page.locator('#reviewStep3Form .section').filter({hasText: Q.q6.question}).last().locator('input[type=text]').first();
            // Q1 answered on the option right after the deleted one, Q3 on the last option only (an existing key)
            const f = page.locator('#reviewStep3Form');
            await f.locator('.section').filter({hasText: Q.q1.question}).last().getByRole('radio', {name: 'Gamma', exact: true}).check();
            await f.locator('.section').filter({hasText: Q.q3.question}).last().getByRole('checkbox', {name: 'Delta', exact: true}).check();
            // typed, then Tab: the box left before the press
            await box.fill('I1218 press answer');
            P.yTyped = await y();
            await box.press('Tab');
            await sleep(400);
            P.yAfterTab = await y();
            P.errorsAfterTab = await page.locator('#reviewStep3Form label.error:visible').count();
            P.afterTab = await submitReview('press-after-tab');
            P.stored = sql(app, `select coalesce(date_completed::text,'not completed')||'|step='||step from review_assignments where submission_id=${S.subs.S5.id}`);
            P.responses = responsesOf('rY', 'S5');
            fact('press', P);
            await out();
        });

        // ============================================================ mr2 ("Modify Review" saved after a re-pick; the log's "none"; the readers after)
        if (part('mr2')) await sect('mr2', async () => {
            const M = {};
            await as('ed');
            // (1) rA on S1: a fresh window, Q1 re-picked and Q3 re-ticked before the first "Save Changes"
            await sect('mr2-rA', async () => {
                await openWf('S1');
                await openRD('rA');
                const o = {open: await openMR()};
                await mrField(Q.q1.question).getByRole('radio', {name: 'Gamma', exact: true}).check({force: true});
                const f3 = mrField(Q.q3.question);
                for (const lab of ['Alpha', 'Gamma', 'Delta']) { const b = f3.getByRole('checkbox', {name: lab, exact: true}); if (await b.isChecked().catch(() => false)) await b.uncheck({force: true}); }
                for (const lab of ['Gamma', 'Delta']) await f3.getByRole('checkbox', {name: lab, exact: true}).check({force: true});
                await mrField(Q.q6.question).locator('input[type=text]').first().fill('I1218 changed by the editor A2');
                o.shown = await winAnswers(mr());
                o.save = await saveMR('mr2-ra-saved');
                o.cancel = await cancelMR();
                o.stored = responsesOf('rA', 'S1');
                M.rA = o;
                await closeRD().catch(() => {});
            });
            // (2) rY on S5 (Q1 on the option right after the deleted one, Q3 on an existing key)
            await sect('mr2-rY', async () => {
                await openWf('S5');
                const o = await openRD('rY');
                o.rd = await winAnswers(rd());
                o.rdSnap = (await snap('mr2-ry-rd')).label;
                o.open1 = await openMR();
                o.shown1 = await winAnswers(mr());
                await mrField(Q.q6.question).locator('input[type=text]').first().fill('I1218 changed by the editor Y1');
                o.save1 = await saveMR('mr2-ry-saved1');
                o.cancel1 = await cancelMR();
                await closeRD().catch(() => {});
                await openWf('S5');
                await openRD('rY');
                o.open2 = await openMR();
                await mrField(Q.q1.question).getByRole('radio', {name: 'Gamma', exact: true}).check({force: true});
                await mrField(Q.q6.question).locator('input[type=text]').first().fill('I1218 changed by the editor Y2');
                o.shown2 = await winAnswers(mr());
                o.save2 = await saveMR('mr2-ry-saved2');
                o.cancel2 = await cancelMR();
                o.stored = responsesOf('rY', 'S5');
                await closeRD().catch(() => {});
                await openWf('S5');
                const L = await activityLog('mr2-ry-log');
                o.log = {lines: L.lines.slice(0, 4), vc: await viewChanges(L.lg, 0, 'mr2-ry-log-vc0')};
                await closeLog(L.lg);
                await openWf('S5');
                await openRD('rY');
                o.rdAfter = await winAnswers(rd());
                o.rdAfterSnap = (await snap('mr2-ry-rd-after')).label;
                await closeRD().catch(() => {});
                M.rY = o;
            });
            // (3) the decision letter on S5 (read, then cancelled)
            await sect('mr2-letter', async () => {
                await openWf('S5');
                await page.getByRole('button', {name: 'Decline Submission', exact: true}).first().click();
                await page.waitForURL((u) => /\/decision\/record\//.test(u.pathname), {timeout: T});
                await idle(page);
                await expect(page.locator('.composer__loadingTemplateMask')).toHaveCount(0, {timeout: T});
                await page.waitForFunction(() => { const t = window.tinymce; return !!(t && (t.get() || []).some((e) => e.initialized && e.getContainer() && e.getContainer().getClientRects().length && e.getContent().length > 20)); }, null, {timeout: T});
                await sleep(1500);
                const letter = await page.evaluate(() => { const e = (window.tinymce.get() || []).find((x) => x.getContainer() && x.getContainer().getClientRects().length); return e ? e.getContent({format: 'text'}) : null; });
                M.letter = {snap: (await snap('mr2-letter-s5')).label, text: flat(letter, 3000)};
                await page.locator('.decision__footer').getByRole('button', {name: 'Cancel', exact: true}).click();
                const cdlg = page.getByRole('dialog').filter({hasText: /cancel/i}).last();
                await cdlg.waitFor({timeout: T});
                await cdlg.getByRole('button', {name: 'Cancel Decision', exact: true}).click();
                await page.waitForURL((u) => /\/dashboard\/editorial/.test(u.pathname), {timeout: T}).catch(() => {});
                await idle(page);
            });
            await out();
            // (4) rY's own page after the editor's save
            M.rYOwn = await ownPage('rY', 'S5', 'mr2-ry-own');
            fact('mr2', M);
        });

        // ============================================================ copy (12b, 12c)
        if (part('copy')) await sect('copy', async () => {
            const C = {};
            await as('mg');
            await gotoForms();
            C.before = await readGrid(forms.grid);
            const ctrls = await forms.rowControls(forms.row(S.main).first());
            await forms.control(ctrls, 'Copy').click();
            const cd = forms.confirmWindow(/create a copy of this review form/i);
            await cd.waitFor({timeout: T});
            C.confirm = {text: flat(await cd.innerText(), 300), snap: (await snap('copy-confirm')).label};
            const nt = watch(4500);
            await cd.getByRole('button', {name: 'OK', exact: true}).click();
            await cd.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            C.notices = await nt;
            await idle(page);
            C.after = {grid: await readGrid(forms.grid), snap: (await snap('copy-after')).label};
            const copies = await forms.row(S.main).count();
            C.copyControls = await rowControlTexts(S.main, copies - 1);
            await openFormWindow(S.main, 'Edit', copies - 1);
            C.copyTabs = await windowTabs();
            await forms.openWindowTab('Form Items');
            C.copyItems = (await readGrid(forms.itemsGrid())).rows;
            await openItemEdit(Q.q1.question);
            C.copyQ1Options = await optionRows();
            C.copyQ1Snap = (await snap('copy-q1-options')).label;
            await closeItemWindow();
            await forms.closeWindow().catch(() => {});
            C.stored = stored();
            // 12c: the copy's "Delete"
            await gotoForms();
            const c2 = await forms.rowControls(forms.row(S.main).nth(copies - 1));
            await forms.control(c2, 'Delete').click();
            const dd = forms.confirmWindow(/delete this review form/i);
            await dd.waitFor({timeout: T});
            C.deleteConfirm = {text: flat(await dd.innerText(), 300), snap: (await snap('copy-delete-confirm')).label};
            const nt2 = watch(4500);
            await dd.getByRole('button', {name: 'OK', exact: true}).click();
            await dd.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            C.deleteNotices = await nt2;
            await idle(page);
            C.afterDelete = {grid: await readGrid(forms.grid), snap: (await snap('copy-deleted')).label, forms: formsStored()};
            fact('copy', C);
            await out();
        });
    } finally {
        fact('end', {failed: facts.failed});
        if (RUN === 'r1' && part('editor')) note(`[cci1218c I1218 ${N}] The Activity Log's line for an editor's "Modify Review" of a form reads 'The following was modified in this review: Review Form. Select "View changes" …'; its arrow (a.show_extras in the Date cell) opens a strip with the link "View changes", whose window holds two h1 blocks, "Updated Form Responses" and "Previous Form Responses", each a form of disabled radios, checkboxes and a disabled select per question. Modify Review's fields are scoped by question with mr().locator('fieldset, .pkpFormField, [role=group]').filter({hasText: question}).last().`);
    }
});
