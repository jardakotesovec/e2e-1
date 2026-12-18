// Helpers of walk.js here (issue report docs/issues/U76-A65-author-original-article-comments-never-show.md).
// Requiring this file runs nothing. Every helper presses what a person presses, or reads what the
// screen shows. Page objects are required inside the functions (probe kit rule).
// Copied so this folder stands alone:
//   openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc,
//     pressBox, tickEidos: ../full-issue-pdf-downloads-under-eidos/lib.js;
//   enableComments: ../landing-page-logs-warnings-per-comment/lib.js;
//   wf, openWorkflow, openEntry, publishOJS: ../published-early-version-language-change-refused/lib.js
//     (publishOJS gained the `assign` option here);
//   createVersion, openLatestTitleAbstract: ../amendment-notice-shown-to-no-reader/lib.js
//     (createVersion, publishLatest's first half).
const path = require('path');
const {idle, screen, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);

// -- Settings › Website ---------------------------------------------------------------------------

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
    if (!before.options.some((o) => o.trim() === label)) return {before, offered: false};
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

/** Plugins › "Theme Plugins": tick "Eidos" when it is listed and not ticked; `{listed: false}` without it. */
async function tickEidos(page, app) {
    await openPlugins(page, app);
    const rows = await themeRows(page);
    const eidos = rows && rows.rows ? rows.rows.find((r) => /Eidos/.test(r.name || '')) : null;
    if (!eidos) return {listed: false, rows};
    const press = eidos.checked ? {already: true} : await pressBox(page, eidos.id);
    return {listed: true, rows, press};
}

/**
 * Content › "Comments": tick "Enable Public Comments", "Save". Returns `{offered: false}` on a line
 * whose "Content" tab has no "Comments" (3.5 has no public comments).
 */
async function enableComments(page, app) {
    const {CommentsSettingsTab} = require(path.join(app.suiteDir, 'pages', 'ReaderCommentsPages.js'));
    const tab = new CommentsSettingsTab(page, app.contextPath);
    await page.goto(tab.url());
    await tab.contentTab().waitFor({timeout: T});
    await tab.contentTab().click();
    await idle(page);
    if (!(await tab.commentsSideTab().count())) return {offered: false, screen: await screen(page)};
    await tab.goto();
    const was = await tab.box().isChecked();
    if (!was) await tab.box().check();
    await tab.save();
    await tab.openCommentsTab();
    return {offered: true, was, now: await tab.box().isChecked()};
}

// -- The workflow --------------------------------------------------------------------------------

/** The workflow dialog (the workflow page is itself a dialog over the dashboard). */
const wf = (page) => page.locator('[role="dialog"]:visible').first();
const rightControls = (page) => page.locator('[data-cy="workflow-controls-right"]');

