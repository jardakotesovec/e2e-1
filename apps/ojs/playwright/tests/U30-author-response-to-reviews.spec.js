// @ts-check
/**
 * @file playwright/tests/U30-author-response-to-reviews.spec.js
 *
 * Author response to reviews — OJS suite, one test per canonical scenario the
 * spec runs on OJS (scenarios 1–6 and 8–11; scenario 7 is the {OMP OPS}
 * absence scenario, in those trees).
 * Spec: docs/specs/U30-author-response-to-reviews.md
 *
 * Deliberately NOT covered (Findings register): A6, A7, A8, A14, A15, A16, A17, A19, A20, OMP1.
 *
 * Seeding: scenario endpoints only. publicknowledge and the 18 seeded users
 * are read-only; scenarios 1–4, 6, 8 and 10 use scratch submissions on the
 * seeded journal with the ready roster (footnote s); scenario 10 also puts
 * the co-author on the Contributors list through `contributors[]` under her
 * own name and address; scenario 4 records its Request
 * Revisions decision through the wizard (a seeded decision sends no email);
 * scenario 5 seeds a scratch journal through the `review:
 * {numReviewsPerSubmission: 1, defaultReviewMode: 'open'}` passthrough with
 * throwaway users whose addresses carry app + test, scenario 9 one through
 * `review: {defaultReviewPublicVisibility: true}`, scenario 11 one with
 * its own throwaway Author and co-author (it disables the co-author's
 * account, which a ready account must never be); scenario 6 adds a
 * scratch journal with its own throwaway Author, and sends its console
 * requests from the signed-in page (footnote s). There is no scenario-API
 * key for a submitted author response, so the response states are reached by
 * driving the window the feature is about (A4 in scenarios.md sense: the
 * behaviour under test). Mail is read by recipient plus the tag-bearing
 * submission title (PRINCIPLES A8); silence claims are bounded by the mail or
 * effect that would carry them. No hard-coded waits.
 */
const {test, expect} = require('../support/fixtures.js');
const {WorkflowPage} = require('../../../../shared/playwright/pages/WorkflowPage.js');
const {
    WorkflowPage: ReviewWorkflowPage,
    DecisionPage,
    openReviewDetails,
    markReviewComplete,
    closeReviewDetails,
    waitForJQueryIdle,
} = require('../pages/ReviewStagePages.js');
const {
    AuthorResponseTable,
    AuthorResponseCard,
    AuthorResponseWindow,
    RequestAuthorResponsePage,
    STATUS,
    pageNotice,
    editorsResponseLine,
} = require('../pages/AuthorResponsePages.js');
const {EditorialDashboardPage} = require('../../../../shared/playwright/pages/EditorialDashboardPage.js');
const {LoginPage} = require('../../../../shared/playwright/pages/LoginPage.js');
const {getPassword} = require('../../../../shared/playwright/data/users.js');
const {ParticipantsPanel} = require('../../../../shared/playwright/pages/StageParticipantsPages.js');
const {UsersListPage, DisableUserWindow} = require('../../../../shared/playwright/pages/UsersManagementPages.js');

const JOURNAL = 'publicknowledge';
const REQUEST_SUBJECT = 'Request For Author Response To Reviewer Feedback';
const REQUEST_EMAIL_ROW = 'Request For Author Response To Reviewer Feedback';
const DECISION_SUBJECT = 'Your submission has been reviewed and we encourage you to submit revisions';
const ALEX = 'Alex Author';
const BEA = 'Bea Author';
const MAYA = 'Maya Manager';
const ROUND_1_HEADING = 'Workflow: Review (Round 1)';
const ADVANCED_SENTENCE = 'The submission has been advanced to the next round of review';
const REVISIONS_UPLOADED = 'Revisions Uploaded';
const TASKS_AND_DISCUSSIONS = 'Review Tasks & Discussions';

