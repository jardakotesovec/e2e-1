// Helpers of walk.js (pkp-e2e#1259's walk, kept with pkp/pkp-lib#14052's review). Requiring this file runs
// nothing. workflowFrame, setupCrossref, unpostShown, publishShownVersion, assignDois,
// exportDois, abstractsOf and titlesOf are copied from ../../issues/crossref-abstract-paragraphs-merged/lib.js
// (itself from earlier Crossref walks), so this folder stays self-contained; formatTitleAndAbstract is new.
const fs = require('fs');
const path = require('path');
const {idle, serverLog} = require('../../../probe');

const T = 30_000;
const REPO = path.resolve(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u == null ? u : String(u).replace(/^https?:\/\/[^/]+/, ''));
const ABSTRACT = 'titleAbstract-abstract-control-en';
const TITLE = 'titleAbstract-title-control-en';

/** The workflow frame, with the publication group's label per app ("Preprint" on a server). */
function workflowFrame(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
}

/**
 * Steps 2-4: Settings › Website › "Plugins": "Crossref Manager Plugin" ticked; DOIs › "Setup":
 * prefix (and the kinds in `kinds`, by label, when offered); "Save"; "Registration": Crossref and
 * the depositor; "Save". Returns what each screen showed and answered.
 */
async function setupCrossref(page, app, {prefix = '10.1234', kinds = []} = {}) {
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const settings = new DoiSettings(page, app.contextPath);
    const out = {};
    await settings.gotoPlugins('crossrefplugin');
    out.pluginRow = flat(await settings.pluginRow('crossrefplugin').innerText().catch(() => null), 200);
    out.pluginWasOn = await settings.pluginBox('crossrefplugin').isChecked();
    if (!out.pluginWasOn) await settings.setPluginEnabled('crossrefplugin', true);
    await settings.goto('Setup');
    await settings.prefixBox().fill(prefix);
    out.kindsOffered = await settings.kinds().catch(() => null);
    out.kindsTicked = [];
    for (const k of kinds) {
        const box = settings.kindsGroup().getByRole('checkbox', {name: k});
        if (await box.count()) {
            await box.first().check();
            out.kindsTicked.push(String(k));
        }
    }
    const r = await settings.save(settings.setup);
    out.setupSave = r.status();
    await settings.goto('Registration');
    await settings.chooseAgency('Crossref');
    await settings.field('depositorName').fill('Public Knowledge Project');
    await settings.field('depositorEmail').fill('dbarnes@mailinator.com');
    const r2 = await settings.save(settings.registration);
    out.registrationSave = r2.status();
    return out;
}

/**
 * Step 5 (OPS): "Unpost" on the open workflow and its confirmation; returns the answer and the
 * header after it. Also takes "Unpublish".
 */
async function unpostShown(page) {
    const header = page.locator('[data-cy="workflow-controls-right"]').getByRole('button', {name: /^(Unpost|Unpublish)$/});
    await header.first().waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.first().innerText())};
    const done = page.waitForResponse((r) => /\/unpublish$/.test(new URL(r.url()).pathname), {timeout: T}).catch(() => null);
    await header.first().click();
    const dlg = page.getByRole('dialog').last();
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().waitFor({state: 'visible', timeout: T});
    out.window = flat(await dlg.innerText().catch(() => null), 300);
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().click();
    const r = await done;
    out.status = r ? r.status() : null;
    await idle(page);
    await sleep(800);
    out.head = flat(await page.locator('[data-cy="workflow-controls-right"]').innerText().catch(() => ''), 200);
    return out;
}

/**
 * Steps 6-10: open the submission's workflow on Publication › "Title & Abstract" (the version the
 * workflow opens on). OJS (`clearPrefix`): "Prefix" emptied. "Title": click in it, select all (Ctrl+A), the "Formatting" button, "Italic".
 * "Abstract": click in it, select all, Delete; the toolbar's "Italic", type "a"; "Bold", type "b";
 * "Italic" again, type "c". "Save".
 * Returns each box's HTML before and after, the save's status, the "Saved" note and the title and
 * abstract the save stored (the answer's `title.en`, `abstract.en`).
 */
