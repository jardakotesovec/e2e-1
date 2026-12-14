// Helpers of the kept walk for docs/issues/U30-A15-A16-request-author-response-disabled-author-server-error.md
// (spec U30, register A15 and A16). Requiring this file runs nothing. Every helper drives the screens a
// person uses: the review round's Participants "Assign" window, Settings › Users & Roles › "Disable User",
// the editor's "Author Response" table and its "Request Response", the "Request Author Response" page
// (by the button, or by its address on a press) and its "Submit Request", and the round's "Read Review" ›
// "Mark as Complete". `disableUser`, `reviewerRow` and `markComplete` were copied from
// ../disabled-reviewer-thank-server-error/lib.js; the rest uses the feature's page objects only.
const {idle, screen, sql} = require('../../../probe');

const T = 30_000;
const LONG = 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const ARP = () => require('../../../../../apps/ojs/playwright/pages/AuthorResponsePages.js');

/** The round's ID as the workflow's address shows it ("Round 1": `workflowMenuKey=workflow_<stage>_<round>`). */
function roundId(app, submissionId, stageId) {
    const out = sql(app, `select review_round_id from review_rounds where submission_id = ${submissionId} and stage_id = ${stageId} order by round desc limit 1`);
    return Number(String(out).trim().split('\n')[0]);
}

