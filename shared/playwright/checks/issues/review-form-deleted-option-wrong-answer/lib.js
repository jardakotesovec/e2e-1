// Helpers of walk.js here (pkp/pkp-lib#13606). Requiring this file runs nothing. Every helper drives
// the screens a person uses: Settings › Workflow › "Review" › "Review Forms" (a form with its items,
// a response option deleted from an item, the form made active), the workflow's "Reviewers" panel (a
// row's "Edit" › "Review Form", "Read Review"), the reviewer's own review, and Review Details ›
// "Download Review Form".
// Copied from ../review-form-choice-no-options-xml-error-window/lib.js (U27 A58; its own copies from the
// A57, A55 and U29 A5 walks), never required from there. New here: CASES with one request per app,
// createReviewForm and activateReviewForm apart (the deletions come between), deleteOption (an item's
// "Edit", the option row's delete control, "Save"), answerAll (step 6: every choice question of the
// form), answersShown (what Review Details shows under each question), the PDF's first page kept as a picture
// beside the download (which options a PDF marks is drawn, not text), and the file prefix `lv9d-`.
// Added 2026-12-21 (the refresh): a second request per app (CASES.*.second), and the editor's "Modify
// Review" window, its "Save Changes", the Activity Log's "View changes", the reviewer's own completed step
// 3 and the "Decline Submission" letter, copied from ../../U29/I1218/i1218.js (never required from there).
const fs = require('fs');
const path = require('path');
const {idle, outFile, launch} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

const ACTIVATE_FORM = /activate this review form/i;

/**
 * Per app, on PKP's default test dataset (docs/process/dataset.md): a submission in review with an
 * unanswered request (given the form) and a completed free-form review (the control).
 */
const CASES = {
    ojs: {id: 7, reviewer: {name: 'Aisla McCrae', username: 'amccrae'}, second: {name: 'Adela Gallego', username: 'agallego'}, control: {name: 'Paul Hudson'}},
    omp: {id: 16, reviewer: {name: 'Al Zacharia', username: 'alzacharia'}, second: {name: 'Gonzalo Favio', username: 'gfavio'}, control: {name: 'Adela Gallego'}},
};

const ENTRIES = {
    editorPdf: /All Review Sections.*PDF/i,
    authorPdf: /Author-Only.*PDF/i,
    editorXml: /All Review Sections.*XML/i,
    authorXml: /Author-Only.*XML/i,
};

/** The journal's review page objects (the Reviewers panel is the same on a press). */
const R = () => require('../../../../../apps/ojs/playwright/pages/ReviewStagePages.js');

function wizard(page, app) {
    const {ReviewWizardPage} = require('../../../pages/ReviewerPages.js');
    return new ReviewWizardPage(page, app.contextPath, {privateBoxLabel: app.name === 'omp' ? 'For editor only' : 'For editor'});
}

/** The Review Forms list's page object. */
function reviewForms(page, app) {
    const {ReviewSettingsPage} = require('../../../pages/ReviewSettingsPages.js');
    const settings = new ReviewSettingsPage(page, app.contextPath);
    return {settings, forms: settings.forms};
}

/**
 * Settings › Workflow › "Review" › "Review Forms": "Create Review Form" with the title, then the
 * row's "Edit" › "Form Items" › "Create New Item" per item (`{question, type, options}`). The form's
 * window stays open on "Form Items". Returns the items' rows as listed.
 */
async function createReviewForm(page, app, {title, items}) {
    const {settings, forms} = reviewForms(page, app);
    await settings.goto('Review Forms');
    await idle(page);
    await forms.createForm(title);
    const controls = await forms.rowControls(forms.row(title).first());
    await forms.control(controls, 'Edit').click();
    await forms.windowHeading().waitFor({timeout: T});
    await forms.openWindowTab('Form Items');
    for (const item of items) {
        await forms.openCreateItem();
        await forms.fillItem({question: item.question, required: !!item.required, type: item.type});
        for (const option of item.options || []) await addOption(page, forms, option);
        await saveOpenItem(page, forms, item.question);
    }
    return {items: (await forms.itemRows().allInnerTexts()).map((t) => flat(t, 120))};
}

/** The "Response Options" rows of the open item window, as the screen lists them. */
async function optionRows(forms) {
    const rows = forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow');
    return (await rows.evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('input[type="text"]')].map((i) => i.value).filter(Boolean).join(' | ') || tr.innerText))).map((t) => flat(t, 80));
}

