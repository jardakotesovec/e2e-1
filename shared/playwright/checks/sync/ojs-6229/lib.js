// Helpers for the Native XML Plugin page (Tools › Import/Export › "Native XML Plugin") and the
// Sections tab, for zero-abbrev-walk.js. Copied from
// issues/imported-published-submission-off-dashboard-lists/lib.js (made locale-agnostic: tabs and
// buttons found by their targets, so a walk in French finds them too) so this folder stands alone.
// Requiring this file runs nothing.
const fs = require('fs');
const {screen, shot, record, idle} = require('../../../probe');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';

/** Record a screen and a picture; a server error's own text is never kept, only that one showed. */
const INTERNALS = /SQLSTATE|Stack trace|\.php(:| on line )\d+/;
async function snap(page, name) {
    const s = await screen(page);
    if (INTERNALS.test(JSON.stringify(s))) {
        record(name, {url: s.url, title: s.title, withheld: 'server error text; not kept'});
        return {name, serverText: true};
    }
    record(name, s);
    await shot(page, name).catch(() => {});
    return {name, serverText: false};
}

/** Every non-asset response of 400 or more, and the Native XML import/export answers. */
function watch(page) {
    const seen = [];
    const on = (r) => {
        if (/\.(js|css|png|svg|woff2?)(\?|$)/.test(r.url())) return;
        if (r.status() < 400 && !/NativeImportExportPlugin\/(import|export)/.test(r.url())) return;
        seen.push({method: r.request().method(), url: rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').replace(/temporaryFileId=\d+/, 'temporaryFileId=…').slice(0, 160), status: r.status()});
    };
    page.on('response', on);
    return seen;
}

/** Script errors the page raised. */
function scriptErrors(page) {
    const errs = [];
    page.on('pageerror', (e) => errs.push(flat(e.message, 200)));
    return errs;
}

const tabs = (page) => page.locator('#importExportTabs > ul [role="tab"]').evaluateAll((ts) => ts.map((t) => ({text: t.innerText.trim(), selected: t.getAttribute('aria-selected') === 'true'}))).catch(() => []);
const visiblePanel = (page) => page.locator('#importExportTabs [role="tabpanel"]:visible').first();
const panelText = async (page) => flat(await visiblePanel(page).innerText().catch(() => null), 2000);

/** Tools › Import/Export › "Native XML Plugin", in the interface language `locale`. */
async function openNative(app, page, locale = 'en') {
    await page.goto(app.url(`/index.php/${app.contextPath}/${locale}${NATIVE}`));
    await page.locator('#importExportTabs').waitFor({timeout: 20_000});
    await idle(page).catch(() => {});
}

/** Press the page's tab whose panel is `#<target>` ("import-tab", "exportSubmissions-tab"). */
async function openTab(page, target) {
    await page.locator(`#importExportTabs > ul a[href$="#${target}"]`).first().click();
    await idle(page).catch(() => {});
}

/** Press a button and wait for a results tab to be added and filled; returns what it shows. */
async function pressForResults(page, button) {
    const before = (await tabs(page)).length;
    await button.click();
    let added = false;
    for (let i = 0; i < 60; i++) {
        await sleep(500);
        if ((await tabs(page)).length > before) {
            added = true;
            const t = await panelText(page);
            if (t && t.length > 20) break;
        }
        if (i === 20 && !added) break;
    }
    await idle(page).catch(() => {});
    await sleep(800);
    return {tabs: (await tabs(page)).map((t) => `${t.text}${t.selected ? '*' : ''}`), panel: await panelText(page)};
}

/**
 * The export tab: tick the submission by title (searching the list when it is not on the first
 * page), press the tab's export button, then the results' download button; returns what the
 * results tab shows, the file's name and text, and every `section_ref` of the file.
 */
async function exportOne(app, page, title, name) {
    await openTab(page, 'exportSubmissions-tab');
    const tab = page.locator('#exportSubmissions-tab');
    await tab.locator('.listPanel__item, .listPanel__empty').first().waitFor({timeout: 20_000}).catch(() => {});
    await idle(page).catch(() => {});
    let item = tab.locator('.listPanel__item').filter({hasText: title});
    if (!(await item.count())) {
        await tab.locator('input[type=search]').first().fill(title.slice(0, 40));
        await sleep(1500); await idle(page).catch(() => {});
        item = tab.locator('.listPanel__item').filter({hasText: title});
    }
    await item.first().locator('input[type=checkbox]').check();
    const res = await pressForResults(page, tab.locator('button').filter({hasText: /export/i}).last());
    await snap(page, `${name}-results`);
    const dl = page.waitForEvent('download', {timeout: 30_000});
    await visiblePanel(page).locator('form[id^="exportIssuesXmlFormDownload"] button').first().click();
    const d = await dl;
    const xml = fs.readFileSync(await d.path(), 'utf8');
    return {res, file: d.suggestedFilename(), xml, sectionRefs: [...xml.matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1])};
}

/** The "Import" tab: upload `file`, press "Import"; returns the upload's answer and what the results tab shows. */
async function importFile(page, file, name) {
    await openTab(page, 'import-tab');
    const up = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000});
    await page.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
    const u = await up;
    await idle(page).catch(() => {});
    await sleep(500);
    const res = await pressForResults(page, page.locator('#importXmlForm button[type=submit]').first());
    await snap(page, `${name}-results`);
    return {upload: u.status(), ...res};
}

module.exports = {sleep, flat, rel, snap, watch, scriptErrors, tabs, panelText, openNative, openTab, pressForResults, exportOne, importFile};
