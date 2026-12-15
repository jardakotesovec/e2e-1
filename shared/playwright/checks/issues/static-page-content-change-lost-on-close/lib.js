// Helpers for the U09 A19 walks (static-page-content-change-lost-on-close).
// Self-contained: the plugin switching and the script-error tally were
// copied from the U09 A15 and A4/A13 walks' libs (2026-12-15), so this
// folder needs no other report's. Requiring this file runs nothing.
const {idle} = require('../../../probe');

const T = 20_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** Script errors the page raises from now on, caught or not (page errors and console errors). */
function scriptErrors(page) {
    const errs = [];
    page.on('pageerror', (e) => errs.push(flat(e.message, 300)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(flat(m.text(), 300)); });
    return errs;
}

/** Settings › Website in a given interface language (`en`, `fr_CA`), on its "Plugins" tab. */
async function openPlugins(app, page, locale = 'en') {
    await page.goto(app.url(`/index.php/${app.contextPath}/${locale}/management/settings/website`));
    await idle(page);
    await page.locator('#plugins-button').first().click();
    await idle(page);
}

const pluginRowOf = (page, plugin) => page.locator(`tr.gridRow[id$="-row-${plugin}"]`).first();

/**
 * On "Plugins" (already open): tick or untick a plugin's box, answering
 * "OK" when unticking asks. Returns the grid's answer and the box's state.
 */
async function setPluginEnabled(page, plugin, on) {
    const row = pluginRowOf(page, plugin);
    await row.waitFor({timeout: T});
    const box = row.getByRole('checkbox').first();
    if ((await box.isChecked()) === on) return {already: on};
    const answered = page.waitForResponse((r) => /plugin-grid\/(enable|disable)/.test(r.url()), {timeout: T});
    await box.click();
    let asked = null;
    if (!on) {
        const ask = page.locator('[role="dialog"]:visible').filter({hasText: 'Are you sure you want to disable this plugin?'}).last();
        await ask.waitFor({timeout: T});
        asked = (await ask.innerText()).replace(/\s+/g, ' ').trim();
        await ask.getByRole('button', {name: 'OK', exact: true}).click();
    }
    const r = await answered;
    await idle(page);
    await sleep(500);
    return {asked, status: r.status(), now: await pluginRowOf(page, plugin).getByRole('checkbox').first().isChecked()};
}

/** What a rich-text box's editor holds, as plain text. */
async function editorText(page, textarea) {
    const id = await textarea.getAttribute('id', {timeout: T});
    return page.evaluate((x) => window.tinymce.get(x).getContent({format: 'text'}).trim(), id);
}

/**
 * Press a window's close control (the back arrow). Returns whether the
 * browser asked its question and its words, and whether the window closed.
 * `answer` 'cancel' keeps the window ("Cancel"), 'ok' leaves it ("OK").
 */
async function closeWindow(page, closeButton, form, {answer = 'ok'} = {}) {
    let asked = null;
    const handler = async (d) => { asked = d.message(); if (answer === 'ok') await d.accept(); else await d.dismiss(); };
    page.on('dialog', handler);
    await closeButton.click();
    await Promise.race([
        form.waitFor({state: 'hidden', timeout: 5000}).catch(() => {}),
        (async () => { for (let i = 0; i < 50 && asked === null; i++) await sleep(100); })(),
    ]);
    await sleep(500);
    page.off('dialog', handler);
    return {asked, closed: !(await form.isVisible().catch(() => false))};
}

/**
 * Go to another address with the window open. Returns whether the browser
 * asked "Leave site?" (a beforeunload question, answered "Leave").
 */
async function leavePage(page, url) {
    let asked = null;
    const handler = async (d) => { asked = d.type(); await d.accept(); };
    page.on('dialog', handler);
    await page.goto(url, {timeout: T}).catch(() => {});
    await sleep(500);
    page.off('dialog', handler);
    return {asked};
}

/**
 * Press the shaded page beside the open side windows (left of them, half way
 * down). Returns what the pointer met there, whether the browser asked its
 * question and its words, and whether the window holding `form` closed.
 */
async function pressBeside(page, form, {answer = 'ok'} = {}) {
    const point = await page.evaluate(() => {
        const cls = (e) => String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className);
        const name = (e) => (e ? `${e.tagName.toLowerCase()}.${cls(e).replace(/\s+/g, '.').slice(0, 60)}` : null);
        const y = Math.round(window.innerHeight / 2);
        for (let x = 8; x < window.innerWidth / 2; x += 8) {
            const top = document.elementFromPoint(x, y);
            if (top && /DialogOverlay/.test(cls(top))) return {x, y, met: name(top), shade: true};
        }
        return {x: 12, y, met: name(document.elementFromPoint(12, y)), shade: false};
    });
    let asked = null;
    const handler = async (d) => { asked = d.message(); if (answer === 'ok') await d.accept(); else await d.dismiss(); };
    page.on('dialog', handler);
    await page.mouse.click(point.x, point.y);
    await Promise.race([
        form.waitFor({state: 'hidden', timeout: 5000}).catch(() => {}),
        (async () => { for (let i = 0; i < 50 && asked === null; i++) await sleep(100); })(),
    ]);
    await sleep(500);
    page.off('dialog', handler);
    return {met: point.met, shade: point.shade, asked, closed: !(await form.isVisible().catch(() => false))};
}

/**
 * Leave the page by `action` (a reload, another address, a link) with a side
 * window open. Returns every question the browser asked on the way (a
 * page-leave question is type `beforeunload`; each is answered "Leave" or
 * "OK"), whether a new page loaded, and the address afterwards.
 */
