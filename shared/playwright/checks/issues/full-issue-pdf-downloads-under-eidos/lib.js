// Helpers of walk.js here (issue report docs/issues/U76-A22-full-issue-pdf-downloads-under-eidos.md).
// Requiring this file runs nothing. Every helper presses what a person presses, or reads what the
// screen shows. Page objects are required inside the functions (probe kit rule).
// Copied so this folder stands alone:
//   openTab, saveForm, themeSelect, chooseTheme, GRID, openPlugins, themeRows, rowLoc, pressBox:
//     ../downloads-chart-no-text-alternative/lib.js (from ../../U76/K1/lib.js);
//   PDF, createIssueGalley: ../full-issue-asks-fee-of-no-amount/lib.js;
//   pressAndRead: after pressGalley of ../issue-xml-galley-downloads-not-lens/lib.js.
const fs = require('fs');
const {idle, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);

/** A one-page PDF for the issue galley. */
const PDF = (name) => ({
    name,
    mimeType: 'application/pdf',
    buffer: Buffer.from(
        '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
            '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
    ),
});

/** Settings › Website on a top tab and a side tab; returns the side tab's panel. */
async function openTab(page, app, topId, sideId) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/website`));
    await idle(page);
    const top = page.locator(`#${topId}-button`).first();
    await top.waitFor({timeout: T});
    if ((await top.getAttribute('aria-selected')) !== 'true') { await top.click(); await idle(page); }
    if (sideId) {
        const side = page.locator(`#${sideId}-button`).first();
        await side.waitFor({timeout: T});
        if ((await side.getAttribute('aria-selected')) !== 'true') { await side.click(); await idle(page); }
    }
    await sleep(300);
    return page.locator(`[role="tabpanel"]#${sideId || topId}`).first();
}

