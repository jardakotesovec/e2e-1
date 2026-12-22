// Helpers of walk.js (issue report docs/issues/pkp-lib-14043-enroll-existing-user-misses-other-journals.md).
// Requiring this file runs nothing. Every helper drives the screens a person uses.
const {idle, screen, record, shot} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** Per app: the screen words, a submission in review with its reviewer role, and the section editor's case. */
const WORDS = {
    ojs: {hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal', wizard: 'Journal Settings', second: 'Second Journal ulc4', sub: 12, role: 'Reviewer', sectionEditor: {user: 'sberardo', sub: 12}},
    omp: {hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press', wizard: 'Setup', second: 'Second Press ulc4', sub: 2, role: 'External Reviewer', sectionEditor: {user: 'dbuskins', sub: 9}},
};
const SECOND = 'ulc4b';
const PERSON = {givenName: 'Nadia', familyName: 'Okafor-ulc4', username: 'ulc4rev', email: 'ulc4rev@mailinator.com'};
const NOROLE = {givenName: 'Ivo', familyName: 'Norole-ulc4', username: 'ulc4none', email: 'ulc4none@mailinator.com'};

/** Step 1: "Hosted …" › "Create …", as `admin` (signed in), enabled publicly. Returns the save's status. */
async function createSecond(page, app) {
    const W = WORDS[app.name];
    const {HostedJournalsPage} = require('../../../pages/HostedJournalsPages.js');
    const hosted = new HostedJournalsPage(page, W);
    await page.goto(app.url('/index.php/index/en/admin/contexts'));
    await hosted.expectOpen();
    const win = await hosted.openCreate();
    await win.type(win.title('en'), W.second);
    await win.type(win.initials('en'), 'ULC4');
    await win.type(win.contactName, 'Contact ulc4');
    await win.type(win.contactEmail, 'ulc4contact@mailinator.com');
    await win.country.selectOption({label: 'Canada'});
    await win.type(win.path, SECOND);
    if (await win.languageBox('en').count()) {
        await win.setBox(win.languageBox('en'), true);
        await win.setBox(win.primaryChoice('en'), true);
    }
    await win.setBox(win.enableBox, true);
    const r = await win.pressSave();
    await page.waitForURL(/\/admin\/wizard\/\d+/, {timeout: T}).catch(() => {});
    return r.status();
}

/** Step 2: the Register page of a journal (`index` = the site's own), signed out; `reviewer` ticks its reviewer box. */
async function register(page, app, contextPath, who, {reviewer}) {
    await page.goto(app.url(`/index.php/${contextPath}/en/user/register`));
    const form = page.locator('form#register');
    await form.waitFor({timeout: T});
    await idle(page);
    for (const f of ['givenName', 'familyName', 'email', 'username']) await form.locator(`input[name="${f}"]`).fill(who[f]);
    await form.locator('input[name="affiliation"]').fill('Second University');
    await form.locator('select[name="country"]').selectOption({label: 'Canada'});
    for (const f of ['password', 'password2']) await form.locator(`input[name="${f}"]`).fill(who.username + who.username);
    const consent = form.locator('input[name="privacyConsent"], input[name="privacyConsent[0]"]');
    if (await consent.count()) await consent.first().check({force: true});
    const out = {};
    if (reviewer) {
        const box = form.locator('input[name^="reviewerGroup"]').first();
        out.reviewerBox = flat(await box.evaluate((e) => e.closest('label').innerText));
        await box.check({force: true});
    }
    await Promise.all([page.waitForLoadState('domcontentloaded'), form.locator('button.submit').click()]);
    await page.waitForLoadState('load').catch(() => {});
    await idle(page);
    out.landed = page.url().replace(/^https?:\/\/[^/]+/, '');
    out.h1 = flat(await page.locator('h1').first().innerText().catch(() => null), 80);
    out.errors = await page.locator('#formErrors li').allInnerTexts().catch(() => []);
    return out;
}

/** The editor's workflow of the submission, on the round it opens on. */
async function openWorkflow(page, app, id) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${id}`));
    const modal = page.locator('[data-cy="active-modal"]').first();
    await modal.locator('[data-cy="reviewer-manager"]').waitFor({timeout: T});
    await idle(page);
    return modal;
}

/** The "Reviewers" panel's text. */
async function rows(modal) {
    return flat(await modal.locator('[data-cy="reviewer-manager"]').innerText().catch(() => null), 1500);
}

/** "Reviewers" › "Add Reviewer", then the link `linkText`: that form's window. */
async function openForm(page, linkText) {
    const {ReviewerRequestWindow} = require('../../../pages/ReviewerSuggestionPages.js');
    await page.getByRole('button', {name: 'Add Reviewer', exact: true}).first().click();
    const win = new ReviewerRequestWindow(page);
    await win.dialog().waitFor({timeout: T});
    await idle(page);
    const link = win.dialog().locator('a, button').filter({hasText: new RegExp(`^\\s*${linkText}\\s*$`)}).first();
    await link.waitFor({timeout: T});
    await link.click();
    await (/Enroll/.test(linkText) ? win.enrollHeading() : win.createHeading()).waitFor({timeout: T});
    await win.expectOpen();
    return win;
}

/** Type into "Search By Name" and return the suggestions shown. */
async function suggestions(page, win, text) {
    const answered = page.waitForResponse((r) => /get-users-not-assigned-as-reviewers/.test(r.url()) && decodeURIComponent(r.url()).endsWith(`term=${text}`), {timeout: T}).catch(() => null);
    await win.searchByName().click();
    await win.searchByName().fill('');
    await win.searchByName().pressSequentially(text, {delay: 80});
    await answered;
    await sleep(700);
    return (await page.locator('ul.ui-autocomplete:visible li').allInnerTexts()).map((t) => flat(t, 200));
}

/** Pick the suggestion holding `text`, press "Add Reviewer", and read the answer. */
async function pickAndAdd(page, win, text) {
    await page.locator('ul.ui-autocomplete:visible li').filter({hasText: text}).first().click();
    await idle(page);
    const out = {picked: await win.searchByName().inputValue()};
    const r = await win.submit();
    out.status = r.status();
    out.answer = flat(await r.text().catch(() => ''), 160);
    await win.dialog().waitFor({state: 'detached', timeout: 10_000}).catch(() => {});
    out.windowOpen = await win.dialog().isVisible().catch(() => false);
    return out;
}

async function snap(page, name) {
    const s = await screen(page);
    record(name, s);
    await shot(page, name).catch(() => {});
    return s;
}

module.exports = {T, sleep, flat, WORDS, SECOND, PERSON, NOROLE, createSecond, register, openWorkflow, rows, openForm, suggestions, pickAndAdd, snap};
