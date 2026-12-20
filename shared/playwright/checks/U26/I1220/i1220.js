// U26 claim check, chunk I1220 (housekeeping 2026-12-20): the incidentals row of 2026-12-18 for U26,
// "the author's Read Review window marks a review form's required question with '*', as the
// reviewer's form does" (U29 claim check I1218, block I1218-5), and the spec lines it bears on:
// Rule 15's window parts (lines 302-309, the form-based review's questions and answers).
//
// OJS and OMP `main`, the slot's campaign fleet. Each run seeds its own scratch context through the
// test API (default review mode "Open") with ed (Journal/Press editor), au (the submitter), rv1, rv2,
// and two review forms:
//   FR "I1220 Required <tag>": R1 single word (required), R2 single line (required), R3 extended
//      (required), R4 radio (required), R5 checkboxes (required), R6 drop-down (required), R7 single line
//      (not required), R8 single line (required, not "Included in message to author")
//   FN "I1220 Plain <tag>": N1 single line, N2 radio (nothing required)
// One submission S in External Review: rv1 invited on FR, rv2 invited on FN. On screen: rv1 and rv2 accept
// and answer step 3 (rv2 leaves N2 blank), each step 3 read before the answers (the reviewer's own "*");
// the author's screen before the editor's confirmation; ed opens each review's "Read Review" (the Review
// Details window) and presses "Mark as Complete"; au opens each "Read Review" (the window's questions,
// their "*" marks, the boxes' state, the window's controls), types into a read-only box and leaves the
// window by its "Close"; then reloads the page and reads rv1's window again.
// OPS: nothing (no review stage; the script returns).
//
//   PROBE_RUN=r1 PROBE_FEATURE=U26 PROBE_AGENT=ccI1220 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U26/I1220/i1220.js
//   PROBE_RUN=r1 … omp …; PROBE_RUN=r2 … (the second, independent run: its own scratch context)
// No part or state file: this entry script seeds, drives and records everything. "Submit Review" is
// pressed a second time when the first press opens no confirmation (U28 A23; both presses recorded).
// The side script diag.js (same folder, its own header; PROBE_RUN=d1, and PART=full with PROBE_RUN=f1)
// narrows that lost first press down: one required item type per form, and the full form pressed at
// once, after a click on the heading, and with blanks. It is not needed to rerun this chunk's drive.
// 2026-12-20 runs: r1, r2 on ojs and omp (this script); d2 on omp (this script, an extra run); d1 on omp
// and f1 on ojs and omp (diag.js).
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, idle, tag, sql} =
    require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const T = 60_000;