/** Press the form's "Save" and wait for the answer and the "Saved" status. */
async function saveForm(page, panel) {
    const resp = page.waitForResponse((r) => /^(PUT|POST)$/.test(r.request().method()) && /\/api\/v1\//.test(r.url()) && !/temporaryFiles/.test(r.url()), {timeout: T}).catch(() => null);
    await panel.getByRole('button', {name: 'Save', exact: true}).last().click();
    const r = await resp;
    const saved = await page.locator('[role="status"]').filter({hasText: /Saved/}).first().waitFor({timeout: 8000}).then(() => true).catch(() => false);
    await idle(page);
    return r ? {status: r.status(), url: rel(r.url()).slice(0, 160), saved} : {status: null, saved};
}

/** The "Theme" select of the Theme tab: its options and value. */
async function themeSelect(panel) {
    const s = panel.locator('select').first();
    return {value: await s.inputValue().catch(() => null), options: await s.locator('option').allInnerTexts().catch(() => [])};
}

async function chooseTheme(panel, label) {
    await panel.locator('select').first().selectOption({label});
    await sleep(800);
}

/** Appearance › "Theme": choose `label` in "Theme", "Save". Returns the select before and after. */
async function setTheme(page, app, label) {
    const panel = await openTab(page, app, 'appearance', 'theme');
    await panel.locator('select').first().waitFor({timeout: T});
    const before = await themeSelect(panel);
    await chooseTheme(panel, label);
    const save = await saveForm(page, panel);
    return {before, save, after: await themeSelect(panel)};
}

// The installed-plugins grid (legacy)
const GRID = '.pkp_controllers_grid[id^="component-grid-settings-plugins-settingsplugingrid-"]:visible';

async function openPlugins(page, app) {
    const panel = await openTab(page, app, 'plugins');
    await page.locator(GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await sleep(400);
    return panel;
}

/** The "Theme Plugins" category of the grid: its rows with their box. */
async function themeRows(page) {
    const g = page.locator(GRID).first();
    if (!(await g.count())) return {found: false};
    return g.evaluate((grid) => {
        const txt = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : null);
        const out = [];
        for (const tb of grid.querySelectorAll('tbody.category_grid_body')) {
            const trs = [...tb.querySelectorAll('tr.gridRow')];
            if (!trs.length || !/Theme Plugins/.test(txt(trs[0]))) continue;
            for (const tr of trs.slice(1)) {
                const box = tr.querySelector('input[type=checkbox]');
                out.push({id: tr.id.replace(/^.*-row-/, ''), name: txt(tr.querySelector('td .label')), checked: box ? box.checked : null});
            }
        }
        return {found: true, rows: out};
    });
}

const rowLoc = (page, id) => page.locator(GRID).first().locator(`tr.gridRow[id$="-row-${id}"]`).first();

/** Press a row's box, answer any window with OK, return the box before and after. */
async function pressBox(page, id) {
    const o = {};
    const box = rowLoc(page, id).locator('input[type=checkbox]').first();
    await box.waitFor({timeout: T});
    o.before = await box.isChecked();
    await box.click({noWaitAfter: true});
    await sleep(800);
    const dlg = page.locator('[role="dialog"]:visible').last();
    if (await dlg.count()) {
        o.window = flat(await dlg.innerText().catch(() => ''), 300);
        const b = dlg.getByRole('button', {name: 'OK', exact: true}).first();
        if (await b.count()) await b.click();
    }
    await idle(page).catch(() => {});
    await sleep(800);
    o.after = await rowLoc(page, id).locator('input[type=checkbox]').first().isChecked().catch(() => null);
    return o;
}

/**
 * Plugins › "Theme Plugins": tick "Eidos" when it is listed and not ticked. Returns the rows and
 * the press, or `{listed: false}` on a line without the theme.
 */
async function tickEidos(page, app) {
    await openPlugins(page, app);
    const rows = await themeRows(page);
    const eidos = rows && rows.rows ? rows.rows.find((r) => /Eidos/.test(r.name || '')) : null;
    if (!eidos) return {listed: false, rows};
    const press = eidos.checked ? {already: true} : await pressBox(page, eidos.id);
    return {listed: true, rows, press};
}

/** Issues › "Back Issues" › `issue`'s "Edit" › "Issue Galleys" › "Create Issue Galley": label, file, "Save". */
async function createIssueGalley(page, app, issue, {label, file}) {
    const {IssuesAdmin} = require('../../../pages/IssuesPages.js');
    const issues = new IssuesAdmin(page, app.contextPath);
    await issues.goto('Back Issues');
    const win = await issues.openManagement('Back Issues', issue);
    await win.openTab('Issue Galleys');
    const gw = await win.openCreateGalley();
    await gw.labelBox().fill(label);
    const up = await gw.upload(file);
    const saved = await gw.save();
    await idle(page).catch(() => {});
    const labels = (await win.galleyLabels().allInnerTexts()).map((t) => flat(t, 60));
    await win.close().catch(() => {});
    return {upload: up.status(), save: saved.status(), galleys: labels};
}

/**
 * Press `link` and read what follows, whichever it is: a download (its file name and size), or the
 * page the browser lands on. Returns both with every answer to an issue or article `view` or
 * `download` address on the way, and the server log's lines written since the press (with the
 * line after each "failed to handle the hook", which holds the exception's text).
 */
async function pressAndRead(page, app, link) {
    const log = serverLog(app);
    const from = log.mark();
    const seen = [];
    const onResponse = (r) => {
        if (!/\/(issue|article)\/(view|download)\//.test(r.url())) return;
        const h = r.headers();
        seen.push({url: rel(r.url()), status: r.status(), location: rel(h.location) || null, type: h['content-type'] || null, disposition: h['content-disposition'] || null});
    };
    page.on('response', onResponse);
    const out = {before: rel(page.url()), listed: await link.count()};
    if (!out.listed) {
        page.off('response', onResponse);
        return out;
    }
    out.text = flat(await link.innerText(), 60);
    out.ariaLabel = await link.getAttribute('aria-label').catch(() => null);
    out.href = rel(await link.getAttribute('href'));
    // A download is awaited on its own event; a link that opens a page lets the wait run out.
    const dl = page.waitForEvent('download', {timeout: 10_000}).catch(() => null);
    await link.click();
    const d = await dl;
    if (d) {
        out.download = {suggestedFilename: d.suggestedFilename(), url: rel(d.url()), failure: await d.failure().catch((e) => `error ${e.message}`)};
        const p = out.download.failure ? null : await d.path().catch(() => null);
        if (p) out.download.bytes = fs.statSync(p).size;
    } else {
        out.download = null;
        await page.waitForLoadState('load').catch(() => {});
    }
    await sleep(1500);
    page.off('response', onResponse);
    out.after = rel(page.url());
    out.stayed = out.after === out.before;
    out.title = await page.title();
    out.responses = seen;
    out.serverLog = log.since(from).map((l) => flat(l, 600));
    out.serverLogText = serverLogTail(app, from);
    return out;
}

/** The raw log lines written since `from` that carry an error's text (the plugin failure's next line included). */
function serverLogTail(app, from) {
    const file = serverLog(app).file;
    if (!file || !fs.existsSync(file)) return null;
    const buf = fs.readFileSync(file);
    const text = buf.slice(from).toString('utf8');
    return text.split('\n').filter((l) => /error|exception|warning|failed to handle|Undefined|Call to/i.test(l)).map((l) => flat(l, 400)).slice(0, 20);
}

/** The PDF viewer page under either theme: its title, bar, notice, download link and viewer frame. */
async function readViewer(page) {
    await idle(page).catch(() => {});
    return {
        url: rel(page.url()),
        title: await page.title(),
        // Eidos: header.page-galley-header; Default Theme: header.header_view.
        bar: flat(await page.locator('header.page-galley-header, header.header_view').first().innerText({timeout: 3000}).catch(() => null), 200),
        barHeading: flat(await page.locator('.page-galley-backlink-text, header.header_view a.title').first().innerText({timeout: 3000}).catch(() => null), 200),
        backLink: {
            href: rel(await page.locator('a.page-galley-backlink, header.header_view a.return').first().getAttribute('href', {timeout: 3000}).catch(() => null)),
            text: flat(await page.locator('a.page-galley-backlink, header.header_view a.return').first().textContent({timeout: 3000}).catch(() => null), 200),
        },
        notice: flat(await page.locator('.page-galley-notice, .galley_view_notice').first().innerText({timeout: 2000}).catch(() => null), 300),
        downloadHref: rel(await page.locator('a.page-galley-download, header.header_view a.download').first().getAttribute('href', {timeout: 3000}).catch(() => null)),
        viewerFrame: rel(await page.locator('iframe#pdfFrame, #pdfCanvasContainer iframe').first().getAttribute('src', {timeout: 5000}).catch(() => null)),
        frameTitle: await page.locator('iframe#pdfFrame, #pdfCanvasContainer iframe').first().getAttribute('title', {timeout: 3000}).catch(() => null),
    };
}

module.exports = {T, sleep, flat, rel, PDF, openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc, pressBox, tickEidos, createIssueGalley, pressAndRead, serverLogTail, readViewer};
