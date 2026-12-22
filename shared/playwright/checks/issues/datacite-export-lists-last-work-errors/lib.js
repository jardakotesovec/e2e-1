// Helpers of walk.js (issue report docs/issues/pkp-lib-14039-datacite-export-lists-last-work-errors.md, from
// pkp/pkp-lib#14039). Requiring this file runs nothing. Copied from ../doi-deposit-sends-invalid-xml/lib.js, and
// clearDeadProxy from ../doi-export-invalid-xml-no-message/lib.js, so this folder stays self-contained.
const fs = require('fs');
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** The test install's dead `[proxy]` emptied, as a team install has it, so the server reaches schema.datacite.org. */
function clearDeadProxy(app) {
    const before = fs.readFileSync(app.configFile, 'utf8');
    fs.writeFileSync(app.configFile, before.replace(/^(https?_proxy) = .*$/gm, '$1 = ""'));
}

/** "DataCite Manager Plugin" ticked; "Setup": the prefix; "Registration": DataCite, made-up credentials. */
async function setupDatacite(page, app) {
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const settings = new DoiSettings(page, app.contextPath);
    const out = {};
    await settings.gotoPlugins('dataciteplugin');
    if (!(await settings.pluginBox('dataciteplugin').isChecked())) await settings.setPluginEnabled('dataciteplugin', true);
    await settings.goto('Setup');
    await settings.prefixBox().fill('10.1234');
    out.setupSave = (await settings.save(settings.setup)).status();
    await settings.goto('Registration');
    await settings.chooseAgency('DataCite');
    await settings.field('username').waitFor({timeout: T});
    await settings.field('username').fill('lr1222a.user');
    await settings.field('password').fill('lr1222a-pass');
    out.registrationSave = (await settings.save(settings.registration)).status();
    return out;
}

/** The workflow frame, with the publication group's label per app ("Preprint" on a server). */
function workflowFrame(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
}

/** "Unpublish" ("Unpost") on the open workflow and its confirmation. */
async function unpostShown(page) {
    const header = page.locator('[data-cy="workflow-controls-right"]').getByRole('button', {name: /^(Unpost|Unpublish)$/});
    await header.first().waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.first().innerText())};
    const done = page.waitForResponse((r) => /\/unpublish$/.test(new URL(r.url()).pathname), {timeout: T}).catch(() => null);
    await header.first().click();
    const dlg = page.getByRole('dialog').last();
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().waitFor({state: 'visible', timeout: T});
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().click();
    const r = await done;
    out.status = r ? r.status() : null;
    await idle(page);
    await sleep(800);
    return out;
}

/** A workflow menu entry of the newest version (main has version nodes, 3.5 none), pressed. */
async function openPage(wf, page, sub, label) {
    await wf.gotoEditorial(sub);
    await idle(page);
    await wf.expandLatestVersionNode().catch(() => {});
    const links = wf.menuLink(label);
    const n = await links.count();
    for (let i = n - 1; i >= 0; i--) {
        if (await links.nth(i).isVisible().catch(() => false)) {
            await links.nth(i).click();
            await idle(page);
            await sleep(500);
            return true;
        }
    }
    return false;
}

/** Publication › "Permissions & Disclosure": "License URL" typed, "Save". */
async function setLicenseUrl(page, app, sub, url) {
    const wf = workflowFrame(page, app);
    const out = {opened: await openPage(wf, page, sub, 'Permissions & Disclosure')};
    const box = page.locator('[role="dialog"]:visible').first().getByLabel('License URL', {exact: true});
    await box.waitFor({timeout: T});
    out.before = await box.inputValue();
    await box.fill(url);
    const answer = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await page.locator('[role="dialog"]:visible').first().getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answer;
    const j = await r.json().catch(() => null);
    Object.assign(out, {save: r.status(), stored: j && (j.licenseUrl || flat(JSON.stringify(j), 300))});
    await idle(page);
    return out;
}

/** The header's "Publish" / "Post", then whatever confirms it, until the publish call answers. */
async function publishShownVersion(page) {
    const published = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 60_000});
    let done = false;
    published.then(() => { done = true; }).catch(() => { done = true; });
    const header = page.locator('[data-cy="workflow-controls-right"]').getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/});
    await header.first().waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.first().innerText()), windows: []};
    await header.first().click();
    for (let i = 0; i < 4 && !done; i++) {
        const btn = page.getByRole('dialog').last().getByRole('button', {name: /^(Confirm|Publish|Post)$/}).last();
        const shown = await btn.waitFor({state: 'visible', timeout: 15_000}).then(() => true).catch(() => false);
        if (done) break;
        if (!shown) continue;
        await sleep(600);
        out.windows.push(flat(await page.getByRole('dialog').last().innerText().catch(() => null), 160));
        await btn.click();
        await sleep(1200);
    }
    const r = await published.catch(() => null);
    out.publish = r ? r.status() : null;
    await idle(page);
    await sleep(1000);
    return out;
}

/** DOIs page, the works ticked, "Assign DOIs" confirmed. */
async function assignDois(page, app, ids) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    for (const i of ids) await dois.row(i).waitFor({timeout: T});
    const r = await dois.runBulk('Assign DOIs', ids);
    await sleep(600);
    return {status: r.status()};
}

/** DOIs page, the works ticked, "Export DOIs" confirmed: the answer, the windows open after it, the files downloaded. */
async function exportDois(page, app, ids) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    for (const i of ids) await dois.row(i).waitFor({timeout: T});
    await dois.tick(ids);
    const dialog = await dois.chooseBulkAction('Export DOIs');
    const downloads = [];
    const onDownload = (d) => downloads.push(d.suggestedFilename());
    page.on('download', onDownload);
    const answered = page.waitForResponse((r) => /\/api\/v1\/dois\/submissions\/export/.test(r.url()) && r.request().method() !== 'GET', {timeout: 120_000});
    await dialog.getByRole('button', {name: 'Export DOIs', exact: true}).click();
    const r = await answered;
    const out = {status: r.status(), body: flat(await r.text().catch(() => ''), 1500)};
    await sleep(3000);
    page.off('download', onDownload);
    out.windows = await page.getByRole('dialog').allInnerTexts();
    out.lines = await page.getByRole('dialog').locator('li').allInnerTexts();
    out.downloads = downloads;
    return out;
}

module.exports = {sleep, flat, clearDeadProxy, setupDatacite, workflowFrame, unpostShown, openPage, setLicenseUrl, publishShownVersion, assignDois, exportDois};