/** The workflow of `id` on its round (`workflow_<stage>_<round>`), as the editor opens it. */
async function openRound(page, app, id, stageId, round) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${id}&workflowMenuKey=workflow_${stageId}_${round}`));
    await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: LONG}).catch(() => {});
    await idle(page);
}

/** Participants › "Assign" › role › "Search" › the person › "OK". Returns the panel's rows after. */
async function assignAuthor(page, app, id, stageId, round, {role, search, name}) {
    const {ParticipantsPanel} = require('../../../pages/StageParticipantsPages.js');
    const panel = new ParticipantsPanel(page, app.contextPath);
    await panel.goto(id, {menuKey: `workflow_${stageId}_${round}`});
    const win = await panel.openAssign();
    await win.chooseRole(role);
    await win.search(search);
    await win.choosePerson(name);
    await win.ok();
    await sleep(600);
    await panel.reland();
    return panel.rowLines().catch(() => null);
}

/**
 * Settings › Users & Roles › "Users": the row of `email`, its menu, "Disable User" (or `label`, "Enable
 * User"), then "OK" in the window titled "Disable {name}" ("Enable {name}"). Returns what the window and
 * the row showed. The enabling half follows ../activation-link-expires-before-validation-timeout/lib.js.
 */
async function disableUser(page, contextPath, name, email, label = 'Disable User') {
    const {UsersListPage, DisableUserWindow, afterWindowClose} = require('../../../pages/UsersManagementPages.js');
    const list = new UsersListPage(page, contextPath);
    await list.goto();
    await list.search(name);
    const row = list.row(email).first();
    await row.waitFor({timeout: T});
    await list.chooseAction(row, label);
    const title = `${label.split(' ')[0]} ${name}`;
    const win = new DisableUserWindow(page, title);
    if (label === 'Disable User') await win.expectForm();
    else await win.expectOpen();
    const windowText = flat(await win.dialog.innerText(), 300);
    await win.ok();
    await afterWindowClose(page);
    await idle(page).catch(() => {});
    const disabledIcon = await list.disabledIcon(list.row(email).first()).count();
    return {title, windowText, disabledIcon};
}

/** The reviewer row of the open workflow's review round, by the reviewer's name. */
function reviewerRow(page, name) {
    return page.locator('[data-cy="reviewer-manager"]').first().getByRole('row').filter({hasText: name});
}

/** "Read Review" › "Mark as Complete" (and its question). Returns what was pressed and the row after. */
async function markComplete(page, name) {
    await reviewerRow(page, name).getByRole('button', {name: 'Read Review', exact: true}).first().click();
    const done = page.getByRole('dialog').last().getByRole('button', {name: /^(Mark as Complete|Confirm)$/});
    await done.waitFor({timeout: T});
    const button = flat(await done.innerText());
    await done.click();
    let question = null;
    const ask = page.getByRole('dialog').filter({hasText: 'Mark this review as complete?'}).last();
    if (await ask.waitFor({timeout: 5000}).then(() => true).catch(() => false)) {
        question = flat(await ask.innerText(), 200);
        await ask.getByRole('button', {name: 'Mark as Complete', exact: true}).click();
    }
    await sleep(800);
    await idle(page).catch(() => {});
    // close a review window left open by its own "Close"
    const open = page.getByRole('dialog', {name: /^Review Details:/}).last();
    if (await open.isVisible().catch(() => false)) {
        await open.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
        await sleep(800);
    }
    return {button, question, row: flat(await reviewerRow(page, name).first().innerText().catch(() => ''), 300)};
}

/** The editor's "Author Response" table as data (null when the stage has none, as on a press). */
async function readTable(page) {
    const table = new (ARP().AuthorResponseTable)(page);
    if (!(await table.table().count())) return null;
    for (let i = 0; i < 20; i++) {
        const t = flat(await table.table().locator('tbody').innerText().catch(() => ''));
        if (t && !/Loading/i.test(t)) break;
        await sleep(500);
    }
    await idle(page);
    const rows = [];
    for (const r of await table.rows().all()) rows.push(flat(await r.innerText().catch(() => null), 300));
    const button = table.requestResponseButton();
    return {
        rows,
        text: flat(await table.table().innerText().catch(() => null), 600),
        button: (await button.count()) ? ((await button.isDisabled()) ? 'disabled' : 'enabled') : 'absent',
    };
}

/** The request page's document answer, read as the browser got it. */
function documentAnswer(page) {
    return page.waitForResponse(
        (r) => r.url().includes('reviewResponse/requestAuthorResponse') && r.request().resourceType() === 'document',
        {timeout: LONG}
    ).catch(() => null);
}

/** What the browser shows for the request page: status, title, heading, body text, "To", and whether it is blank. */
async function readRequestPage(page, response) {
    const req = new (ARP().RequestAuthorResponsePage)(page, null);
    const heading = await req.heading().first().waitFor({timeout: 15_000}).then(() => true).catch(() => false);
    if (heading) {
        for (let i = 0; i < 60; i++) {
            const body = flat(await req.messageBody().innerText().catch(() => ''));
            const loading = await page.getByText('Loading', {exact: true}).count();
            if (body && body.length > 40 && !loading) break;
            await sleep(500);
        }
        await idle(page);
    }
    const bodyText = flat(await page.locator('body').innerText().catch(() => ''), 400);
    return {
        url: page.url().replace(/^https?:\/\/[^/]+/, ''),
        status: response ? response.status() : null,
        title: await page.title().catch(() => null),
        heading: heading ? flat(await req.heading().first().innerText()) : null,
        to: heading ? (await req.recipientChips().allInnerTexts().catch(() => [])).map((t) => flat(t)) : null,
        bodyText,
        blank: !heading && bodyText === '',
    };
}

/** OJS: "Request Response" on the open table; a press: the page's address, typed. Returns readRequestPage's facts. */
async function openRequestPage(page, app, {byButton, id, stageId, round}) {
    const answer = documentAnswer(page);
    if (byButton) {
        const button = new (ARP().AuthorResponseTable)(page).requestResponseButton();
        if (!(await button.count()) || (await button.isDisabled())) {
            return {button: (await button.count()) ? 'disabled' : 'absent', heading: null, blank: null};
        }
        await button.click();
    } else {
        await page.goto(app.url(`/index.php/${app.contextPath}/en/reviewResponse/requestAuthorResponse?stageId=${stageId}&reviewRoundId=${round}&submissionId=${id}`)).catch(() => null);
    }
    const response = await answer;
    await page.waitForLoadState('load').catch(() => {});
    return readRequestPage(page, response);
}

/** The browser's reload of the page that is open. */
async function reloadRequestPage(page) {
    const answer = documentAnswer(page);
    await page.reload().catch(() => null);
    const response = await answer;
    await page.waitForLoadState('load').catch(() => {});
    return readRequestPage(page, response);
}

/** "Submit Request", then what answers: the POST (status, body), the "Error" dialog or the sent dialog. */
async function submitRequest(page) {
    const req = new (ARP().RequestAuthorResponsePage)(page, null);
    const posted = page.waitForResponse((r) => /authorResponse\/requestResponse/.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await req.submitRequestButton().click();
    const resp = await posted;
    const out = {post: resp ? resp.status() : null, postBody: resp ? flat(await resp.text().catch(() => null), 300) : null};
    const error = req.errorDialog();
    const sent = req.sentDialog();
    await error.or(sent).first().waitFor({timeout: T}).catch(() => {});
    out.errorDialog = (await error.isVisible().catch(() => false)) ? flat(await error.innerText().catch(() => null), 300) : null;
    out.sentDialog = (await sent.isVisible().catch(() => false)) ? flat(await sent.innerText().catch(() => null), 300) : null;
    out.screen = await screen(page);
    return out;
}

module.exports = {T, LONG, sleep, flat, roundId, openRound, assignAuthor, disableUser, reviewerRow, markComplete, readTable, openRequestPage, reloadRequestPage, submitRequest};
