// Helpers for walk.js (pkp-lib#14037). Requiring this file runs nothing.
const path = require('path');
const {shot, idle, loc} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

function stagePages(app) {
    return {
        review: require(path.join(app.suiteDir, 'pages', 'ReviewStagePages.js')),
        copyediting: require(path.join(app.suiteDir, 'pages', 'CopyeditingStagePages.js')),
    };
}

function stagePages(app) {
    return {
        review: require(path.join(app.suiteDir, 'pages', 'ReviewStagePages.js')),
        copyediting: require(path.join(app.suiteDir, 'pages', 'CopyeditingStagePages.js')),
    };
}

/**
 * A reviewer row's "More Actions" › "Edit": choose the review type and
 * tick (or leave) "Publicly Show Reviewer Comments", then "OK". Where the
 * window has no such box (3.5), records the window and cancels it.
 */
async function editReview(page, app, submissionId, reviewerName, {reviewType, makePublic}) {
    const {review} = stagePages(app);
    const wf = new review.WorkflowPage(page, app.contextPath);
    await wf.gotoEditorial(submissionId);
    const row = wf.reviewerRow(reviewerName);
    await row.waitFor({state: 'visible', timeout: T});
    await review.clickRowAction(page, row, 'Edit');
    const modal = review.legacyModal(page, 'editReviewForm');
    await modal.locator('form#editReviewForm').waitFor({state: 'visible', timeout: T});
    await review.waitForLegacyFormSettled(page, modal);
    const box = review.publicVisibilityCheckbox(modal);
    const out = {reviewerName, boxCount: await box.count()};
    out.windowText = flat(await modal.innerText(), 1500);
    await shot(page, `edit-review-${reviewerName.split(' ')[1]}`).catch(() => {});
    if (!out.boxCount) {
        await modal.getByRole('link', {name: 'Cancel'}).first().click().catch(() => {});
        await idle(page);
        return out;
    }
    if (reviewType) await review.reviewTypeRadio(modal, reviewType).check();
    if (makePublic) await box.check();
    out.typeChecked = reviewType ? await review.reviewTypeRadio(modal, reviewType).isChecked() : null;
    out.boxChecked = await box.isChecked();
    await loc(page, 'Edit Review window: "Publicly Show Reviewer Comments" box', box);
    await review.saveEditReview(page, modal);
    out.saved = true;
    return out;
}

/**
 * A reviewer row's "Read Review", then "Mark as Complete": records the
 * confirmation dialog's words, confirms, and waits for the notice.
 */
