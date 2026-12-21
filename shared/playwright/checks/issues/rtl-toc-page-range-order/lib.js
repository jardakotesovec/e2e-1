// Helpers of walk.js here. Requiring this file runs nothing. Every helper presses what a person
// presses, types an address, or reads what the screen shows. Copied so this folder stands alone:
//   installLocale, tickUi: ../rtl-header-dropdown-runs-off-window/lib.js;
//   openWorkflow, unpublish, openEntryPage, publish: ../category-order-of-articles-ignored/lib.js.
const {expect} = require('@playwright/test');
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const controls = (page) => page.locator('[data-cy="workflow-controls-right"]');
const entryName = (app) => (app.line === 'stable-3_5_0' ? 'Issue' : 'Publication Settings');

/** Administration › Site Settings › Site Setup › Languages › "Install Locale": the boxes, "Save". */
async function installLocale(page, codes) {
    const {SiteLanguagesList} = require('../../../pages/LanguagesPages.js');
    const list = new SiteLanguagesList(page);
    await list.goto();
    const win = await list.openInstall();
    const labels = {};
    for (const c of codes) {
        labels[c] = flat(await win.box(c).evaluate((b) => (b.closest('label') || b.parentElement).innerText));
        await win.box(c).check();
    }
    const answer = await win.save();
    await list.reload();
    return {labels, status: answer.status()};
}

/** Settings › Website › Setup › Languages: "UI" ticked on each row. */
async function tickUi(page, app, codes) {
    const {JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
    const tab = new JournalLanguagesTab(page, app.contextPath, {locale: 'en'});
    await tab.goto();
    const out = {};
    for (const c of codes) {
        const r = await tab.pressWebsite(c, 'uiLocale');
        out[c] = {status: r.response && r.response.status(), alerts: r.alerts};
    }
    await page.reload();
    await tab.openTab();
    for (const c of codes) out[c].ui = await tab.website.cell(c, 'uiLocale').isChecked();
    return out;
}

/** Open a public address of the journal in a language, at a window width. */
async function openPublic(page, app, locale, pathname, width = 1280) {
    await page.setViewportSize({width, height: 900});
    const r = await page.goto(app.url(`/index.php/${app.contextPath}/${locale}${pathname}`));
    await idle(page).catch(() => {});
    return r ? r.status() : null;
}

/**
 * Every article summary on the page as it stands on the screen: the boxes of the summary, the title's,
 * the authors' and the page numbers' text (x from the left of the window), and the page numbers'
 * characters read from left to right as they are drawn.
 */
async function readSummaries(page) {
    return page.evaluate(() => {
        const box = (r) => ({l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top)});
        const text = (e) => {
            if (!e) return null;
            const g = document.createRange();
            g.selectNodeContents(e);
            return {text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 70), ...box(g.getBoundingClientRect())};
        };
        const drawn = (e) => {
            const out = [];
            const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
            for (let n = walk.nextNode(); n; n = walk.nextNode()) {
                for (let i = 0; i < n.data.length; i++) {
                    if (/\s/.test(n.data[i])) continue;
                    const g = document.createRange();
                    g.setStart(n, i);
                    g.setEnd(n, i + 1);
                    const b = g.getBoundingClientRect();
                    if (b.width) out.push([b.left, n.data[i]]);
                }
            }
            return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
        };
        return {
            lang: document.documentElement.lang,
            dir: document.body.dir,
            scrollsSideways: document.scrollingElement.scrollWidth > document.scrollingElement.clientWidth,
            summaries: [...document.querySelectorAll('.obj_article_summary')].map((s) => {
                const pages = s.querySelector('.pages');
                return {
                    summary: box(s.getBoundingClientRect()),
                    title: text(s.querySelector('.title a')),
                    authors: text(s.querySelector('.authors')),
                    pages: pages ? {...text(pages), drawnLeftToRight: drawn(pages)} : null,
                    published: text(s.querySelector('.published')),
                };
            }),
        };
    });
}

/** The characters of an element (the first match) as drawn from left to right, one string per line of text. */
async function readDrawn(locator) {
    return locator.first().evaluate((e) => {
        const rows = new Map();
        const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            for (let i = 0; i < n.data.length; i++) {
                const g = document.createRange();
                g.setStart(n, i);
                g.setEnd(n, i + 1);
                const b = g.getBoundingClientRect();
                if (!b.width) continue;
                const y = Math.round(b.bottom / 6);
                const key = [...rows.keys()].find((k) => Math.abs(k - y) <= 1) ?? y;
                if (!rows.has(key)) rows.set(key, []);
                rows.get(key).push([b.left, n.data[i]]);
            }
        }
        return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('').replace(/\s+/g, ' ').trim());
    });
}

