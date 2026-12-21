// Helpers of walk.js here. Requiring this file runs nothing. Every helper presses what a person
// presses, types an address, or reads what the screen shows. installLocale and tickUi are copied from
// ../rtl-header-dropdown-runs-off-window/lib.js, openWorkflow, openEntry and publish from
// ../rtl-toc-page-range-order/lib.js, so this folder stands alone.
const {expect} = require('@playwright/test');
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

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
                const img = s.querySelector('.cover img');
                const cover = img ? {...box(img.getBoundingClientRect()), b: Math.round(img.getBoundingClientRect().bottom), loaded: img.naturalWidth > 0} : null;
                const p = pages && text(pages);
                return {
                    cover,
                    pagesOverCover: !!(cover && p && p.r > cover.l && p.l < cover.r && p.t >= cover.t && p.t < cover.b),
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

const controls = (page) => page.locator('[data-cy="workflow-controls-right"]');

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

/** A picture to use as a cover: a portrait page in one dark colour with a title, drawn in a page of its own. */
async function drawCover(page) {
    const p = await page.context().newPage();
    try {
        await p.setViewportSize({width: 400, height: 560});
        await p.setContent('<body style="margin:0;background:#1f3a5f;color:#fff;font:700 40px sans-serif"><div style="padding:330px 30px 0">Cover picture</div></body>');
        return await p.screenshot({type: 'png'});
    } finally {
        await p.close();
    }
}

/** On the open "Publication Settings" (3.5: "Issue") page: "Cover Image" › "Upload File", then "Save". */
async function saveCover(page, buffer) {
    // The form keeps a hidden copy of the field for each other form language: the English one is on screen.
    const field = page.locator('.pkpFormField--upload').filter({has: page.locator('#issueEntry-coverImage-control-en')});
    const uploaded = page.waitForResponse((r) => /temporaryFiles/.test(r.url()) && r.request().method() === 'POST', {timeout: T});
    await field.locator('input[type=file]').first().setInputFiles({name: 'u13rtl-cover.png', mimeType: 'image/png', buffer});
    const upload = (await uploaded).status();
    await field.getByRole('textbox', {name: /Alternate text/i}).first().waitFor({timeout: T});
    await sleep(500);
    const form = page.locator('form').filter({has: page.locator('input[name="pages"]')}).last();
    const pages = await form.locator('input[name="pages"]').inputValue();
    const answered = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answered;
    await idle(page).catch(() => {});
    await sleep(800);
    return {upload, pages, save: r.status(), publication: new URL(r.url()).pathname.split('/').pop()};
}

module.exports = {T, sleep, flat, openWorkflow, openEntry, publish, drawCover, saveCover, installLocale, tickUi, openPublic, readSummaries, uploadStyleSheet};
