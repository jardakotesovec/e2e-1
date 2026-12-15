// Helpers of walk.js (issue report docs/issues/U60-A3-site-settings-save-logs-redirect-warning.md).
// Requiring this file runs nothing. Every helper drives the screens a person uses.
// createContext is copied from ../all-dates-error-nothing-published/lib.js (2026-12-15), so this
// folder stands alone.

const T = 30_000;

/** Per-app screen words of Administration's context list. */
const WORDS = {
    ojs: {noun: 'Journal', hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal'},
    omp: {noun: 'Press', hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press'},
    ops: {noun: 'Server', hosted: 'Hosted Servers', table: 'Servers', create: 'Create Server'},
};

/**
 * Administration › Hosted Journals (Presses, Servers) › "Create Journal" (…), filled and saved:
 * name, initials, contact, country Canada, path, English, enabled. Returns the save's status.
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

/**
 * Administration › "Site Settings" › "Plugins": tick the theme plugin whose row reads `label`
 * ("Eidos"). Returns {listed, rows, status}: `listed: false` when the list has no such row.
 */
async function tickSitePlugin(page, label) {
    const {SitePluginsPage} = require('../../../pages/PluginsPages.js');
    const plugins = new SitePluginsPage(page);
    await plugins.goto();
    const rows = await plugins.list.pluginRows.evaluateAll((trs) =>
        trs.map((tr) => ({
            id: tr.id.replace(/^.*-row-/, ''),
            name: (tr.querySelector('td .label') || tr).innerText.replace(/\s+/g, ' ').trim().slice(0, 60),
            checked: (tr.querySelector('input[type=checkbox]') || {}).checked ?? null,
        }))
    );
    const row = rows.find((r) => r.name === label || r.name.startsWith(`${label} `));
    if (!row) return {listed: false, rows: rows.map((r) => r.name)};
    if (row.checked) return {listed: true, id: row.id, already: true};
    const r = await plugins.list.tick(row.id);
    return {listed: true, id: row.id, status: r.status()};
}

module.exports = {T, WORDS, createContext, tickSitePlugin};
