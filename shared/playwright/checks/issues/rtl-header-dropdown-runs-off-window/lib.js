// Helpers of walk.js (issue report docs/issues/U08-A29-rtl-header-dropdown-runs-off-window.md).
// Requiring this file runs nothing. Every helper presses what a person presses or types an
// address. installLocale and tickUi are copied from
// ../uzbek-subscription-texts-placeholders-raw/lib.js so this folder stands alone.
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) =>
    s == null
        ? s
        : String(s)
              .replace(/[\s ]+/g, ' ')
              .trim()
              .slice(0, n);

/** P1: Administration › Site Settings › Site Setup › Languages › "Install Locale": the boxes, "Save". */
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
    const rows = {};
    for (const c of codes) rows[c] = await list.cellTexts(c).catch((e) => String(e.message));
    return {labels, status: answer.status(), rows};
}

/** P2: Settings › Website › Setup › Languages: "UI" ticked on each row. */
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

/**
 * Step 4: Settings › Website › Setup › Navigation, "Primary Navigation Menu", drag `title` to the
 * top of "Assigned Menu Items", "Save". main: the Vue menu editor (U08's MenuWindow); 3.5: the
 * legacy window, a jQuery UI sortable list (`#pkpNavAssigned`).
 */
async function moveToTop(page, app, title, menu = 'Primary Navigation Menu') {
    const {NavigationTab, MenuWindow} = require('../../../pages/NavigationChromePages.js');
    const tab = new NavigationTab(page, app.contextPath, {locale: 'en'});
    await tab.goto();
    const link = tab.menuTitleLink(menu);
    await link.click();
    const vue = new MenuWindow(page);
    const legacy = page.locator('form#navigationMenuForm');
    await Promise.race([vue.editor.waitFor({timeout: T}), legacy.waitFor({timeout: T})]);
    if (await vue.editor.isVisible()) {
        await vue.waitOpen();
        const before = await vue.outline('assigned');
        const first = (await vue.titles('assigned'))[0];
        if (first !== title) await vue.drag('assigned', title, {panel: 'assigned', item: first, where: 'top'});
        await sleep(300);
        const after = await vue.outline('assigned');
        await vue.save();
        return {editor: 'vue', before, after};
    }
    // 3.5: the legacy sortable list
    const items = legacy.locator('#pkpNavAssigned > li');
    const outline = () =>
        legacy.locator('#pkpNavAssigned').evaluate((ul) =>
            [...ul.querySelectorAll('li')].map((li) => {
                const depth = li.parentElement.closest('li') ? '  ' : '';
                return depth + li.querySelector('.item_title').textContent.replace(/\s+/g, ' ').trim();
            })
        );
    const before = await outline();
    const from = items.filter({has: page.locator(':scope > .item .item_title', {hasText: new RegExp(`^\\s*${title}\\s*$`)})}).first();
    const to = items.first();
    const sb = await from.locator(':scope > .item').boundingBox();
    const tb = await to.locator(':scope > .item').boundingBox();
    await page.mouse.move(sb.x + 20, sb.y + sb.height / 2);
    await page.mouse.down();
    await page.mouse.move(sb.x + 22, sb.y + sb.height / 2 - 6, {steps: 5});
    await page.mouse.move(tb.x + 20, tb.y + 2, {steps: 25});
    await page.mouse.move(tb.x + 20, tb.y + 1, {steps: 5});
    await page.mouse.up();
    await sleep(300);
    const after = await outline();
    const saved = page.waitForResponse((r) => /update-?navigation-?menu/i.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await legacy.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    await idle(page).catch(() => {});
    return {editor: 'legacy', before, after, save: r ? r.status() : null};
}

/** The public home in a language, the window wide enough for the desktop menu. */
async function openHome(page, app, locale) {
    await page.setViewportSize({width: 1280, height: 900});
    const resp = await page.goto(app.url(`/index.php/${app.contextPath}/${locale}`));
    await idle(page).catch(() => {});
    // the theme's script makes the item a dropdown toggle on load (a button on main, the link on 3.5)
    await page.locator('#navigationPrimary > li > [data-toggle="dropdown"]').first().waitFor({timeout: T});
    return resp && resp.status();
}

/** Step 1: the sidebar's "Language" block, the entry for `locale` (its link names the locale in its address). */
async function chooseLanguage(page, app, locale) {
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto(app.url(`/index.php/${app.contextPath}/en`));
    await idle(page).catch(() => {});
    const link = page.locator(`.block_language a[href*="/user/setLocale/${locale}"]`).first();
    const used = await link.isVisible().catch(() => false);
    if (used) {
        const text = flat(await link.innerText());
        await Promise.all([page.waitForURL(new RegExp(`/${locale}(/|$|\\?)`), {timeout: T}), link.click()]);
        await idle(page).catch(() => {});
        await page.locator('#navigationPrimary > li > [data-toggle="dropdown"]').first().waitFor({timeout: T});
        return {by: 'language block', text, url: page.url()};
    }
    await openHome(page, app, locale);
    return {by: 'address (no language block)', url: page.url()};
}

/**
 * The header as measured: direction, the window, each top item's box, the gaps between items,
 * the dropdown item's list against its toggle and the window, its entries and how much of each
 * is past the window's edges, and the highlight bar of the entry pointed at or focused.
 */
async function measure(page, which = 'primary') {
    return page.evaluate((which) => {
        const box = (e) => {
            const b = e.getBoundingClientRect();
            return {l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width)};
        };
        const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : null);
        const vw = document.documentElement.clientWidth;
        const nav = document.querySelector(which === 'user' ? '#navigationUser' : '#navigationPrimary');
        const items = [...nav.children].map((li) => {
            const el = li.querySelector(':scope > a, :scope > button');
            const cs = getComputedStyle(el);
            return {text: t(el), tag: el.tagName, hasList: !!li.querySelector('ul'), ...box(el), ml: cs.marginLeft, mr: cs.marginRight};
        });
        // gaps between neighbours as they stand on screen (sorted by x)
        const byX = [...items].sort((a, b) => a.l - b.l);
        const gaps = byX.slice(1).map((x, i) => ({between: `${byX[i].text} | ${x.text}`, px: x.l - byX[i].r}));
        const li = [...nav.children].find((x) => x.querySelector('ul'));
        const toggle = li.querySelector(':scope > a, :scope > button');
        const ul = li.querySelector('ul');
        const u = box(ul);
        const tg = box(toggle);
        const shown = getComputedStyle(ul).display !== 'none' && u.r > 0 && u.l < vw + 2000 && u.l > -2000;
        const entries = [...ul.querySelectorAll('a')].map((a) => {
            const b = box(a);
            const range = document.createRange();
            range.selectNodeContents(a);
            const tr = range.getBoundingClientRect();
            return {
                text: t(a),
                l: b.l,
                r: b.r,
                textL: Math.round(tr.left),
                textR: Math.round(tr.right),
                pastRight: Math.max(0, Math.round(tr.right - vw)),
                pastLeft: Math.max(0, Math.round(-tr.left)),
            };
        });
        const active = document.activeElement && ul.contains(document.activeElement) ? document.activeElement : [...ul.querySelectorAll('a')].find((a) => a.matches(':hover'));
        let bar = null;
        if (active) {
            const cs = getComputedStyle(active);
            bar = {entry: t(active), borderLeft: `${cs.borderLeftWidth} ${cs.borderLeftColor}`, borderRight: `${cs.borderRightWidth} ${cs.borderRightColor}`, paddingLeft: cs.paddingLeft, paddingRight: cs.paddingRight};
        }
        const se = document.scrollingElement;
        return {
            lang: document.documentElement.lang,
            bodyDir: document.body.getAttribute('dir'),
            direction: getComputedStyle(document.body).direction,
            window: vw,
            pageScrollWidth: se.scrollWidth,
            canScrollSideways: se.scrollWidth > se.clientWidth,
            position: `${[...nav.children].indexOf(li) + 1}/${nav.children.length}`,
            items,
            gaps,
            toggle: {text: t(toggle), ...tg, expanded: toggle.getAttribute('aria-expanded')},
            list: {shown, ...u, cls: ul.className, inline: ul.getAttribute('style'), leftMinusToggleLeft: u.l - tg.l, rightMinusToggleRight: u.r - tg.r, pastWindowRight: Math.max(0, u.r - vw), pastWindowLeft: Math.max(0, -u.l)},
            entries,
            bar,
            focused: t(document.activeElement),
        };
    }, which);
}

