// Helpers of the pkp-lib#13144 checks here (ojs.js, ops-native.js, ops-oai.js, issue-import.js), moved from the walk of the closed
// pkp-e2e#1223 report (oai-listsets-500-section-without-abbreviation/lib.js) on 2026-12-16.
// Requiring this file runs nothing. Every helper drives a screen a person uses, or opens an OAI
// address in the browser as a person (or a harvester) does. Copied, not required, from
// oai-deleted-section-set-lists-nothing/lib.js (sections) and
// unknown-section-import-broken-submission/lib.js (the Native XML Plugin page).
const {idle, screen, shot, record} = require('../../../probe');
const {readOai} = require('../../../pages/OaiPages.js');
const {SectionsTab} = require('../../../pages/SectionsPages.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';

/** Script errors the page raised, caught or not. */
function scriptErrors(page) {
    const errs = [];
    page.on('pageerror', (e) => errs.push(flat(e.message, 200)));
    page.on('console', (m) => { if (m.type() === 'error' && /^\w*Error\b/.test(m.text())) errs.push(flat(m.text(), 200)); });
    return errs;
}

/** Every non-asset response of 400 or more. */
function watch(page) {
    const seen = [];
    page.on('response', (r) => {
        if (/\.(js|css|png|svg|woff2?)(\?|$)/.test(r.url())) return;
        if (r.status() >= 400) seen.push({method: r.request().method(), url: r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 160), status: r.status()});
    });
    return seen;
}

/**
 * One OAI address: opened in the browser (its status and what the page shows), and read as a
 * harvester without a session (the sets and record headers it lists). `log` is the fleet's server
 * log; the lines it wrote for this request that name the TypeError are kept.
 */
async function ask(page, app, log, name, ctx, params) {
    const address = `/index.php/${ctx}/oai?${params}`;
    const from = log.mark();
    const r = await page.goto(app.url(address), {waitUntil: 'load'}).catch(() => null);
    const out = {step: name, address, pageStatus: r ? r.status() : null};
    const s = await screen(page).catch(() => null);
    out.shown = s ? flat(s.text.main || (await page.locator('body').innerText().catch(() => '')), 300) : null;
    await shot(page, name).catch(() => {});
    const a = await readOai(app.baseURL, ctx, params);
    out.status = a.status;
    out.error = a.error ? `${a.error.code}: ${a.error.message}` : null;
    out.sets = (a.sets || []).map((x) => `${x.spec} = ${x.name}`);
    out.headers = (a.headers || []).map((h) => `${h.deleted ? 'DELETED ' : ''}${h.identifier} [${h.setSpecs.join(', ')}]`);
    out.log = log.since(from).filter((l) => /TypeError|getLocalizedAbbrev|\[5\d\d\]/.test(l)).map((l) => flat(l, 400)).slice(0, 6);
    console.log(`[fact] ${app.name} ${name.padEnd(28)} page ${out.pageStatus} read ${out.status}` +
        `${out.sets.length ? ` sets: ${out.sets.join(' | ')}` : ''}${out.headers.length ? ` records ${out.headers.length}` : ''}` +
        `${out.log.length ? ` log: ${out.log[0].slice(0, 200)}` : ''}`);
    return out;
}

/** Settings › Journal (Server) › "Sections", open. */
async function sectionsTab(page) {
    const tab = new SectionsTab(page, 'publicknowledge', {locale: 'en'});
    await tab.goto();
    return tab;
}

/** "Sections" › "Create Section": title, abbreviation (and on OPS the path), "Save". */
async function createSection(page, app, {title, abbrev, path}) {
    const tab = await sectionsTab(page);
    const win = await tab.openAdd();
    await win.type('title[en]', title);
    await win.type('abbrev[en]', abbrev);
    if (app.name === 'ops') await win.type('path', path);
    const r = await win.saveAndClose();
    return {status: r.status(), rows: (await tab.titleCells().allInnerTexts()).map((t) => flat(t))};
}

/** "Sections" › a row's "Edit": the "Abbreviation" box read, and when `abbrev` is given typed and saved. */
async function abbreviation(page, title, abbrev) {
    const tab = await sectionsTab(page);
    const win = await tab.openEdit(title);
    const out = {title, before: await win.box('abbrev[en]').inputValue()};
    if (abbrev === undefined) {
        record(`edit-${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, await screen(page));
        await page.keyboard.press('Escape');
        await sleep(500);
        return out;
    }
    await win.type('abbrev[en]', abbrev);
    const r = await win.saveAndClose();
    return {...out, typed: abbrev, status: r.status()};
}

const tabs = (page) => page.locator('#importExportTabs > ul [role="tab"]').evaluateAll((ts) => ts.map((t) => t.innerText.trim())).catch(() => []);
const panelText = async (page) => flat(await page.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 1500);

/** Tools › "Native XML Plugin" › "Import": the file uploaded, "Import"; returns the results tab's text. */
async function importIssue(app, page, file) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en${NATIVE}`));
    await page.locator('#importExportTabs').waitFor({timeout: 20_000});
    await idle(page).catch(() => {});
    await page.getByRole('tab', {name: 'Import', exact: true}).first().click();
    await idle(page).catch(() => {});
    const up = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000});
    await page.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
    const u = await up;
    await idle(page).catch(() => {});
    await sleep(500);
    const before = (await tabs(page)).length;
    const imported = page.waitForResponse((r) => /NativeImportExportPlugin\/import/.test(r.url()), {timeout: 60_000}).catch(() => null);
    await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
    const ir = await imported;
    for (let i = 0; i < 40; i++) {
        await sleep(500);
        if ((await tabs(page)).length > before && /completed|failed|error|warning/i.test((await panelText(page)) || '')) break;
    }
    await idle(page).catch(() => {});
    const s = await screen(page);
    record('import-results', s);
    await shot(page, 'import-results').catch(() => {});
    return {upload: u.status(), importStatus: ir ? ir.status() : null, tabs: await tabs(page), panel: await panelText(page)};
}