/** Open a submission's workflow from the editorial dashboard address. */
async function openWorkflow(page, app, id) {
    await page.goto('about:blank');
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${id}`));
    await idle(page).catch(() => {});
    await page.getByRole('dialog').getByRole('navigation').getByRole('link', {name: 'Publication', exact: true}).first().waitFor({timeout: T});
    await sleep(1200);
}

/** One page of the workflow's Publication menu, by its name. */
async function openEntry(page, name) {
    const nav = page.getByRole('dialog').getByRole('navigation');
    const link = nav.getByRole('link', {name, exact: true}).last();
    if (!(await link.isVisible().catch(() => false))) {
        await nav.getByRole('link', {name: 'Publication', exact: true}).first().click();
        await sleep(500);
    }
    await link.click();
    await idle(page).catch(() => {});
    await sleep(1200);
}

/** "Unpublish" in the header, then in the window that asks. */
async function unpublish(page) {
    await controls(page).getByRole('button', {name: 'Unpublish', exact: true}).click();
    const button = page.getByRole('dialog').filter({hasText: /Are you sure/}).last().getByRole('button', {name: 'Unpublish', exact: true});
    await button.waitFor({state: 'visible', timeout: T});
    await sleep(500);
    const answered = page.waitForResponse((r) => /\/unpublish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await button.click();
    const r = await answered;
    await controls(page).getByRole('button', {name: /^(Publish|Schedule For Publication)$/}).first().waitFor({timeout: T});
    await idle(page).catch(() => {});
    await sleep(800);
    return r.status();
}

/** "Pages" filled on the open "Publication Settings" (3.5: "Issue") page, "Save". */
async function savePages(page, value) {
    const box = page.locator('input[name="pages"]:visible').first();
    await box.waitFor({timeout: T});
    const before = await box.inputValue();
    await box.fill(value);
    const form = page.locator('form').filter({has: page.locator('input[name="pages"]')}).last();
    const chosen = await form.locator('input[name="assignment"]').evaluateAll((els) => els.map((e) => `${e.checked ? '(o)' : '( )'} ${e.closest('label') ? e.closest('label').innerText.trim() : e.value}`)).catch(() => []);
    const answered = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answered;
    await idle(page).catch(() => {});
    await sleep(800);
    return {before, typed: value, assignment: chosen, save: r.status(), stored: (await r.json().catch(() => ({}))).pages};
}

/** "Publish" in the header, then each window's button until the publish call answers. */
async function publish(page, issueName) {
    const published = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 90_000});
    let done = false;
    published.then(() => { done = true; }, () => { done = true; });
    await controls(page).getByRole('button', {name: /^(Publish|Schedule For Publication)$/}).first().click();
    const windows = [];
    for (let i = 0; i < 6 && !done; i++) {
        const dlg = page.getByRole('dialog').last();
        const btn = dlg.getByRole('button', {name: /^(Confirm|Publish|Schedule For Publication)$/}).last();
        const shown = await btn.waitFor({state: 'visible', timeout: 15_000}).then(() => true).catch(() => false);
        if (done) break;
        if (!shown) continue;
        await sleep(1200);
        const stage = dlg.locator('select[name="versionStage"]');
        if (await stage.isVisible().catch(() => false)) {
            await stage.selectOption('VoR').catch(() => {});
            const minor = dlg.locator('select[name="versionIsMinor"]');
            if (await minor.isVisible().catch(() => false)) await minor.selectOption('false').catch(() => {});
            const assign = dlg.getByRole('radio', {name: 'Assign To Current/Back Issue', exact: true});
            if ((await assign.isVisible().catch(() => false)) && !(await assign.isChecked().catch(() => false))) {
                await assign.check();
                const select = dlg.locator('select[name="issueId"]');
                await expect(select).toBeVisible({timeout: T});
                await select.selectOption((await select.locator('option').filter({hasText: issueName}).first().getAttribute('value')) || '');
            }
            await sleep(400);
        }
        windows.push(flat(await dlg.innerText().catch(() => null), 300));
        await btn.click();
        await sleep(1500);
    }
    const r = await published;
    await idle(page).catch(() => {});
    await sleep(800);
    return {windows, publish: r.status()};
}

/** The generated JATS on the workflow's "JATS XML" page: its page elements, or that there are none. */
async function readJatsPages(page) {
    await openEntry(page, 'JATS XML');
    const xml = page.getByRole('dialog').filter({hasText: '<article'}).last();
    await xml.waitFor({timeout: T});
    await sleep(500);
    const text = await xml.innerText();
    return {found: text.match(/<(fpage|lpage|page-count)[^>]*>([^<]*<\/\w+>)?/g) || [], hasArticle: /<article/.test(text)};
}

/** Settings › Website › Appearance › "Advanced": the "Journal style sheet" uploaded, "Save". */
async function uploadStyleSheet(page, app, name, css) {
    const {WebsiteSettings} = require('../../../pages/AppearancePages.js');
    const site = new WebsiteSettings(page, app.contextPath, {locale: 'en'});
    await site.goto();
    const form = await site.open('advanced');
    const label = flat(await form.styleSheet.field.innerText().catch(() => null), 200);
    const upload = await form.styleSheet.choose({name, mimeType: 'text/css', buffer: Buffer.from(css)});
    const answered = page.waitForResponse((r) => /\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: T});
    await site.panel('advanced').getByRole('button', {name: 'Save', exact: true}).last().click();
    const save = (await answered).status();
    await idle(page).catch(() => {});
    await sleep(800);
    return {label, upload, save};
}

// Copied from ../full-issue-pdf-downloads-under-eidos/lib.js: the theme's plugin box and the "Theme" list.
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const GRID = '.pkp_controllers_grid[id^="component-grid-settings-plugins-settingsplugingrid-"]:visible';
const rowLoc = (page, id) => page.locator(GRID).first().locator(`tr.gridRow[id$="-row-${id}"]`).first();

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

/** Settings › Website › Appearance › "Theme": choose `label` in "Theme", "Save". Returns the select before and after. */
async function setTheme(page, app, label) {
    const panel = await openTab(page, app, 'appearance', 'theme');
    await panel.locator('select').first().waitFor({timeout: T});
    const before = await themeSelect(panel);
    await chooseTheme(panel, label);
    const save = await saveForm(page, panel);
    return {before, save, after: await themeSelect(panel)};
}

async function openPlugins(page, app) {
    const panel = await openTab(page, app, 'plugins');
    await page.locator(GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await sleep(400);
    return panel;
}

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

module.exports = {T, sleep, flat, controls, entryName, installLocale, tickUi, openPublic, readSummaries, readDrawn, openWorkflow, openEntry, unpublish, savePages, publish, readJatsPages, uploadStyleSheet, setTheme, openPlugins, pressBox};