/** Point at the item with a list, then at its first entry. */
async function pointAt(page, which = 'primary') {
    const nav = page.locator(which === 'user' ? '#navigationUser' : '#navigationPrimary');
    const li = nav.locator(':scope > li', {has: page.locator('ul')}).first();
    await li.locator(':scope > a, :scope > button').hover();
    await sleep(200);
    await li.locator('ul a').first().hover({force: true}).catch(() => {});
    await sleep(300);
}

/** On a freshly opened page: the pointer off the header, then Tab until the item with a list has focus. */
async function tabToToggle(page, which = 'primary') {
    await page.mouse.move(640, 880);
    const want = await page.evaluate((which) => {
        const nav = document.querySelector(which === 'user' ? '#navigationUser' : '#navigationPrimary');
        const li = [...nav.children].find((x) => x.querySelector('ul'));
        const el = li.querySelector(':scope > a, :scope > button');
        return el.id || null;
    }, which);
    let tabs = 0;
    for (; tabs < 60; tabs++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate((id) => document.activeElement && document.activeElement.id === id, want)) break;
    }
    return tabs + 1;
}

/** As tabToToggle, then Enter, then the Down arrow. */
async function openByKeyboard(page, which = 'primary') {
    const tabs = await tabToToggle(page, which);
    await page.keyboard.press('Enter');
    await sleep(300);
    await page.keyboard.press('ArrowDown');
    await sleep(300);
    return tabs;
}

module.exports = {T, sleep, flat, installLocale, tickUi, moveToTop, openHome, chooseLanguage, measure, pointAt, tabToToggle, openByKeyboard};
