// Helpers of walk.js here (issue report docs/issues/pkp-lib-14098-assistant-completed-author-response-reads-submitted.md).
// Requiring this file runs nothing. Every helper drives the screens a person uses and records the state
// it meets (a card, a table or a button that is not there) instead of throwing. `giveRoleAsAdmin`,
// `openWorkflow`, `assignAs` and `pressOk` were copied from ../manager-level-role-save-ticks-every-stage/lib.js
// and ../permissions-tick-carries-to-other-role/lib.js; the rest uses the feature's page objects.
const {idle} = require('../../../probe');

const T = 30_000;
const LONG = 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 900) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const ARP = () => require('../../../../../apps/ojs/playwright/pages/AuthorResponsePages.js');

/** PKP's default test dataset, OJS (docs/process/dataset.md). */
const CASE = {
    id: 13,
    author: {username: 'lkumiega', name: 'Lise Kumiega'},
    editor: {username: 'dbarnes', name: 'Daniel Barnes'},
    assistant: {username: 'svogt', name: 'Sarah Vogt', role: 'Funding coordinator'},
    copyeditor: {username: 'mfritz', name: 'Maria Fritz', role: 'Copyeditor'},
    text: 'We revised the methods section as both reviewers asked.',
    added: 'Edited by the editor. ',
};

/** Administration › Hosted Journals › "Settings wizard" › "Users" › "Edit User": tick the role, "OK". */
async function giveRoleAsAdmin(page, app, {username, role}) {
    const {HostedContextsPage, UserDetailsWindow} = require('../../../pages/UsersManagementPages.js');
    const hosted = new HostedContextsPage(page, {hostedLabel: 'Hosted Journals'});
    await hosted.gotoFromAdministration();
    await hosted.openSettingsWizard(app.contextPath);
    const grid = await hosted.openWizardTab('Users');
    await grid.search({text: username});
    await grid.chooseAction(username, 'Edit User');
    const win = new UserDetailsWindow(page, 'Edit User');
    await win.expectOpen();
    await win.roleBox(role).check();
    await win.pressOk();
    await win.expectClosed();
    await idle(page);
    return {given: role};
}

/**
 * The submission's workflow on `dashboard` ("editorial" or "mySubmissions"); it lands on its current stage.
 * `entry` presses a workflow menu entry ("Review Round 1"). Returns the workflow dialog's text.
 */