// The records path: copied from oai-deleted-section-set-lists-nothing/lib.js (setSection, publish)
// and oai-own-address-loses-deleted-records/lib.js (unpublish).
const T = 30_000;
const controls = (page) => page.locator('[data-cy="workflow-controls-right"]');
const WORDS = {
    ojs: {unpublish: 'Unpublish', key: 'issue', page: {main: 'Publication Settings', old: 'Issue'}, publish: /^(Schedule For Publication|Publish)$/},
    ops: {unpublish: 'Unpost', key: 'preprintEntry', page: {main: 'Preprint entry', old: 'Preprint entry'}, publish: /^Post$/},
};
async function setSection(page, app, sid, title) {
    const w = WORDS[app.name];
    const old = !!app.line && app.line !== 'main';
    const base = `/index.php/publicknowledge/en/dashboard/editorial?workflowSubmissionId=${sid}`;
    await page.goto(app.url(old ? `${base}&workflowMenuKey=publication_${w.key}` : base));
    await idle(page).catch(() => {});
    if (!old) {
        const nav = page.locator('[role="dialog"] nav');
        const entry = nav.locator('a, button').filter({hasText: new RegExp(`^\\s*${w.page.main}\\s*$`)}).last();
        await entry.waitFor({state: 'attached', timeout: T});
        await sleep(1000);
        if (!(await entry.isVisible())) await nav.locator('a, button').filter({hasText: /\d+\.\d+\s*$/}).last().click();
        await entry.click();
        await idle(page).catch(() => {});
    }
    const sel = page.locator('select[name="sectionId"]').first();
    await sel.waitFor({state: 'visible', timeout: T});
    await sleep(800);
    const before = flat(await sel.locator('option:checked').innerText().catch(() => null));
    const options = (await sel.locator('option').allInnerTexts()).map((t) => flat(t));
    await sel.selectOption({label: options.find((o) => o === title) || title});
    const form = page.locator('form').filter({has: sel}).last();
    const saved = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    await idle(page).catch(() => {});
    await sleep(800);
    return {page: old ? w.page.old : w.page.main, before, options, chosen: title, status: r ? r.status() : null};
}
async function publish(page, app) {
    const word = WORDS[app.name].publish;
    const published = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 90_000});
    let done = false;
    published.then(() => { done = true; }).catch(() => { done = true; });
    const header = controls(page).getByRole('button', {name: word}).first();
    await header.waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.innerText()), windows: []};
    await header.click();
    for (let i = 0; i < 5 && !done; i++) {
        const btn = page.getByRole('dialog').last().getByRole('button', {name: /^(Confirm|Publish|Schedule For Publication|Post)$/}).last();
        const shown = await btn.waitFor({state: 'visible', timeout: 15_000}).then(() => true).catch(() => false);
        if (done) break;
        if (!shown) continue;
        await sleep(600);
        out.windows.push(flat(await page.getByRole('dialog').last().innerText().catch(() => null), 200));
        await btn.click();
        await sleep(1200);
    }
    const r = await published;
    const body = await r.json().catch(() => ({}));
    out.status = r.status();
    out.publicationStatus = body.status;
    await idle(page).catch(() => {});
    await sleep(1000);
    return out;
}

/** The workflow's "Unpublish" ("Unpost"), confirmed. */
async function unpublish(page, app, ctx, sid) {
    const word = WORDS[app.name].unpublish;
    await page.goto(app.url(`/index.php/${ctx}/en/dashboard/editorial?workflowSubmissionId=${sid}`));
    await idle(page).catch(() => {});
    const button = page.getByRole('dialog').getByRole('button', {name: word, exact: true}).first();
    await button.waitFor({timeout: T});
    await sleep(1000);
    await button.click();
    const win = page.getByRole('dialog').filter({hasText: /Are you sure/}).last();
    await win.waitFor({timeout: T});
    const question = flat(await win.innerText(), 300);
    const w = page.waitForResponse((x) => /\/unpublish/.test(x.url()) && x.request().method() !== 'GET', {timeout: T}).catch(() => null);
    await win.getByRole('button', {name: word, exact: true}).click();
    const r = await w;
    await idle(page).catch(() => {});
    await sleep(1000);
    return {status: r ? r.status() : null, question};
}

module.exports = {sleep, flat, scriptErrors, watch, ask, sectionsTab, createSection, abbreviation, importIssue, unpublish, setSection, publish};
