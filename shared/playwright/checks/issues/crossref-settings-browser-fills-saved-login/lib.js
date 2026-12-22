// Helpers of walk.js beside this file; requiring it runs nothing.
// A browser that holds a saved login for the install: the kit's launch()
// opens a throwaway headless browser without a password manager, so these
// open the full browsers on a profile of their own and save the login there.
const fs = require('fs');
const os = require('os');
const path = require('path');
const {chromium, firefox} = require('@playwright/test');

const VIEW = {viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'};
const newProfile = (kind, dir = os.tmpdir()) => fs.mkdtempSync(path.join(dir, `saved-login-${kind}-`));

/**
 * Full Chromium (not the headless shell, which has no password manager),
 * without the automation switch that turns the password manager off. The
 * login is typed on the browser's own page, chrome://password-manager,
 * "Add", as a person would.
 */
async function chromiumWithLogin(app, {username, password}) {
    const profile = newProfile('chromium');
    const context = await chromium.launchPersistentContext(profile, {
        ...VIEW, baseURL: app.baseURL, channel: 'chromium', headless: !process.env.HEADED, ignoreDefaultArgs: ['--enable-automation'],
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.goto('chrome://password-manager/passwords');
    await page.locator('#addPasswordButton').click();
    const dialog = page.locator('add-password-dialog');
    await dialog.locator('#websiteInput input').fill(app.baseURL);
    await dialog.locator('#usernameInput input').fill(username);
    await dialog.locator('#passwordInput input').fill(password);
    await dialog.locator('#addButton').click();
    await dialog.waitFor({state: 'detached', timeout: 15_000}).catch(() => {});
    const close = async () => {
        await context.close().catch(() => {});
        fs.rmSync(profile, {recursive: true, force: true});
    };
    return {context, page, close, version: context.browser()?.version() || null};
}

/**
 * Firefox with its password manager on (Playwright's build turns it off by
 * preference). The login goes in through Firefox's own `Services.logins`,
 * from the start-up configuration file of a hard-linked copy of the browser,
 * because its "Save login?" prompt is not part of any page.
 */
async function firefoxWithLogin(app, {username, password}) {
    const profile = newProfile('firefox');
    const source = path.dirname(firefox.executablePath());
    const copy = newProfile('firefox-app', path.dirname(source)); // hard links need the browser's own disk
    require('child_process').execFileSync('cp', ['-rl', `${source}/.`, copy], {stdio: 'ignore'});
    const cfg = path.join(copy, 'playwright.cfg');
    const text = fs.readFileSync(cfg, 'utf8');
    fs.rmSync(cfg);
    const js = JSON.stringify;
    fs.writeFileSync(cfg, `${text}
pref("signon.autofillForms", true);
pref("signon.rememberSignons", true);
try {
  const seed = () => {
    const LoginInfo = Components.Constructor("@mozilla.org/login-manager/loginInfo;1", Ci.nsILoginInfo, "init");
    Services.logins.addLoginAsync(new LoginInfo(${js(app.baseURL)}, ${js(app.baseURL)}, null, ${js(username)}, ${js(password)}, "username", "password"))
      .then(() => dump("[seed] login saved\\n"), (e) => dump("[seed] failed " + e + "\\n"));
  };
  const observer = {observe() { Services.obs.removeObserver(observer, "browser-delayed-startup-finished"); seed(); }};
  Services.obs.addObserver(observer, "browser-delayed-startup-finished");
} catch (e) { dump("[seed] config failed " + e + "\\n"); }
`);
    const context = await firefox.launchPersistentContext(profile, {
        ...VIEW, baseURL: app.baseURL, headless: !process.env.HEADED, executablePath: path.join(copy, 'firefox'),
        firefoxUserPrefs: {'signon.autofillForms': true, 'signon.rememberSignons': true, 'browser.dom.window.dump.enabled': true},
    });
    const page = context.pages()[0] || (await context.newPage());
    await page.waitForTimeout(2500);
    const close = async () => {
        await context.close().catch(() => {});
        for (const dir of [profile, copy]) fs.rmSync(dir, {recursive: true, force: true});
    };
    return {context, page, close, version: context.browser()?.version() || null};
}

/** The visible text and password boxes under `root`: name, type, value, hint, and whether the browser filled it. */
async function boxes(page, names) {
    return page.evaluate((names) => [...document.querySelectorAll('input')]
        .filter((i) => ['text', 'password'].includes(i.type) && i.offsetParent && (!names || names.includes(i.name)))
        .map((i) => ({name: i.name, type: i.type, value: i.value, autocomplete: i.getAttribute('autocomplete'), filledByBrowser: i.matches(':autofill')})), names || null);
}

exports.browsers = {chromium: chromiumWithLogin, firefox: firefoxWithLogin};
exports.boxes = boxes;