async function leaveBy(page, action) {
    const asked = [];
    const handler = (d) => { asked.push({type: d.type(), message: d.message()}); d.accept().catch(() => {}); };
    page.on('dialog', handler);
    await page.evaluate(() => { window.__u09a19 = true; }).catch(() => {});
    let did = null;
    try { did = (await action()) || null; } catch (e) { did = {error: flat(String(e.message || e).split('\n')[0], 160)}; }
    await sleep(2500);
    await idle(page).catch(() => {});
    page.off('dialog', handler);
    const same = await page.evaluate(() => window.__u09a19 === true).catch(() => null);
    return {asked: asked.length ? asked : null, newPageLoaded: same === false, url: page.url().replace(/^https?:\/\/[^/]+/, ''), did};
}

/**
 * In a side window (`root`), press the top bar's button of the signed-in user
 * (named by the username), then the menu's link to the Profile page. Returns
 * the link's words, or what the window's top offered when there was none.
 */
async function pressEditProfile(page, root, username) {
    const link = () => page.locator('a[href*="/user/profile"]:visible').last();
    let menuButton = null;
    if (!(await link().isVisible().catch(() => false))) {
        const button = root.getByRole('button', {name: username}).first();
        menuButton = await button.isVisible().catch(() => false);
        if (menuButton) { await button.click(); await sleep(600); }
    }
    if (!(await link().isVisible().catch(() => false))) {
        const buttons = await root.getByRole('button').evaluateAll((els) => els.slice(0, 15).map((e) => (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 40)));
        return {pressed: null, menuButton, buttons};
    }
    const pressed = flat(await link().innerText(), 60);
    await link().click();
    return {pressed, menuButton};
}

// ---------------------------------------------------------------------------------------------
// The discussions (discussion.js). On stable-3_5_0 the stage's legacy "Discussions" grid (its
// address and locators are the U37 A3 walk's, copied); on main the Vue "Tasks & Discussions".

/** Per app, on PKP's default test dataset: a submission at a stage with a participant to tick. */
const DISCUSSION = {
    ojs: {id: 3, menuKey: 'workflow_4', stage: 'Copyediting', other: 'mfritz', otherName: 'Maria Fritz'},
    omp: {id: 7, menuKey: 'workflow_4', stage: 'Copyediting', other: 'mfritz', otherName: 'Maria Fritz'},
    ops: {id: 1, menuKey: 'workflow_5', stage: 'Production', other: 'dbuskins', otherName: 'David Buskins'},
};

const queriesGrid = (page) => page.locator('[id^="component-grid-queries-queriesgrid"]').first();
const notesGrid = '[id^="component-grid-queries-querynotesgrid"]';

/** 3.5: the workflow at the stage (the dashboard address with the stage's menu key). */
async function openWorkflow35(page, app, w) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${w.id}&workflowMenuKey=${w.menuKey}`));
    await idle(page);
    await queriesGrid(page).waitFor({timeout: 30_000});
    await idle(page);
}

/** The rows "Discussions" lists, as text. */
async function discussionRows(page) {
    return (await queriesGrid(page).locator('tbody tr.gridRow').allInnerTexts().catch(() => [])).map((t) => flat(t, 160));
}

/** Wait for a legacy form's rich "Message" box; returns its textarea's id. */
async function messageEditor(page, form) {
    const id = await form.locator('textarea[name="comment"]').getAttribute('id', {timeout: 30_000});
    await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: 30_000});
    return id;
}

/** Click into a rich box and type at its end. */
async function typeInEditor(page, id, text) {
    await page.locator(`[id="${id}_ifr"]`).contentFrame().locator('body').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type(text);
    await sleep(300);
}

/** 3.5: "Add discussion" pressed; the window's form, its message box and its close control. */
async function openAddDiscussion35(page) {
    await queriesGrid(page).getByText(/Add discussion/i).first().click();
    const form = page.locator('form#queryForm').last();
    await form.waitFor({timeout: 30_000});
    await idle(page);
    const id = await messageEditor(page, form);
    const dialog = page.locator('[role="dialog"]').filter({has: form}).last();
    return {form, id, dialog, close: dialog.getByRole('button', {name: 'Close', exact: true}).first()};
}

/** 3.5: a discussion's subject pressed in "Discussions"; its window, or null when the row is not listed. */
async function openDiscussion35(page, subject) {
    const row = queriesGrid(page).locator('tbody tr.gridRow').filter({hasText: subject}).last();
    if (!(await row.count())) return null;
    await row.locator('a').filter({hasText: subject}).first().click();
    const dialog = page.locator('[role="dialog"]').filter({has: page.locator(notesGrid)}).last();
    await dialog.locator(`${notesGrid} tbody tr`).first().waitFor({timeout: 30_000});
    await idle(page);
    return {dialog, close: dialog.getByRole('button', {name: 'Close', exact: true}).first()};
}

/** The messages a discussion's window lists. */
async function discussionNotes(dialog) {
    return (await dialog.locator(`${notesGrid} tbody tr`).allInnerTexts().catch(() => [])).map((t) => flat(t, 200)).filter((t) => t && t !== 'No Items');
}

module.exports = {
    T, sleep, flat, scriptErrors, openPlugins, setPluginEnabled,
    editorText, closeWindow, leavePage, pressBeside, leaveBy, pressEditProfile,
    DISCUSSION, queriesGrid, openWorkflow35, discussionRows, messageEditor, typeInEditor, openAddDiscussion35,
    openDiscussion35, discussionNotes,
};
