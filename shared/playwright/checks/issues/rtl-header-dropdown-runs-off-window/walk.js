// Issue report docs/issues/U08-A29-rtl-header-dropdown-runs-off-window.md (U08 A29): in a
// right-to-left language (Arabic) the default theme's primary menu runs from the right, but an
// item's list still opens from the item's left edge rightwards, pointed at or opened from the
// keyboard; under the first (rightmost) item it runs past the window's right edge. OJS, OMP and
// OPS, on PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"), context
// `publicknowledge`. The kit builds nothing; every step is a screen. Helpers: ./lib.js.
//
//   P1 admin: "Install Locale": Arabic          P2 rvaca: Website › Setup › Languages: "UI" on it
//   1 signed out, 1280 wide: the "Language" block › Arabic
//   2 point at "About" (the dataset's last item, the leftmost in Arabic), then its first entry
//   3 freshly opened: Tab to "About", Enter, Down arrow
//   4 rvaca: Website › Setup › Navigation › "Primary Navigation Menu": "About" dragged to the top, "Save"
//   5 signed out, Arabic: point at "About" (now the rightmost item)   6 as 3
//   control: 2, 3, 5 and 6 in English
//
// Neighbour mode (`neighbour` as the script's argument, run alone, read-only, after the steps:
// fix in, then fix out, no reset between): what the fix must leave alone. In English the
// "About" list pointed at and from the keyboard, and rvaca's user menu (the username's list)
// in English and in Arabic, pointed at and from the keyboard; and the narrow window (390) in
// Arabic with the menu opened.
//
// Sequences mode (`sequences`, run alone, after the steps or on a reset fleet, where it sets the
// steps' state through the same screens first): in Arabic with "About" first, in one page load,
// open from the keyboard, close (Escape, or Enter on the item), then point at "About"; point at
// "About" and click it with the pointer still on it; reach "Contact" with the Down arrow and Enter;
// click the part of the "Contact" row still inside the window.
//
// Reset first:  npm run fleet-prep -- --feature issues-rtl1 --dataset 3 --reset
// Run (main):   PROBE_FEATURE=issues-rtl1 PROBE_AGENT=rtl1 bin/app-lock.sh exclusive <app> -- node bin/probe.js <app> shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/walk.js
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-rtl1-3_5 --dataset 3 --reset
//               PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-rtl1-3_5 PROBE_AGENT=rtl1 node bin/probe.js <app> shared/playwright/checks/issues/rtl-header-dropdown-runs-off-window/walk.js
// Facts: .reports/<feature>/rtl1/a29-facts[-neighbour][-<run>]-<app>.json
const {forEachApp, launch, signIn, signOut, screen, shot, record, serverLog, sql} = require('../../../probe');
const L = require('./lib');