async function markComplete(page, app, submissionId, reviewerName) {
    const {review} = stagePages(app);
    const wf = new review.WorkflowPage(page, app.contextPath);
    await wf.gotoEditorial(submissionId);
    const row = wf.reviewerRow(reviewerName);
    await row.waitFor({state: 'visible', timeout: T});
    const out = {reviewerName, rowBefore: flat(await row.innerText(), 200)};
    const modal = await review.openReviewDetails(page, row);
    await review.awaitReviewDetailsSettled(modal);
    await modal.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
    const dialog = page.locator('[data-cy="dialog"]').filter({hasText: 'Mark this review as complete?'});
    await dialog.waitFor({state: 'visible', timeout: T});
    out.dialog = flat(await dialog.innerText(), 800);
    await shot(page, `mark-complete-${reviewerName.split(' ')[1]}`).catch(() => {});
    const consider = page.waitForResponse((r) => /reviewAssignments\/\d+\/consider/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
    await dialog.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
    const c = await consider;
    out.consider = c ? c.status() : null;
    await page.getByText('The review has been marked as complete.').first().waitFor({state: 'visible', timeout: T}).catch(() => {});
    out.notice = (await page.getByText('The review has been marked as complete.').count()) > 0;
    await idle(page);
    return out;
}

/**
 * "Accept Submission" in review, through its steps to "Record Decision";
 * then "Send To Production" in copyediting the same way.
 */
async function acceptAndSendToProduction(page, app, submissionId, {skipReviewerEmail = false} = {}) {
    const {review, copyediting} = stagePages(app);
    const out = {};
    const wf = new review.WorkflowPage(page, app.contextPath);
    await wf.gotoEditorial(submissionId);
    await wf.decisionButton('Accept Submission').click();
    const accept = new review.DecisionPage(page);
    await accept.expectOpen('Accept Submission');
    if (skipReviewerEmail) {
        // "Notify Reviewers": "Skip this email", so the review stays
        // unconfirmed (sending it marks the review confirmed, NotifyReviewers).
        const notify = page.getByRole('heading', {name: 'Notify Reviewers', exact: true, level: 2});
        for (let i = 0; i < 4 && !(await notify.isVisible()); i++) await accept.continueStep();
        await notify.waitFor({state: 'visible', timeout: T});
        await accept.awaitComposerLoaded();
        await page.getByRole('button', {name: 'Skip this email', exact: true}).click();
        await sleep(800);
        out.skipped = (await page.getByText('This step has been skipped and no email will be sent.').count()) > 0;
        if (await notify.isVisible()) await accept.continueStep();
    }
    await accept.completeAll();
    out.accepted = true;
    await wf.gotoEditorial(submissionId);
    await wf.decisionButton(copyediting.SEND_TO_PRODUCTION).click();
    const send = new review.DecisionPage(page);
    await send.expectOpen(copyediting.SEND_TO_PRODUCTION);
    for (let i = 0; i < 4 && !(await send.recordButton.isVisible()); i++) await send.continueStep();
    const done = await copyediting.recordDecision(page, 'Sent to Production');
    out.sentToProduction = flat(await done.innerText(), 300);
    await copyediting.leaveCompletion(page, done);
    return out;
}

/**
 * The publish button ("Schedule For Publication" / "Publish") and its
 * panel: "Assign To Current/Back Issue" with the issue named, or "Don't
 * Assign To An Issue" when `issueLabel` is null. Records the panel's text.
 */
async function publish(page, app, submissionId, issueLabel) {
    const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
    const pub = new PublicationScreen(page, app.contextPath);
    await pub.gotoWorkflow(submissionId);
    await pub.openEntry('Title & Abstract');
    if (issueLabel) await pub.publish({backIssueLabel: issueLabel});
    else await pub.publish();
    await idle(page);
    return {submissionId, status: flat(await pub.leftControls().innerText().catch(() => ''), 200)};
}

/**
 * An article's public page with the open review display on it: what a visitor sees under
 * "Sort by:" on arrival ("Review Round"), after "Reviewer", with the first "View Review" of that
 * list opened, and back on "Review Round"; with the script errors each press brought.
 */
async function readSorts(page, app, articleId, shotName) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${flat(e.message, 200)}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${flat(m.text(), 200)}`); });
    const response = await page.goto(app.url(`/index.php/${app.contextPath}/article/view/${articleId}`));
    await idle(page);
    await sleep(800);
    const root = page.locator('.PkpOpenReview');
    const out = {articleId, status: response ? response.status() : null, displayCount: await root.count(), views: []};
    if (!out.displayCount) return out;
    const view = async (label) => {
        const panel = root.locator('[role="tabpanel"][data-state="active"]');
        out.views.push({
            label,
            selected: await root.getByRole('tab', {selected: true}).allInnerTexts(),
            panels: await panel.count(),
            text: (await panel.allInnerTexts()).map((s) => flat(s, 1500)),
            headings: (await panel.getByRole('heading', {level: 3}).allTextContents()).map((s) => flat(s, 120)),
            rows: (await panel.getByRole('heading', {level: 4}).allTextContents()).map((s) => flat(s, 200)),
            errors: errors.splice(0),
        });
        await root.scrollIntoViewIfNeeded().catch(() => {});
        await shot(page, `${shotName}-${label}`).catch(() => {});
    };
    const press = async (name) => {
        await root.getByRole('tab', {name, exact: true}).click({timeout: 5000}).catch((e) => errors.push(`press: ${flat(e.message, 200)}`));
        await sleep(800);
    };
    await view('arrival');
    await press('Reviewer');
    await loc(page, 'Open review display: "Reviewer" sort tab', root.getByRole('tab', {name: 'Reviewer', exact: true}));
    await view('reviewer');
    const cards = root.locator('[role="tabpanel"][data-state="active"]').getByRole('button').filter({hasText: 'View Review'});
    for (let n = await cards.count(); n > 0; n--) await cards.first().click({timeout: 5000}).catch(() => {});
    await sleep(500);
    await view('reviewer-opened');
    await press('Review Round');
    await view('round-again');
    return out;
}

module.exports = {T, sleep, flat, editReview, markComplete, acceptAndSendToProduction, publish, readSorts};