const flat = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n || 600));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[i1220 ${RUN}]`, ...a);

const Q = {
    R1: 'u26i1220 R1 required single word', R2: 'u26i1220 R2 required single line', R3: 'u26i1220 R3 required extended',
    R4: 'u26i1220 R4 required radio', R5: 'u26i1220 R5 required checkboxes', R6: 'u26i1220 R6 required dropdown',
    R7: 'u26i1220 R7 optional single line', R8: 'u26i1220 R8 required hidden',
    N1: 'u26i1220 N1 plain single line', N2: 'u26i1220 N2 plain radio',
};

forEachApp(async (app) => {
    if (app.name === 'ops') { log('ops: no review stage, nothing driven'); return; }
    const isOMP = app.name === 'omp';
    const facts = {app: app.name, run: RUN};
    const fact = (k, v) => { facts[k] = v; log(app.name, k, JSON.stringify(v).slice(0, 1500)); };
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 200), at: page.url()}); await d.accept().catch(() => {}); });
    let n = 0;
    const snap = async (label) => {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        const id = `u26i1220-${String(++n).padStart(2, '0')}-${label}`;
        record(id, s);
        await shot(page, id).catch(() => {});
        return {...s, label: id};
    };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { fact(`${name}-FAILED`, flat(e.stack || e.message, 1500)); await snap(`${name}-failed`).catch(() => {}); }
    };
    const P = require(path.join(__dirname, '../../../../../apps/ojs/playwright/pages/ReviewStagePages.js'));
    const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');

    try {
        const t = tag('u26i1220');
        const u = (k) => `${t}${k}`;
        const names = {rv1: 'Rhea Reqform', rv2: 'Remy Plainform'};
        const FR = `I1220 Required ${t}`, FN = `I1220 Plain ${t}`;
        await app.api.createContext({
            tag: t,
            context: {contactName: `Contact ${t}`, contactEmail: `${t}c@mail.test`},
            review: {defaultReviewMode: 'open'},
            reviewForms: [
                {title: {en: FR}, elements: [
                    {question: {en: Q.R1}, type: 'smalltextfield', required: true},
                    {question: {en: Q.R2}, type: 'textfield', required: true},
                    {question: {en: Q.R3}, type: 'textarea', required: true},
                    {question: {en: Q.R4}, type: 'radiobuttons', required: true, options: ['Yes', 'No']},
                    {question: {en: Q.R5}, type: 'checkboxes', required: true, options: ['Alpha', 'Beta']},
                    {question: {en: Q.R6}, type: 'dropdownbox', required: true, options: ['Xray', 'Yankee']},
                    {question: {en: Q.R7}, type: 'textfield', required: false},
                    {question: {en: Q.R8}, type: 'textfield', required: true, included: false},
                ]},
                {title: {en: FN}, elements: [
                    {question: {en: Q.N1}, type: 'textfield'},
                    {question: {en: Q.N2}, type: 'radiobuttons', options: ['Left', 'Right']},
                ]},
            ],
            users: [
                {username: u('ed'), roles: ['editor'], givenName: 'Eda', familyName: 'Editorson'},
                {username: u('au'), roles: ['author'], givenName: 'Alex', familyName: 'Authorson'},
                ...['rv1', 'rv2'].map((k) => ({username: u(k), roles: ['externalReviewer'], givenName: names[k].split(' ')[0], familyName: names[k].split(' ')[1]})),
            ],
        });
        const send = isOMP ? ['skipInternalReview'] : ['sendExternalReview'];
        const stage = isOMP ? {stage: 'external'} : {};
        const s = await app.api.createSubmission({tag: `${t}s`, context: t, submitter: u('au'), title: `S review form ${t}`, files: [{file: 'article.pdf'}],
            decisions: send, reviewRounds: [{...stage, files: [{file: 'notes.md'}], reviewers: [
                {username: u('rv1'), status: 'invited', reviewForm: FR}, {username: u('rv2'), status: 'invited', reviewForm: FN}]}],
            participants: [{username: u('ed'), role: 'editor'}]});
        const S = {id: s.submissionId, rounds: s.reviewRounds};
        fact('seed', {context: t, S});
        const signInAs = async (k) => { await signIn(page, u(k), {contextPath: t}); await idle(page); };

        // the questions of a form as rendered: label text, the "*" span, each control's state
        const readQuestions = (scope) => scope.evaluate((root) => [...root.querySelectorAll('.section')]
            .filter((sec) => sec.querySelector('[name^="reviewFormResponses"]') && ![...sec.querySelectorAll('.section')].some((x) => x.querySelector('[name^="reviewFormResponses"]')))
            .map((sec) => {
                const lab = sec.querySelector(':scope > label, :scope > span.label, :scope > legend, label, span.label');
                return {
                    label: lab ? lab.innerText.replace(/\s+/g, ' ').trim() : null,
                    req: !!(lab && lab.querySelector('.req')),
                    reqAriaHidden: lab && lab.querySelector('.req') ? lab.querySelector('.req').getAttribute('aria-hidden') : null,
                    controls: [...sec.querySelectorAll('[name^="reviewFormResponses"]')].map((e) => ({
                        tag: e.tagName.toLowerCase(), type: e.type || null, value: e.tagName === 'SELECT' ? (e.selectedOptions[0] ? e.selectedOptions[0].textContent.trim() : '') : e.value,
                        checked: e.checked === undefined ? null : e.checked, readOnly: !!e.readOnly, disabled: !!e.disabled,
                        required: e.hasAttribute('required'), ariaRequired: e.getAttribute('aria-required'),
                    })),
                    groupAriaRequired: (sec.querySelector('fieldset') || {getAttribute: () => null}).getAttribute('aria-required'),
                };
            })).catch((e) => ({error: String(e.message).slice(0, 200)}));
        const sectionOf = (scope, q) => scope.locator('.section').filter({hasText: q}).last();

        // ------------------------------------------------------------------ the reviewers answer on screen
        const answer = async (k, plan) => sect(`review-${k}`, async () => {
            await signInAs(k);
            const w = new ReviewWizardPage(page, t);
            await page.goto(app.url(`/index.php/${t}/en/reviewer/submission/${S.id}`));
            await w.expectOpen();
            await w.accept();
            await w.continueToStep3();
            await idle(page);
            const before = await snap(`${k}-step3-before`);
            const qs = await readQuestions(w.step3Form);
            const legend = flat(await w.step3Form.locator('.pkp_form_required, p:has-text("Denotes required field"), span:has-text("Denotes required field")').allInnerTexts().then((x) => x.join(' | ')).catch(() => null), 300);
            await plan(w);
            if (!isOMP) await w.chooseRecommendation('Accept Submission');
            await snap(`${k}-step3-answered`);
            // "Submit Review" pressed alone; when no confirmation comes, what the page holds is read
            // (the validator's errors, the message box) and the button pressed once more
            const presses = [];
            for (let i = 0; i < 2; i++) {
                await w.submitReviewButton.click();
                const shown = await w.confirmDialog().waitFor({timeout: 15000}).then(() => true, () => false);
                const v = await page.evaluate(() => {
                    const $ = window.jQuery, val = $('#reviewStep3Form').data('validator');
                    return {errors: val ? val.errorList.map((e) => `${e.element.name}: ${e.message}`) : null, invalid: val ? Object.keys(val.invalid || {}).filter((k) => val.invalid[k]) : null,
                        box: $('#reviewStep3MessageBox').is(':visible'), errorLabels: $('#reviewStep3Form label.error:visible, #reviewStep3Form .error:visible').map((_, e) => e.textContent.trim()).get().slice(0, 10)};
                }).catch((e) => ({error: flat(e.message, 200)}));
                presses.push({confirmShown: shown, ...v});
                if (shown) break;
                await snap(`${k}-submit-no-confirm-${i + 1}`);
            }
            fact(`${k}-submit-presses`, presses);
            if (presses[presses.length - 1].confirmShown) {
                await w.confirmDialog().getByRole('button', {name: 'OK', exact: true}).click();
                await w.confirmDialog().waitFor({state: 'hidden', timeout: 30000}).catch(() => {});
            }
            await w.expectCompleted().catch(() => {});
            const after = await snap(`${k}-step4`);
            fact(`${k}-step3`, {snap: before.label, questions: qs, legend, step3Text: flat(before.text && before.text.main, 1400), step4: flat(after.text && after.text.main, 300)});
        });
        await answer('rv1', async (w) => {
            const f = w.step3Form;
            await sectionOf(f, Q.R1).locator('input[type=text]').fill('rone');
            await sectionOf(f, Q.R2).locator('input[type=text]').fill('u26i1220 R2 answer');
            await sectionOf(f, Q.R3).locator('textarea').fill('u26i1220 R3 answer');
            await sectionOf(f, Q.R4).getByRole('radio', {name: 'Yes', exact: true}).check();
            await sectionOf(f, Q.R5).getByRole('checkbox', {name: 'Beta', exact: true}).check();
            await sectionOf(f, Q.R6).locator('select').selectOption({label: 'Yankee'});
            await sectionOf(f, Q.R7).locator('input[type=text]').fill('u26i1220 R7 answer');
            await sectionOf(f, Q.R8).locator('input[type=text]').fill('u26i1220 R8 hidden answer');
        });
        await answer('rv2', async (w) => {
            await sectionOf(w.step3Form, Q.N1).locator('input[type=text]').fill('u26i1220 N1 answer');
        });
        try { fact('stored-elements', sql(app, `select rf.review_form_id, e.seq, e.element_type, e.required, e.included from review_form_elements e join review_forms rf on rf.review_form_id = e.review_form_id where rf.assoc_id = (select ${app.contextTables ? app.contextTables.id : 'journal_id'} from ${app.contextTables ? app.contextTables.table : 'journals'} where path = '${t}') order by rf.review_form_id, e.seq`).split('\n')); } catch (e) { fact('stored-elements', flat(e.message, 300)); }
        try { fact('stored-responses', sql(app, `select u.username, r.review_form_element_id, r.response_type, r.response_value from review_form_responses r join review_assignments ra on ra.review_id = r.review_id join users u on u.user_id = ra.reviewer_id where ra.submission_id = ${S.id} order by u.username, r.review_form_element_id`).split('\n')); } catch (e) { fact('stored-responses', flat(e.message, 300)); }

        const openAuthor = async () => {
            await page.goto('about:blank');
            await page.goto(app.url(`/index.php/${t}/en/dashboard/mySubmissions?workflowSubmissionId=${S.id}`));
            await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: T});
            await idle(page);
            await page.waitForFunction(() => { const d = document.querySelector('[role=dialog]'); return d && /Status/.test(d.innerText); }, null, {timeout: 20000}).catch(() => {});
            await idle(page); await sleep(500);
        };
        const reviewerRows = async () => (await page.locator('[data-cy="reviewer-manager"]').getByRole('row').allInnerTexts().catch(() => [])).map((x) => flat(x, 200));

        // ------------------------------------------------------------------ the author before the confirmation
        await sect('author-before', async () => {
            await signInAs('au');
            await openAuthor();
            const a = await snap('au-before-confirm');
            fact('au-before', {snap: a.label, reviewerManager: await page.locator('[data-cy="reviewer-manager"]').count(), readReview: await page.getByRole('button', {name: 'Read Review', exact: true}).count(), rows: await reviewerRows()});
        });

        // ------------------------------------------------------------------ the editor's Read Review and Mark as Complete
        await sect('editor', async () => {
            await signInAs('ed');
            await page.goto('about:blank');
            await page.goto(app.url(`/index.php/${t}/en/dashboard/editorial?workflowSubmissionId=${S.id}`));
            await page.locator('[data-cy="reviewer-manager"]').first().waitFor({timeout: T});
            await idle(page); await sleep(500);
            for (const k of ['rv1', 'rv2']) {
                const row = page.locator('[data-cy="reviewer-manager"]').getByRole('row').filter({hasText: names[k]}).first();
                await row.waitFor({timeout: T});
                const modal = await P.openReviewDetails(page, row);
                await P.awaitReviewDetailsSettled(modal).catch(() => {});
                await idle(page); await sleep(500);
                const d = await snap(`ed-review-details-${k}`);
                const dtext = d.text && d.text.dialog || '';
                const marks = Object.fromEntries(Object.entries(Q).filter(([, q]) => dtext.includes(q)).map(([qk, q]) => {
                    const i = dtext.indexOf(q);
                    return [qk, dtext.slice(i + q.length, i + q.length + 3)];
                }));
                const buttons = (await modal.locator('button:visible').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)).filter(Boolean);
                await P.markReviewComplete(page, modal);
                await idle(page);
                await P.closeReviewDetails(page, modal).catch(async () => { await modal.getByRole('button', {name: 'Close'}).first().click().catch(() => {}); });
                await idle(page); await sleep(500);
                fact(`ed-${k}`, {snap: d.label, questionsShownAndNext3Chars: marks, buttons, text: flat(dtext, 1500)});
            }
            fact('ed-rows-after', await reviewerRows());
        });

        // ------------------------------------------------------------------ the author's Read Review windows
        const readWindow = async (k, label, {poke = false} = {}) => {
            const row = page.locator('[data-cy="reviewer-manager"]').getByRole('row').filter({hasText: names[k]}).first();
            if (!(await row.count())) return {listed: false};
            const answerP = page.waitForResponse((r) => /read-review|readReview/i.test(r.url()), {timeout: T}).catch(() => null);
            await row.getByRole('button', {name: 'Read Review', exact: true}).click();
            const res = await answerP;
            const win = page.getByRole('dialog').filter({has: page.locator('form#readReviewForm')}).last();
            await win.waitFor({timeout: T});
            await win.locator('[id^="reviewAssignment-"]').first().waitFor({timeout: T});
            await idle(page); await sleep(500);
            const ws = await snap(label);
            const form = win.locator('form#readReviewForm');
            const o = {
                listed: true, snap: ws.label, request: res ? res.status() : null,
                questions: await readQuestions(form),
                legend: flat(await form.locator(':text("Denotes required field")').allInnerTexts().then((x) => x.join(' | ')).catch(() => null), 200),
                headings: (await win.getByRole('heading').allInnerTexts().catch(() => [])).map((x) => flat(x, 100)),
                buttons: (await win.getByRole('button').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)).filter(Boolean),
                links: (await win.getByRole('link').allInnerTexts().catch(() => [])).map((x) => flat(x, 60)).filter(Boolean),
                text: flat(ws.text && ws.text.dialog, 2500),
                ariaHasStar: /\*/.test(JSON.stringify(ws.aria || '')),
            };
            if (poke) {
                // a read-only box typed into, then the window left by its "Close"
                const box = sectionOf(form, Q.R2).locator('input[type=text]');
                if (await box.count()) {
                    await box.click().catch(() => {});
                    await page.keyboard.type('zz');
                    o.pokedValue = await box.inputValue().catch(() => null);
                }
            }
            if (poke) {
                // the Reviewer Files grid's "Search" link, pressed
                const search = win.locator('#readReviewAttachmentsGridContainer').getByRole('link', {name: /Search/}).first();
                if (await search.count()) {
                    await search.click().catch(() => {});
                    await idle(page); await sleep(500);
                    const ss = await snap(`${label}-files-search`);
                    o.searchPressed = {snap: ss.label, grid: flat(await win.locator('#readReviewAttachmentsGridContainer').innerText().catch(() => null), 400), inputs: await win.locator('#readReviewAttachmentsGridContainer input:visible').count()};
                }
            }
            const nDialogs = dialogs.length;
            await loc(page, 'author Read Review window: the header Close', win.getByRole('button', {name: 'Close'}).first());
            await win.getByRole('button', {name: 'Close'}).first().click();
            await win.waitFor({state: 'hidden', timeout: 15000}).then(() => { o.closed = true; }, () => { o.closed = false; });
            o.dialogsOnClose = dialogs.slice(nDialogs);
            await sleep(600);
            return o;
        };
        await sect('author', async () => {
            await signInAs('au');
            await openAuthor();
            const a = await snap('au-after-confirm');
            fact('au-list', {snap: a.label, rows: await reviewerRows(), readReview: await page.getByRole('button', {name: 'Read Review', exact: true}).count()});
            fact('au-read-rv1', await readWindow('rv1', 'au-read-rv1', {poke: true}));
            fact('au-read-rv2', await readWindow('rv2', 'au-read-rv2'));
            await page.reload(); await idle(page);
            await page.locator('[data-cy="reviewer-manager"]').first().waitFor({timeout: T}).catch(() => {});
            await idle(page); await sleep(500);
            fact('au-read-rv1-after-reload', await readWindow('rv1', 'au-read-rv1-reload'));
        });
        fact('dialogs', dialogs);
    } finally {
        record('u26i1220-facts', facts);
        await close();
    }
});