const neighbour = process.argv.includes('neighbour');
const sequences = process.argv.includes('sequences');
const AR = 'ar';
const ABOUT = 'About';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js changes the dataset: run it on a dataset fleet');
    const log = serverLog(app);
    const from = log.mark();
    const facts = {app: app.name, line: app.line || 'main', run: process.env.PROBE_RUN || null, mode: neighbour ? 'neighbour' : sequences ? 'sequences' : 'steps'};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${k}: ${JSON.stringify(v).slice(0, 1500)}`);
    };
    const step = async (k, fn) => {
        try {
            fact(k, await fn());
        } catch (e) {
            fact(k, {error: L.flat(e.stack || e.message, 700)});
        }
    };
    const {page, close} = await launch(app);
    const scriptErrors = [];
    page.on('pageerror', (e) => scriptErrors.push(L.flat(e.message, 300)));
    page.on('console', (m) => m.type() === 'error' && scriptErrors.push(`console: ${L.flat(m.text(), 300)}`));
    const clip = {x: 0, y: 0, width: 1280, height: 480};
    const snap = async (name) => {
        await page.screenshot({path: (await shot(page, name, {viewport: true})), clip}).catch(() => {});
    };
    // One reading of the list: pointed at, then (page opened again) from the keyboard.
    const readList = async (locale, label, which = 'primary') => {
        await step(`${label} ${locale} pointed`, async () => {
            await L.openHome(page, app, locale);
            await L.pointAt(page, which);
            const m = await L.measure(page, which);
            await snap(`a29-${label}-${locale}-pointed`);
            return m;
        });
        await step(`${label} ${locale} keyboard`, async () => {
            await L.openHome(page, app, locale);
            const tabs = await L.openByKeyboard(page, which);
            const m = await L.measure(page, which);
            await snap(`a29-${label}-${locale}-keyboard`);
            return {tabs, ...m};
        });
    };
    try {
        if (sequences) {
            // The state the steps leave (Arabic offered, "About" first), set through the same screens when missing.
            const installed = sql(app, `select installed_locales from site`);
            if (!/"ar"/.test(installed)) {
                await signIn(page, 'admin');
                await step('S0 install Arabic', () => L.installLocale(page, [AR]));
                await signOut(page);
                await signIn(page, 'rvaca', {contextPath: app.contextPath});
                await step('S0 UI on Arabic', () => L.tickUi(page, app, [AR]));
                await step('S0 About to the top', () => L.moveToTop(page, app, ABOUT));
                await signOut(page);
            }
            // S1, S2: in one page load, open from the keyboard, close (Escape | Enter on "About" again),
            // then point at "About".
            for (const close of ['Escape', 'Enter']) {
                await step(`S-keyboard-close-${close}-then-pointed ar`, async () => {
                    await L.openHome(page, app, AR);
                    await L.tabToToggle(page);
                    await page.keyboard.press('Enter');
                    await L.sleep(300);
                    const opened = await L.measure(page);
                    await page.keyboard.press(close);
                    await L.sleep(300);
                    const closed = await L.measure(page);
                    await L.pointAt(page);
                    const m = await L.measure(page);
                    await snap(`a29-seq-keyboard-${close}-then-pointed-ar`);
                    return {openedList: opened.list, closedList: {cls: closed.list.cls, inline: closed.list.inline, expanded: closed.toggle.expanded}, focused: closed.focused, ...m};
                });
            }
            // S3: point at "About", then click it with the pointer still on it; then point at its first entry.
            await step('S-pointed-then-click ar', async () => {
                await L.openHome(page, app, AR);
                await L.pointAt(page);
                await page.locator('#navigationPrimary > li > [data-toggle="dropdown"]').first().click();
                await L.sleep(300);
                const onToggle = await L.measure(page);
                await page.locator('#navigationPrimary > li ul a').first().hover({force: true}).catch(() => {});
                await L.sleep(300);
                const onEntry = await L.measure(page);
                await snap(`a29-seq-pointed-click-ar`);
                return {onToggle, onEntry};
            });
            // S4: from the keyboard, "About" opened with Enter, then Tab to "Contact" (the list's last
            // entry), where focus sits, and Enter: which page opens.
            await step('S-keyboard-reach-last-entry ar', async () => {
                await L.openHome(page, app, AR);
                await L.tabToToggle(page);
                await page.keyboard.press('Enter');
                await L.sleep(300);
                const seen = [];
                let at = null;
                for (let i = 0; i < 8; i++) {
                    await page.keyboard.press('Tab');
                    await L.sleep(150);
                    const f = await page.evaluate(() => {
                        const e = document.activeElement;
                        const b = e.getBoundingClientRect();
                        return {text: e.textContent.trim(), l: Math.round(b.left), r: Math.round(b.right), scrollX: Math.round(window.scrollX), inList: !!e.closest('#navigationPrimary ul')};
                    });
                    seen.push(f.text);
                    if (/^(Contact|اتصال)/.test(f.text) || !f.inList) {
                        at = f;
                        break;
                    }
                }
                await snap('a29-seq-keyboard-contact-focused-ar');
                await Promise.all([page.waitForLoadState('load').catch(() => {}), page.keyboard.press('Enter')]);
                await L.sleep(800);
                return {focusedInTurn: seen, at, opened: page.url(), heading: L.flat(await page.locator('main h1, .pkp_structure_main h1').first().innerText().catch(() => null), 80)};
            });
            // S5: pointed at, a click on the part of the "Contact" row still inside the window.
            await step('S-click-visible-part-of-last-entry ar', async () => {
                await L.openHome(page, app, AR);
                await L.pointAt(page);
                const m = await L.measure(page);
                const last = page.locator('#navigationPrimary > li ul a').last();
                const box = await last.boundingBox();
                const x = Math.min(box.x + box.width, m.window) - 10;
                const y = box.y + box.height / 2;
                await page.mouse.move(m.toggle.l + 5, m.toggle.b - 3);
                await page.mouse.move(x, y, {steps: 10});
                const under = await page.evaluate(([x, y]) => {
                    const e = document.elementFromPoint(x, y);
                    return e && {tag: e.tagName, text: e.textContent.trim().slice(0, 40), href: e.getAttribute('href')};
                }, [x, y]);
                await Promise.all([page.waitForLoadState('load').catch(() => {}), page.mouse.click(x, y)]);
                await L.sleep(800);
                return {clickedAt: [Math.round(x), Math.round(y)], under, opened: page.url(), heading: L.flat(await page.locator('main h1, .pkp_structure_main h1').first().innerText().catch(() => null), 80)};
            });
        } else if (!neighbour) {
            // P1, P2
            await signIn(page, 'admin');
            await step('P1 install Arabic', () => L.installLocale(page, [AR]));
            await signOut(page);
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('P2 UI on Arabic', () => L.tickUi(page, app, [AR]));
            await signOut(page);
            // 1: the Language block
            await step('1 choose Arabic', () => L.chooseLanguage(page, app, AR));
            record('a29-home-ar', await screen(page));
            // 2, 3: the dataset's menu, "About" last (leftmost in Arabic)
            await readList(AR, 'about-last');
            await readList('en', 'about-last');
            // 4: "About" to the top
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('4 About to the top', () => L.moveToTop(page, app, ABOUT));
            await signOut(page);
            // 5, 6: "About" first (rightmost in Arabic)
            await readList(AR, 'about-first');
            await readList('en', 'about-first');
        } else {
            // English, "About" as the steps left it
            await readList('en', 'nb-about');
            await readList(AR, 'nb-about');
            // the user menu, signed in, both languages
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await readList('en', 'nb-user', 'user');
            await readList(AR, 'nb-user', 'user');
            await signOut(page);
            // the narrow window, Arabic, menu opened
            await step('nb narrow ar', async () => {
                await page.setViewportSize({width: 390, height: 900});
                await page.goto(app.url(`/index.php/${app.contextPath}/${AR}`));
                await page.locator('.pkp_site_nav_toggle').click();
                await L.sleep(400);
                const m = await page.evaluate(() => {
                    const box = (e) => {
                        const b = e.getBoundingClientRect();
                        return {l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top)};
                    };
                    const li = [...document.querySelectorAll('#navigationPrimary > li')].find((x) => x.querySelector('ul'));
                    const a = li.querySelector('ul a');
                    const cs = getComputedStyle(a);
                    return {item: box(li.querySelector(':scope > a, :scope > button')), firstEntry: {text: a.textContent.trim(), ...box(a), borderLeft: cs.borderLeftWidth, borderRight: cs.borderRightWidth, pl: cs.paddingLeft, pr: cs.paddingRight}};
                });
                await page.screenshot({path: await shot(page, 'a29-nb-narrow-ar', {viewport: true})});
                return m;
            });
        }
    } finally {
        fact('script errors', scriptErrors);
        fact('server log', log.since(from));
        record(`a29-facts${neighbour ? '-neighbour' : sequences ? '-sequences' : ''}`, facts);
        await close();
    }
});