/**
 * In the form's open window ("Form Items"): the item's "Edit", the option row's delete control, "Save".
 * Returns the options before and after, the control's name, and the item's options once reopened.
 */
async function deleteOption(page, app, {question, option, onOpen = null}) {
    const {forms} = reviewForms(page, app);
    const open = async () => {
        const ctrls = await forms.rowControls(forms.itemRow(question).first());
        await forms.control(ctrls, 'Edit').click();
        await forms.itemForm.waitFor({timeout: T});
        await forms.responseOptionRow('').first().waitFor({timeout: T});
        await idle(page);
    };
    await open();
    const out = {before: await optionRows(forms)};
    const row = forms.itemForm.locator('#elementOptionsListbuilderContainer tbody tr.gridRow').filter({has: page.locator(`input[value="${option}"]`)}).or(forms.responseOptionRow(option)).first();
    const del = row.locator('.pkp_linkaction_delete').first();
    out.control = {text: flat(await del.innerText().catch(() => ''), 40), title: await del.getAttribute('title').catch(() => null), count: await row.locator('.pkp_linkaction_delete').count(),
        html: flat(await del.evaluate((a) => a.outerHTML).catch(() => ''), 300)};
    await row.scrollIntoViewIfNeeded().catch(() => {});
    await row.hover().catch(() => {});
    if (onOpen) await onOpen();
    await del.click();
    await idle(page);
    out.afterDelete = await optionRows(forms);
    await saveOpenItem(page, forms, question);
    await open();
    out.reopened = await optionRows(forms);
    await page.getByRole('dialog').filter({has: forms.itemForm}).last().getByRole('button', {name: /Close|Cancel/}).first().click().catch(() => {});
    await forms.itemForm.waitFor({state: 'hidden', timeout: 10_000}).catch(() => {});
    await idle(page);
    return out;
}

/** The form's window closed, then the row's "Active" box ticked with "OK". Returns the row's text. */
async function activateReviewForm(page, app, title) {
    const {settings, forms} = reviewForms(page, app);
    await forms.closeWindow();
    await settings.goto('Review Forms');
    await idle(page);
    await forms.activeBox(forms.row(title).first()).click();
    await forms.answerConfirm(ACTIVATE_FORM, 'OK');
    await idle(page);
    const row = forms.row(title).first();
    return {active: await forms.activeBox(row).isChecked(), row: flat(await row.innerText(), 160)};
}

/** "Add Item" under "Response Options", the text typed into the row's English box, Enter. The
 * dataset's context has two languages, so a new row carries a box per language (the page object's
 * addResponseOption expects one). */
async function addOption(page, forms, text) {
    const {expect} = require('@playwright/test');
    const inputs = forms.itemForm.locator('input[name^="newRowId[possibleResponse]"]');
    const before = await inputs.count();
    await forms.itemAddOptionLink.dispatchEvent('mousedown');
    await expect.poll(() => inputs.count(), {timeout: T}).toBeGreaterThan(before);
    const box = forms.itemForm.locator('input[name^="newRowId[possibleResponse]"][name$="[en]"]').last();
    await box.fill(text);
    await box.press('Enter');
    await idle(page);
    await forms.responseOptionRow(text).first().waitFor({timeout: T});
}