async function formatTitleAndAbstract(page, app, submissionId, {clearPrefix = false} = {}) {
    const frame = workflowFrame(page, app);
    await frame.gotoEditorial(submissionId);
    await idle(page);
    const entry = app.line === 'stable-3_5_0'
        ? frame.menuLink('Title & Abstract').last()
        : await frame.revealPublicationEntry('Title & Abstract');
    await entry.click();
    await idle(page);
    for (const id of [TITLE, ABSTRACT]) {
        await page.waitForFunction((x) => !!window.tinymce?.get(x)?.initialized, id, {timeout: T});
    }
    const read = (id) => page.evaluate((x) => window.tinymce.get(x).getContent(), id);
    const bodyOf = async (id) => {
        const inline = await page.evaluate((x) => !!window.tinymce.get(x).inline, id);
        return inline ? page.locator(`#${id}`) : page.frameLocator(`#${id}_ifr`).locator('body');
    };
    const fieldOf = (id) => page.locator('.pkpFormField').filter({has: page.locator(`[id="${id}"]`)}).first();
    const out = {title: {before: await read(TITLE)}, abstract: {before: flat(await read(ABSTRACT), 300)}};

    // OJS: "Prefix" emptied (click, select all, Delete), so that the title is the whole heading.
    if (clearPrefix) {
        const prefix = page.locator('[id="titleAbstract-prefix-control-en"]');
        out.prefix = {before: await prefix.inputValue()};
        await prefix.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Delete');
        await sleep(300);
        out.prefix.after = await prefix.inputValue();
    }
    // Title: select all, then "Formatting" › "Italic" (the one-line box nests its buttons in that popup).
    const titleBox = await bodyOf(TITLE);
    await titleBox.click();
    await sleep(400);
    await page.keyboard.press('Control+A');
    await sleep(300);
    const group = fieldOf(TITLE).locator('.tox-tbtn[aria-owns], .tox-tbtn[aria-label="Formatting"]').first();
    await group.waitFor({state: 'visible', timeout: T});
    out.title.groupButton = await group.getAttribute('aria-label');
    await group.click();
    await sleep(500);
    const owns = await group.getAttribute('aria-owns');
    const pop = owns ? page.locator(`[id="${owns}"]`) : page.locator('.tox-toolbar__overflow, .tox-pop').last();
    await pop.getByRole('button', {name: 'Italic', exact: true}).click();
    await sleep(800);
    out.title.after = await read(TITLE);

    // Abstract: typed with the toolbar's "Italic" and "Bold" buttons. A try whose box does not read
    // "abc" is cleared and typed again (three at most).
    const absBox = await bodyOf(ABSTRACT);
    const tools = fieldOf(ABSTRACT);
    const press = async (name) => {
        await tools.getByRole('button', {name, exact: true}).first().click();
        await sleep(400);
    };
    out.abstract.tries = [];
    for (let i = 0; i < 3; i++) {
        await absBox.click();
        await sleep(300);
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Delete');
        await sleep(500);
        await press('Italic');
        await page.keyboard.type('a', {delay: 120});
        await press('Bold');
        await page.keyboard.type('b', {delay: 120});
        await press('Italic');
        await page.keyboard.type('c', {delay: 120});
        await sleep(1000);
        const html = await read(ABSTRACT);
        const text = await page.evaluate((x) => window.tinymce.get(x).getContent({format: 'text'}), ABSTRACT);
        out.abstract.tries.push({html, text});
        if (text.trim() === 'abc' && /<(em|i)>/.test(html) && /<(strong|b)>/.test(html)) break;
    }
    out.abstract.after = out.abstract.tries[out.abstract.tries.length - 1].html;

    const saved = page
        .waitForResponse((r) => /\/submissions\/\d+\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T})
        .catch(() => null);
    const primary = page.locator('[data-cy="workflow-primary-items"]');
    const save = (await primary.count()) ? primary.getByRole('button', {name: 'Save', exact: true}) : page.locator('form').filter({has: page.locator(`#${ABSTRACT}`)}).getByRole('button', {name: 'Save', exact: true});
    await save.first().click();
    const r = await saved;
    out.shown = await page.locator('.pkpFormPage__status', {hasText: 'Saved'}).first().waitFor({state: 'visible', timeout: T}).then(() => 'Saved').catch(() => null);
    await idle(page);
    out.saveUrl = r ? rel(r.url()) : null;
    out.save = r ? r.status() : null;
    if (r) {
        const body = await r.json().catch(() => null);
        out.stored = body ? {prefix: body.prefix ? body.prefix.en : null, title: body.title ? body.title.en : null, abstract: body.abstract ? body.abstract.en : null} : null;
    }
    return out;
}

