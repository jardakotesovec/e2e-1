// Helpers of walk.js (pkp/pkp-lib#14089 issue walk). setApiKeySecret, createApiKey and curl are copies of
// shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/lib.js, so this folder stands alone.
// Requiring this file runs nothing.
const path = require('path');
const fs = require('fs');
const {execFileSync} = require('child_process');
const {sql, idle, launch} = require('../../../probe');

const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** Set `api_key_secret` in the dataset fleet's config (empty in the dataset); every reset rewrites it. */
function setApiKeySecret(app, secret = 'lr1222d-api-key-secret-for-testing') {
    const file = path.resolve(__dirname, '../../../../..', app.configFile);
    const after = fs.readFileSync(file, 'utf8').replace(/^api_key_secret\s*=.*$/m, `api_key_secret = "${secret}"`);
    fs.writeFileSync(file, after);
    return (after.match(/^api_key_secret\s*=.*$/m) || [])[0];
}

/** Profile > "API Key" > "Create API Key" (when none exists yet), and the key the box shows. */
async function createApiKey(page, app) {
    const {ProfilePage} = require('../../../pages/ProfilePage.js');
    const prof = new ProfilePage(page, app.contextPath);
    await prof.goto('apiKey');
    if (!(await prof.apiKeyBox().inputValue().catch(() => '')).includes('.')) await prof.createApiKey();
    return prof.apiKeyBox().inputValue();
}

/** One REST API call with curl, as a developer sends it: the Bearer key, a JSON body. */
function curl(method, url, token, data) {
    const args = ['-s', '-o', '-', '-w', '\n%{http_code}', '-X', method, '-H', `Authorization: Bearer ${token}`, '-H', 'Accept: application/json'];
    if (data !== undefined) args.push('-H', 'Content-Type: application/json', '--data-binary', JSON.stringify(data));
    args.push(url);
    const out = execFileSync('curl', args, {encoding: 'utf8', timeout: 60_000});
    const i = out.lastIndexOf('\n');
    const text = out.slice(0, i);
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {}
    if (json && typeof json === 'object' && json.trace) json = {...json, trace: `(${json.trace.length} frames)`};
    return {status: Number(out.slice(i + 1)), json, text: json ? null : text.slice(0, 600)};
}

/** The stored colour of the Default theme, for the journal (or the site): the value, "(null)" or "(no row)". */
function storedColour(app, contextId) {
    const where = contextId == null ? 'context_id is null' : `context_id = ${contextId}`;
    const v = sql(app, `select coalesce(setting_value, '(null)') from plugin_settings where plugin_name = 'defaultthemeplugin' and setting_name = 'baseColour' and ${where}`);
    return v === '' || v == null ? '(no row)' : String(v).trim();
}

/** Settings > Website > "Appearance" > "Theme", opened afresh; the form. */
async function openTheme(page, app) {
    const {WebsiteSettings} = require('../../../pages/AppearancePages.js');
    const site = new WebsiteSettings(page, app.contextPath);
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/management/settings/website`));
    return site.open('theme');
}

/** Press "Save" on the Theme tab: the request's colour, the answer, the status line and the reason under "Colour". */
async function pressSave(page, form) {
    const answered = page.waitForResponse((r) => /\/contexts\/\d+\/theme/.test(r.url()) && r.request().method() !== 'GET', {timeout: 60_000});
    await form.saveButton.click();
    const r = await answered;
    await idle(page);
    let sent = null;
    try {
        sent = JSON.parse(r.request().postData() || '{}').baseColour;
    } catch {
        sent = flat(r.request().postData(), 200);
    }
    return {
        sent,
        status: r.status(),
        answer: await r.json().then((j) => (r.status() < 300 ? {baseColour: j.baseColour, themePluginPath: j.themePluginPath} : j)).catch(() => null),
        statusLine: flat(await form.form.locator('.pkpFormPage__status').first().innerText().catch(() => null)),
        errorUnderColour: await form.colourField.locator('.pkpFieldError').allInnerTexts().then((t) => t.map((x) => flat(x))),
        errorSummary: flat(await form.form.locator('.pkpFormErrors').first().innerText({timeout: 1000}).catch(() => null)),
    };
}

/** A colour typed in the "Colour" box and saved. */
async function saveColour(page, app, code) {
    const form = await openTheme(page, app);
    await form.typeColour(code);
    return pressSave(page, form);
}

/** The "Theme" tab opened afresh: what the colour box shows, which theme is chosen. */
async function readTheme(page, app) {
    const form = await openTheme(page, app);
    return {
        theme: await form.themeSelect.inputValue(),
        colourBox: (await form.colourField.count()) ? await form.colourBox.inputValue() : null,
    };
}

/** The public home page in a browser of its own, signed out: the header's colours. */
async function visitor(app) {
    const {PublicLook} = require('../../../pages/AppearancePages.js');
    const {page, close} = await launch(app);
    try {
        const look = new PublicLook(page, app.contextPath);
        await page.goto(app.url(`/index.php/${app.contextPath}`));
        await idle(page);
        const l = await look.headerLook();
        return {background: l.background ?? l.backgroundColor ?? l.colour, name: l.nameColour, menu: l.menuColour};
    } finally {
        await close();
    }
}

module.exports = {flat, setApiKeySecret, createApiKey, curl, storedColour, openTheme, pressSave, saveColour, readTheme, visitor};