/** The open item window's "Save": the window closes and the item's row lists. */
async function saveOpenItem(page, forms, question) {
    const saved = page.waitForResponse((r) => r.url().includes('/update-review-form-element') && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await forms.itemSaveButton.click();
    const response = await saved;
    const body = response ? await response.json().catch(() => null) : null;
    if (body && body.status === false) throw new Error(`The item window refused the save: ${flat(String(body.content || '').replace(/<[^>]+>/g, ' '), 400)}`);
    await forms.itemForm.waitFor({state: 'hidden', timeout: T});
    await idle(page);
    await forms.itemRow(question).first().waitFor({timeout: T});
}

/** The editor's workflow of the submission, on the stage and round it opens on. */
async function openWorkflow(page, app, id) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${id}`));
    const modal = page.locator('[data-cy="active-modal"]').first();
    await modal.locator('[data-cy="reviewer-manager"]').waitFor({timeout: T});
    await idle(page);
    return modal;
}

/** The reviewer's row "Edit": choose the form under "Review Form", "OK". Returns the list's options and the choice. */
async function giveReviewForm(page, app, id, name, title) {
    const modal = await openWorkflow(page, app, id);
    const row = modal.locator('[data-cy="reviewer-manager"]').getByRole('row').filter({hasText: name});
    await row.first().waitFor({timeout: T});
    await R().clickRowAction(page, row.first(), 'Edit');
    const edit = R().legacyModal(page, 'editReviewForm');
    const select = edit.locator('select[name="reviewFormId"]');
    await select.waitFor({timeout: T});
    await idle(page);
    const options = (await select.locator('option').allInnerTexts()).map((t) => flat(t, 80));
    await select.selectOption({label: title});
    const saved = page.waitForResponse((r) => /update-review|updateReview/i.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await edit.getByRole('button', {name: 'OK', exact: true}).click();
    const s = await saved;
    await edit.locator('form#editReviewForm').waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await idle(page);
    return {options, chose: title, status: s ? s.status() : null};
}

/** The signed-in reviewer's review: step 1 accepted (privacy box ticked when shown), on to step 3. */
async function openStep3(page, app, id) {
    const w = wizard(page, app);
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/reviewer/submission/${id}`));
    await w.expectOpen();
    const out = {heading: flat(await page.getByRole('heading', {level: 1}).first().innerText(), 160)};
    await w.accept();
    await w.continueToStep3();
    await w.expectStep(3);
    await w.step3Form.waitFor({timeout: T});
    await idle(page);
    return out;
}

/**
 * Step 3: per answer `{question, kind: 'radio' | 'checkboxes' | 'drop', choose}` what the question
 * offers and the choice made (a label, or a list of labels for checkboxes), then (journal) the
 * recommendation, "Submit Review", "OK". Returns the offers and what the form posted.
 */
async function answerAll(page, app, {answers, recommendation}) {
    const w = wizard(page, app);
    const out = {questions: {}};
    for (const a of answers) {
        const section = page.locator('#reviewStep3Form .section').filter({hasText: a.question}).last();
        await section.waitFor({timeout: T});
        const q = out.questions[a.question] = {kind: a.kind};
        if (a.kind === 'drop') {
            const select = section.locator('select').first();
            q.offered = (await select.locator('option').evaluateAll((os) => os.map((o) => `${o.value}=${o.textContent.trim()}`)));
            await select.selectOption({label: a.choose});
            q.value = await select.inputValue();
        } else {
            const role = a.kind === 'radio' ? 'radio' : 'checkbox';
            q.offered = await section.locator(`input[type="${role}"]`).evaluateAll((is) => is.map((i) => `${i.value}=${(i.closest('label') || i.parentElement).innerText.trim()}`));
            for (const label of [].concat(a.choose)) await section.getByRole(role, {name: label, exact: true}).check();
            q.checked = await section.locator(`input[type="${role}"]:checked`).evaluateAll((is) => is.map((i) => `${i.value}=${(i.closest('label') || i.parentElement).innerText.trim()}`));
        }
    }
    const rec = page.locator('#reviewStep3Form select[name="reviewerRecommendationId"], #reviewStep3Form select[name="recommendation"]');
    if (await rec.count()) await rec.first().selectOption({label: recommendation});
    const posted = page.waitForRequest((r) => r.method() === 'POST' && /saveStep|step3|reviewStep3/i.test(r.url()), {timeout: T}).catch(() => null);
    await w.submitReview();
    const req = await posted;
    if (req) {
        const body = req.postData() || '';
        out.posted = decodeURIComponent(body.replace(/\+/g, ' ')).split('&').filter((kv) => /^reviewFormResponses/.test(kv));
    }
    await w.expectCompleted();
    out.completed = await w.completedHeading.isVisible();
    return out;
}

/** The "Review Details" window (3.5 heads it "Review: <title>"). */
const reviewDetails = (page) => page.getByRole('dialog', {name: /^Review( Details)?:/}).last();
const reviewersTable = (page) => page.getByRole('table', {name: 'Reviewers', exact: true});

/**
 * Review Details: the text that follows a question up to the next question (or the "Reviewer Files"
 * block), as the window shows it.
 */
