// Helpers of walk.js here (issue report docs/issues/U45-A32-custom-doi-pattern-saves-any-character.md).
// Requiring this file runs nothing. Page objects are required inside the functions (probe kit: a suite
// page object is required inside forEachApp's callback).
const path = require('path');
const {idle, sql} = require('../../../probe');

const T = 30_000;
const PREFIX = '10.1234';
const flat = (s, n = 6000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A "Custom DOI Suffix Pattern" box by its label (read in the Setup form: the group has no name on 3.5). */
const box = (settings, label) => settings.setup.getByRole('textbox', {name: label, exact: true});

/**
 * Settings › Distribution › "DOIs" › "Setup": the prefix, `kinds` ({label: ticked}), the "DOI Format" and the
 * pattern boxes ({label: pattern}); "Save". Never throws on a refusal: returns the save's status, whether
 * "Saved" showed, the message under each pattern box, and the boxes as a fresh load of the page shows them.
 */
async function saveSetup(page, app, {format, kinds = {}, patterns = {}}, onSaved = async () => {}) {
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const settings = new DoiSettings(page, app.contextPath);
    await settings.goto('Setup');
    if ((await settings.prefixBox().inputValue()) !== PREFIX) await settings.prefixBox().fill(PREFIX);
    for (const [label, want] of Object.entries(kinds)) await settings.kindBox(label).setChecked(want);
    await settings.formatRadio(format).check();
    for (const [label, pattern] of Object.entries(patterns)) await box(settings, label).fill(pattern);
    const r = await settings.pressSave(settings.setup);
    // "Saved" shows for a few seconds only: look for it before waiting for anything else
    const saved = r.status() === 200 && (await settings.savedStatus(settings.setup).first().waitFor({state: 'visible', timeout: 10_000}).then(() => true, () => false));
    await onSaved();
    await idle(page);
    const out = {status: r.status(), saved, under: {}};
    if (r.status() !== 200) out.answer = flat(await r.text().catch(() => ''), 500);
    for (const label of Object.keys(patterns)) out.under[label] = flat((await settings.fieldError(box(settings, label)).allInnerTexts()).join(' | ')) || null;
    await settings.goto('Setup');
    out.reloaded = {format: await settings.formatRadio(format).isChecked(), boxes: {}};
    for (const label of Object.keys(patterns)) {
        out.reloaded.boxes[label] = (await box(settings, label).isVisible().catch(() => false)) ? await box(settings, label).inputValue() : null;
    }
    return out;
}

const notices = (page) => page.evaluate(() => [.../** @type {any} */ (window).__doiNotices || []]);

/** Expand a row of the open DOIs page and read its DOI table: [{type, doi, badge}]. */
async function readRow(dois, id) {
    const row = dois.row(id);
    await dois.expand(row, id);
    const out = [];
    for (const type of await dois.doiTypes(row)) {
        out.push({type, doi: await dois.doiBox(row, type).inputValue(), badge: flat(await dois.doiBadge(row, type).innerText({timeout: 1000}).catch(() => ''))});
    }
    await dois.collapse(row, id);
    return out;
}

/** "DOIs": tick the work, "Bulk Actions" › "Assign DOIs", confirm; the answer, any failure window, the notices, the row. */
async function assign(page, app, id, onDone = async () => {}) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    const r = await dois.runBulk('Assign DOIs', [id]);
    const out = {status: r.status(), body: flat(await r.text().catch(() => ''), 500), failedWindow: null};
    await sleep(500);
    if (await dois.failedDialog().isVisible().catch(() => false)) {
        out.failedWindow = flat(await dois.failedDialog().innerText());
        await dois.closeFailedDialog();
    }
    out.notices = await notices(page);
    out.row = await readRow(dois, id);
    await onDone();
    return out;
}

/** "DOIs" › "Issues": "Assign DOIs" on an issue (OJS); the answer and any failure window. */
async function assignIssue(page, app, id) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    await dois.openTab('Issues');
    const r = await dois.runBulk('Assign DOIs', [id], {type: 'issue', list: 'issues'});
    await sleep(500);
    const open = await dois.failedDialog().isVisible().catch(() => false);
    return {status: r.status(), failedWindow: open ? flat(await dois.failedDialog().innerText()) : null, notices: await notices(page)};
}