/**
 * Step 11: publish the version the open workflow shows: the header's "Publish" / "Post", then
 * whatever confirms it ("Confirm" in "Review Publishing Details", "Publish" / "Post" in the window
 * that follows), until the publish call answers.
 */
async function publishShownVersion(page) {
    const published = page.waitForResponse(
        (r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET',
        {timeout: 60_000}
    );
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
        out.windows.push(flat(await page.getByRole('dialog').last().innerText().catch(() => null), 500));
        await btn.click();
        await sleep(1200);
    }
    const r = await published.catch(() => null);
    out.publish = r ? r.status() : null;
    out.publishUrl = r ? rel(r.url()) : null;
    await idle(page);
    await sleep(1000);
    return out;
}

/** Step 12: DOIs page, the work ticked, "Assign DOIs" confirmed; returns the answer's status. */
async function assignDois(page, app, id) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    await dois.row(id).waitFor({timeout: T});
    const r = await dois.runBulk('Assign DOIs', [id]);
    await sleep(600);
    return {status: r.status()};
}

/**
 * Steps 13-14: DOIs page, the work ticked, "Export DOIs" in "Bulk Actions", the window's "Export DOIs".
 * Returns the window's words, the export answer, every file the browser downloaded (saved as
 * `<label>-<n>.xml` in the run folder, with its text) and the server log's error lines.
 */
async function exportDois(page, app, id, label, outFile) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    const log = serverLog(app);
    const from = log.mark();
    await dois.goto();
    await dois.row(id).waitFor({timeout: T});
    await dois.tick([id]);
    const dialog = await dois.chooseBulkAction('Export DOIs');
    const question = flat(await dialog.innerText(), 400);
    const downloads = [];
    const onDl = (d) => downloads.push(d);
    page.on('download', onDl);
    const answered = page.waitForResponse((r) => /\/api\/v1\/dois\/submissions\/export/.test(r.url()) && r.request().method() !== 'GET', {timeout: 120_000});
    await dialog.getByRole('button', {name: 'Export DOIs', exact: true}).click();
    const r = await answered;
    const out = {question, request: `${r.request().method()} ${rel(r.url())}`, status: r.status(), body: flat(await r.text().catch(() => ''), 900)};
    let want = 0;
    try { want = (JSON.parse(await r.text()).temporaryFileIds || []).length; } catch (e) { want = 0; }
    for (let i = 0; i < 30 && downloads.length < want; i++) await sleep(500);
    await sleep(1500);
    page.off('download', onDl);
    out.files = [];
    for (const [i, d] of downloads.entries()) {
        const to = outFile(`${label}-${i + 1}.xml`);
        await d.saveAs(to);
        const xml = fs.readFileSync(to, 'utf8');
        out.files.push({name: d.suggestedFilename(), url: rel(d.url()), saved: path.relative(REPO, to), bytes: xml.length, xml});
    }
    out.windows = await page.getByRole('dialog').allInnerTexts().then((a) => a.map((x) => flat(x, 600))).catch(() => []);
    await dois.errorDialog().getByRole('button', {name: 'OK', exact: true}).click({timeout: 2000}).catch(() => {});
    out.log = log.since(from);
    return out;
}

/** Every `<jats:abstract>` element of a Crossref file, verbatim. */
function abstractsOf(xml) {
    if (!xml) return [];
    return xml.match(/<jats:abstract\b[\s\S]*?<\/jats:abstract>/g) || [];
}

/** Every `<titles>` element of a Crossref file, verbatim. */
function titlesOf(xml) {
    if (!xml) return [];
    return xml.match(/<titles>[\s\S]*?<\/titles>/g) || [];
}

/** A Crossref file with its batch id, timestamp and DOIs blanked, for a comparison of two exports. */
function comparable(xml) {
    return (xml || '')
        .replace(/<doi_batch_id>[^<]*<\/doi_batch_id>/, '<doi_batch_id/>')
        .replace(/<timestamp>[^<]*<\/timestamp>/, '<timestamp/>')
        .replace(/<doi>[^<]*<\/doi>/g, '<doi/>');
}

module.exports = {T, REPO, sleep, flat, rel, workflowFrame, setupCrossref, unpostShown, formatTitleAndAbstract, publishShownVersion, assignDois, exportDois, abstractsOf, titlesOf, comparable};
