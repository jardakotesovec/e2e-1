// Helpers of walk.js (issue report docs/issues/pkp-lib-13915a-pubmed-title-html-as-text.md).
// Requiring this file runs nothing. The title edit and the publish are copied from
// ../articles-report-title-html-codes/lib.js and ../older-version-tab-current-title/lib.js,
// the PubMed page helpers from pkp-e2e#274's walk (pubmed-doaj-export-needs-outside-sites,
// deleted when that issue closed on 2026-12-17), so this folder stays self-contained.
const fs = require('fs');
const path = require('path');
const {idle, serverLog} = require('../../../probe');

const T = 30_000;
const REPO = path.resolve(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u == null ? u : String(u).replace(/^https?:\/\/[^/]+/, ''));
const TITLE = 'titleAbstract-title-control-en';

/**
 * The Preconditions' "the server reaches NLM's website": the test install's config points
 * `[proxy]` at a dead port (harness), which made every PubMed export fail its DTD check
 * until `pkp/ojs#6208` (pkp-e2e#274, closed). Empty the two keys in
 * the fleet's own config, as a team install has them. Returns the lines before and after.
 */
function clearDeadProxy(app) {
    const file = app.configFile;
    const before = fs.readFileSync(file, 'utf8');
    const after = before
        .replace(/^http_proxy = .*$/m, 'http_proxy = ""')
        .replace(/^https_proxy = .*$/m, 'https_proxy = ""');
    if (after !== before) fs.writeFileSync(file, after);
    const keys = (s) => s.split('\n').filter((l) => /^https?_proxy =/.test(l));
    return {file: path.relative(REPO, file), before: keys(before), after: keys(after)};
}

/** The workflow frame, with the publication group's label per app ("Preprint" on a server). */
function workflowFrame(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
}

/**
 * Steps 2-3: open a submission's workflow on Publication › "Title & Abstract" (the version the
 * workflow opens on, its latest), click into "Title", select all (Ctrl+A) and type `text` at a
 * person's pace, then select its last word (End, Ctrl+Shift+Left) and press Ctrl+I; then
 * "Save". Returns the box's HTML before and after, the save's address and status, the "Saved"
 * note and the title the save stored (the answer's `title.en`).
 */
async function retypeTitle(page, app, submissionId, text) {
    const frame = workflowFrame(page, app);
    await frame.gotoEditorial(submissionId);
    await idle(page);
    const entry = app.line === 'stable-3_5_0'
        ? frame.menuLink('Title & Abstract').last()
        : await frame.revealPublicationEntry('Title & Abstract');
    await entry.click();
    await idle(page);
    await page.waitForFunction((id) => !!window.tinymce?.get(id)?.initialized, TITLE, {timeout: T});
    const read = () => page.evaluate((id) => window.tinymce.get(id).getContent(), TITLE);
    const before = await read();
    const inline = await page.evaluate((id) => !!window.tinymce.get(id).inline, TITLE);
    const box = inline ? page.locator(`#${TITLE}`) : page.frameLocator(`#${TITLE}_ifr`).locator('body');
    await box.click();
    await sleep(300);
    await page.keyboard.press('Control+A');
    // Typed at a person's pace: a faster burst lost the caret mid-word (U65 OJS2's walk).
    await page.keyboard.type(text, {delay: 80});
    await sleep(1000);
    await page.keyboard.press('End');
    await page.keyboard.press('Control+Shift+ArrowLeft');
    await page.keyboard.press('Control+I');
    await sleep(500);
    const after = await read();
    const saved = page
        .waitForResponse((r) => /\/submissions\/\d+\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T})
        .catch(() => null);
    await page.locator('[data-cy="workflow-primary-items"]').getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    const shown = await page.locator('.pkpFormPage__status', {hasText: 'Saved'}).waitFor({state: 'visible', timeout: T}).then(() => 'Saved').catch(() => null);
    await idle(page);
    let stored = null;
    if (r) {
        const body = await r.json().catch(() => null);
        stored = body && body.title ? body.title.en : null;
    }
    return {before, after, saveUrl: r ? rel(r.url()) : null, save: r ? r.status() : null, shown, stored};
}