async function openWorkflow(page, app, id, {dashboard = 'editorial', entry = null} = {}) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/${dashboard}?workflowSubmissionId=${id}`));
    const dialog = page.getByRole('dialog').first();
    await dialog.waitFor({timeout: LONG});
    await idle(page);
    if (entry) {
        const link = dialog.getByRole('navigation').getByRole('link', {name: entry, exact: true});
        if (await link.count()) {
            await link.first().click();
            await idle(page);
        }
    }
    await page.waitForFunction(() => !document.body.innerText.includes('Refreshing data'), null, {timeout: T}).catch(() => {});
    await sleep(1000);
    return dialog;
}

/** "Participants" › "Assign": the role, "Search", the person, "OK", on the stage that is open. */
async function assignAs(page, app, {role, name}) {
    const {ParticipantsPanel} = require('../../../pages/StageParticipantsPages.js');
    const panel = new ParticipantsPanel(page, app.contextPath);
    await panel.heading().waitFor({timeout: LONG});
    const win = await panel.openAssign();
    await idle(page);
    await win.chooseRole(role);
    await win.search();
    await win.choosePerson(name);
    const answered = page.waitForResponse((r) => r.url().includes('save-participant'), {timeout: T});
    await win.root.getByRole('button', {name: 'OK', exact: true}).click();
    const status = (await answered).status();
    await win.expectClosed();
    await idle(page);
    return {status, role, name};
}

/** The round's status box as text (the workflow's first "Round N Status" block), or null. */
async function statusBox(page) {
    const text = await page.getByRole('dialog').first().innerText().catch(() => '');
    const m = text.match(/Round \d+ Status[\s\S]{0,400}/i);
    return m ? flat(m[0], 400) : null;
}

/** The author's "Author Response" card as text and buttons (null when the round shows none). */
async function readCard(page) {
    const card = new (ARP().AuthorResponseCard)(page);
    if (!(await card.heading().count())) return null;
    return {
        text: flat(await card.heading().locator('xpath=ancestor::div[1]').innerText().catch(() => null), 300),
        submit: await card.submitButton().count(),
        view: await card.viewButton().count(),
    };
}

/** "Submit Response" on the author's card: the text, every "Authors" box, "Submit Response". */
async function submitResponse(page, text) {
    const {AuthorResponseCard, AuthorResponseWindow} = ARP();
    const card = new AuthorResponseCard(page);
    if (!(await card.submitButton().count())) return {offered: false};
    await card.submitButton().click();
    const win = new AuthorResponseWindow(page);
    await win.expectOpen();
    await win.fillBody(text);
    for (const box of await win.checkboxes().all()) await box.check();
    const answered = page.waitForResponse((r) => /\/authorResponse\/?$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST', {timeout: T});
    await win.submitButton().click();
    const status = (await answered).status();
    await win.expectClosed();
    await idle(page);
    return {offered: true, status};
}

/** The editorial "Author Response" table as data (null when the round shows none). */
async function readTable(page) {
    const t = new (ARP().AuthorResponseTable)(page);
    if (!(await t.table().count())) return null;
    for (let i = 0; i < 30; i++) {
        const body = flat(await t.table().locator('tbody').innerText().catch(() => ''));
        if (body && !/Loading|No Items/i.test(body)) break;
        await sleep(500);
    }
    await idle(page);
    const button = t.requestResponseButton();
    const rows = [];
    for (const r of await t.rows().all()) {
        rows.push({
            author: flat(await r.locator('td').nth(0).innerText().catch(() => null)),
            status: flat(await r.locator('td').nth(1).innerText().catch(() => null)),
            actions: flat(await r.locator('td').nth(2).innerText().catch(() => null)),
        });
    }
    return {rows, requestResponse: (await button.count()) ? ((await button.isDisabled()) ? 'greyed' : 'enabled') : 'absent'};
}

/** The items of the row's "…" menu; the menu is closed again. */
async function rowMenu(page, name) {
    const t = new (ARP().AuthorResponseTable)(page);
    if (!(await t.moreActions(name).count())) return null;
    await t.openRowMenu(name);
    const items = page.getByRole('menuitem');
    await items.first().waitFor({timeout: T});
    const out = (await items.allInnerTexts()).map((s) => flat(s, 60));
    await t.closeRowMenu();
    return out;
}

/** An open response view as data: its text, buttons and date-box headings. */
async function readView(win) {
    await win.expectOpen();
    await sleep(1000);
    const text = flat(await win.modal().innerText(), 1500);
    return {
        text,
        headings: (await win.modal().getByRole('heading').allInnerTexts()).map((s) => flat(s, 100)),
        buttons: (await win.modal().getByRole('button').allInnerTexts()).map((s) => flat(s, 60)).filter(Boolean),
        tellsToPressMarkAsComplete: /press .Mark as Complete/.test(text),
    };
}

/** "View Response" on the author's row: the open read-only window. */
async function openView(page, name) {
    const {AuthorResponseTable, AuthorResponseWindow} = ARP();
    const t = new AuthorResponseTable(page);
    if (!(await t.viewResponseButton(name).count())) return null;
    await t.viewResponseButton(name).click();
    const win = new AuthorResponseWindow(page, {editor: true});
    await win.expectOpen();
    return win;
}

/**
 * Listens to the submission data the page itself fetches: for each response that carries the submission's
 * review rounds, the fields of `authorResponse` that tell its state (absent fields read "(not sent)").
 */
function listen(page, id) {
    const seen = [];
    const FIELDS = ['dateConfirmed', 'dateReverted', 'confirmationChangedByUser', 'lastModifiedByUser'];
    page.on('response', async (r) => {
        const path = new URL(r.url()).pathname;
        if (!/\/api\/v1\/_?submissions/.test(path) || r.status() !== 200) return;
        const body = await r.json().catch(() => null);
        const list = body && (Array.isArray(body.items) ? body.items : [body]);
        for (const s of list || []) {
            if (!s || s.id !== id || !Array.isArray(s.reviewRounds)) continue;
            for (const round of s.reviewRounds) {
                if (!round.authorResponse) continue;
                const state = {};
                for (const f of FIELDS) state[f] = f in round.authorResponse ? round.authorResponse[f] : '(not sent)';
                const row = JSON.stringify({path: path.replace(/^.*\/api\/v1/, ''), ...state});
                if (!seen.includes(row)) seen.push(row);
            }
        }
    });
    return () => seen.map((s) => JSON.parse(s));
}

module.exports = {T, LONG, sleep, flat, ARP, CASE, giveRoleAsAdmin, openWorkflow, assignAs, statusBox, readCard, submitResponse, readTable, rowMenu, readView, openView, listen};