function answerUnder(windowText, question, others) {
    const t = String(windowText || '');
    const i = t.indexOf(question);
    if (i < 0) return {found: false};
    let rest = t.slice(i + question.length);
    let end = rest.length;
    for (const stop of [...others, 'Reviewer Files', 'Reviewer Recommendation', 'Reviewer rating']) {
        const j = rest.indexOf(stop);
        if (j >= 0 && j < end) end = j;
    }
    return {found: true, answer: flat(rest.slice(0, end), 200)};
}

/**
 * Review Details: under each question, the text the window shows (main prints the chosen options) and
 * the inputs it marks (3.5 shows the reviewer's form read-only: the checked boxes and the select's choice).
 */
async function answersShown(page, questions) {
    const dialog = reviewDetails(page);
    const text = await dialog.innerText().catch(() => '');
    const out = {};
    for (const q of questions) out[q] = {text: answerUnder(text, q, questions.filter((x) => x !== q)).answer};
    const marks = await dialog.evaluate((el, qs) => {
        const res = {};
        for (const q of qs) {
            const sections = [...el.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
            const s = sections[sections.length - 1];
            if (!s) continue;
            const label = (i) => (i.closest('label') || i.parentElement).innerText.trim();
            res[q] = {
                checked: [...s.querySelectorAll('input[type="radio"]:checked, input[type="checkbox"]:checked')].map(label),
                selected: [...s.querySelectorAll('select')].map((x) => (x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null)),
            };
        }
        return res;
    }, questions).catch(() => ({}));
    for (const q of questions) if (marks[q]) Object.assign(out[q], marks[q]);
    return out;
}

/** "Read Review" on the reviewer's row (the row's "More Actions" › "Review Details" when the row has none). */
async function openReviewDetails(page, name) {
    const row = reviewersTable(page).getByRole('row').filter({hasText: name}).first();
    await row.waitFor({timeout: T});
    const out = {row: flat(await row.innerText(), 300)};
    const read = row.getByRole('button', {name: 'Read Review', exact: true});
    out.via = 'Read Review';
    if (await read.count()) await read.click();
    else {
        out.via = 'More Actions › Review Details';
        await R().clickRowAction(page, row, 'Review Details');
    }
    await reviewDetails(page).waitFor({timeout: T});
    await reviewDetails(page).getByRole('button', {name: /Download Review Form/}).first().waitFor({timeout: T}).catch(() => { out.noDownloadButton = true; });
    await idle(page);
    return out;
}

/** The window's own "Close" (main's foot: "Cancel"), then the modal store's close slot (patterns pitfall 4f). */
async function closeReviewDetails(page) {
    const c = reviewDetails(page).getByRole('button', {name: 'Close', exact: true}).first();
    if (await c.count()) await c.click().catch(() => {});
    if (await reviewDetails(page).isVisible().catch(() => false)) await reviewDetails(page).getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
    await reviewDetails(page).waitFor({state: 'hidden', timeout: 10_000}).catch(() => {});
    await sleep(600);
}

/**
 * Review Details › "Download Review Form" › the entry. Records the export request's status, whether a
 * file arrived (its name, size, an XML file's text), whether an "Error" window opened (its presence and its "OK"
 * only: its text is not kept), and the window's state after. Never throws on the state a fix brings.
 */
async function download(page, app, entry, label, {log, pdfReader = null}) {
    const out = {entry};
    const t0 = Date.now();
    const from = log.mark();
    const requests = [];
    const onResp = (r) => { if (/\/reviews\/\d+\/(\d+\/export-(pdf|xml)|exports\/)/.test(r.url())) requests.push(`${r.request().method()} ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); };
    page.on('response', onResp);
    try {
        const btn = reviewDetails(page).getByRole('button', {name: /Download Review Form/});
        await btn.first().click();
        await page.getByRole('menuitem').first().waitFor({timeout: 10_000}).catch(() => {});
        out.items = (await page.getByRole('menuitem').allInnerTexts().catch(() => [])).map((x) => flat(x, 80));
        const item = page.getByRole('menuitem').filter({hasText: ENTRIES[entry]}).first();
        out.pressed = flat(await item.innerText({timeout: 5000}).catch(() => '(none)'), 80);
        const answer = page.waitForResponse((r) => /\/reviews\/\d+\/\d+\/export-(pdf|xml)/.test(r.url()), {timeout: 60_000}).catch(() => null);
        const arrived = page.waitForEvent('download', {timeout: 60_000}).catch((e) => ({err: flat(e.message, 100)}));
        await item.click({timeout: 5000}).catch((e) => { out.itemClick = flat(e.message, 160); });
        const a = await answer;
        out.exportStatus = a ? a.status() : null;
        if (a && !a.ok()) out.exportBody = flat(await a.text().catch(() => ''), 300);
        const d = a && a.ok() ? await arrived : await Promise.race([arrived, sleep(4000).then(() => ({err: 'no download within 4 s of a failed export answer'}))]);
        await sleep(1000);
        await idle(page).catch(() => {});
        if (d && !d.err) {
            const file = await d.path().catch(() => null);
            out.file = d.suggestedFilename();
            out.bytes = file ? fs.statSync(file).size : null;
            if (file) {
                const keep = outFile(`lv9d-dl-${label}${path.extname(out.file) || ''}`);
                fs.copyFileSync(file, keep);
                out.kept = path.basename(keep);
                if (/\.xml$/i.test(out.file)) out.xml = flat(fs.readFileSync(file, 'utf8'), 4000);
                if (/\.pdf$/i.test(out.file) && pdfReader) {
                    out.pdf = await pdfReader(file);
                    if (out.pdf && out.pdf.picture) { fs.copyFileSync(out.pdf.picture, `${keep}.png`); out.pdf.picture = path.basename(`${keep}.png`); }
                }
            }
        } else out.noFile = d && d.err;
        out.windowOpen = await reviewDetails(page).isVisible().catch(() => false);
        const err = page.getByRole('dialog', {name: 'Error', exact: true});
        out.errorWindow = (await err.count()) > 0;
        if (out.errorWindow) {
            out.errorWindowText = flat(await err.last().innerText().catch(() => ''), 300);
            out.errorWindowButtons = (await err.last().getByRole('button').allInnerTexts().catch(() => [])).map((x) => flat(x, 40));
        }
    } catch (e) {
        out.threw = flat(e.message, 400);
    } finally {
        await sleep(300);
        page.off('response', onResp);
        out.requests = requests;
        out.serverLog = log.since(from).map((l) => flat(l, 300));
    }
    return out;
}

/** The "Error" window's "OK" (step 9): what is left afterwards. */
async function pressErrorOk(page) {
    const err = page.getByRole('dialog', {name: 'Error', exact: true});
    if (!(await err.count())) return {errorWindow: false};
    await err.last().getByRole('button', {name: 'OK', exact: true}).click().catch(() => {});
    await err.last().waitFor({state: 'hidden', timeout: 10_000}).catch(() => {});
    await sleep(600);
    return {
        errorWindow: true,
        errorWindowsLeft: await err.count(),
        reviewDetailsOpen: await reviewDetails(page).isVisible().catch(() => false),
        downloadButton: await reviewDetails(page).getByRole('button', {name: /Download Review Form/}).count(),
    };
}

/** Close a "Download Review Form" menu left open (never a page Escape: pitfall 3b). */
async function closeOpenMenu(page) {
    const m = page.locator('[data-reka-menu-content][role="menu"]');
    if (await m.count()) await m.press('Escape').catch(() => {});
}


/**
 * A PDF's text through the app's own pdf.js (plugins/generic/pdfJsViewer), in a browser of its own that
 * leaves the run record alone. Returns a reader `(file) => {pages, text}` and its `close()`.
 */
function pdfTextReader(app) {
    let b = null;
    const read = async (file) => {
        try {
            if (!b) {
                b = await launch(app, {record: false});
                await b.page.goto(app.url('/plugins/generic/pdfJsViewer/pdf.js/LICENSE'));
            }
            const b64 = fs.readFileSync(file).toString('base64');
            return await b.page.evaluate(async (data) => {
                const lib = await import('/plugins/generic/pdfJsViewer/pdf.js/build/pdf.mjs');
                lib.GlobalWorkerOptions.workerSrc = '/plugins/generic/pdfJsViewer/pdf.js/build/pdf.worker.mjs';
                const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
                const doc = await lib.getDocument({data: bytes}).promise;
                const out = [];
                for (let i = 1; i <= doc.numPages; i++) out.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' '));
                // the first page as a picture: which boxes and buttons the PDF marks is drawn, not text
                const first = await doc.getPage(1);
                const vp = first.getViewport({scale: 1.6});
                const canvas = document.createElement('canvas');
                canvas.width = vp.width; canvas.height = vp.height;
                await first.render({canvasContext: canvas.getContext('2d'), viewport: vp}).promise;
                return {pages: doc.numPages, text: out.join(' \n ').replace(/\s+/g, ' ').slice(0, 1500), png: canvas.toDataURL('image/png')};
            }, b64).then((r) => {
                const png = `${file}.png`;
                fs.writeFileSync(png, Buffer.from(r.png.split(',')[1], 'base64'));
                return {pages: r.pages, text: r.text, picture: png};
            });
        } catch (e) { return {error: flat(e.message, 300)}; }
    };
    return {read, close: async () => { if (b) await b.close().catch(() => {}); }};
}

// ---------------------------------------------------------------- "Modify Review", the Activity Log, the readers (2026-12-21)

/** The visible notices (page and window), watched for `ms`. */
async function watchNotices(page, ms = 5000) {
    const seen = new Set();
    const end = Date.now() + ms;
    while (Date.now() < end) {
        const r = await page.evaluate(() => [...document.querySelectorAll('.pkpNotification, .app__notifications [role=status], .app__notifications [role=alert]')]
            .filter((e) => e.getClientRects().length).map((e) => `${e.closest('[role="dialog"]') ? '[in window] ' : ''}${e.innerText.trim()}`)).catch(() => []);
        r.forEach((x) => x && seen.add(flat(x, 300)));
        await sleep(300);
    }
    return [...seen];
}

/** The side window "Modify Review". */
const modifyReview = (page) => page.getByRole('dialog', {name: 'Modify Review'}).last();

/**
 * Per question, the inputs a window marks under it (the largest block holding the question and no other):
 * `value=label [x]` per radio button and checkbox, the select's choice, and the block's text.
 */
async function marksIn(scope, questions) {
    return scope.evaluate((el, qs) => {
        const res = {};
        for (const q of qs) {
            const others = qs.filter((x) => x !== q);
            const heads = [...el.querySelectorAll('h1,h2,h3,h4,legend,label,p,span,div')].filter((h) => h.innerText && h.innerText.trim() === q);
            let block = heads.length ? heads[heads.length - 1] : null;
            while (block && block.parentElement && block.parentElement !== el && !others.some((o) => block.parentElement.innerText.includes(o))) block = block.parentElement;
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = block ? {
                inputs: [...block.querySelectorAll('input[type=radio], input[type=checkbox]')].map((x) => `${x.value}=${lab(x)}${x.checked ? ' [x]' : ''}`),
                checked: [...block.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked')].map(lab),
                selected: [...block.querySelectorAll('select')].map((x) => (x.selectedOptions[0] ? x.selectedOptions[0].textContent.trim() : null)),
                text: block.innerText.replace(/\s+/g, ' ').trim().slice(0, 300),
            } : null;
        }
        return res;
    }, questions).catch((e) => ({error: flat(e.message, 200)}));
}

/**
 * Review Details' "Modify Review", then "Modify Review" in "Modify this review?". Returns whether the
 * window offers it (3.5 has no such button) and the confirmation's text.
 */
async function openModifyReview(page) {
    const btn = reviewDetails(page).getByRole('button', {name: 'Modify Review', exact: true});
    await btn.first().waitFor({timeout: 8000}).catch(() => {});
    if (!(await btn.count())) return {offered: false};
    await btn.and(page.locator(':enabled')).first().waitFor({timeout: T}).catch(() => {});
    await btn.first().click();
    const o = {offered: true};
    const conf = page.locator('[data-cy="dialog"]').filter({hasText: 'Modify this review?'}).last();
    if (await conf.waitFor({timeout: 8000}).then(() => true).catch(() => false)) {
        o.confirm = flat(await conf.innerText(), 300);
        await conf.getByRole('button', {name: 'Modify Review', exact: true}).click();
    }
    await modifyReview(page).waitFor({timeout: T});
    await modifyReview(page).getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T}).catch(() => {});
    await idle(page);
    await sleep(800);
    return o;
}

/** In "Modify Review", the option `label` chosen under the radio question. */
async function pickRadio(page, question, label) {
    const field = modifyReview(page).locator('fieldset, .pkpFormField, [role=group]').filter({hasText: question}).last();
    await field.getByRole('radio', {name: label, exact: true}).check({force: true});
    return {picked: label, checked: await field.getByRole('radio', {name: label, exact: true}).isChecked().catch(() => null)};
}

/**
 * "Save Changes" in "Modify Review": the save request's status, its body and the answer, the notices, the
 * window's error lines and whether it stays open. Never throws on the state a fix brings.
 */
async function saveModifyReview(page) {
    const net = [];
    const onResp = async (r) => {
        if (!/reviewAssignments\/\d+\/review/.test(r.url()) || r.request().method() === 'GET') return;
        let resp = null;
        try { resp = flat(await r.text(), 1200); } catch (e) { resp = '(unread)'; }
        net.push({m: r.request().method(), u: r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 200), s: r.status(), body: flat(r.request().postData(), 1200), resp});
    };
    page.on('response', onResp);
    const btn = modifyReview(page).getByRole('button', {name: 'Save Changes', exact: true});
    const o = {disabled: await btn.isDisabled().catch(() => null)};
    try {
        const notices = watchNotices(page, 5000);
        await btn.click({timeout: 10_000}).catch((e) => { o.clickError = flat(e.message, 160); });
        o.notices = await notices;
        await idle(page);
        await sleep(800);
        o.windowOpen = await modifyReview(page).isVisible().catch(() => false);
        if (o.windowOpen) {
            o.windowErrors = (await modifyReview(page).locator('.pkpFormField__error, .pkpFormErrors, .pkpForm__errors, [class*="error"]').allInnerTexts().catch(() => []))
                .map((x) => flat(x, 200)).filter(Boolean);
            o.disabledAfter = await btn.isDisabled().catch(() => null);
        }
    } finally {
        page.off('response', onResp);
        o.net = net;
    }
    return o;
}

/** "Cancel" in "Modify Review" (and "The data on this form has changed" answered to leave). */
async function closeModifyReview(page) {
    if (!(await modifyReview(page).isVisible().catch(() => false))) return {open: false};
    await modifyReview(page).getByRole('button', {name: 'Cancel', exact: true}).last().click().catch(() => {});
    await sleep(1000);
    const warn = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
    const o = {warning: (await warn.isVisible().catch(() => false)) ? flat(await warn.innerText(), 300) : null};
    if (o.warning) { await warn.getByRole('button').filter({hasText: /Yes|OK|Discard|Continue|Leave/}).first().click().catch(() => {}); await sleep(800); }
    o.closed = !(await modifyReview(page).isVisible().catch(() => false));
    return o;
}

/**
 * The workflow's "Activity Log": its lines, then each "The following was modified in this review: Review Form"
 * line's arrow › "View changes": what the window marks under "Updated Form Responses" and "Previous Form
 * Responses" per question. Closes both windows.
 */
async function activityLogFormChanges(page, questions) {
    await page.getByRole('button', {name: 'Activity Log', exact: true}).click();
    const lg = page.getByRole('dialog').filter({hasText: 'Activity Log & Notes'}).last();
    await lg.locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await idle(page);
    await sleep(600);
    const out = {lines: (await lg.locator('tr.gridRow').allInnerTexts().catch(() => [])).map((x) => flat(x, 300)).slice(0, 12), changes: []};
    const rows = lg.locator('tr.gridRow').filter({hasText: 'Review Form. Select "View changes"'});
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
        const r = rows.nth(i);
        const o = {line: flat(await r.innerText(), 300)};
        await r.locator('a.show_extras').click().catch(() => {});
        await sleep(600);
        const vc = r.locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'View changes'}).first();
        if (await vc.count()) {
            await vc.click();
            const w = page.getByRole('dialog').filter({hasText: /Updated Form Responses|Previous Form Responses/}).last();
            await w.waitFor({timeout: T}).catch(() => {});
            await idle(page);
            await sleep(800);
            o.window = await w.evaluate((el, qs) => {
                const parts = {};
                for (const h of el.querySelectorAll('h1')) {
                    const res = {};
                    for (const div of h.parentElement.querySelectorAll('form > div')) {
                        const q = ((div.querySelector('label p, label') || {}).innerText || '').trim();
                        if (!qs.includes(q)) continue;
                        const lab = (i) => (i.closest('label') || i.parentElement).innerText.trim();
                        res[q] = {
                            checked: [...div.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked')].map(lab),
                            offered: [...div.querySelectorAll('input[type=radio], input[type=checkbox]')].map(lab),
                        };
                    }
                    parts[h.innerText.trim()] = res;
                }
                return {parts, text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 1500)};
            }, questions).catch((e) => ({error: flat(e.message, 200)}));
            await w.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
            await sleep(800);
        } else o.noViewChanges = true;
        out.changes.push(o);
    }
    out.formLines = count;
    await lg.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
    await lg.waitFor({state: 'hidden', timeout: 15_000}).catch(() => {});
    await sleep(800);
    return out;
}

/** The signed-in reviewer's completed review: its step 3 read-only, what it marks per question. */
async function ownStep3(page, app, id, questions) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/reviewer/submission/${id}`));
    await idle(page);
    const tab3 = page.getByRole('tab', {name: /^3\./}).first();
    if (await tab3.count()) { await tab3.click().catch(() => {}); await idle(page); await sleep(1000); }
    const form = page.locator('#reviewStep3Form');
    await form.waitFor({timeout: T}).catch(() => {});
    const marks = await form.evaluate((f, qs) => {
        const res = {};
        for (const q of qs) {
            const secs = [...f.querySelectorAll('.section')].filter((s) => s.innerText.includes(q));
            const s = secs[secs.length - 1];
            const lab = (i) => ((i.closest('label') || i.parentElement || {}).innerText || '').trim();
            res[q] = s ? {checked: [...s.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked')].map(lab),
                inputs: [...s.querySelectorAll('input[type=radio], input[type=checkbox]')].map((i) => `${i.value}=${lab(i)}${i.checked ? ' [x]' : ''}${i.disabled ? ' (disabled)' : ''}`)} : null;
        }
        return res;
    }, questions).catch((e) => ({error: flat(e.message, 200)}));
    return {url: page.url().replace(/^https?:\/\/[^/]+/, ''), marks};
}

/** The workflow's "Decline Submission": the letter's text as the composer shows it, then "Cancel" › "Cancel Decision". */
async function declineLetter(page) {
    const btn = page.getByRole('button', {name: 'Decline Submission', exact: true}).first();
    if (!(await btn.count())) return {offered: false};
    await btn.click();
    await page.waitForURL((u) => /\/decision\/record\//.test(u.pathname), {timeout: T});
    await idle(page);
    await page.locator('.composer__loadingTemplateMask').waitFor({state: 'detached', timeout: T}).catch(() => {});
    await page.waitForFunction(() => { const t = window.tinymce; return !!(t && (t.get() || []).some((e) => e.initialized && e.getContainer() && e.getContainer().getClientRects().length && e.getContent().length > 20)); }, null, {timeout: T}).catch(() => {});
    await sleep(1500);
    const text = await page.evaluate(() => { const e = (window.tinymce.get() || []).find((x) => x.getContainer() && x.getContainer().getClientRects().length); return e ? e.getContent({format: 'text'}) : null; }).catch(() => null);
    const o = {offered: true, url: page.url().replace(/^https?:\/\/[^/]+/, ''), text: flat(text, 5000)};
    await page.locator('.decision__footer').getByRole('button', {name: 'Cancel', exact: true}).click().catch(() => {});
    const cdlg = page.getByRole('dialog').filter({hasText: /cancel/i}).last();
    if (await cdlg.waitFor({timeout: T}).then(() => true).catch(() => false)) await cdlg.getByRole('button', {name: 'Cancel Decision', exact: true}).click().catch(() => {});
    await page.waitForURL((u) => /\/dashboard\/editorial/.test(u.pathname), {timeout: T}).catch(() => {});
    await idle(page);
    return o;
}

module.exports = {
    T, sleep, flat, CASES, ENTRIES, createReviewForm, deleteOption, activateReviewForm, openWorkflow, giveReviewForm, openStep3, answerAll,
    reviewDetails, answerUnder, answersShown, pdfTextReader, openReviewDetails, closeReviewDetails, download, pressErrorOk, closeOpenMenu,
    watchNotices, modifyReview, marksIn, openModifyReview, pickRadio, saveModifyReview, closeModifyReview, activityLogFormChanges, ownStep3, declineLetter,
};