/**
 * Step 4: publish the version the open workflow shows: the header's "Publish", then whatever
 * confirms it ("Confirm" in "Review Publishing Details", "Publish" in the window that
 * follows), until the publish call answers. Copied from ../older-version-tab-current-title/lib.js.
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

/** Step 5: Tools › Import/Export › "PubMed XML Export Plugin", its "Export Articles" tab. */
async function openPubMedArticles(page, app) {
    const r = await page.goto(app.url(`/index.php/${app.contextPath}/en/management/importexport/plugin/PubMedExportPlugin`));
    await idle(page).catch(() => {});
    await page.locator('#exportTabs > ul').getByRole('tab', {name: 'Export Articles', exact: true}).click();
    await idle(page).catch(() => {});
    await page.locator('#exportSubmissions-tab .listPanel__item').first().waitFor({timeout: T});
    await sleep(500);
    return r ? r.status() : null;
}

/** Step 6: tick the article whose box carries that submission ID; returns the row's label text. */
async function tickArticle(page, submissionId) {
    const box = page.locator(`#exportSubmissions-tab input[name="selectedSubmissions[]"][value="${submissionId}"]`);
    await box.check();
    return flat(await box.locator('xpath=ancestor::label[1]').innerText().catch(() => null), 200);
}

const exportArticlesButton = (page) => page.locator('#exportSubmissions-tab').getByRole('button', {name: 'Export Articles', exact: true});

/**
 * Press "Export Articles": returns the request's answer, the download (saved to `saveTo`) or
 * the page it left for (its "Validation errors:" lines; the file text under "Invalid XML:"
 * saved to `saveTo`), and the server log's error lines since the press.
 */
async function pressExport(page, app, saveTo) {
    const log = serverLog(app);
    const from = log.mark();
    const started = Date.now();
    const answered = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('exportSubmissions'), {timeout: 180_000});
    const downloaded = page.waitForEvent('download', {timeout: 180_000}).catch(() => null);
    await exportArticlesButton(page).click();
    const res = await answered;
    const headers = res.headers();
    const out = {
        request: `POST ${rel(res.url())}`, status: res.status(), seconds: Math.round((Date.now() - started) / 100) / 10,
        contentType: headers['content-type'] || null, disposition: headers['content-disposition'] || null,
    };
    let xml = null;
    if (/attachment/.test(out.disposition || '')) {
        const dl = await downloaded;
        await dl.saveAs(saveTo);
        xml = fs.readFileSync(saveTo, 'utf8');
        out.download = {name: dl.suggestedFilename(), saved: path.relative(REPO, saveTo), bytes: xml.length};
    } else {
        await page.waitForLoadState('domcontentloaded').catch(() => {});
        await sleep(500);
        out.download = null;
        out.url = rel(page.url());
        out.errors = (await page.locator('body > p').allInnerTexts().catch(() => [])).map((t) => flat(t, 300)).filter(Boolean);
        xml = await page.locator('pre').first().innerText().catch(() => null);
        if (xml) {
            fs.writeFileSync(saveTo, xml);
            out.fileText = {saved: path.relative(REPO, saveTo), bytes: xml.length};
        }
    }
    await sleep(1500);
    out.log = log.since(from);
    return {out, xml};
}

/** Each <Article>'s title element as written in the file (ArticleTitle or VernacularTitle), verbatim. */
function titlesOf(xml) {
    if (!xml) return [];
    return (xml.match(/<(ArticleTitle|VernacularTitle)>[\s\S]*?<\/\1>|<(ArticleTitle|VernacularTitle)\/>/g) || []);
}

module.exports = {T, sleep, flat, rel, clearDeadProxy, workflowFrame, retypeTitle, publishShownVersion, openPubMedArticles, tickArticle, exportArticlesButton, pressExport, titlesOf};
