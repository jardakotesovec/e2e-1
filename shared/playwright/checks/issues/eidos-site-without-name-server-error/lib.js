// Helpers of walk.js here (issue report docs/issues/U76-A47-eidos-site-without-name-server-error.md).
// Requiring this file runs nothing. Every helper presses what a person presses, or reads what the
// screen shows. Page objects are required inside the functions (probe kit rule).
// Copied so this folder stands alone:
//   WORDS, createContext: ../all-dates-error-nothing-published/lib.js;
//   GRID, themeRows, rowLoc, pressBox, and openTab, tickEidos, setTheme as openJournalTab,
//   tickJournalEidos, setJournalTheme: ../eidos-masthead-reviewer-orcid-error/lib.js.
const fs = require('fs');
const {idle, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);

/** Per-app screen words of Administration's context list. */
const WORDS = {
    ojs: {noun: 'Journal', hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal'},
    omp: {noun: 'Press', hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press'},
    ops: {noun: 'Server', hosted: 'Hosted Servers', table: 'Servers', create: 'Create Server'},
};

/**
 * Administration › Hosted Journals › "Create Journal", filled and saved: name, initials, contact,
 * country Canada, path, English, enabled. Returns the save's status.
 */
async function createContext(page, app, {name, initials, path: urlPath, email}) {
    const {HostedJournalsPage} = require('../../../pages/HostedJournalsPages.js');
    const hosted = new HostedJournalsPage(page, WORDS[app.name]);
    await page.goto(app.url('/index.php/index/en/admin/contexts'));
    await hosted.expectOpen();
    const win = await hosted.openCreate();
    await win.type(win.title('en'), name);
    await win.type(win.initials('en'), initials);
    await win.type(win.contactName, name);
    await win.type(win.contactEmail, email);
    await win.country.selectOption({label: 'Canada'});
    await win.type(win.path, urlPath);
    if (await win.languageBox('en').count()) {
        await win.setBox(win.languageBox('en'), true);
        await win.setBox(win.primaryChoice('en'), true);
    }
    await win.setBox(win.enableBox, true);
    const r = await win.pressSave();
    await page.waitForURL(/\/admin\/wizard\/\d+/, {timeout: T}).catch(() => {});
    return r.status();
}

// The site's installed-plugins grid (legacy)
const GRID = '.pkp_controllers_grid[id^="component-grid-settings-plugins-settingsplugingrid-"]:visible, .pkp_controllers_grid[id^="component-grid-admin-plugins-adminplugingrid-"]:visible';

/** Administration › "Site Settings" › "Plugins": the installed plugins' grid. Returns whether the tab is there. */
async function openSitePlugins(page, app) {
    await page.goto(app.url('/index.php/index/en/admin/settings'));
    await idle(page);
    const tab = page.locator('#plugins-button').first();
    if (!(await tab.waitFor({timeout: T}).then(() => true).catch(() => false))) return false;
    await tab.click();
    await idle(page);
    await page.locator(GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await sleep(400);
    return true;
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

/** "Site Settings" › "Plugins" › "Theme Plugins": tick "Eidos". `{listed: false}` on a line without it. */
async function tickSiteEidos(page, app) {
    const tab = await openSitePlugins(page, app);
    if (!tab) return {pluginsTab: false};
    const rows = await themeRows(page);
    const eidos = rows && rows.rows ? rows.rows.find((r) => /Eidos/.test(r.name || '')) : null;
    if (!eidos) return {pluginsTab: true, listed: false, rows};
    const press = eidos.checked ? {already: true} : await pressBox(page, eidos.id);
    return {pluginsTab: true, listed: true, rows, press};
}

/** Administration › "Site Settings" on a top tab and a side tab (by their ids); returns the side tab's panel. */
async function openSiteTab(page, app, topId, sideId) {
    await page.goto(app.url('/index.php/index/en/admin/settings'));
    await idle(page);
    const top = page.locator(`#${topId}-button`).first();
    await top.waitFor({timeout: T});
    if ((await top.getAttribute('aria-selected')) !== 'true') { await top.click(); await idle(page); }
    const side = page.locator(`#${sideId}-button`).first();
    await side.waitFor({timeout: T});
    if ((await side.getAttribute('aria-selected')) !== 'true') { await side.click(); await idle(page); }
    await sleep(300);
    return page.locator(`[role="tabpanel"]#${sideId}`).first();
}

/** Press the panel's "Save" and wait for the save's answer and the "Saved" status. */
async function saveForm(page, panel) {
    const resp = page.waitForResponse((r) => /^(PUT|POST)$/.test(r.request().method()) && /\/api\/v1\//.test(r.url()) && !/temporaryFiles/.test(r.url()), {timeout: T}).catch(() => null);
    await panel.getByRole('button', {name: 'Save', exact: true}).last().click();
    const r = await resp;
    const saved = await page.locator('[role="status"]').filter({hasText: /Saved/}).first().waitFor({timeout: 8000}).then(() => true).catch(() => false);
    await idle(page);
    return r ? {status: r.status(), url: rel(r.url()).slice(0, 160), saved} : {status: null, saved};
}

/** "Site Settings" › "Appearance" › "Theme": choose `label` in "Theme", "Save". */
async function setSiteTheme(page, app, label) {
    const panel = await openSiteTab(page, app, 'appearance', 'theme');
    const select = panel.locator('select[name="themePluginPath"]').first();
    await select.waitFor({timeout: T});
    const before = await select.inputValue();
    const choices = (await select.locator('option').allInnerTexts()).map((t) => flat(t));
    await select.selectOption({label});
    await sleep(800);
    const save = await saveForm(page, panel);
    return {before, choices, save, after: await select.inputValue()};
}

/** "Site Settings" › "Site Setup" › "Settings": the "Site Name" box as read; with `name`, typed and saved. */
async function siteName(page, app, name) {
    const panel = await openSiteTab(page, app, 'setup', 'settings');
    const box = panel.locator('[id="siteConfig-title-control-en"]').first();
    await box.waitFor({timeout: T});
    const out = {label: flat(await panel.locator('label[for="siteConfig-title-control-en"]').first().innerText().catch(() => null), 80), before: await box.inputValue()};
    if (name != null) {
        await box.fill(name);
        out.save = await saveForm(page, panel);
        out.after = await box.inputValue();
    }
    return out;
}

/** The journal's Settings › Website on a top tab and a side tab; returns the side tab's panel. */
async function openJournalTab(page, app, topId, sideId) {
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

/** The journal's Settings › Website › Plugins › "Theme Plugins": tick "Eidos". */
async function tickJournalEidos(page, app) {
    await openJournalTab(page, app, 'plugins');
    await page.locator(GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await sleep(400);
    const rows = await themeRows(page);
    const eidos = rows && rows.rows ? rows.rows.find((r) => /Eidos/.test(r.name || '')) : null;
    if (!eidos) return {listed: false, rows};
    return {listed: true, press: eidos.checked ? {already: true} : await pressBox(page, eidos.id)};
}

/** The journal's Settings › Website › Appearance › "Theme": choose `label`, "Save". */
async function setJournalTheme(page, app, label) {
    const panel = await openJournalTab(page, app, 'appearance', 'theme');
    const select = panel.locator('select').first();
    await select.waitFor({timeout: T});
    const before = await select.inputValue();
    await select.selectOption({label});
    await sleep(800);
    const save = await saveForm(page, panel);
    return {before, save, after: await select.inputValue()};
}

/** The raw log lines written since `from` that carry an error's text (the next line of a plugin failure included). */
function serverLogTail(app, from) {
    const file = serverLog(app).file;
    if (!file || !fs.existsSync(file)) return null;
    const text = fs.readFileSync(file).slice(from).toString('utf8');
    return text.split('\n').filter((l) => /error|exception|warning|failed to handle|Undefined|Call to|must be of type/i.test(l)).map((l) => flat(l, 500)).slice(0, 12);
}

/**
 * Open an address as a person types it; returns its status, the page's title, its visible text,
 * the Eidos header's name and the server log's error lines written meanwhile.
 */
async function visit(page, app, address) {
    const log = serverLog(app);
    const from = log.mark();
    const resp = await page.goto(app.url(address)).catch((e) => ({error: e.message}));
    await idle(page).catch(() => {});
    const body = await page.locator('body').innerText().catch(() => '');
    const head = await page.evaluate(() => {
        const t = (s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
        return {eidosHeader: !!document.querySelector('.header-desktop'), headerName: t('.header-desktop-name'), mobileName: t('.header-mobile-name') || t('.header-mobile-context h1'), footerName: t('.footer-name'), h1: t('h1')};
    }).catch(() => null);
    return {
        address,
        url: rel(page.url()),
        status: resp && resp.status ? resp.status() : null,
        error: resp && resp.error ? flat(resp.error, 300) : undefined,
        title: await page.title().catch(() => null),
        head,
        text: flat(body, 600),
        serverLog: log.since(from).map((l) => flat(l, 500)).slice(0, 8),
        serverLogText: serverLogTail(app, from),
    };
}

module.exports = {T, sleep, flat, rel, WORDS, createContext, GRID, openSitePlugins, themeRows, rowLoc, pressBox, tickSiteEidos, openSiteTab, saveForm, setSiteTheme, siteName, openJournalTab, tickJournalEidos, setJournalTheme, serverLogTail, visit};
