// Helpers of walk.js here (issue report docs/issues/pkp-lib-11768-forced-password-change-accepts-same-password.md).
// Requiring this file runs nothing. Every helper drives the screens as a person does: the Site
// Administrator's "Settings wizard" › "Users" › "Edit User" (the "Change Password" box), the Login
// page, its forced "Change Password" form, and the profile's "Password" tab.
const {idle} = require('../../../probe');

const T = 30_000;
const HOSTED = {ojs: 'Hosted Journals', omp: 'Hosted Presses', ops: 'Hosted Servers'};
/** Per app, on PKP's default test dataset: the account the steps flag, and the neighbour's. */
const ACCOUNTS = {
    ojs: {flagged: 'ccorino', neighbour: 'cmontgomerie'},
    omp: {flagged: 'aclark', neighbour: 'bbarnetson'},
    ops: {flagged: 'ccorino', neighbour: 'cmontgomerie'},
};
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** What the page reads now: tab title, address, heading, the forced form's sentence and its errors. */
async function reads(page) {
    const text = (sel) => page.locator(sel).allInnerTexts().catch(() => []);
    return {
        tab: await page.title().catch(() => null),
        url: page.url().replace(/^https?:\/\/[^/]+/, ''),
        heading: flat(await page.locator('h1').first().innerText({timeout: 3000}).catch(() => null), 120),
        forcedForm: await page.locator('form#loginChangePassword').isVisible().catch(() => false),
        instruct: flat((await text('form#loginChangePassword .instruct'))[0]),
        errors: (await text('#formErrors, .pkp_form_error')).map((e) => flat(e)).filter(Boolean),
    };
}

/** As the site administrator (signed in): the wizard's "Users", "Edit User", tick "Change Password", "OK". */
async function flagForChange(page, app, username) {
    const {HostedContextsPage, UserDetailsWindow} = require('../../../pages/UsersManagementPages.js');
    const hosted = new HostedContextsPage(page, {hostedLabel: HOSTED[app.name]});
    await hosted.gotoFromAdministration();
    await hosted.openSettingsWizard(app.contextPath);
    const grid = await hosted.openWizardTab('Users');
    await grid.search({text: username});
    await grid.chooseAction(username, 'Edit User');
    const win = new UserDetailsWindow(page, 'Edit User');
    await win.expectOpen();
    await win.mustChangePassword.check();
    const ticked = await win.mustChangePassword.isChecked();
    await win.pressOk();
    await win.expectClosed();
    await idle(page);
    return ticked;
}

async function submitAndRead(page, button) {
    await Promise.all([page.waitForNavigation({timeout: T}).catch(() => {}), button.click()]);
    await page.waitForLoadState('load').catch(() => {});
    await idle(page).catch(() => {});
    return reads(page);
}

/** On the context's Login page: the username and password, "Login"; what the page reads after. */
async function signInAt(page, app, username, password) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/login`));
    await idle(page);
    const form = page.locator('form#login');
    await form.locator('input#username').fill(username);
    await form.locator('input#password').fill(password);
    return submitAndRead(page, form.getByRole('button', {name: 'Login', exact: true}));
}

/** On the forced "Change Password" page shown now: the three boxes, "OK"; what the page reads after. */
async function forcedChange(page, {current, next, repeat = next}) {
    const form = page.locator('form#loginChangePassword');
    await form.waitFor({timeout: T});
    await form.locator('input[name="oldPassword"]').fill(current);
    await form.locator('input[name="password"]').fill(next);
    await form.locator('input[name="password2"]').fill(repeat);
    return submitAndRead(page, form.getByRole('button', {name: 'OK', exact: true}));
}

/** Signed in: Profile › "Password", the three boxes, "Save"; the notice and the tab's text after. */
async function profileChange(page, app, {current, next}) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/user/profile`));
    await idle(page);
    await page.getByRole('tab', {name: 'Password', exact: true}).click();
    const form = page.locator('form#changePasswordForm');
    await form.waitFor({timeout: T});
    await idle(page);
    await form.locator('input[name="oldPassword"]').fill(current);
    await form.locator('input[name="password"]').fill(next);
    await form.locator('input[name="password2"]').fill(next);
    const answer = page.waitForResponse((r) => /save-password/i.test(r.url()), {timeout: T}).then((r) => r.status());
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const status = await answer.catch((e) => String(e.message).slice(0, 120));
    await page.waitForTimeout(1500);
    return {status, form: flat(await form.innerText().catch(() => null), 900)};
}

module.exports = {ACCOUNTS, HOSTED, reads, flagForChange, signInAt, forcedChange, profileChange};
