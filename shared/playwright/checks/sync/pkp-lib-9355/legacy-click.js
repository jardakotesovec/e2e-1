// PR review check, round 2 — pkp/pkp-lib#9355 (pkp-lib#13374 `c77266acd9`): the legacy editors' execCommand
// wrapper adds `skip_focus` whenever a toolbar button has the focus, with no check that the button was used by
// keyboard. A mouse click on "Bold" while the focus sits on another button of the bar then leaves the focus
// there, and the words typed next go nowhere. (From the regression reader rr9355b's S1.)
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-9355/legacy-click.js
//
// Needs an app whose js/pkp.min.js carries the wrapper (OJS at ojs#5852 `b8635e897a`). The Navigation "Add item"
// window, "Custom Page", the "Content" box; three variants on a fresh window each:
//   head      as served
//   base      the wrapper withheld (TinyMCE's own execCommand)
//   fixed     fix-legacy-click.diff emulated: the wrapper only when the last input was a key
// Each: type "Legacy plain", Shift+Tab (the focus on "Copy"), click "Bold", type " clicked"; then a keyboard leg:
// Shift+Tab, Home, Enter (on "Copy"), ArrowRight ×3 to "Bold", Enter: does the focus stay on the button?
const {forEachApp, launch, signIn, record, shot, tag} = require('../../../probe');

const pause = (page, ms = 250) => page.waitForTimeout(ms);
const focusAt = (page) =>
    page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') return `content:${el.id.replace(/_ifr$/, '')}`;
        if (el === document.body) return 'body';
        const name = el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || '').trim().slice(0, 40) || el.name || el.id;
        return `${el.tagName.toLowerCase()}:${name}${el.closest('.tox-toolbar__primary') ? ' [toolbar]' : ''}`;
    });
const press = async (page, key) => {
    await page.keyboard.press(key);
    await pause(page, 200);
    return focusAt(page);
};

forEachApp(async (app) => {
    const T = tag('lc9355');
    await app.api.createContext({tag: T, users: [{username: `${T}mgr`, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'}]});
    const facts = {legs: {}};
    const {page, close} = await launch(app);
    try {
        await signIn(page, `${T}mgr`, {contextPath: T});
        const {NavigationTab} = require('../../../pages/NavigationChromePages');
        for (const variant of ['head', 'base', 'fixed']) {
            await page.goto('about:blank');
            const nav = new NavigationTab(page, T);
            await nav.goto();
            const win = await nav.addItem();
            await win.typeSelect.selectOption({label: 'Custom Page'});
            await pause(page, 800);
            const id = await page.locator('textarea[name="content[en]"]').getAttribute('id');
            await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: 30_000});
            await pause(page, 500);
            const L = (facts.legs[variant] = {});
            L.wrapped = await page.evaluate((i) => Object.prototype.hasOwnProperty.call(window.tinymce.get(i), 'execCommand'), id);
            if (variant !== 'head') {
                await page.evaluate(
                    ({i, fixed}) => {
                        const ed = window.tinymce.get(i);
                        delete ed.execCommand;
                        if (!fixed) return;
                        // the fix: the same flag the Vue editors keep
                        let isUsingKeyboard = false;
                        document.addEventListener('keydown', () => (isUsingKeyboard = true), true);
                        document.addEventListener('pointerdown', () => (isUsingKeyboard = false), true);
                        const toolbar = ed.getContainer().querySelector('.tox-toolbar__primary');
                        const execCommand = ed.execCommand.bind(ed);
                        ed.execCommand = (command, ui, value, args) =>
                            execCommand(command, ui, value, isUsingKeyboard && toolbar.contains(document.activeElement) ? {...args, skip_focus: true} : args);
                    },
                    {i: id, fixed: variant === 'fixed'},
                );
            }
            const bar = page.locator('.tox-tinymce').filter({has: page.locator(`#${id}_ifr`)});
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.type('Legacy plain');
            L.shiftTab = await press(page, 'Shift+Tab');
            await bar.getByRole('button', {name: 'Bold'}).click();
            await pause(page, 300);
            L.afterClick = await focusAt(page);
            await page.keyboard.type(' clicked');
            await pause(page, 300);
            L.content = await page.evaluate((i) => window.tinymce.get(i).getContent(), id);
            // the keyboard still keeps the focus on the button
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.press('ControlOrMeta+a');
            L.kbIn = await press(page, 'Shift+Tab');
            await press(page, 'Home');
            for (let n = 0; n < 3; n++) L.kbTo = await press(page, 'ArrowRight');
            L.kbEnter = await press(page, 'Enter');
            L.kbContent = await page.evaluate((i) => window.tinymce.get(i).getContent(), id);
            await shot(page, `legacy-click-${variant}-${app.name}`);
        }
    } catch (e) {
        facts.error = String(e).slice(0, 800);
    } finally {
        record(`result-${app.name}`, facts);
        await close();
    }
});