/** "DOIs": expand the work, "Edit", type `doi` in its first box (the work's own), "Save"; what the screen says; then the row on a fresh load. */
async function typeDoi(page, app, id, doi, onDone = async () => {}) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    const row = dois.row(id);
    await dois.expand(row, id);
    const type = (await dois.doiTypes(row))[0];
    await dois.startEditing(row);
    await dois.doiBox(row, type).fill(doi);
    const answered = page.waitForResponse((r) => /\/api\/v1\/dois(\/\d+)?(\?|$)/.test(r.url()) && r.request().method() !== 'GET', {timeout: T});
    await dois.editButton(row).click();
    const r = await answered;
    await sleep(1000);
    const out = {type, typed: doi, status: r.status(), answer: r.status() === 200 ? null : flat(await r.text().catch(() => ''), 300), notices: await notices(page)};
    await onDone();
    await dois.goto();
    out.after = await readRow(dois, id);
    return out;
}

/** Publication › "Publication Settings" (3.5: "Issue"): "Don't Assign To An Issue" (main), "Pages" set to `pages`, "Save" (OJS). */
async function setPages(page, app, id, pages) {
    const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
    const pub = new PublicationScreen(page, app.contextPath);
    await page.goto('about:blank');
    await pub.gotoWorkflow(id);
    await idle(page);
    await pub.openEntry(app.line === 'stable-3_5_0' ? 'Issue' : 'Publication Settings');
    const input = page.locator('input[name="pages"]').first();
    await input.waitFor({state: 'visible', timeout: T});
    await sleep(1500);
    const form = page.locator('form').filter({has: input}).last();
    const before = await input.inputValue();
    // main opens the form with "Assign To Current/Back Issue" chosen and no issue, which "Save" refuses
    const noIssue = form.getByRole('radio', {name: "Don't Assign To An Issue", exact: true});
    if (await noIssue.count()) await noIssue.check();
    await input.fill(pages);
    const answered = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answered;
    await idle(page);
    return {before, status: r.status(), typed: pages};
}

/** The work's public page: its DOI links, text and address as the DOM holds them. */
async function readerDois(page, url) {
    await page.goto(url);
    await idle(page);
    return {
        url: page.url(),
        links: await page.locator('a[href*="doi.org"]').evaluateAll((as) => as.map((a) => `${(a.textContent || '').replace(/\s+/g, ' ').trim()} -> ${a.getAttribute('href')}`)),
        citationDoi: await page.locator('meta[name="citation_doi"]').evaluateAll((ms) => ms.map((m) => m.getAttribute('content'))),
    };
}

/** Settings › Website › "Plugins": "Crossref Manager Plugin" ticked; "DOIs" › "Registration": Crossref and the depositor; "Save". */
async function chooseCrossref(page, app) {
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const settings = new DoiSettings(page, app.contextPath);
    await settings.gotoPlugins('crossrefplugin');
    if (!(await settings.pluginBox('crossrefplugin').isChecked())) await settings.setPluginEnabled('crossrefplugin', true);
    await settings.goto('Registration');
    await settings.chooseAgency('Crossref');
    await settings.field('depositorName').fill('Public Knowledge Project');
    await settings.field('depositorEmail').fill('dbarnes@mailinator.com');
    return (await settings.save(settings.registration)).status();
}

/** "DOIs": "Export DOIs" on the work; the downloaded file's `<doi>` elements. */
async function exportedDois(page, app, id) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    const {response, files} = await dois.exportFiles([id]);
    return {status: response.status(), files: files.map((f) => ({name: f.name, dois: [...f.text.matchAll(/<doi>([^<]*)<\/doi>/g)].map((m) => m[1])}))};
}

/** The stored patterns and DOI format of the context. */
function storedPatterns(app) {
    const t = app.contextTables;
    return sql(app, `select setting_name, setting_value from ${t.settings} where setting_name like 'doi%Pattern' or setting_name = 'doiSuffixType' order by 1`).split('\n');
}

module.exports = {PREFIX, flat, sleep, saveSetup, assign, assignIssue, typeDoi, setPages, readerDois, chooseCrossref, exportedDois, storedPatterns};