/** Unique per-run tag: single alphanumeric token, app + scenario + worker. */
function makeTag(scenario, testInfo) {
    return `u30${scenario}ojsw${testInfo.parallelIndex}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Today as the install dates it (`Y-m-d`): the fleet's config sets
 * `time_zone = UTC`, so the server's day is the UTC day.
 */
function installDay() {
    return new Date().toISOString().slice(0, 10);
}

/**
 * The install days from `since` to now (one, or two across a midnight):
 * the dates the screens print for something done in between.
 */
function daysSince(since) {
    return [...new Set([since, installDay()])];
}

/** The editor's view describes the response this way (pkp-lib#13523). */
const EDITOR_VIEW_NOTE =
    'The following response was submitted by the author. Editors may review the response and make edits if necessary.';
const AUTHOR_VIEW_NOTE =
    'A review response has been submitted and is displayed below. This response cannot be edited by authors. If you would like any changes, please contact the assigned editor.';
const REQUESTED_FROM_YOU = 'The editor has requested your response to the reviewer feedback.';
const DRAFT_TEXT = 'Draft text the author abandons.';
const READ_THEN_COMPLETE = 'Once you have read this response, press "Mark as Complete".';
const ROUND_1_STATUS = 'Round 1 Status';
/** The round's own sentence once its one review is in and confirmed: the status box's and dashboard cell's positive control. */
const CONFIRMED_SENTENCE = 'All reviews are confirmed and a decision is needed.';
const SUBMITTED_BY_YOU = 'Response to reviewer feedback has been submitted on';
const MARKED_COMPLETE = 'The author response has been marked as complete.';

/**
 * Seed a submission standing in external review on the given journal with
 * one round of reviewers (`reviewers`), or several rounds (`reviewRounds`:
 * the decision seeds the first entry into round 1 and every entry left over
 * builds a further round, footnote s); `contributors` adds entries to the
 * Contributors list after the submitter's own. Returns the submission id, round 1's
 * id, every round id in order, and the title the test sent (the endpoint
 * does not echo the title).
 */
async function seedReviewedRound(ojsApi, tag, {
    context = JOURNAL,
    submitter = 'author.alex',
    reviewers = [],
    reviewRounds = null,
    decisions = ['sendExternalReview'],
    participants = [],
    contributors = null,
    title = `Submission ${tag}`,
} = {}) {
    const result = await ojsApi.createSubmission({
        tag,
        context,
        submitter,
        title,
        decisions,
        reviewRounds: reviewRounds || [{reviewers}],
        participants,
        ...(contributors ? {contributors} : {}),
    });
    return {
        submissionId: result.submissionId,
        reviewRoundId: result.reviewRounds[0].id,
        reviewRoundIds: result.reviewRounds.map((round) => round.id),
        title,
    };
}

/**
 * Record the "Request Revisions" decision (no new round) through the wizard
 * as the signed-in editor on the open round. The wizard's "Notify Authors"
 * step sends the decision email the author's bullets read; `completeAll()`
 * walks every step and returns to the workflow.
 */
async function requestRevisionsViaWizard(page, contextPath) {
    const reviewWorkflow = new ReviewWorkflowPage(page, contextPath);
    await reviewWorkflow.clickRequestRevisions({newRound: false});
    const decision = new DecisionPage(page);
    await decision.expectOpen('Request Revisions');
    await decision.completeAll();
}

/** The greeting of a request email naming both assigned authors, in either order. */
function greetingNaming(a, b) {
    return new RegExp(`Hello (${a}, ${b}|${b}, ${a})`);
}

/** A brand-new signed-out context (never inherits the file's storage state). */
async function anonymousContext(browser, baseURL) {
    return browser.newContext({baseURL, storageState: {cookies: [], origins: []}});
}

/** The first href in an email's HTML whose visible text matches. */
function linkByText(html, text) {
    const anchorRe = /<a\b[^>]*href=(["'])([^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = anchorRe.exec(html)) !== null) {
        if (match[3].replace(/<[^>]+>/g, '').trim().includes(text)) {
            return match[2].replace(/&amp;/g, '&');
        }
    }
    return null;
}

/**
 * The editor presses "Request Response" on the open round and sends the
 * request, returning to the workflow through "View Submission Summary".
 */
async function sendRequestViaUi(page, table, requestPage) {
    await expect(table.requestResponseButton()).toBeEnabled({timeout: 30_000});
    await table.requestResponseButton().click();
    await requestPage.expectLoaded();
    await requestPage.submit();
    await requestPage.viewSubmissionSummaryLink().click();
    await expect(table.table()).toBeVisible({timeout: 30_000});
}

/**
 * Wait until the page's own API traffic has been quiet for a short spell. The
 * response window is built from the panel's publication fetch, and a trigger
 * pressed before that fetch lands mounts the window BLANK for good; the fetch
 * fires as the panel/card mounts, so a settle after navigation is the signal
 * that it is in. Event-driven with `expect.poll` (no fixed sleeps); bounded,
 * and a no-op once already quiet. `networkidle` is avoided because the
 * dashboard polls (patterns.md).
 */
async function settleApi(page, {quietMs = 900, timeout = 25_000} = {}) {
    let inflight = 0;
    let last = Date.now();
    const inc = (r) => {
        if (r.url().includes('/api/')) {
            inflight++;
            last = Date.now();
        }
    };
    const dec = (r) => {
        if (r.url().includes('/api/')) {
            inflight = Math.max(0, inflight - 1);
            last = Date.now();
        }
    };
    page.on('request', inc);
    page.on('requestfinished', dec);
    page.on('requestfailed', dec);
    try {
        await expect
            .poll(() => (inflight === 0 && Date.now() - last >= quietMs ? 'quiet' : 'busy'), {
                timeout,
                intervals: [150, 200, 300],
            })
            .toBe('quiet');
    } catch {
        // fall through — a busy page still gets a press attempt (with recovery)
    } finally {
        page.off('request', inc);
        page.off('requestfinished', dec);
        page.off('requestfailed', dec);
    }
}

/** Navigate, then wait for the panel's own API fetches to settle. */
async function gotoReady(page, navigate) {
    await navigate();
    await settleApi(page);
}

/**
 * Open the response window through an `opener` that makes it appear (finds the
 * card/menu trigger and presses it). A press before the panel's publication
 * fetch lands mounts the window BLANK for good (its overlay stacks but its
 * body/title never render, and it does not recover), so the recovery is a
 * reload — a fresh document clears the blank modal — after which the opener
 * re-finds the trigger and presses again once the data has caught up. Success
 * is the titled dialog. `gotoReady` narrows the race so the first press
 * usually wins. `reposition` runs after the recovery reload, for a window
 * on a past round (a reload lands on the latest round, so the round is
 * chosen again in the workflow menu before the press).
 */
async function openResponseWindow(page, opener, {editor = false, reposition = null} = {}) {
    const window = new AuthorResponseWindow(page, {editor});
    await settleApi(page);
    await opener();
    // A bounded wait for the window, not `isVisible({timeout})`: Playwright
    // ignores that option and reads once, right after the press, so the
    // window still opening took the reload branch below.
    const opened = await window
        .modal()
        .waitFor({state: 'visible', timeout: 6_000})
        .then(() => true, () => false);
    if (opened) {
        return window;
    }
    await expect(async () => {
        await gotoReady(page, () => page.reload());
        if (reposition) {
            await reposition();
            await settleApi(page);
        }
        await opener();
        await expect(window.modal()).toBeVisible({timeout: 8_000});
    }).toPass({intervals: [1_000, 2_500], timeout: 50_000});
    return window;
}

/** Open the editor "View" window on a row (recovers via reload + re-open). */
async function openEditorView(page, table, name, {reposition = null} = {}) {
    return openResponseWindow(
        page,
        async () => {
            await table.expectVisible();
            await table.openRowMenu(name);
            await table.menuItem('View').click({timeout: 8_000});
        },
        {editor: true, reposition}
    );
}

/** Open the editor "View" window by a row's "View Response" button (recovers via reload + re-open). */
async function openEditorViewByButton(page, table, name, {reposition = null} = {}) {
    return openResponseWindow(
        page,
        async () => {
            await table.expectVisible();
            await table.viewResponseButton(name).click({timeout: 8_000});
        },
        {editor: true, reposition}
    );
}

/** Open the author card's response window (recovers via reload + re-open). */
async function openCardWindow(page, card, which = 'submit', {reposition = null} = {}) {
    return openResponseWindow(
        page,
        async () => {
            const button = which === 'view' ? card.viewButton() : card.submitButton();
            await expect(button).toBeVisible({timeout: 30_000});
            await button.click({timeout: 8_000});
        },
        {reposition}
    );
}

/**
 * Submit a response as the signed-in author through the card's window.
 */
async function authorSubmitResponse(page, card, {text, onBehalfOf, reposition = null}) {
    const window = await openCardWindow(page, card, 'submit', {reposition});
    await expect(window.submitButton()).toBeDisabled();
    await window.typeBody(text);
    await window.authorCheckbox(onBehalfOf).check();
    await expect(window.submitButton()).toBeEnabled();
    await window.submitButton().click();
    await window.expectClosed();
}

/**
 * Send a request from the signed-in page's console (footnote s): the page's
 * own API address and CSRF token, `fetch` inside the page, so the session is
 * the role's own. Returns the answer's status and its JSON (or null).
 */
async function consoleRequest(page, method, path, body) {
    await page.waitForFunction(
        () => Boolean(window.pkp && window.pkp.currentUser && window.pkp.currentUser.csrfToken && window.pkp.context && window.pkp.context.apiBaseUrl),
        null,
        {timeout: 30_000}
    );
    return page.evaluate(
        async ({method, path, body}) => {
            const base = window.pkp.context.apiBaseUrl.replace(/\/$/, '');
            const response = await fetch(`${base}/${path}`, {
                method,
                headers: {'X-Csrf-Token': window.pkp.currentUser.csrfToken, 'Content-Type': 'application/json'},
                body: body === undefined ? undefined : JSON.stringify(body),
            });
            let json = null;
            try {
                json = await response.json();
            } catch {
                // not JSON
            }
            return {status: response.status, json};
        },
        {method, path, body}
    );
}

/**
 * Read a submission's round 1, its author response and its publication's
 * author ids as the signed-in `admin` (footnote s: the other round's id and
 * response id are read as admin), from its editorial workflow page.
 */
async function readRoundAsAdmin(adminPage, contextPath, submissionId) {
    await new WorkflowPage(adminPage, contextPath).gotoEditorial(submissionId);
    const submission = await consoleRequest(adminPage, 'GET', `submissions/${submissionId}`);
    expect(submission.status).toBe(200);
    const round = submission.json.reviewRounds[0];
    expect(round.authorResponse, `submission ${submissionId} holds a response`).not.toBeNull();
    const publication = await consoleRequest(
        adminPage,
        'GET',
        `submissions/${submissionId}/publications/${submission.json.currentPublicationId}`
    );
    expect(publication.status).toBe(200);
    return {
        roundId: round.id,
        responseId: round.authorResponse.id,
        authorIds: publication.json.authors.map((author) => author.id),
    };
}

/**
 * Press a History line's arrow, then "View changes", and return the text of
 * the window "View changes" (whitespace folded), closing it again. The line
 * must be the only one it matches.
 */
async function viewChanges(page, line) {
    await expect(line).toHaveCount(1, {timeout: 30_000});
    await line.locator('a.show_extras').click();
    await line.locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'View changes', exact: true}).click();
    const win = page.getByRole('dialog', {name: 'View changes', exact: true});
    await expect(win).toContainText(/Author Response|Associated Authors/, {timeout: 30_000});
    const text = (await win.innerText()).replace(/\s+/g, ' ');
    await win.getByRole('button', {name: 'Close'}).last().click();
    await expect(win).toHaveCount(0, {timeout: 15_000});
    return text;
}

/** Each of `parts` appears in `text` after the one before it. */
function inOrder(text, parts) {
    let at = -1;
    for (const part of parts) {
        const next = text.indexOf(part, at + 1);
        expect(next, `"${part}" after the text before it in "View changes"`).toBeGreaterThan(at);
        at = next;
    }
}

/** Open the workflow "Activity Log & Notes" modal and wait for its grid. */
async function openActivityLog(page) {
    await page.getByRole('button', {name: 'Activity Log', exact: true}).click();
    const dialog = page.getByRole('dialog').filter({hasText: 'Activity Log & Notes'});
    await expect(dialog.getByText('Event', {exact: true})).toBeVisible({timeout: 30_000});
    return dialog;
}

test.describe('author response to reviews', () => {
    test('S1: from "Awaiting reviews" to a sent request', {tag: '@smoke'}, async ({asUser, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s1', testInfo);
        const notReady = await seedReviewedRound(ojsApi, tag + 'a', {
            title: `Submission ${tag} A`,
            reviewers: [{username: 'reviewer.julia', status: 'accepted'}],
        });
        // Submitted but not yet confirmed with "Mark as Complete" (Rule 3).
        const unconfirmed = await seedReviewedRound(ojsApi, tag + 'c', {
            title: `Submission ${tag} C`,
            reviewers: [{username: 'reviewer.julia', status: 'completed'}],
        });
        const ready = await seedReviewedRound(ojsApi, tag + 'b', {
            title: `Submission ${tag} B`,
            reviewers: [
                {
                    username: 'reviewer.julia',
                    status: 'completed',
                    confirmed: true,
                    recommendation: 'pendingRevisions',
                    comments: 'The method needs a control group.',
                },
                {username: 'reviewer.paul', status: 'declined'},
            ],
        });

        const page = await (await asUser('editor.diana')).newPage();
        const workflow = new WorkflowPage(page, JOURNAL);
        const table = new AuthorResponseTable(page);
        const requestPage = new RequestAuthorResponsePage(page, JOURNAL);

        // The not-ready submission: one row, the Author, "Awaiting reviews or
        // editor confirmation", "Request Response" greyed.
        await workflow.gotoEditorial(notReady.submissionId);
        await table.expectVisible();
        await expect(table.rows()).toHaveCount(1);
        await table.expectStatus(ALEX, STATUS.awaiting);
        await expect(table.requestResponseButton()).toBeDisabled();

        // Every review in but none confirmed: still the waiting wording, the
        // button greyed; the Reviewers panel shows the review submitted (the
        // positive control that the round holds it).
        await workflow.gotoEditorial(unconfirmed.submissionId);
        await table.expectVisible();
        await expect(
            workflow.panel('Reviewers').getByRole('row').filter({hasText: 'Julia Reviewer'})
        ).toContainText(/Review Submitted|Read Review/);
        await table.expectStatus(ALEX, STATUS.awaiting);
        await expect(table.requestResponseButton()).toBeDisabled();

        // The ready submission: "Ready to invite author", the button enabled,
        // although the second Reviewer's request was declined (the declined
        // row is the positive control that the request exists on the round).
        await workflow.gotoEditorial(ready.submissionId);
        await table.expectVisible();
        await expect(
            workflow.panel('Reviewers').getByRole('row').filter({hasText: 'Paul Reviewer'})
        ).toContainText('Request Declined');
        await table.expectStatus(ALEX, STATUS.ready);
        await expect(table.requestResponseButton()).toBeEnabled();

        // The request page: the Author the one fixed recipient, the template
        // subject, and the reviewer block already in the message.
        await table.requestResponseButton().click();
        await requestPage.expectLoaded();
        await expect(requestPage.recipientsDisabled()).toContainText(ALEX);
        await expect(requestPage.subject()).toHaveValue(REQUEST_SUBJECT);
        const message = requestPage.messageBody();
        await expect(message).toContainText('Submit Author Response');
        await expect(message).toContainText('The following comments were received from reviewers.');
        await expect(message).toContainText('Reviewer 1:');
        await expect(message).toContainText('Recommendation: Revisions Required');
        await expect(message).toContainText('The method needs a control group.');
        // The declined request contributes no block to the message.
        await expect(message).not.toContainText('Reviewer 2:');

        // "Cancel" returns to the round, nothing sent.
        await requestPage.cancelButton().click();
        await expect(table.table()).toBeVisible({timeout: 30_000});

        // An emptied "Subject", then an emptied "Message" (Rule 4a, the
        // guard of the retired A5): each press is refused with that field's
        // own "This field is required." and no "Error" dialog. Each press
        // is bounded by its own refused answer; the field error is the
        // positive control the dialog's absence is read against.
        await expect(table.requestResponseButton()).toBeEnabled({timeout: 30_000});
        await table.requestResponseButton().click();
        await requestPage.expectLoaded();
        await requestPage.subject().fill('');
        const subjectStatus = await requestPage.pressSubmitExpectingAnswer();
        expect(subjectStatus < 200 || subjectStatus > 299, `emptied Subject answered ${subjectStatus}`).toBe(true);
        await expect(requestPage.fieldError('subject')).toContainText('This field is required.');
        await expect(requestPage.errorDialog()).toHaveCount(0);
        await expect(requestPage.messageBody()).toContainText('The following comments were received from reviewers.');
        await requestPage.subject().fill(REQUEST_SUBJECT);
        await requestPage.clearMessage();
        const messageStatus = await requestPage.pressSubmitExpectingAnswer();
        expect(messageStatus < 200 || messageStatus > 299, `emptied Message answered ${messageStatus}`).toBe(true);
        await expect(requestPage.fieldError('body')).toContainText('This field is required.');
        await expect(requestPage.errorDialog()).toHaveCount(0);
        // "Cancel": the round shows again. That no request went out on the
        // way is read below: after the real send the mailbox holds one.
        await requestPage.cancelButton().click();
        await expect(table.table()).toBeVisible({timeout: 30_000});

        // "Submit Request" for real.
        const dayBeforeSend = installDay();
        await sendRequestViaUi(page, table, requestPage);

        // The row now reads "Response Requested" over the request's date,
        // and "Request Response" is greyed (pkp-lib#13525).
        await table.expectStatus(ALEX, STATUS.requested);
        await table.expectStatus(ALEX, STATUS.requestSentOn(daysSince(dayBeforeSend)));
        await expect(table.requestResponseButton()).toBeDisabled();

        // The request's date (Side effects "The round is marked as asked"):
        // the submission's data, read from the Editor's page, marks the round
        // as asked, dated the day of the send (the day only, bracketed around
        // the send so a midnight between the two cannot flake it).
        const asked = await consoleRequest(page, 'GET', `submissions/${ready.submissionId}`);
        expect(asked.status).toBe(200);
        const askedRound = asked.json.reviewRounds.find((round) => round.id === ready.reviewRoundId);
        expect(askedRound.isAuthorResponseRequested).toBe(true);
        expect(askedRound.dateAuthorResponseRequested).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
        expect([dayBeforeSend, installDay()]).toContain(askedRound.dateAuthorResponseRequested.slice(0, 10));

        // The email to the Author, and exactly one of it (neither "Cancel"
        // nor the two refused presses sent one).
        const authorMail = `author.alex@mail.test`;
        const sent = await pkpMail.find({to: authorMail, contains: `${tag} B`, subject: REQUEST_SUBJECT});
        expect(await pkpMail.count({to: authorMail, contains: `${tag} B`, subject: REQUEST_SUBJECT})).toBe(1);
        const html = (await pkpMail.fullMessage(sent.ID)).HTML;
        expect(html).toContain('All peer reviews for your submission');
        expect(html).toContain(`Submission ${tag} B`);
        expect(html).toContain('Reviewer 1:');
        expect(html).toContain('Revisions Required');
        expect(html).toContain('The method needs a control group.');
        expect(html).toContain('Kind regards');
        expect(linkByText(html, 'Submit Author Response')).not.toBeNull();
        // The declined request contributes nothing: one reviewer block (the
        // "Reviewer 1:" read above is the control), none for the declined one.
        expect(html).not.toContain('Reviewer 2:');
        expect(html).not.toContain('Paul Reviewer');

        // The Author's view: the card offers a response, the "Notifications"
        // list holds the request. Control: the not-ready submission shows no
        // card at all.
        const authorPage = await (await asUser('author.alex')).newPage();
        const authorWorkflow = new WorkflowPage(authorPage, JOURNAL);
        const card = new AuthorResponseCard(authorPage);
        await authorWorkflow.gotoAuthor(ready.submissionId);
        await card.expectVisible();
        await card.expectStatus(/Respond to Reviews/i);
        await expect(card.submitButton()).toBeVisible();
        await card.expectPlacedBetween(REVISIONS_UPLOADED, TASKS_AND_DISCUSSIONS);
        await expect(
            authorPage.getByRole('listitem').filter({hasText: REQUEST_EMAIL_ROW}).first()
        ).toBeVisible({timeout: 30_000});

        await authorWorkflow.gotoAuthor(notReady.submissionId);
        await card.expectAbsent();
    });

    test('S2: the author responds from the email', {tag: '@smoke'}, async ({browser, baseURL, asUser, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s2', testInfo);
        const startDay = installDay();
        const {submissionId, title} = await seedReviewedRound(ojsApi, tag, {
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
        });

        // The editor sends the request.
        const editorPage = await (await asUser('editor.diana')).newPage();
        const editorWorkflow = new WorkflowPage(editorPage, JOURNAL);
        const table = new AuthorResponseTable(editorPage);
        const requestPage = new RequestAuthorResponsePage(editorPage, JOURNAL);
        await editorWorkflow.gotoEditorial(submissionId);
        await table.expectVisible();
        await sendRequestViaUi(editorPage, table, requestPage);

        // The email's "Submit Author Response" button, opened signed out.
        const authorMail = `author.alex@mail.test`;
        const sent = await pkpMail.find({to: authorMail, contains: title, subject: REQUEST_SUBJECT});
        const link = linkByText((await pkpMail.fullMessage(sent.ID)).HTML, 'Submit Author Response');
        expect(link).not.toBeNull();

        const context = await anonymousContext(browser, baseURL);
        const page = await context.newPage();
        try {
            // Login first, then the response window opens on its own.
            await page.goto(link);
            await page.waitForURL(/\/login/, {waitUntil: 'commit'});
            const login = new LoginPage(page);
            await login.signIn('author.alex', getPassword('author.alex'));
            const window = new AuthorResponseWindow(page);
            await window.expectOpen();
            await expect(window.intro()).toContainText('All reviews for your submission have been completed.');

            // Cancel closes it; a reload does not reopen it; the card offers it,
            // and the round's status box tells the author they were asked
            // (pkp-lib#13525).
            const card = new AuthorResponseCard(page);
            const authorWorkflow = new WorkflowPage(page, JOURNAL);
            await window.cancel();
            await gotoReady(page, () => page.reload());
            await window.expectClosed();
            await card.expectVisible();
            await card.expectStatus(/Respond to Reviews/i);
            await authorWorkflow.expectStatus(REQUESTED_FROM_YOU, 'Round 1 Status');

            // "Cancel" with text typed (Rule 8a): "Warning" asks first; "No"
            // keeps the window and its text, "Yes" closes it and keeps
            // nothing, so the card's window opens again empty, and "Cancel"
            // on it untouched closes at once.
            const draftWindow = await openCardWindow(page, card, 'submit');
            await draftWindow.typeBody(DRAFT_TEXT);
            const warning = await draftWindow.cancelExpectingWarning();
            await expect(warning).toContainText(
                'The data on this form has changed. Do you wish to continue without saving?'
            );
            await expect(warning.getByRole('button')).toHaveText(['Yes', 'No']);
            await warning.getByRole('button', {name: 'No', exact: true}).click();
            await expect(draftWindow.discardWarning()).toHaveCount(0, {timeout: 30_000});
            await expect(draftWindow.modal()).toBeVisible();
            await expect(draftWindow.body()).toHaveText(DRAFT_TEXT);
            const again = await draftWindow.cancelExpectingWarning();
            await again.getByRole('button', {name: 'Yes', exact: true}).click();
            await draftWindow.expectClosed();
            await expect(draftWindow.discardWarning()).toHaveCount(0);
            const emptyWindow = await openCardWindow(page, card, 'submit');
            await emptyWindow.bodyReady();
            await expect(emptyWindow.body()).toHaveText('');
            // The Warning seen twice above through the same locator is the
            // control for its absence here, bounded by the window's closing.
            await emptyWindow.cancelButton().click();
            await emptyWindow.expectClosed();
            await expect(emptyWindow.discardWarning()).toHaveCount(0);
            await card.expectStatus(/Respond to Reviews/i);

            // Submit a response: greyed until both a body and an author box.
            const submitWindow = await openCardWindow(page, card, 'submit');
            await expect(submitWindow.submitButton()).toBeDisabled();
            await submitWindow.typeBody('We added a control group.');
            await expect(submitWindow.submitButton()).toBeDisabled();
            await submitWindow.authorCheckbox(ALEX).check();
            await expect(submitWindow.submitButton()).toBeEnabled();
            await submitWindow.submitButton().click();
            await submitWindow.expectClosed();
            await card.expectStatus(STATUS.submittedBy(ALEX));
            await expect(card.viewButton()).toBeVisible();

            // The status box's line now dates the response, in place of the
            // request's line (pkp-lib#13525).
            const roundStatus = authorWorkflow.statusBox('Round 1 Status');
            await expect(roundStatus).toContainText(
                new RegExp(`Response to reviewer feedback has been submitted on (${daysSince(startDay).join('|')})\\.`),
                {timeout: 30_000}
            );
            await expect(roundStatus).not.toContainText(REQUESTED_FROM_YOU);

            // Re-read: the author's view is read-only (pkp-lib#13523): the
            // note, the text and the ticked author shown as text, and no
            // box, tick or "Submit Response" to change them.
            const viewWindow = await openCardWindow(page, card, 'view');
            await expect(viewWindow.modal()).toContainText(AUTHOR_VIEW_NOTE);
            await expect(viewWindow.modal()).toContainText('We added a control group.');
            await expect(viewWindow.modal()).toContainText(ALEX);
            await expect(viewWindow.editors()).toHaveCount(0);
            await expect(viewWindow.checkboxes()).toHaveCount(0);
            await expect(viewWindow.submitButton()).toHaveCount(0);
            await viewWindow.close();
        } finally {
            await context.close();
        }

        // The editor sees the response and gains the row menu; and is not told.
        await editorWorkflow.gotoEditorial(submissionId);
        await table.expectVisible();
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.viewResponseButton(ALEX)).toBeVisible();
        await expect(table.moreActions(ALEX)).toBeVisible();

        // Control: the response landed (the row flipped above), but told the
        // editor nothing — no task and no email carrying this submission.
        // editor.diana is a shared account, so the task absence is scoped by
        // this submission's unique title (a global "No Items" would race other
        // suites), bounded by the grid's own load.
        await editorPage.getByRole('button', {name: /^Tasks/}).first().click();
        const tasksDialog = editorPage
            .getByRole('dialog')
            .filter({has: editorPage.getByRole('heading', {name: 'Tasks', exact: true})});
        await expect(tasksDialog).toBeVisible({timeout: 30_000});
        await waitForJQueryIdle(editorPage);
        await expect(tasksDialog).not.toContainText(title);
        await pkpMail.expectNone({
            to: `editor.diana@mail.test`,
            contains: title,
            afterControl: {to: authorMail, contains: title, subject: REQUEST_SUBJECT},
        });
    });

    test('S3: the editor edits, deletes, and the author answers again', async ({asUser, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s3', testInfo);
        const startDay = installDay();
        const {submissionId, reviewRoundId, title} = await seedReviewedRound(ojsApi, tag, {
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
        });

        // Reach scenario 2's state: request sent, one author response.
        const editorPage = await (await asUser('editor.diana')).newPage();
        const editorWorkflow = new WorkflowPage(editorPage, JOURNAL);
        const editorTable = new AuthorResponseTable(editorPage);
        const requestPage = new RequestAuthorResponsePage(editorPage, JOURNAL);
        await editorWorkflow.gotoEditorial(submissionId);
        await editorTable.expectVisible();
        await sendRequestViaUi(editorPage, editorTable, requestPage);

        const authorPage = await (await asUser('author.alex')).newPage();
        const authorWorkflow = new WorkflowPage(authorPage, JOURNAL);
        const authorCard = new AuthorResponseCard(authorPage);
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        await authorCard.expectVisible();
        await authorSubmitResponse(authorPage, authorCard, {
            text: 'We added a control group.',
            onBehalfOf: ALEX,
        });

        // The dashboard's line (Side effects): on the Journal Manager's
        // "All Active" view (not assigned, so not "Assigned to me") the row's
        // "Editorial Activity" cell holds the editors' line.
        const managerPage = await (await asUser('manager.maya')).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, JOURNAL);
        const managerReview = new ReviewWorkflowPage(managerPage, JOURNAL);
        const managerDashboard = new EditorialDashboardPage(managerPage, JOURNAL);
        const table = new AuthorResponseTable(managerPage);
        const dashboardRow = await managerDashboard.rowInView('active', tag, title);
        await expect(managerDashboard.activityCell(dashboardRow)).toContainText(editorsResponseLine(ALEX), {timeout: 30_000});

        // The editors' line in the status box (Rule 16): under the round's
        // own sentence.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await expect(managerReview.statusLine(ROUND_1_STATUS, CONFIRMED_SENTENCE)).toHaveCount(1, {timeout: 30_000});
        await expect(managerReview.statusLine(ROUND_1_STATUS, editorsResponseLine(ALEX))).toHaveCount(1, {timeout: 30_000});

        // The Journal Manager's row: the response dated, the submitter's
        // row with its "View Response" button (pkp-lib#13525, #13523).
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.viewResponseButton(ALEX)).toBeVisible();

        // "View Response": the read-only window, the note, the submitter, the
        // instruction line, the date box "Submitted on:" with the submit's
        // date and time, the text, and its three buttons; no box to type in.
        const editorView = await openEditorViewByButton(managerPage, table, ALEX);
        await expect(editorView.modal()).toContainText(EDITOR_VIEW_NOTE);
        await expect(editorView.modal()).toContainText(ALEX);
        await expect(editorView.nameMentions(ALEX)).toHaveCount(2);
        await expect(editorView.modal()).toContainText(READ_THEN_COMPLETE);
        await editorView.expectDateBox('Submitted on:', daysSince(startDay));
        await expect(editorView.dateBoxHeading('Completed on:')).toHaveCount(0);
        await expect(editorView.modal()).toContainText('We added a control group.');
        await expect(editorView.cancelButton()).toBeVisible();
        await expect(editorView.modifyButton()).toBeEnabled();
        await expect(editorView.markCompleteButton()).toBeEnabled();
        await expect(editorView.editors()).toHaveCount(0);

        // "Modify Response" asks first, then opens "Modify Author Response"
        // with the text and the ticked box; unticking it greys "Save
        // Changes"; the save closes the form with "Your changes have been
        // saved." and the view reads "Last modified by" the Journal Manager;
        // after "Cancel" the row carries the same badge.
        await editorView.openModify({confirm: false});
        await expect(editorView.modifyDialog()).toContainText(
            `You are about to modify the response submitted by author - ${ALEX}. All modifications will be recorded in the activity log.`
        );
        await expect(editorView.modifyDialog().getByRole('button', {name: 'Cancel', exact: true})).toBeVisible();
        await editorView.modifyDialog().getByRole('button', {name: 'Modify Author Response', exact: true}).click();
        const modifyForm = new AuthorResponseWindow(managerPage, {modify: true});
        await modifyForm.expectOpen();
        await modifyForm.bodyReady();
        await expect(modifyForm.body()).toContainText('We added a control group.');
        await expect(modifyForm.authorCheckbox(ALEX)).toBeChecked();
        await expect(modifyForm.cancelButton()).toBeVisible();
        await modifyForm.authorCheckbox(ALEX).uncheck();
        await expect(modifyForm.submitButton()).toBeDisabled();
        await modifyForm.authorCheckbox(ALEX).check();
        await modifyForm.fillBody('We added a control group and a power analysis.');
        await expect(modifyForm.submitButton()).toBeEnabled();
        expect(await modifyForm.saveChanges()).toBe(200);
        await expect(pageNotice(managerPage, 'Your changes have been saved.')).toBeVisible({timeout: 10_000});
        await expect(editorView.modal()).toContainText('We added a control group and a power analysis.', {timeout: 30_000});
        await expect(editorView.modal()).toContainText(`Last modified by ${MAYA}`);
        await editorView.cancel();
        await table.expectStatus(ALEX, `Last modified by ${MAYA}`);

        // "Mark as Complete" (pkp-lib#13524): "View Response", the
        // confirmation, then the row reads "Response completed by" the
        // Journal Manager.
        const completeView = await openEditorViewByButton(managerPage, table, ALEX);
        await completeView.markCompleteButton().click();
        await expect(completeView.markCompleteDialog()).toContainText(
            'You can still modify this response after marking it as complete.'
        );
        await expect(completeView.markCompleteDialog().getByRole('button', {name: 'Cancel', exact: true})).toBeVisible();
        const completed = managerPage.waitForResponse(
            (r) => /\/authorResponse\/\d+\/confirmation$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
            {timeout: 30_000}
        );
        await completeView.markCompleteDialog().getByRole('button', {name: 'Mark as Complete', exact: true}).click();
        expect((await completed).status()).toBe(200);
        await expect(completeView.markCompleteButton()).toBeDisabled({timeout: 30_000});
        await completeView.cancel();
        await table.expectStatus(ALEX, STATUS.completedBy(MAYA));

        // The completed view: the date box reads "Completed on:" with the
        // completion's date and time, and "Mark as Complete" is greyed.
        const completedView = await openEditorViewByButton(managerPage, table, ALEX);
        await completedView.expectDateBox('Completed on:', daysSince(startDay));
        await expect(completedView.dateBoxHeading('Submitted on:')).toHaveCount(0);
        await expect(completedView.markCompleteButton()).toBeDisabled();
        await completedView.cancel();

        // The editors' lines gone: the status box keeps the round's own
        // sentence (the positive control) without the response line, and
        // the dashboard row's cell keeps its round sentence without it.
        await expect(managerReview.statusLine(ROUND_1_STATUS, CONFIRMED_SENTENCE)).toHaveCount(1, {timeout: 30_000});
        await expect(managerReview.statusLine(ROUND_1_STATUS, editorsResponseLine(ALEX))).toHaveCount(0, {timeout: 30_000});
        const dashboardRowAfter = await managerDashboard.rowInView('active', tag, title);
        await expect(managerDashboard.activityCell(dashboardRowAfter)).toContainText(CONFIRMED_SENTENCE, {timeout: 30_000});
        await expect(managerDashboard.activityCell(dashboardRowAfter)).not.toContainText(editorsResponseLine(ALEX));

        // The response's id, for the reads below: the round's
        // `authorResponse.id` in the submission's data, read from the
        // Journal Manager's page.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        const submissionData = await consoleRequest(managerPage, 'GET', `submissions/${submissionId}`);
        expect(submissionData.status).toBe(200);
        const responseId = submissionData.json.reviewRounds.find((round) => round.id === reviewRoundId).authorResponse.id;
        const responsePath = `reviews/${submissionId}/${reviewRoundId}/authorResponse/${responseId}`;

        // The Author's line gone (Rules 15a, 16): the status box keeps the
        // round's sentence without "Response to reviewer feedback has been
        // submitted on {date}."; the read by id as the Author carries the
        // completion date, later than the submit date, and no key at all
        // for the revert date, the editor who completed it or the editor
        // who saved it.
        const authorReview = new ReviewWorkflowPage(authorPage, JOURNAL);
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        await authorCard.expectStatus(STATUS.submittedBy(ALEX));
        await expect(authorReview.statusLine(ROUND_1_STATUS, CONFIRMED_SENTENCE)).toHaveCount(1, {timeout: 30_000});
        await expect(authorReview.statusLine(ROUND_1_STATUS, SUBMITTED_BY_YOU)).toHaveCount(0);
        const completedRead = await consoleRequest(authorPage, 'GET', responsePath);
        expect(completedRead.status).toBe(200);
        expect(completedRead.json.id).toBe(responseId);
        expect(typeof completedRead.json.dateConfirmed, 'the completion date').toBe('string');
        expect(typeof completedRead.json.createdAt, 'the submit date').toBe('string');
        expect(completedRead.json.dateConfirmed > completedRead.json.createdAt, `${completedRead.json.dateConfirmed} after ${completedRead.json.createdAt}`).toBe(true);
        expect(completedRead.json).not.toHaveProperty('dateReverted');
        expect(completedRead.json).not.toHaveProperty('confirmationChangedByUser');
        expect(completedRead.json).not.toHaveProperty('lastModifiedByUser');

        // "…" › "Revert Decision" and its confirmation take the row back to
        // "Response submitted on {date}", and "…" no longer offers it ("View"
        // is the control that the menu is open).
        expect(await table.revertDecision(ALEX)).toBe(200);
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await table.openRowMenu(ALEX);
        await expect(table.menuItem('View')).toBeVisible();
        await expect(table.menuItem('Revert Decision')).toHaveCount(0);
        await table.closeRowMenu();

        // After "Revert Decision": the date box reads "Submitted on:" again
        // with "Mark as Complete" enabled, and the editors' line is back in
        // the status box.
        const revertedView = await openEditorViewByButton(managerPage, table, ALEX);
        await revertedView.expectDateBox('Submitted on:', daysSince(startDay));
        await expect(revertedView.markCompleteButton()).toBeEnabled();
        await revertedView.cancel();
        await expect(managerReview.statusLine(ROUND_1_STATUS, editorsResponseLine(ALEX))).toHaveCount(1, {timeout: 30_000});

        // The author reads the modified version; the card still names them.
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        const authorView = await openCardWindow(authorPage, authorCard, 'view');
        await expect(authorView.modal()).toContainText('We added a control group and a power analysis.');
        await authorView.close();
        await authorCard.expectStatus(STATUS.submittedBy(ALEX));

        // The same read as the Author (Rule 15a): the response with its
        // modified text and the completion date (null, reverted) is the
        // positive control; no editor who saved it, no revert date and no
        // editor who completed or reverted it.
        const authorRead = await consoleRequest(authorPage, 'GET', responsePath);
        expect(authorRead.status).toBe(200);
        expect(authorRead.json.id).toBe(responseId);
        expect(JSON.stringify(authorRead.json.response)).toContain('We added a control group and a power analysis.');
        expect(authorRead.json).toHaveProperty('dateConfirmed', null);
        expect(authorRead.json).not.toHaveProperty('lastModifiedByUser');
        expect(authorRead.json).not.toHaveProperty('dateReverted');
        expect(authorRead.json).not.toHaveProperty('confirmationChangedByUser');

        // "Delete" › "Cancel" keeps the response (control), then "Delete" ›
        // "Delete response" removes it and the table catches up. The response
        // was reverted, so the dialog is the plain one, "Delete this
        // response?" (Rule 11).
        await table.deleteResponse(ALEX, {confirm: false});
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.moreActions(ALEX)).toBeVisible();
        await table.deleteResponse(ALEX, {confirm: true});
        await table.expectStatus(ALEX, STATUS.ready);
        await expect(table.moreActions(ALEX)).toHaveCount(0);
        await expect(table.requestResponseButton()).toBeEnabled();

        // The delete forgot the request (Rule 11): the author's round shows
        // no card; the stage's "Review Tasks & Discussions" heading is the
        // positive control that the stage rendered.
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        await expect(
            authorPage.getByRole('dialog').first().getByRole('heading', {name: TASKS_AND_DISCUSSIONS, exact: true})
        ).toBeVisible({timeout: 30_000});
        await authorCard.expectAbsent();

        // A new request is accepted and mailed; a further one while it stands
        // is refused from the console (Rule 4a) and mails nothing.
        const authorMail = 'author.alex@mail.test';
        const requestPage2 = new RequestAuthorResponsePage(managerPage, JOURNAL);
        await sendRequestViaUi(managerPage, table, requestPage2);
        await expect
            .poll(() => pkpMail.count({to: authorMail, contains: title, subject: REQUEST_SUBJECT}), {timeout: 30_000})
            .toBe(2);
        const again = await consoleRequest(
            managerPage,
            'POST',
            `reviews/${submissionId}/${reviewRoundId}/authorResponse/requestResponse`,
            {subject: REQUEST_SUBJECT, body: 'Please respond to the reviews.', locale: 'en'}
        );
        expect(again.status, `a request while one stands answered ${again.status}`).toBe(409);

        // A stale delete (Rule 11): a delete naming the response already
        // deleted, as a second editor's unreloaded table sends it, is refused
        // and leaves the new request standing; the card below is the proof.
        const stale = await consoleRequest(managerPage, 'DELETE', responsePath);
        expect(stale.status, `a delete of the deleted response answered ${stale.status}`).toBe(404);
        expect(JSON.stringify(stale.json)).toContain('The requested resource was not found.');

        // The card is back, and the author answers again.
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        await authorCard.expectStatus(/Respond to Reviews/i);
        await expect(authorCard.submitButton()).toBeVisible();
        await authorSubmitResponse(authorPage, authorCard, {
            text: 'We have reworked the analysis.',
            onBehalfOf: ALEX,
        });
        await authorCard.expectStatus(STATUS.submittedBy(ALEX));

        // Exactly two request emails: the refused one sent nothing.
        expect(await pkpMail.count({to: authorMail, contains: title, subject: REQUEST_SUBJECT})).toBe(2);

        // The editor sees the second response; the activity log holds the
        // two request email rows and a History line for each step of the
        // response, none showing its text (Side effects; note p).
        await managerWorkflow.gotoEditorial(submissionId);
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.moreActions(ALEX)).toBeVisible();
        const log = await openActivityLog(managerPage);
        await expect(log.getByRole('row').filter({hasText: REQUEST_EMAIL_ROW})).toHaveCount(2, {timeout: 30_000});
        const historyLine = (text) => log.locator('tr.gridRow').filter({hasText: text});
        await expect(historyLine('An author response was requested for review round 1.')).toHaveCount(2);
        await expect(historyLine('An author response was submitted for review round 1.')).toHaveCount(2);
        await expect(historyLine('The author response was modified for review round 1.')).toHaveCount(1);
        await expect(historyLine('The author response for review round 1 was confirmed by an editor.')).toHaveCount(1);
        await expect(historyLine('The author response confirmation was reverted for review round 1.')).toHaveCount(1);
        await expect(historyLine('The author response for review round 1 was deleted.')).toHaveCount(1);
        await expect(log.getByRole('row').filter({hasText: 'reworked the analysis'})).toHaveCount(0);
        await expect(log.getByRole('row').filter({hasText: 'power analysis'})).toHaveCount(0);

        // "View changes" on the modified line: the text as the Journal
        // Manager left it over the Author's, and no "Associated Authors",
        // the ticked author being unchanged.
        const modifiedLine = historyLine('The author response was modified for review round 1.');
        await modifiedLine.locator('a.show_extras').click();
        await modifiedLine
            .locator('xpath=following-sibling::tr[1]')
            .getByRole('link', {name: 'View changes', exact: true})
            .click();
        const changes = managerPage.getByRole('dialog', {name: 'View changes', exact: true});
        await expect(changes).toContainText('We added a control group and a power analysis.', {timeout: 30_000});
        const changesText = (await changes.innerText()).replace(/\s+/g, ' ');
        const order = ['Updated Value', 'Author Response', 'We added a control group and a power analysis.', 'Previous Value', 'Author Response', 'We added a control group.'];
        let at = -1;
        for (const text of order) {
            const next = changesText.indexOf(text, at + 1);
            expect(next, `"${text}" after the text before it in "View changes"`).toBeGreaterThan(at);
            at = next;
        }
        expect(changesText).not.toContain('Associated Authors');
    });

    test('S4: revisions requested — the card without a request, and the co-author responds', async ({asUser, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s4', testInfo);
        const startDay = installDay();
        const {submissionId, title} = await seedReviewedRound(ojsApi, tag, {
            reviewers: [{username: 'reviewer.julia', status: 'completed'}],
            participants: [{username: 'author.bea', role: 'author'}],
        });

        // The Journal Manager records "Request Revisions" through the wizard,
        // whose "Notify Authors" step sends the decision email (a seeded
        // decision sends none). No request is sent.
        const managerPage = await (await asUser('manager.maya')).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, JOURNAL);
        await managerWorkflow.gotoEditorial(submissionId);
        await requestRevisionsViaWizard(managerPage, JOURNAL);
        await managerWorkflow.expectStatus('Revisions have been requested.', 'Round 1 Status');

        // The decision email's button: the Author lands on My Submissions,
        // the review stage on the round, the response window already open;
        // "Cancel" closes it and leaves the card offering a response.
        const alexMail = 'author.alex@mail.test';
        const decisionMail = await pkpMail.find({to: alexMail, contains: title, subject: DECISION_SUBJECT});
        const decisionLink = linkByText((await pkpMail.fullMessage(decisionMail.ID)).HTML, 'Submit Author Response');
        expect(decisionLink).not.toBeNull();
        const alexPage = await (await asUser('author.alex')).newPage();
        const alexWorkflow = new WorkflowPage(alexPage, JOURNAL);
        const alexCard = new AuthorResponseCard(alexPage);
        await alexPage.goto(decisionLink);
        await expect(alexPage).toHaveURL(/dashboard\/mySubmissions\?/);
        const alexWindow = new AuthorResponseWindow(alexPage);
        await alexWindow.expectOpen();
        await alexWindow.cancel();
        await expect(alexPage).toHaveURL(new RegExp(`workflowSubmissionId=${submissionId}`));
        await alexWorkflow.expectHeading(ROUND_1_HEADING);
        await alexCard.expectVisible();
        await alexCard.expectStatus(/Respond to Reviews/i);
        await expect(alexCard.submitButton()).toBeVisible();

        // The co-author opens the round: revisions requested, the card shows.
        const beaPage = await (await asUser('author.bea')).newPage();
        const beaWorkflow = new WorkflowPage(beaPage, JOURNAL);
        const beaCard = new AuthorResponseCard(beaPage);
        await gotoReady(beaPage, () => beaWorkflow.gotoAuthor(submissionId));
        await beaWorkflow.expectStatus('Revisions have been requested.', 'Round 1 Status');
        await beaCard.expectVisible();
        await beaCard.expectStatus(/Respond to Reviews/i);
        await expect(beaCard.submitButton()).toBeVisible();
        await beaCard.expectPlacedBetween(REVISIONS_UPLOADED, TASKS_AND_DISCUSSIONS);

        // The only "Authors" box is the submitting author's; the co-author
        // (a stage assignment, not a contributor) has none.
        const window = await openCardWindow(beaPage, beaCard, 'submit');
        await expect(window.authorCheckbox(ALEX)).toBeVisible();
        await expect(window.authorCheckbox(BEA)).toHaveCount(0);
        await window.typeBody('We will add the control group.');
        await window.authorCheckbox(ALEX).check();
        await expect(window.submitButton()).toBeEnabled();
        await window.submitButton().click();
        await window.expectClosed();
        await beaCard.expectStatus(STATUS.submittedBy(BEA));

        // The submitting author sees the response read-only.
        await alexWorkflow.gotoAuthor(submissionId);
        await alexCard.expectStatus(STATUS.submittedBy(BEA));
        await expect(alexCard.viewButton()).toBeVisible();
        await expect(alexCard.submitButton()).toHaveCount(0);

        // The editor's table: two rows, both naming the co-author; the row
        // menu acts only on the co-author's row.
        const table = new AuthorResponseTable(managerPage);
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await expect(table.rows()).toHaveCount(2);
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await table.expectStatus(BEA, STATUS.submittedOn(daysSince(startDay)));
        // "View Response" on the co-author's (the submitter's) row alone.
        await expect(table.viewResponseButton(BEA)).toBeVisible();
        await expect(table.viewResponseButton(ALEX)).toHaveCount(0);

        // Control: on the Author's (non-submitter) row the actions are greyed.
        await table.openRowMenu(ALEX);
        await expect(table.menuItem('View')).toBeDisabled();
        await expect(table.menuItem('Delete')).toBeDisabled();
        await table.closeRowMenu();

        // The co-author's row: its actions are enabled and "View" opens the
        // window naming the co-author.
        await table.openRowMenu(BEA);
        await expect(table.menuItem('View')).toBeEnabled();
        await expect(table.menuItem('Delete')).toBeEnabled();
        await table.closeRowMenu();
        const editorView = await openEditorView(managerPage, table, BEA);
        await expect(editorView.modal()).toContainText(EDITOR_VIEW_NOTE);
        await expect(editorView.modal()).toContainText(BEA);
        await expect(editorView.modal()).toContainText(READ_THEN_COMPLETE);
    });

    test('S5: one confirmed review is enough when the minimum says so', async ({asUser, browser, baseURL, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s5', testInfo);
        const mgr = `${tag}mgr`;
        const rev1 = `${tag}r1`;
        const rev2 = `${tag}r2`;
        const authorName = `${tag}au`;
        await ojsApi.createContext({
            tag,
            review: {numReviewsPerSubmission: 1, defaultReviewMode: 'open'},
            users: [
                {username: mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
                {username: rev1, roles: ['externalReviewer'], givenName: 'Rae', familyName: 'Uno'},
                {username: rev2, roles: ['externalReviewer'], givenName: 'Rob', familyName: 'Dos'},
                {username: authorName, roles: ['author'], givenName: 'Ada', familyName: 'Writer'},
            ],
        });
        const {submissionId} = await seedReviewedRound(ojsApi, tag, {
            context: tag,
            submitter: authorName,
            title: `Submission ${tag}`,
            reviewers: [
                {
                    username: rev1,
                    status: 'completed',
                    recommendation: 'pendingRevisions',
                    comments: 'Shorten the introduction.',
                },
                {username: rev2, status: 'accepted'},
            ],
        });

        // The throwaway manager opens the round through its own login.
        const context = await anonymousContext(browser, baseURL);
        const page = await context.newPage();
        try {
            const login = new LoginPage(page);
            await page.goto(login.contextUrl(tag, '/login'));
            await login.signIn(mgr, getPassword(mgr));
            const workflow = new WorkflowPage(page, tag);
            const table = new AuthorResponseTable(page);
            const requestPage = new RequestAuthorResponsePage(page, tag);
            await workflow.gotoEditorial(submissionId);
            await table.expectVisible();

            // Not ready while the review is only submitted, not confirmed.
            await table.expectStatus('Ada Writer', STATUS.awaiting);
            await expect(table.requestResponseButton()).toBeDisabled();

            // The editor marks the one review complete: the round is now ready
            // while the second review is still due.
            const reviewerRow = workflow.panel('Reviewers').getByRole('row').filter({hasText: 'Rae Uno'});
            const readModal = await openReviewDetails(page, reviewerRow);
            await markReviewComplete(page, readModal);
            await closeReviewDetails(page, readModal);
            await workflow.gotoEditorial(submissionId);
            await table.expectStatus('Ada Writer', STATUS.ready);
            await expect(table.requestResponseButton()).toBeEnabled();

            // Send the request and read the email: one reviewer block only.
            await sendRequestViaUi(page, table, requestPage);
            const authorMail = `${authorName}@mail.test`;
            const sent = await pkpMail.find({to: authorMail, contains: `Submission ${tag}`, subject: REQUEST_SUBJECT});
            const html = (await pkpMail.fullMessage(sent.ID)).HTML;
            expect(html).toContain('All peer reviews for your submission');
            expect(html).toContain('Revisions Required');
            expect(html).toContain('Shorten the introduction.');
            // The open review's heading: the first Reviewer's name alone in
            // place of "Reviewer 1:", the review having been conducted openly.
            expect(html).toContain('Rae Uno');
            expect(html).not.toContain('Reviewer 1:');
            // Control: no second reviewer block, by name or by number (the
            // review still due is silent).
            expect(html).not.toContain('Rob Dos');
            expect(html).not.toContain('Reviewer 2:');
        } finally {
            await context.close();
        }
    });

    test('S6: who may request', async ({asUser, ojsApi, pkpMail}, testInfo) => {
        // Five submissions, two of them answered through the window first.
        test.setTimeout(420_000);
        const tag = makeTag('s6', testInfo);
        const startDay = installDay();
        const {submissionId, reviewRoundId, title} = await seedReviewedRound(ojsApi, tag, {
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
            participants: [
                {username: 'sectioneditor.ana', role: 'sectionEditor'},
                {username: 'assistant.rita', role: 'funding'},
                {username: 'author.bea', role: 'author'},
            ],
        });
        const DENIED = 'The current role does not have access to this operation.';
        const alexMail = 'author.alex@mail.test';
        const beaMail = 'author.bea@mail.test';

        // Beside it: a second submission of the Author's in this journal
        // (the co-author assigned as on the first, the Section Editor not),
        // and one on a scratch journal with its own Author. Titles share no
        // substring, so each mailbox read is scoped to one submission.
        const second = await seedReviewedRound(ojsApi, `${tag}b`, {
            title: `Second ${tag}`,
            reviewers: [{username: 'reviewer.paul', status: 'completed', confirmed: true}],
            participants: [
                {username: 'author.bea', role: 'author'},
                {username: 'assistant.rita', role: 'funding'},
            ],
        });
        const otherJournal = `${tag}c`;
        const otherAuthor = `${otherJournal}au`;
        const OTHER_AUTHOR_NAME = 'Sam Scratch';
        await ojsApi.createContext({
            tag: otherJournal,
            users: [
                {username: `${otherJournal}rv`, roles: ['externalReviewer']},
                {username: otherAuthor, roles: ['author'], givenName: 'Sam', familyName: 'Scratch'},
            ],
        });
        const other = await seedReviewedRound(ojsApi, otherJournal, {
            context: otherJournal,
            submitter: otherAuthor,
            title: `Other ${tag}`,
            reviewers: [{username: `${otherJournal}rv`, status: 'completed', confirmed: true}],
        });
        // A third and a fourth submission of the Author's, each with its one
        // review in and confirmed, never asked, for the typed address's ways out.
        const third = await seedReviewedRound(ojsApi, `${tag}d`, {
            title: `Third ${tag}`,
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
            participants: [{username: 'sectioneditor.ana', role: 'sectionEditor'}],
        });
        const fourth = await seedReviewedRound(ojsApi, `${tag}e`, {
            title: `Fourth ${tag}`,
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
            participants: [{username: 'sectioneditor.ana', role: 'sectionEditor'}],
        });

        // The second submission: asked once by the Journal Manager, answered
        // by the Author through the window.
        const managerPage = await (await asUser('manager.maya')).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, JOURNAL);
        const managerTable = new AuthorResponseTable(managerPage);
        await managerWorkflow.gotoEditorial(second.submissionId);
        await managerTable.expectVisible();
        await sendRequestViaUi(managerPage, managerTable, new RequestAuthorResponsePage(managerPage, JOURNAL));
        const alexSetupPage = await (await asUser('author.alex')).newPage();
        const alexSetupWorkflow = new WorkflowPage(alexSetupPage, JOURNAL);
        const alexSetupCard = new AuthorResponseCard(alexSetupPage);
        await gotoReady(alexSetupPage, () => alexSetupWorkflow.gotoAuthor(second.submissionId));
        await alexSetupCard.expectVisible();
        await authorSubmitResponse(alexSetupPage, alexSetupCard, {text: 'Our answer to the reviews.', onBehalfOf: ALEX});
        await alexSetupCard.expectStatus(STATUS.submittedBy(ALEX));

        // The scratch journal's submission: asked once by admin (a manager
        // of every scratch journal), answered by its Author.
        const adminPage = await (await asUser('admin')).newPage();
        const adminWorkflow = new WorkflowPage(adminPage, otherJournal);
        const adminTable = new AuthorResponseTable(adminPage);
        await adminWorkflow.gotoEditorial(other.submissionId);
        await adminTable.expectVisible();
        await sendRequestViaUi(adminPage, adminTable, new RequestAuthorResponsePage(adminPage, otherJournal));
        const otherPage = await (await asUser(otherAuthor)).newPage();
        const otherWorkflow = new WorkflowPage(otherPage, otherJournal);
        const otherCard = new AuthorResponseCard(otherPage);
        await gotoReady(otherPage, () => otherWorkflow.gotoAuthor(other.submissionId));
        await otherCard.expectVisible();
        await authorSubmitResponse(otherPage, otherCard, {
            text: 'Our answer from the other journal.',
            onBehalfOf: OTHER_AUTHOR_NAME,
        });
        await otherCard.expectStatus(STATUS.submittedBy(OTHER_AUTHOR_NAME));

        // The assigned Section Editor: the table is ready and the button opens
        // the request page, its address holding the round id.
        const anaPage = await (await asUser('sectioneditor.ana')).newPage();
        const anaWorkflow = new WorkflowPage(anaPage, JOURNAL);
        const anaTable = new AuthorResponseTable(anaPage);
        const anaRequest = new RequestAuthorResponsePage(anaPage, JOURNAL);
        await anaWorkflow.gotoEditorial(submissionId);
        await anaTable.expectVisible();
        await anaTable.expectStatus(ALEX, STATUS.ready);
        await expect(anaTable.requestResponseButton()).toBeEnabled();
        await anaTable.requestResponseButton().click();
        await expect(anaRequest.heading()).toBeVisible({timeout: 30_000});
        await expect(anaPage).toHaveURL(new RegExp(`reviewRoundId=${reviewRoundId}(&|$)`));
        await anaRequest.cancelButton().click();
        await expect(anaTable.table()).toBeVisible({timeout: 30_000});

        // The request to both assigned authors: two rows, both ready; "To"
        // holds two chips and no box to add anyone; the one email lands in
        // both mailboxes with a greeting naming both, in either order.
        await expect(anaTable.rows()).toHaveCount(2);
        await anaTable.expectStatus(ALEX, STATUS.ready);
        await anaTable.expectStatus(BEA, STATUS.ready);
        await anaTable.requestResponseButton().click();
        await anaRequest.expectLoaded();
        await expect(anaRequest.recipientsDisabled()).toContainText(ALEX);
        await expect(anaRequest.recipientsDisabled()).toContainText(BEA);
        await expect(anaRequest.recipientChips()).toHaveCount(2);
        await expect(anaRequest.recipientAddBox()).toHaveCount(0);
        await anaRequest.submit();
        await anaRequest.viewSubmissionSummaryLink().click();
        await expect(anaTable.table()).toBeVisible({timeout: 30_000});
        const toAlex = await pkpMail.find({to: alexMail, contains: title, subject: REQUEST_SUBJECT});
        const toBea = await pkpMail.find({to: beaMail, contains: title, subject: REQUEST_SUBJECT});
        expect(toBea.ID).toBe(toAlex.ID);
        const requestHtml = (await pkpMail.fullMessage(toAlex.ID)).HTML;
        expect(requestHtml).toMatch(greetingNaming(ALEX, BEA));
        expect(await pkpMail.count({to: alexMail, contains: title, subject: REQUEST_SUBJECT})).toBe(1);
        expect(await pkpMail.count({to: beaMail, contains: title, subject: REQUEST_SUBJECT})).toBe(1);

        // Requests naming another submission's round (Rule 11, the guard of
        // the retired A11): the other rounds' ids, response ids and author
        // ids are read as admin; then the Section Editor, then the Journal
        // Manager, each on this submission's round, send from the console a
        // delete, an edit and a "Request Response" naming this submission
        // with the second submission's round, then with the scratch
        // journal's: each is answered with a status outside 200–299.
        const secondRound = await readRoundAsAdmin(adminPage, JOURNAL, second.submissionId);
        const otherRound = await readRoundAsAdmin(adminPage, otherJournal, other.submissionId);
        const crossRequests = (round) => [
            ['DELETE', `reviews/${submissionId}/${round.roundId}/authorResponse/${round.responseId}`, undefined],
            [
                'PUT',
                `reviews/${submissionId}/${round.roundId}/authorResponse/${round.responseId}`,
                {authorResponse: {en: 'Rewritten from another submission.'}, associatedAuthorIds: round.authorIds},
            ],
            [
                'POST',
                `reviews/${submissionId}/${round.roundId}/authorResponse/requestResponse`,
                {subject: REQUEST_SUBJECT, body: 'Please respond to the reviews.', locale: 'en'},
            ],
        ];
        // A second editor's table (the guard of the retired A1): the Journal
        // Manager, who did not send it, reads the request on both rows and
        // "Request Response" greyed.
        const managerOnThisRound = new WorkflowPage(managerPage, JOURNAL);
        await gotoReady(managerPage, () => managerOnThisRound.gotoEditorial(submissionId));
        await managerTable.expectVisible();
        await expect(managerTable.rows()).toHaveCount(2, {timeout: 30_000});
        for (const name of [ALEX, BEA]) {
            await managerTable.expectStatus(name, STATUS.requested);
            await managerTable.expectStatus(name, STATUS.requestSentOn(daysSince(startDay)));
        }
        await expect(managerTable.requestResponseButton()).toBeDisabled();
        for (const [who, onRoundPage] of [
            ['Section Editor', anaPage],
            ['Journal Manager', managerPage],
        ]) {
            for (const round of [secondRound, otherRound]) {
                for (const [method, path, body] of crossRequests(round)) {
                    const {status} = await consoleRequest(onRoundPage, method, path, body);
                    expect(
                        status < 200 || status > 299,
                        `${who}: ${method} ${path} answered ${status}`
                    ).toBe(true);
                }
            }
        }

        // The second submission's round is as it was: the Author's response
        // and its text; the mailboxes hold one request per submission.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(second.submissionId));
        await managerTable.expectVisible();
        await managerTable.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        const secondView = await openEditorViewByButton(managerPage, managerTable, ALEX);
        await expect(secondView.modal()).toContainText('Our answer to the reviews.');
        await expect(secondView.modal()).not.toContainText('Rewritten from another submission.');
        await secondView.cancel();
        for (const mailbox of [alexMail, beaMail]) {
            await pkpMail.find({to: mailbox, contains: second.title, subject: REQUEST_SUBJECT});
            expect(await pkpMail.count({to: mailbox, contains: second.title, subject: REQUEST_SUBJECT})).toBe(1);
            expect(await pkpMail.count({to: mailbox, contains: title, subject: REQUEST_SUBJECT})).toBe(1);
        }

        // The other journal's round: its Author still reads their response,
        // and their mailbox still holds one request.
        await gotoReady(otherPage, () => otherWorkflow.gotoAuthor(other.submissionId));
        await otherCard.expectStatus(STATUS.submittedBy(OTHER_AUTHOR_NAME));
        const otherView = await openCardWindow(otherPage, otherCard, 'view');
        await expect(otherView.modal()).toContainText('Our answer from the other journal.');
        await expect(otherView.modal()).not.toContainText('Rewritten from another submission.');
        await otherView.close();
        const otherMail = `${otherAuthor}@mail.test`;
        await pkpMail.find({to: otherMail, contains: other.title, subject: REQUEST_SUBJECT});
        expect(await pkpMail.count({to: otherMail, contains: other.title, subject: REQUEST_SUBJECT})).toBe(1);

        // The Funding Coordinator reads the table with no "Request Response"
        // (the guard of the retired A3: pkp-lib#13523 took the button from
        // assistants; the table and its Author's row are the positive
        // control), and the request page's address leads to the
        // access-denied page.
        const ritaPage = await (await asUser('assistant.rita')).newPage();
        const ritaWorkflow = new WorkflowPage(ritaPage, JOURNAL);
        const ritaTable = new AuthorResponseTable(ritaPage);
        const ritaRequest = new RequestAuthorResponsePage(ritaPage, JOURNAL);
        await ritaWorkflow.gotoEditorial(submissionId);
        await ritaTable.expectVisible();
        await expect(ritaTable.row(ALEX)).toBeVisible({timeout: 30_000});
        await expect(ritaTable.requestResponseButton()).toHaveCount(0);
        await ritaRequest.goto(submissionId, reviewRoundId);
        await expect(ritaPage.locator('body')).toContainText(DENIED);
        expect(ritaPage.url()).toContain('authorizationDenied');

        // The Author by the typed address: the access-denied page.
        const alexPage = await (await asUser('author.alex')).newPage();
        const alexRequest = new RequestAuthorResponsePage(alexPage, JOURNAL);
        await alexRequest.goto(submissionId, reviewRoundId);
        await expect(alexPage.locator('body')).toContainText(DENIED);
        expect(alexPage.url()).toContain('authorizationDenied');

        // The Funding Coordinator and a submitted response (Actors rows;
        // Rule 10; the guard of the retired A3): on the second submission's
        // round "…" holds "View" alone, and the view shows the note, the
        // text and the Author under "Authors" (the one mention of the name:
        // none above them), no date box and no button but "Close".
        await gotoReady(ritaPage, () => ritaWorkflow.gotoEditorial(second.submissionId));
        await ritaTable.expectVisible();
        await ritaTable.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        await ritaTable.openRowMenu(ALEX);
        await expect(ritaTable.menuItem('View')).toBeVisible();
        await expect(ritaPage.getByRole('menuitem')).toHaveCount(1);
        await ritaTable.closeRowMenu();
        const ritaView = await openEditorView(ritaPage, ritaTable, ALEX);
        await expect(ritaView.modal()).toContainText(EDITOR_VIEW_NOTE);
        await expect(ritaView.modal().getByRole('heading', {name: 'Author Response', exact: true})).toBeVisible();
        await expect(ritaView.modal()).toContainText('Our answer to the reviews.');
        await expect(ritaView.modal().getByRole('heading', {name: 'Authors', exact: true})).toBeVisible();
        await expect(ritaView.nameMentions(ALEX)).toHaveCount(1);
        await expect(ritaView.anyDateBox()).toHaveCount(0);
        await expect(ritaView.modal()).not.toContainText(READ_THEN_COMPLETE);
        await expect(ritaView.closeButton()).toBeVisible();
        await expect(ritaView.modifyButton()).toHaveCount(0);
        await expect(ritaView.markCompleteButton()).toHaveCount(0);
        await expect(ritaView.cancelButton()).toHaveCount(0);
        await ritaView.close();
        // No editors' line for her: the status box keeps the round's own
        // sentence without it, and her "Assigned to me" row's cell too.
        const ritaReview = new ReviewWorkflowPage(ritaPage, JOURNAL);
        await expect(ritaReview.statusLine(ROUND_1_STATUS, CONFIRMED_SENTENCE)).toHaveCount(1, {timeout: 30_000});
        await expect(ritaReview.statusLine(ROUND_1_STATUS, editorsResponseLine(ALEX))).toHaveCount(0);
        const ritaDashboard = new EditorialDashboardPage(ritaPage, JOURNAL);
        const ritaRow = await ritaDashboard.rowInView('assigned-to-me', tag, second.title);
        await expect(ritaDashboard.activityCell(ritaRow)).toContainText(CONFIRMED_SENTENCE, {timeout: 30_000});
        await expect(ritaDashboard.activityCell(ritaRow)).not.toContainText(editorsResponseLine(ALEX));

        // The Journal Manager by a wrong round: "Invalid review round.".
        const managerRequest = new RequestAuthorResponsePage(managerPage, JOURNAL);
        await managerRequest.goto(submissionId, 99999);
        await expect(managerPage.locator('body')).toContainText('Invalid review round.');

        // The typed address, its three ways out (Rule 14, the guard of the
        // retired A4). The Journal Manager types the address without `ret`:
        // "Cancel" opens the third submission's workflow with its round open.
        const workflowOf = new WorkflowPage(managerPage, JOURNAL);
        const expectWorkflowOf = async (seeded, {roundOpen = false} = {}) => {
            await managerRequest.waitForWorkflow();
            await expect(workflowOf.titleLine()).toHaveText(seeded.title, {timeout: 30_000});
            expect(workflowOf.submissionIdFromUrl()).toBe(String(seeded.submissionId));
            if (roundOpen) {
                await workflowOf.expectHeading(ROUND_1_HEADING);
                await expect.poll(() => workflowOf.menuKeyFromUrl()).toBe(`workflow_3_${seeded.reviewRoundId}`);
                await managerTable.expectVisible();
                await managerTable.expectStatus(ALEX, STATUS.ready);
            }
        };
        await managerRequest.goto(third.submissionId, third.reviewRoundId);
        await managerRequest.expectLoaded();
        expect(managerPage.url()).not.toContain('ret=');
        await managerRequest.cancelButton().click();
        await expectWorkflowOf(third, {roundOpen: true});

        // Typed again, "Submit Request": the sent dialog's one link reads
        // "View Submission", not "View Submission Summary", and opens the
        // third submission's workflow.
        await managerRequest.goto(third.submissionId, third.reviewRoundId);
        await managerRequest.expectLoaded();
        await managerRequest.submit();
        await expect(managerRequest.viewSubmissionLink()).toBeVisible();
        await expect(managerRequest.sentDialogLinks()).toHaveCount(1);
        await expect(managerRequest.viewSubmissionSummaryLink()).toHaveCount(0);
        await managerRequest.viewSubmissionLink().click();
        await expectWorkflowOf(third);

        // The fourth submission's address, "Submit Request", then Escape on
        // the sent dialog: the fourth submission's workflow.
        await managerRequest.goto(fourth.submissionId, fourth.reviewRoundId);
        await managerRequest.expectLoaded();
        expect(managerPage.url()).not.toContain('ret=');
        await managerRequest.submit();
        await managerRequest.closeSentDialogWithEscape();
        await expectWorkflowOf(fourth);

        // The Author's mailbox: one request for the third, one for the fourth.
        for (const seeded of [third, fourth]) {
            await pkpMail.find({to: alexMail, contains: seeded.title, subject: REQUEST_SUBJECT});
            expect(await pkpMail.count({to: alexMail, contains: seeded.title, subject: REQUEST_SUBJECT})).toBe(1);
        }

        // Control: the Journal Manager by the real round gets the page.
        await managerRequest.goto(submissionId, reviewRoundId);
        await expect(managerRequest.heading()).toBeVisible({timeout: 30_000});
    });

    test("S8: a past round's response beside an empty new round", async ({asUser, ojsApi, pkpMail}, testInfo) => {
        test.slow();
        const tag = makeTag('s8', testInfo);
        const startDay = installDay();
        // The decision seeds the first entry into round 1; the entry left over
        // builds round 2 (footnote s), so round 1 is past and round 2 current.
        const {submissionId, reviewRoundIds, title} = await seedReviewedRound(ojsApi, tag, {
            reviewRounds: [
                {reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}]},
                {reviewers: [{username: 'reviewer.paul', status: 'accepted'}]},
            ],
        });
        expect(reviewRoundIds).toHaveLength(2);

        const editorPage = await (await asUser('editor.diana')).newPage();
        const editorWorkflow = new WorkflowPage(editorPage, JOURNAL);
        const table = new AuthorResponseTable(editorPage);
        const requestPage = new RequestAuthorResponsePage(editorPage, JOURNAL);

        // The new round: "Awaiting reviews", "Request Response" greyed.
        await editorWorkflow.gotoEditorial(submissionId);
        await editorWorkflow.selectRound(2);
        await table.expectVisible();
        await table.expectStatus(ALEX, STATUS.awaiting);
        await expect(table.requestResponseButton()).toBeDisabled();

        // The past round's request: ready, enabled, and the sent dialog's
        // "View Submission Summary" returns to round 1.
        await editorWorkflow.selectRound(1);
        await table.expectStatus(ALEX, STATUS.ready);
        await expect(table.requestResponseButton()).toBeEnabled();
        await sendRequestViaUi(editorPage, table, requestPage);
        await editorWorkflow.expectHeading(ROUND_1_HEADING);
        const alexMail = 'author.alex@mail.test';
        await pkpMail.find({to: alexMail, contains: title, subject: REQUEST_SUBJECT});

        // The author's past round: the advanced-to-next-round sentence, the
        // card offering a response, and the response written on round 1.
        const authorPage = await (await asUser('author.alex')).newPage();
        const authorWorkflow = new WorkflowPage(authorPage, JOURNAL);
        const card = new AuthorResponseCard(authorPage);
        const toRound1 = () => authorWorkflow.selectRound(1);
        await gotoReady(authorPage, async () => {
            await authorWorkflow.gotoAuthor(submissionId);
            await toRound1();
        });
        await authorWorkflow.expectStatus(ADVANCED_SENTENCE, 'Status');
        await authorWorkflow.expectStatus(REQUESTED_FROM_YOU, 'Status');
        await card.expectVisible();
        await card.expectStatus(/Respond to Reviews/i);
        await expect(card.submitButton()).toBeVisible();
        await card.expectPlacedBetween(REVISIONS_UPLOADED, TASKS_AND_DISCUSSIONS);
        await authorSubmitResponse(authorPage, card, {
            text: "We answered the first round's reviews.",
            onBehalfOf: ALEX,
            reposition: toRound1,
        });
        await card.expectStatus(STATUS.submittedBy(ALEX));

        // The editor's two rounds: round 1 holds the response and its "View"
        // window; round 2 still reads "Awaiting reviews" with no "…" and the
        // button greyed.
        await gotoReady(editorPage, async () => {
            await editorWorkflow.gotoEditorial(submissionId);
            await editorWorkflow.selectRound(1);
        });
        await table.expectStatus(ALEX, STATUS.submittedOn(daysSince(startDay)));
        const editorView = await openEditorViewByButton(editorPage, table, ALEX, {
            reposition: () => editorWorkflow.selectRound(1),
        });
        await expect(editorView.modal()).toContainText("We answered the first round's reviews.");
        await editorView.cancel();
        await editorWorkflow.selectRound(2);
        await table.expectStatus(ALEX, STATUS.awaiting);
        await expect(table.moreActions(ALEX)).toHaveCount(0);
        await expect(table.requestResponseButton()).toBeDisabled();

        // Control: the author's round 2 shows no card; the request and
        // the response belong to round 1 alone (the round's own status box
        // is the positive control that the stage rendered).
        await authorWorkflow.selectRound(2);
        await expect(authorWorkflow.statusBox('Round 2 Status')).toBeVisible({timeout: 30_000});
        await card.expectAbsent();
    });

    test('S9: a public response marked as complete, modified and reverted', async ({asUser, ojsApi}, testInfo) => {
        test.slow();
        const tag = makeTag('s9', testInfo);
        const startDay = installDay();
        // A scratch journal whose reviews' comments are publicly visible
        // (footnote s): the builder gives each request the context's
        // visibility, so the one review is public and so is the response.
        const journal = tag;
        const manager = `${journal}mgr`;
        const author = `${journal}au`;
        const AUTHOR_NAME = 'Pia Public';
        const FRENCH_ANSWER = 'Notre réponse publique.';
        await ojsApi.createContext({
            tag: journal,
            context: {primaryLocale: 'en', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
            review: {defaultReviewPublicVisibility: true},
            users: [
                {username: manager, roles: ['manager'], givenName: 'Max', familyName: 'Scratch'},
                {username: `${journal}rv`, roles: ['externalReviewer']},
                {username: author, roles: ['author'], givenName: 'Pia', familyName: 'Public'},
            ],
        });
        const {submissionId, reviewRoundId} = await seedReviewedRound(ojsApi, journal, {
            context: journal,
            submitter: author,
            title: `Public ${tag}`,
            reviewers: [{username: `${journal}rv`, status: 'completed', confirmed: true}],
        });

        // The request through "Request Response" › "Submit Request", and the
        // Author's response "Our public answer." through the window.
        const managerPage = await (await asUser(manager)).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, journal);
        const table = new AuthorResponseTable(managerPage);
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await sendRequestViaUi(managerPage, table, new RequestAuthorResponsePage(managerPage, journal));
        const authorPage = await (await asUser(author)).newPage();
        const authorWorkflow = new WorkflowPage(authorPage, journal);
        const card = new AuthorResponseCard(authorPage);
        await gotoReady(authorPage, () => authorWorkflow.gotoAuthor(submissionId));
        await card.expectVisible();
        await authorSubmitResponse(authorPage, card, {text: 'Our public answer.', onBehalfOf: AUTHOR_NAME});
        await card.expectStatus(STATUS.submittedBy(AUTHOR_NAME));

        // "Mark as Complete" on a public response: the dialog's message opens
        // with the public sentence; the press shows the notice, the date box
        // reads "Completed on:" and "Mark as Complete" greys.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectStatus(AUTHOR_NAME, STATUS.submittedOn(daysSince(startDay)));
        const view = await openEditorViewByButton(managerPage, table, AUTHOR_NAME);
        await view.markCompleteButton().click();
        const completeDialog = view.markCompleteDialog();
        await expect(completeDialog).toBeVisible({timeout: 30_000});
        await expect(completeDialog.getByRole('paragraph').first()).toHaveText(
            /^\s*This response will be made publicly visible alongside the reviews\./
        );
        await expect(completeDialog.getByRole('button', {name: 'Mark as Complete', exact: true})).toBeVisible();
        await expect(completeDialog.getByRole('button', {name: 'Cancel', exact: true})).toBeVisible();
        const completed = managerPage.waitForResponse(
            (r) => /\/authorResponse\/\d+\/confirmation$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
            {timeout: 30_000}
        );
        await completeDialog.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
        expect((await completed).status()).toBe(200);
        await expect(pageNotice(managerPage, MARKED_COMPLETE)).toBeVisible({timeout: 10_000});
        await view.expectDateBox('Completed on:', daysSince(startDay));
        await expect(view.markCompleteButton()).toBeDisabled({timeout: 30_000});

        // "Save Changes" on the completed public response asks first.
        const form = await view.openModify();
        await form.fillBody('Our public answer, revised.');
        const saves = [];
        const onSave = (request) => {
            if (/\/authorResponse\/\d+$/.test(new URL(request.url()).pathname) && request.method() !== 'GET') {
                saves.push(request.method());
            }
        };
        managerPage.on('request', onSave);
        await form.submitButton().click();
        const question = form.saveQuestion();
        await expect(question).toBeVisible({timeout: 30_000});
        await expect(question).toContainText(
            'This author response is publicly visible. Saving your changes will update it immediately on the public article page. All modifications will be recorded in the activity log.'
        );
        await expect(question.getByRole('button', {name: 'Save Changes', exact: true})).toBeVisible();
        await expect(question.getByRole('button', {name: 'Cancel', exact: true})).toBeVisible();

        // "Cancel" on the question: it closes, the window stays open with the
        // revised text in its box, and nothing is saved: no save request
        // left the page, and the view behind it still shows the old text
        // once the window is closed with its "Cancel".
        await question.getByRole('button', {name: 'Cancel', exact: true}).click();
        await expect(question).toHaveCount(0, {timeout: 30_000});
        await expect(form.modal()).toBeVisible();
        await expect(form.body()).toContainText('Our public answer, revised.');
        // The window's "Cancel" on its changed text asks "Warning" first
        // (finding T-ojs-1, .reports/U30/test-ojs-findings.md); "Yes" closes it.
        await form.cancelDiscarding();
        managerPage.off('request', onSave);
        expect(saves, 'save requests after "Cancel" on the question').toEqual([]);
        await expect(view.modal()).toContainText('Our public answer.', {timeout: 30_000});
        await expect(view.modal()).not.toContainText('Our public answer, revised.');
        await view.cancel();

        // "Revert Decision", then "Mark as Complete" again: the read by id
        // as the Journal Manager carries the revert date as its latest date
        // (the completion date emptied), then the new completion date and an
        // empty revert date.
        const submissionData = await consoleRequest(managerPage, 'GET', `submissions/${submissionId}`);
        expect(submissionData.status).toBe(200);
        const responseId = submissionData.json.reviewRounds.find((round) => round.id === reviewRoundId).authorResponse.id;
        const responsePath = `reviews/${submissionId}/${reviewRoundId}/authorResponse/${responseId}`;
        expect(await table.revertDecision(AUTHOR_NAME)).toBe(200);
        await table.expectStatus(AUTHOR_NAME, STATUS.submittedOn(daysSince(startDay)));
        const reverted = await consoleRequest(managerPage, 'GET', responsePath);
        expect(reverted.status).toBe(200);
        expect(typeof reverted.json.dateReverted, 'the revert date').toBe('string');
        expect(reverted.json).toHaveProperty('dateConfirmed', null);
        expect(reverted.json.dateReverted >= reverted.json.createdAt, `${reverted.json.dateReverted} is the latest date`).toBe(true);
        const againView = await openEditorViewByButton(managerPage, table, AUTHOR_NAME);
        expect(await againView.markAsComplete()).toBe(200);
        await expect(againView.markCompleteButton()).toBeDisabled({timeout: 30_000});
        const recompleted = await consoleRequest(managerPage, 'GET', responsePath);
        expect(recompleted.status).toBe(200);
        expect(typeof recompleted.json.dateConfirmed, 'the new completion date').toBe('string');
        expect(recompleted.json.dateConfirmed >= reverted.json.dateReverted, `${recompleted.json.dateConfirmed} on or after the revert`).toBe(true);
        expect(recompleted.json).toHaveProperty('dateReverted', null);
        await againView.cancel();
        await table.expectStatus(AUTHOR_NAME, /Response completed by/i);

        // Control: reverted again, the response is no longer complete, and
        // "Save Changes" saves at once: no question, the window closes and
        // "Your changes have been saved." shows.
        expect(await table.revertDecision(AUTHOR_NAME)).toBe(200);
        await table.expectStatus(AUTHOR_NAME, STATUS.submittedOn(daysSince(startDay)));
        const controlView = await openEditorViewByButton(managerPage, table, AUTHOR_NAME);
        const controlForm = await controlView.openModify();
        await controlForm.fillBody('Our public answer, revised.');
        expect(await controlForm.saveChanges()).toBe(200);
        await expect(controlForm.saveQuestion()).toHaveCount(0);
        await expect(pageNotice(managerPage, 'Your changes have been saved.')).toBeVisible({timeout: 10_000});
        await expect(controlView.modal()).toContainText('Our public answer, revised.', {timeout: 30_000});
        await controlView.cancel();

        // A French text alone: the form's "French" tab, the text, "Save
        // Changes".
        const frenchView = await openEditorViewByButton(managerPage, table, AUTHOR_NAME);
        const frenchForm = await frenchView.openModify();
        await frenchForm.typeInLanguage('French', FRENCH_ANSWER);
        expect(await frenchForm.saveChanges()).toBe(200);
        // The Control's notice may still show beside this one: the newest.
        await expect(pageNotice(managerPage, 'Your changes have been saved.').last()).toBeVisible({timeout: 10_000});
        await frenchView.cancel();

        // The activity log: a History line for each completion, each revert
        // and each saved modification; the save abandoned at the question
        // wrote none. The French save's "View changes" shows both languages
        // under their names over the English alone (Side effects; note p).
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        const log = await openActivityLog(managerPage);
        const historyLine = (text) => log.locator('tr.gridRow').filter({hasText: text});
        await expect(historyLine('The author response for review round 1 was confirmed by an editor.')).toHaveCount(2, {timeout: 30_000});
        await expect(historyLine('The author response confirmation was reverted for review round 1.')).toHaveCount(2);
        const modifiedLines = historyLine('The author response was modified for review round 1.');
        await expect(modifiedLines).toHaveCount(2);
        // Lines logged in the same second are listed in no fixed order.
        const first = await viewChanges(managerPage, modifiedLines.nth(0));
        const french = first.includes(FRENCH_ANSWER) ? first : await viewChanges(managerPage, modifiedLines.nth(1));
        inOrder(french, ['Updated Value', 'Author Response', 'English', 'Our public answer, revised.', 'French', FRENCH_ANSWER, 'Previous Value', 'Author Response', 'Our public answer, revised.']);
        expect(french.slice(french.indexOf('Previous Value'))).not.toContain('French');
    });

    test('S10: two assigned authors on the Contributors list', async ({asUser, ojsApi}, testInfo) => {
        test.slow();
        const tag = makeTag('s10', testInfo);
        const startDay = installDay();
        const JOINT_ANSWER = 'Our joint answer to the reviews.';
        // The co-author is an assigned author and, under her own name and
        // address, a contributor after the Author's own entry (footnote s).
        const {submissionId} = await seedReviewedRound(ojsApi, tag, {
            reviewers: [{username: 'reviewer.julia', status: 'completed', confirmed: true}],
            participants: [{username: 'author.bea', role: 'author'}],
            contributors: [{givenName: 'Bea', familyName: 'Author', email: 'author.bea@mail.test'}],
        });
        const submittedByYou = () =>
            new RegExp(`${SUBMITTED_BY_YOU} (${daysSince(startDay).join('|')})\\.`);

        // Given: the Journal Manager sends the request.
        const managerPage = await (await asUser('manager.maya')).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, JOURNAL);
        const table = new AuthorResponseTable(managerPage);
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await sendRequestViaUi(managerPage, table, new RequestAuthorResponsePage(managerPage, JOURNAL));

        // The Author's card before the response, and the status box's
        // request line.
        const alexPage = await (await asUser('author.alex')).newPage();
        const alexWorkflow = new WorkflowPage(alexPage, JOURNAL);
        const alexReview = new ReviewWorkflowPage(alexPage, JOURNAL);
        const alexCard = new AuthorResponseCard(alexPage);
        await gotoReady(alexPage, () => alexWorkflow.gotoAuthor(submissionId));
        await alexCard.expectVisible();
        await alexCard.expectStatus(/Respond to Reviews/i);
        await expect(alexCard.submitButton()).toBeVisible();
        await alexWorkflow.expectStatus(REQUESTED_FROM_YOU, ROUND_1_STATUS);

        // "Authors" with two boxes: the Author's and the co-author's, neither
        // ticked; "Submit Response" greyed until the text and the co-author's
        // own box; the card then names the co-author.
        const beaPage = await (await asUser('author.bea')).newPage();
        const beaWorkflow = new WorkflowPage(beaPage, JOURNAL);
        const beaCard = new AuthorResponseCard(beaPage);
        await gotoReady(beaPage, () => beaWorkflow.gotoAuthor(submissionId));
        await beaCard.expectVisible();
        const window = await openCardWindow(beaPage, beaCard, 'submit');
        await expect(window.authorCheckbox(ALEX)).toBeVisible();
        await expect(window.authorCheckbox(BEA)).toBeVisible();
        await expect(window.checkboxes()).toHaveCount(2);
        await expect(window.authorCheckbox(ALEX)).not.toBeChecked();
        await expect(window.authorCheckbox(BEA)).not.toBeChecked();
        await expect(window.submitButton()).toBeDisabled();
        await window.typeBody(JOINT_ANSWER);
        await expect(window.submitButton()).toBeDisabled();
        await window.authorCheckbox(BEA).check();
        await expect(window.submitButton()).toBeEnabled();
        await window.submitButton().click();
        await window.expectClosed();
        await beaCard.expectStatus(STATUS.submittedBy(BEA));

        // The Author's card after the co-author's response: her name, "View
        // Submitted Response" and no "Submit Response"; the status box's
        // request line given way to the dated one; the view lists the
        // co-author alone under "Authors".
        await gotoReady(alexPage, () => alexWorkflow.gotoAuthor(submissionId));
        await alexCard.expectStatus(STATUS.submittedBy(BEA));
        await expect(alexCard.viewButton()).toBeVisible();
        await expect(alexCard.submitButton()).toHaveCount(0);
        const alexStatus = alexWorkflow.statusBox(ROUND_1_STATUS);
        await expect(alexStatus).toContainText(submittedByYou(), {timeout: 30_000});
        await expect(alexStatus).not.toContainText(REQUESTED_FROM_YOU);
        const alexView = await openCardWindow(alexPage, alexCard, 'view');
        await expect(alexView.modal().getByRole('heading', {name: 'Author Response', exact: true})).toBeVisible();
        await expect(alexView.modal()).toContainText(JOINT_ANSWER);
        await expect(alexView.listedAuthors()).toHaveText([BEA]);
        await alexView.close();

        // "Modify Response" changing the contributors: the form opens with
        // the co-author's box ticked and the Author's not; the swap saves.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectStatus(BEA, STATUS.submittedOn(daysSince(startDay)));
        const view = await openEditorViewByButton(managerPage, table, BEA);
        const form = await view.openModify();
        await expect(form.authorCheckbox(BEA)).toBeChecked();
        await expect(form.authorCheckbox(ALEX)).not.toBeChecked();
        await form.authorCheckbox(ALEX).check();
        await form.authorCheckbox(BEA).uncheck();
        await expect(form.authorCheckbox(ALEX)).toBeChecked();
        await expect(form.submitButton()).toBeEnabled();
        expect(await form.saveChanges()).toBe(200);
        await expect(pageNotice(managerPage, 'Your changes have been saved.')).toBeVisible({timeout: 10_000});

        // "Mark as Complete" in the view still open behind it, then its
        // "Cancel": the co-author's row reads "Response completed by" the
        // Journal Manager; her "…" offers "Revert Decision" enabled, the
        // Author's holds "View", "Delete" and "Revert Decision", all greyed.
        await expect(view.modal()).toBeVisible();
        expect(await view.markAsComplete()).toBe(200);
        await view.cancel();
        await table.expectStatus(BEA, STATUS.completedBy(MAYA));
        await table.openRowMenu(BEA);
        await expect(table.menuItem('Revert Decision')).toBeEnabled();
        await table.closeRowMenu();
        await table.openRowMenu(ALEX);
        await expect(managerPage.getByRole('menuitem')).toHaveCount(3);
        await expect(table.menuItem('View')).toBeDisabled();
        await expect(table.menuItem('Delete')).toBeDisabled();
        await expect(table.menuItem('Revert Decision')).toBeDisabled();
        await table.closeRowMenu();

        // Both authors after "Mark as Complete": the Author's status box
        // keeps the round's own sentence without the dated line, and both
        // views list the Author alone under "Authors".
        await gotoReady(alexPage, () => alexWorkflow.gotoAuthor(submissionId));
        await alexCard.expectStatus(STATUS.submittedBy(BEA));
        await expect(alexReview.statusLine(ROUND_1_STATUS, CONFIRMED_SENTENCE)).toHaveCount(1, {timeout: 30_000});
        await expect(alexReview.statusLine(ROUND_1_STATUS, SUBMITTED_BY_YOU)).toHaveCount(0);
        const alexCompleteView = await openCardWindow(alexPage, alexCard, 'view');
        await expect(alexCompleteView.listedAuthors()).toHaveText([ALEX]);
        await alexCompleteView.close();
        await gotoReady(beaPage, () => beaWorkflow.gotoAuthor(submissionId));
        const beaView = await openCardWindow(beaPage, beaCard, 'view');
        await expect(beaView.listedAuthors()).toHaveText([ALEX]);
        await beaView.close();

        // "Revert Decision" on the co-author's row: her row reads "Response
        // submitted on {date}" again.
        expect(await table.revertDecision(BEA)).toBe(200);
        await table.expectStatus(BEA, STATUS.submittedOn(daysSince(startDay)));

        // The Author's line back in the status box.
        await gotoReady(alexPage, () => alexWorkflow.gotoAuthor(submissionId));
        await expect(alexWorkflow.statusBox(ROUND_1_STATUS)).toContainText(submittedByYou(), {timeout: 30_000});

        // "View changes" on the submitted line and on the modified line
        // (Side effects; note p): the response as submitted; the authors'
        // swap alone.
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        const log = await openActivityLog(managerPage);
        const historyLine = (text) => log.locator('tr.gridRow').filter({hasText: text});
        const submitted = await viewChanges(managerPage, historyLine('An author response was submitted for review round 1.'));
        inOrder(submitted, ['Author Response', JOINT_ANSWER, 'Associated Authors', BEA]);
        expect(submitted).not.toContain('Updated Value');
        const authors = await viewChanges(managerPage, historyLine('The author response was modified for review round 1.'));
        inOrder(authors, ['Updated Value', 'Associated Authors', ALEX, 'Previous Value', 'Associated Authors', BEA]);
        expect(authors).not.toContain('Author Response');

        // Control: changing whom the response speaks for did not change who
        // submitted it: the card still names the co-author, with "View
        // Submitted Response" and no "Submit Response".
        await alexCard.expectStatus(STATUS.submittedBy(BEA));
        await expect(alexCard.viewButton()).toBeVisible();
        await expect(alexCard.submitButton()).toHaveCount(0);
    });

    test('S11: the author who responded, disabled and then removed', async ({asUser, ojsApi}, testInfo) => {
        test.slow();
        const tag = makeTag('s11', testInfo);
        const startDay = installDay();
        const mgr = `${tag}mgr`;
        const rev = `${tag}rv`;
        const author = `${tag}au`;
        const coauthor = `${tag}co`;
        const AUTHOR = 'Ada Writer';
        const COAUTHOR = 'Ben Beta';
        const ANSWER = 'Our answer, by the co-author.';
        await ojsApi.createContext({
            tag,
            users: [
                {username: mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
                {username: rev, roles: ['externalReviewer'], givenName: 'Rae', familyName: 'Viewer'},
                {username: author, roles: ['author'], givenName: 'Ada', familyName: 'Writer'},
                {username: coauthor, roles: ['author'], givenName: 'Ben', familyName: 'Beta'},
            ],
        });
        const {submissionId} = await seedReviewedRound(ojsApi, tag, {
            context: tag,
            submitter: author,
            reviewers: [{username: rev, status: 'completed', confirmed: true}],
            participants: [{username: coauthor, role: 'author'}],
            contributors: [{givenName: 'Ben', familyName: 'Beta', email: `${coauthor}@mail.test`}],
        });

        // Given: the request sent, and the co-author's response submitted.
        const managerPage = await (await asUser(mgr)).newPage();
        const managerWorkflow = new WorkflowPage(managerPage, tag);
        const table = new AuthorResponseTable(managerPage);
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await sendRequestViaUi(managerPage, table, new RequestAuthorResponsePage(managerPage, tag));
        const coPage = await (await asUser(coauthor)).newPage();
        const coWorkflow = new WorkflowPage(coPage, tag);
        const coCard = new AuthorResponseCard(coPage);
        await gotoReady(coPage, () => coWorkflow.gotoAuthor(submissionId));
        await coCard.expectVisible();
        const window = await openCardWindow(coPage, coCard, 'submit');
        await window.typeBody(ANSWER);
        await window.authorCheckbox(COAUTHOR).check();
        await window.submitButton().click();
        await window.expectClosed();
        await coCard.expectStatus(STATUS.submittedBy(COAUTHOR));

        // The co-author's account disabled: her row stays, last, with "View
        // Response", which opens the response; her "…" holds "View" and
        // "Delete", both enabled (Rule 10).
        const users = new UsersListPage(managerPage, tag);
        await users.goto();
        const coRow = users.row(`${coauthor}@mail.test`);
        await users.chooseAction(coRow, 'Disable User');
        const disable = new DisableUserWindow(managerPage, `Disable ${COAUTHOR}`);
        await disable.expectForm();
        await disable.reason.fill('Left the project');
        await disable.ok();
        await expect(users.disabledIcon(coRow)).toHaveCount(1);
        await gotoReady(managerPage, () => managerWorkflow.gotoEditorial(submissionId));
        await table.expectVisible();
        await expect(table.rows()).toHaveCount(2, {timeout: 30_000});
        await expect(table.rows().last()).toContainText(COAUTHOR);
        await expect(table.rows().first()).toContainText(AUTHOR);
        await table.expectStatus(COAUTHOR, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.viewResponseButton(COAUTHOR)).toBeVisible();
        const disabledView = await openEditorViewByButton(managerPage, table, COAUTHOR);
        await expect(disabledView.modal()).toContainText(ANSWER);
        await disabledView.cancel();
        await table.openRowMenu(COAUTHOR);
        await expect(table.menuItem('View')).toBeEnabled();
        await expect(table.menuItem('Delete')).toBeEnabled();
        await table.closeRowMenu();

        // Control: the Author's row has no "View Response", and its "View"
        // and "Delete" are greyed.
        await expect(table.viewResponseButton(AUTHOR)).toHaveCount(0);
        await table.openRowMenu(AUTHOR);
        await expect(table.menuItem('View')).toBeDisabled();
        await expect(table.menuItem('Delete')).toBeDisabled();
        await table.closeRowMenu();

        // Enabled again, then removed from the Participants panel: with no
        // reload, the table still lists her row, last, with "View Response".
        await users.goto();
        await users.chooseAction(coRow, 'Enable User');
        const enable = new DisableUserWindow(managerPage, `Enable ${COAUTHOR}`);
        await enable.expectForm();
        await enable.ok();
        await expect(users.disabledIcon(coRow)).toHaveCount(0);
        const panel = new ParticipantsPanel(managerPage, tag);
        await gotoReady(managerPage, () => panel.goto(submissionId));
        await table.expectVisible();
        await expect(panel.row(COAUTHOR, 'Author')).toHaveCount(1);
        await table.expectStatus(COAUTHOR, STATUS.submittedOn(daysSince(startDay)));
        // Any later navigation would reload the table: the reads below are
        // on this same document.
        const navigations = [];
        managerPage.on('framenavigated', (frame) => {
            if (frame === managerPage.mainFrame()) {
                navigations.push(frame.url());
            }
        });
        const dialog = await panel.openRemove(COAUTHOR, 'Author');
        await dialog.ok();
        await expect(panel.row(COAUTHOR, 'Author')).toHaveCount(0, {timeout: 30_000});
        await expect(table.rows().last()).toContainText(COAUTHOR, {timeout: 30_000});
        await table.expectStatus(COAUTHOR, STATUS.submittedOn(daysSince(startDay)));
        await expect(table.viewResponseButton(COAUTHOR)).toBeVisible();
        expect(navigations, 'the table followed the removal with no reload').toEqual([]);
        const removedView = await openEditorViewByButton(managerPage, table, COAUTHOR);
        await expect(removedView.modal()).toContainText(ANSWER);
        await removedView.cancel();
    });
});
