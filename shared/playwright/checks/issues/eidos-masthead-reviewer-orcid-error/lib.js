// Helpers of walk.js here (issue report docs/issues/U76-A37-eidos-masthead-reviewer-orcid-error.md).
// Requiring this file runs nothing. Every helper presses what a person presses, or reads what the
// screen shows. Page objects are required inside the functions (probe kit rule).
// Copied so this folder stands alone:
//   openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc,
//   pressBox, tickEidos, serverLogTail: ../full-issue-pdf-downloads-under-eidos/lib.js.
const fs = require('fs');
const {idle, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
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

/** The raw log lines written since `from` that carry an error's text (the plugin failure's next line included). */
function serverLogTail(app, from) {
    const file = serverLog(app).file;
    if (!file || !fs.existsSync(file)) return null;
    const buf = fs.readFileSync(file);
    const text = buf.slice(from).toString('utf8');
    return text.split('\n').filter((l) => /error|exception|warning|failed to handle|Undefined|Call to/i.test(l)).map((l) => flat(l, 400)).slice(0, 20);
}

/**
 * Appearance › "Editorial Masthead": tick "Enable listing of reviewers on the masthead" when it is
 * not ticked, "Save". Returns the box before and after and the save's answer.
 */
async function listReviewers(page, app) {
    const panel = await openTab(page, app, 'appearance', 'appearance-masthead');
    const field = panel.locator('fieldset.pkpFormField--options').filter({has: page.locator('[id^="appearanceMasthead-enableEnrollmentMastheadReviewers"]')}).first();
    await field.waitFor({timeout: T});
    const box = field.locator('input[type="checkbox"]').first();
    const out = {label: flat(await field.innerText(), 300), before: await box.isChecked()};
    if (!out.before) await box.check();
    out.save = await saveForm(page, panel);
    out.after = await box.isChecked();
    return out;
}

/**
 * Open the journal's "Editorial Masthead" page by its address; returns the answer's status, the
 * page's title and text, the "Peer Reviewers in Previous Year" section with each reviewer's name
 * and ORCID link, and the server log's error lines written meanwhile.
 */
async function openMasthead(page, app) {
    const log = serverLog(app);
    const from = log.mark();
    const resp = await page.goto(app.url(`/index.php/${app.contextPath}/en/about/editorialMasthead`));
    await idle(page).catch(() => {});
    const body = await page.locator('body').innerText().catch(() => '');
    const reviewers = await page.evaluate(() => {
        const h = [...document.querySelectorAll('h2')].find((e) => /Peer Reviewers in Previous Year/.test(e.textContent));
        if (!h) return null;
        const sec = h.closest('section') || h.parentElement;
        const p = sec.querySelector('p');
        return {
            heading: h.textContent.replace(/\s+/g, ' ').trim(),
            description: p ? p.textContent.replace(/\s+/g, ' ').trim() : null,
            people: [...sec.querySelectorAll('li')].map((li) => ({
                text: li.innerText.replace(/\s+/g, ' ').trim(),
                orcidLinks: [...li.querySelectorAll('a')].map((a) => ({href: a.getAttribute('href'), label: a.getAttribute('aria-label'), text: a.textContent.trim()})),
            })),
        };
    }).catch(() => null);
    return {
        url: rel(page.url()),
        status: resp ? resp.status() : null,
        bytes: resp ? (await resp.body().catch(() => Buffer.alloc(0))).length : null,
        title: await page.title(),
        text: flat(body, 1500),
        reviewers,
        serverLog: log.since(from).map((l) => flat(l, 600)),
        serverLogText: serverLogTail(app, from),
    };
}

module.exports = {T, sleep, flat, rel, openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc, pressBox, tickEidos, serverLogTail, listReviewers, openMasthead};