/** Open a submission's workflow by its address and wait for it to settle. */
async function openWorkflow(page, app, sid) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${sid}`)).catch(() => {});
    await idle(page).catch(() => {});
    await wf(page).waitFor({timeout: T}).catch(() => {});
    await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15_000}).catch(() => {});
    await idle(page).catch(() => {});
}

/** A Publication page of the side menu ("Title & Abstract"), opened. */
async function openEntry(page, name) {
    const d = wf(page);
    const entry = d.getByRole('link', {name, exact: true}).first();
    if (!(await entry.isVisible().catch(() => false))) {
        const group = d.getByRole('link', {name: /^(Publication|Preprint)$/}).first();
        if (await group.count()) { await group.click().catch(() => {}); await idle(page).catch(() => {}); }
    }
    if (!(await entry.isVisible().catch(() => false))) return false;
    await entry.click();
    await d.getByRole('heading', {name: new RegExp(`^(Publication|Preprint): ${name}$`)}).first().waitFor({timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    await sleep(1200);
    return true;
}

/**
 * OJS: on an open Publication page, "Publish" › "Review Publishing Details" ("Publication Stage" =
 * `stage`, "Don't Assign To An Issue" unless `assign`, which leaves the issue as it is) › "Confirm" ›
 * "Publish" in the question. On a line whose
 * publish opens no stage list (3.5), records what opened and publishes nothing. Returns what it saw.
 */
async function publishOJS(page, app, stage, {assign = false} = {}) {
    const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
    const pub = new PublicationScreen(page, app.contextPath);
    const o = {stage};
    const panel = await pub.pressPublish();
    const sel = panel.locator('select[name="versionStage"]');
    if (!(await sel.count())) {
        o.noStageList = true;
        o.panel = flat(await panel.innerText().catch(() => null), 900);
        return o;
    }
    o.stageOptions = await sel.evaluate((s) => [...s.options].map((x) => x.innerText.trim()).filter(Boolean)).catch(() => null);
    await sel.selectOption(stage);
    await sleep(400);
    if (!assign && (await pub.issueAssignmentGroup(panel).count()) > 0) {
        await panel.getByRole('radio', {name: "Don't Assign To An Issue"}).check();
        o.assignment = "Don't Assign To An Issue";
    }
    await sleep(400);
    o.panel = flat(await panel.innerText().catch(() => null), 900);
    await panel.getByRole('button', {name: 'Confirm', exact: true}).click();
    const question = page.getByRole('dialog').filter({hasText: 'Are you sure you want to publish this?'});
    await question.waitFor({state: 'visible', timeout: T});
    o.question = flat(await question.innerText().catch(() => null), 500);
    const answered = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 60_000}).catch(() => null);
    await question.getByRole('button', {name: 'Publish', exact: true}).click();
    const r = await answered;
    o.publishStatus = r ? r.status() : null;
    await rightControls(page).getByRole('button', {name: /^Unpublish$/}).first().waitFor({timeout: T}).catch(() => { o.noUnpublish = true; });
    await idle(page).catch(() => {}); await sleep(1000);
    return o;
}

// -- Comments: write one, approve it -------------------------------------------------------------

/** On the article's page: type `text` in the newest version's box and press "Submit". */
async function writeComment(page, app, sid, text) {
    const {ArticleCommentsPage} = require(path.join(app.suiteDir, 'pages', 'ReaderCommentsPages.js'));
    const art = new ArticleCommentsPage(page, app.contextPath);
    await art.goto(sid);
    await idle(page).catch(() => {});
    const parts = await art.partLabels().catch(() => null);
    const id = await art.writeComment(text);
    await sleep(800);
    return {parts, id, mainBlock: flat(await art.mainBlock().innerText().catch(() => null), 500)};
}

/** Content › Comments, "Hidden/Needs Approval": the row holding `text`, "…" › "View Comment" › "Approve Comment". */
async function approveComment(page, app, text) {
    const {CommentsPage} = require(path.join(app.suiteDir, 'pages', 'ReaderCommentsPages.js'));
    const cp = new CommentsPage(page, app.contextPath);
    await cp.goto();
    await cp.openTab('Hidden/Needs Approval');
    const row = cp.row(text).first();
    await row.waitFor({timeout: T});
    const before = await cp.cells(row);
    await cp.viewComment(row);
    await cp.setApproval('Approve Comment');
    await cp.openTab('Approved');
    const after = await cp.row(text).count();
    return {before, inApproved: after};
}

// -- A new version -------------------------------------------------------------------------------

function workflowFrame(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
}

/** On an open workflow: "Create New Version", its window confirmed as it opens. Returns the window's selects and the answer. */
async function createVersion(page, app) {
    const {expect} = require('@playwright/test');
    const frame = workflowFrame(page, app);
    const item = await frame.revealPublicationEntry('Create New Version');
    await frame.expectVersionLoaded().catch(() => {});
    await item.click();
    const dialog = page.getByRole('dialog').filter({has: page.locator('select[name="versionIsMinor"]')}).last();
    await expect(dialog.locator('select[name="versionIsMinor"]')).toBeVisible({timeout: T});
    const out = {};
    out.window = flat(await dialog.innerText().catch(() => null), 600);
    out.selects = await dialog
        .locator('select')
        .evaluateAll((ss) => ss.map((s) => ({name: s.name, value: s.value, options: [...s.options].map((o) => o.text.trim())})));
    const created = page.waitForResponse((r) => /\/publications\/\d+\/version/.test(r.url()) && r.request().method() === 'POST', {timeout: T});
    await dialog.getByRole('button', {name: 'Confirm', exact: true}).click();
    const r = await created;
    out.status = r.status();
    if (r.ok()) {
        const j = await r.json();
        out.id = j.id;
        out.version = `${j.versionStage} ${j.versionMajor}.${j.versionMinor}`;
    }
    await expect(dialog).toHaveCount(0, {timeout: T});
    await idle(page).catch(() => {});
    return out;
}

/** The newest version's "Title & Abstract" page of the open workflow. */
async function openLatestTitleAbstract(page, app) {
    const {expect} = require('@playwright/test');
    const frame = workflowFrame(page, app);
    const pages = frame.menuLink('Title & Abstract');
    await expect(frame.latestVersionNode()).toBeVisible({timeout: T});
    if (!(await pages.last().isVisible().catch(() => false))) await frame.latestVersionNode().click();
    await expect(pages.last()).toBeVisible({timeout: T});
    await pages.last().click();
    await frame.expectVersionLoaded().catch(() => {});
    await idle(page).catch(() => {});
    await sleep(1200);
    return true;
}

// -- The article's page --------------------------------------------------------------------------

/**
 * Open the article's page and read what a reader gets: the response, the page errors and console
 * errors the load gave, the version line, the Eidos tab list ("Article", "Comments", …), the
 * Default Theme's comments block, the comments panel's text once "Comments" is pressed, the
 * "Sign in to leave a comment" target, and the comments element's `v-bind` attribute as the
 * server sent it (the response body) and as the browser parsed it (the DOM before Vue mounts
 * is gone, so the body is read).
 */
async function readArticle(page, app, sid, {locale = 'en'} = {}) {
    const errors = [];
    const onErr = (e) => errors.push({type: 'pageerror', text: flat(e.message, 300)});
    const onConsole = (m) => { if (m.type() === 'error') errors.push({type: 'console', text: flat(m.text(), 300)}); };
    page.on('pageerror', onErr);
    page.on('console', onConsole);
    const log = serverLog(app);
    const from = log.mark();
    const response = await page.goto(app.url(`/index.php/${app.contextPath}/${locale}/article/view/${sid}`));
    await page.locator('h1').first().waitFor({timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    await sleep(1500);
    const o = {url: rel(page.url()), status: response ? response.status() : null, title: await page.title()};
    const body = response ? await response.text().catch(() => '') : '';
    // What the server printed for the comments component, as sent.
    const m = body.match(/<pkp-comments(?:-section)?\b[^>]*>/);
    o.commentsElementAsSent = m ? m[0].slice(0, 1200) : null;
    o.theme = /article-tabs-wrapper/.test(body) ? 'Eidos' : (/pkp_structure_page/.test(body) ? 'Default Theme' : 'unknown');
    o.version = flat(await page.locator('.article-version, .versions, .item.versions, .version').first().innerText({timeout: 2000}).catch(() => null), 200);
    // Eidos: the tab list.
    const tabs = page.locator('.article-tabs-list-triggers [role="tab"]');
    o.tabs = (await tabs.count()) ? (await tabs.allInnerTexts()).map((t) => flat(t, 60)) : [];
    o.tabListText = flat(await page.locator('.article-tabs-list-triggers, .article-tabs-list').first().innerText({timeout: 2000}).catch(() => null), 300);
    const commentsTab = page.locator('.article-tabs-list-triggers').getByRole('tab', {name: /^\s*Comments\b/});
    o.commentsTab = await commentsTab.count();
    if (o.commentsTab) {
        await commentsTab.first().click();
        await idle(page).catch(() => {});
        await sleep(1200);
        o.commentsPanel = flat(await page.locator('.article-tab-comments').first().innerText({timeout: 5000}).catch(() => null), 600);
    }
    // Default Theme: the "Comments on this publication" block.
    const block = page.locator('#public-comments');
    o.defaultBlock = await block.count();
    if (o.defaultBlock) o.defaultBlockText = flat(await block.first().innerText().catch(() => null), 600);
    // Default Theme: the sidebar's "Comments" block.
    const side = page.locator('.entry_details .item.comments');
    o.sidebarBlock = await side.count();
    if (o.sidebarBlock) o.sidebarText = flat(await side.first().innerText().catch(() => null), 300);
    const signInLink = page.getByRole('button', {name: 'Sign in to leave a comment', exact: true}).or(page.getByRole('link', {name: 'Sign in to leave a comment', exact: true}));
    o.signInOffered = await signInLink.count();
    // Raw custom elements left unmounted (a Vue root that failed to mount leaves them in the DOM).
    o.unmountedElements = await page.evaluate(() => [...document.querySelectorAll('pkp-tab-root, pkp-tab-trigger, pkp-comments, pkp-comments-section, pkp-usage-chart')].map((e) => e.tagName.toLowerCase())).catch(() => null);
    page.off('pageerror', onErr);
    page.off('console', onConsole);
    o.errors = errors;
    await sleep(300);
    o.serverLog = log.since(from).map((l) => flat(l, 400));
    o.screen = await screen(page);
    return o;
}

/**
 * Eidos: open the article's page, read the sidebar's "Cite" button's `data-cite` attribute as the
 * server sent it, press "Cite" and read whether a window opened and what it says.
 */
async function readCite(page, app, sid) {
    const errors = [];
    const onErr = (e) => errors.push({type: 'pageerror', text: flat(e.message, 300)});
    page.on('pageerror', onErr);
    const response = await page.goto(app.url(`/index.php/${app.contextPath}/en/article/view/${sid}`));
    await page.locator('h1').first().waitFor({timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    await sleep(1500);
    const body = response ? await response.text().catch(() => '') : '';
    const m = body.match(/<button class="article-sidebar-cite-button"[^>]*>/);
    const o = {url: rel(page.url()), status: response ? response.status() : null, title: flat(await page.locator('h1').first().innerText().catch(() => null), 200)};
    o.citeButtonAsSent = m ? m[0].slice(0, 600) : null;
    o.citeAttrInDom = flat(await page.locator('.article-sidebar-cite-button').first().getAttribute('data-cite').catch(() => null), 300);
    const btn = page.locator('.article-sidebar-cite-button').first();
    o.citeButton = await btn.count();
    if (o.citeButton) {
        o.citeButtonText = flat(await btn.innerText().catch(() => null), 60);
        await btn.click();
        await sleep(1500);
        const dlg = page.locator('[role="dialog"]:visible').last();
        o.dialogOpened = await dlg.count();
        o.dialogText = o.dialogOpened ? flat(await dlg.innerText().catch(() => null), 400) : null;
        o.screen = await screen(page);
        if (o.dialogOpened) await page.keyboard.press('Escape').catch(() => {});
    }
    page.off('pageerror', onErr);
    o.errors = errors;
    return o;
}

module.exports = {T, sleep, flat, rel, openTab, saveForm, themeSelect, chooseTheme, setTheme, GRID, openPlugins, themeRows, rowLoc, pressBox, tickEidos, enableComments, wf, openWorkflow, openEntry, publishOJS, writeComment, approveComment, workflowFrame, createVersion, openLatestTitleAbstract, readArticle, readCite};
