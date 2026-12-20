// U26 I1220 helper (not the chunk's drive; i1220.js is): why "Submit Review" on a press's review form
// with required questions opened no confirmation in i1220.js r1/r2. A scratch context per app with
// one form per required item type (single word, single line, extended, radio, checkboxes, drop-down),
// one reviewer per form on one submission; each reviewer answers every question and presses
// "Submit Review" once; what follows (the confirmation, the message box, the validator's errors) is read.
// PART=full instead: one form with the eight items of i1220.js's FR form, three reviewers: A answers
// (recommendation first on a journal) and presses at once; B answers, clicks the page's heading, then
// presses; C answers only R1 (the rest blank) and presses. Each press is read as above, twice at most.
//   PROBE_RUN=d1 PROBE_FEATURE=U26 PROBE_AGENT=ccI1220 bin/app-lock.sh shared omp -- node bin/probe.js omp shared/playwright/checks/U26/I1220/diag.js
const {forEachApp, launch, signIn, screen, shot, record, idle, tag} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'd0';
const flat = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n || 600));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[diag ${RUN}]`, ...a);
const TYPES = [
    ['sw', 'smalltextfield'], ['sl', 'textfield'], ['ex', 'textarea'],
    ['ra', 'radiobuttons', ['Yes', 'No']], ['cb', 'checkboxes', ['Alpha', 'Beta']], ['dd', 'dropdownbox', ['Xray', 'Yankee']],
];

const FULL = process.env.PART === 'full';
const FQ = [['R1', 'smalltextfield'], ['R2', 'textfield'], ['R3', 'textarea'], ['R4', 'radiobuttons', ['Yes', 'No']],
    ['R5', 'checkboxes', ['Alpha', 'Beta']], ['R6', 'dropdownbox', ['Xray', 'Yankee']], ['R7', 'textfield', null, false], ['R8', 'textfield', null, true, false]];

async function full(app, page, facts) {
    const isOMP = app.name === 'omp';
    const t = tag('u26i1220f');
    const u = (k) => `${t}${k}`;
    const q = (k) => `u26i1220f ${k} question`;
    await app.api.createContext({
        tag: t, context: {contactName: `Contact ${t}`, contactEmail: `${t}c@mail.test`}, review: {defaultReviewMode: 'open'},
        reviewForms: [{title: {en: `F full ${t}`}, elements: FQ.map(([k, type, options, req = true, included = true]) => ({question: {en: q(k)}, type, required: req, included, ...(options ? {options} : {})}))}],
        users: [{username: u('au'), roles: ['author']}, ...['A', 'B', 'C'].map((k) => ({username: u(`rv${k}`), roles: ['externalReviewer']}))],
    });
    const s = await app.api.createSubmission({tag: `${t}s`, context: t, submitter: u('au'), title: `F ${t}`, files: [{file: 'article.pdf'}],
        decisions: isOMP ? ['skipInternalReview'] : ['sendExternalReview'],
        reviewRounds: [{...(isOMP ? {stage: 'external'} : {}), files: [{file: 'notes.md'}], reviewers: ['A', 'B', 'C'].map((k) => ({username: u(`rv${k}`), status: 'invited', reviewForm: `F full ${t}`}))}]});
    const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');
    for (const who of ['A', 'B', 'C']) {
        const o = {presses: []};
        try {
            await signIn(page, u(`rv${who}`), {contextPath: t}); await idle(page);
            const w = new ReviewWizardPage(page, t);
            await page.goto(app.url(`/index.php/${t}/en/reviewer/submission/${s.submissionId}`));
            await w.expectOpen(); await w.accept(); await w.continueToStep3(); await idle(page);
            const f = w.step3Form;
            const sec = (k) => f.locator('.section').filter({hasText: q(k)}).last();
            if (!isOMP) await w.chooseRecommendation('Accept Submission');
            await sec('R1').locator('input[type=text]').fill('rone');
            if (who !== 'C') {
                await sec('R2').locator('input[type=text]').fill('two');
                await sec('R3').locator('textarea').fill('three');
                await sec('R4').getByRole('radio', {name: 'Yes', exact: true}).check();
                await sec('R5').getByRole('checkbox', {name: 'Beta', exact: true}).check();
                await sec('R6').locator('select').selectOption({label: 'Yankee'});
                await sec('R7').locator('input[type=text]').fill('seven');
                await sec('R8').locator('input[type=text]').fill('eight');
            }
            if (who === 'B') await page.getByRole('heading', {level: 1}).click();
            for (let i = 0; i < 2; i++) {
                const before = await w.submitReviewButton.boundingBox();
                await w.submitReviewButton.click();
                const shown = await w.confirmDialog().waitFor({timeout: 10000}).then(() => true, () => false);
                const v = await page.evaluate(() => {
                    const $ = window.jQuery, val = $('#reviewStep3Form').data('validator');
                    return {errors: val ? val.errorList.map((e) => `${e.element.name}: ${e.message}`) : null, box: $('#reviewStep3MessageBox').is(':visible'),
                        errorLabels: $('#reviewStep3Form label.error:visible').map((_, e) => e.textContent.trim()).get().slice(0, 10), active: document.activeElement ? `${document.activeElement.tagName} ${document.activeElement.name || document.activeElement.textContent.trim().slice(0, 40)}` : null};
                }).catch((e) => ({error: flat(e.message, 200)}));
                const sc = await screen(page); record(`full-${who}-press${i + 1}`, sc); await shot(page, `full-${who}-press${i + 1}`).catch(() => {});
                o.presses.push({confirmShown: shown, buttonBox: before, buttonBoxAfter: await w.submitReviewButton.boundingBox().catch(() => null), ...v, notices: sc.notices});
                if (shown) { await w.confirmDialog().getByRole('button', {name: 'Cancel', exact: true}).click(); break; }
            }
        } catch (e) { o.failed = flat(e.message, 400); }
        facts[`full-${who}`] = o;
        log(app.name, `full-${who}`, JSON.stringify(o));
    }
}

forEachApp(async (app) => {
    if (app.name === 'ops') return;
    if (FULL) { const facts = {}; const {page, close} = await launch(app); try { await full(app, page, facts); } finally { record('diag-full-facts', facts); await close(); } return; }
    const isOMP = app.name === 'omp';
    const facts = {};
    const {page, close} = await launch(app);
    try {
        const t = tag('u26i1220d');
        const u = (k) => `${t}${k}`;
        await app.api.createContext({
            tag: t, context: {contactName: `Contact ${t}`, contactEmail: `${t}c@mail.test`}, review: {defaultReviewMode: 'open'},
            reviewForms: TYPES.map(([k, type, options]) => ({title: {en: `F ${k} ${t}`}, elements: [{question: {en: `u26i1220d required ${k}`}, type, required: true, ...(options ? {options} : {})}]})),
            users: [{username: u('au'), roles: ['author']}, ...TYPES.map(([k]) => ({username: u(`rv${k}`), roles: ['externalReviewer']}))],
        });
        const s = await app.api.createSubmission({tag: `${t}s`, context: t, submitter: u('au'), title: `D ${t}`, files: [{file: 'article.pdf'}],
            decisions: isOMP ? ['skipInternalReview'] : ['sendExternalReview'],
            reviewRounds: [{...(isOMP ? {stage: 'external'} : {}), files: [{file: 'notes.md'}], reviewers: TYPES.map(([k]) => ({username: u(`rv${k}`), status: 'invited', reviewForm: `F ${k} ${t}`}))}]});
        const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');
        for (const [k, type, options] of TYPES) {
            try {
                await signIn(page, u(`rv${k}`), {contextPath: t}); await idle(page);
                const w = new ReviewWizardPage(page, t);
                await page.goto(app.url(`/index.php/${t}/en/reviewer/submission/${s.submissionId}`));
                await w.expectOpen(); await w.accept(); await w.continueToStep3(); await idle(page);
                const f = w.step3Form;
                if (type === 'smalltextfield' || type === 'textfield') await f.locator('input[type=text][name^="reviewFormResponses"]').fill('answer');
                if (type === 'textarea') await f.locator('textarea[name^="reviewFormResponses"]').fill('answer');
                if (type === 'radiobuttons') await f.getByRole('radio', {name: options[0], exact: true}).check();
                if (type === 'checkboxes') await f.getByRole('checkbox', {name: options[1], exact: true}).check();
                if (type === 'dropdownbox') await f.locator('select[name^="reviewFormResponses"]').selectOption({label: options[1]});
                if (!isOMP) await w.chooseRecommendation('Accept Submission');
                await w.submitReviewButton.click();
                const shown = await w.confirmDialog().waitFor({timeout: 8000}).then(() => true, () => false);
                const v = await page.evaluate(() => {
                    const $f = window.jQuery('#reviewStep3Form'); const val = $f.data('validator');
                    return {hasValidator: !!val, errors: val ? val.errorList.map((e) => `${e.element.name}: ${e.message}`) : null, box: window.jQuery('#reviewStep3MessageBox').is(':visible'),
                        boxText: window.jQuery('#reviewStep3MessageBox').text().replace(/\s+/g, ' ').trim().slice(0, 200)};
                }).catch((e) => ({error: flat(e.message, 200)}));
                const sc = await screen(page); record(`diag-${k}`, sc); await shot(page, `diag-${k}`).catch(() => {});
                facts[k] = {confirmShown: shown, ...v, notices: sc.notices};
                if (shown) { await w.confirmDialog().getByRole('button', {name: 'OK', exact: true}).click(); await w.expectCompleted().then(() => { facts[k].completed = true; }, () => { facts[k].completed = false; }); }
            } catch (e) { facts[k] = {failed: flat(e.message, 400)}; }
            log(app.name, k, JSON.stringify(facts[k]));
            await sleep(300);
        }
    } finally { record('diag-facts', facts); await close(); }
});
