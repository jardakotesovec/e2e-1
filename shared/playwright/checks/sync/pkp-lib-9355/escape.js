// PR review check, round 2 — pkp/pkp-lib#9355: Escape on a toolbar button after a button ran its command
// by keyboard. Round 2's `execCommand` wrapper keeps the focus on the button (`skip_focus`); does Escape
// still take the focus back into the text, or does it reach the side panel around the form?
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-9355/escape.js
//
// Legs, on the Abstract of a scratch submission's Title & Abstract page (manager), never saved:
//   plain     Shift+Tab from the text to "Bold", Escape
//   entered   Shift+Tab to "Bold", Enter, Escape
//   unwrapped the same as "entered" with the editor's own execCommand put back (the PR's wrapper withheld)
//   altf10    Alt+F10 (TinyMCE's own way in), Enter on "Bold", Escape
//   altplain  Alt+F10, Escape at once (the same at the base, where Tab does not reach the bar)
//   fixed     "plain" with the fix tried (fix-escape.diff): a capture listener on the editor's container that
//             answers Escape on a toolbar button with editor.focus() and stops the key there
//   legacy    the Navigation "Add item" window's "Content" box (legacy editor): Shift+Tab, Enter, Escape
// Each leg records the focus after each key, whether the editor still exists, the panel or window still open.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const pause = (page, ms = 250) => page.waitForTimeout(ms);
const focusAt = (page) =>
    page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') return `content:${el.id.replace(/_ifr$/, '')}`;
        if (el === document.body) return 'body';
        const name = el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || '').trim().slice(0, 40) || el.name || el.id;
        const where = el.closest('.tox-tinymce-aux') ? ' [aux]' : el.closest('.tox-toolbar__primary') ? ' [toolbar]' : '';
        return `${el.tagName.toLowerCase()}:${name}${where}`;
    });
const press = async (page, key) => {
    await page.keyboard.press(key);
    await pause(page);
    return focusAt(page);
};

forEachApp(async (app) => {
    const T = tag('esc9355');
    const U = {mgr: `${T}mgr`, au: `${T}au`};
    await app.api.createContext({
        tag: T,
        users: [
            {username: U.mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U.au, roles: ['author'], givenName: 'Ann', familyName: 'Author'},
        ],
    });
    const sub = await app.api.createSubmission({tag: T, context: T, submitter: U.au, title: 'Escape keys', abstract: 'Seeded abstract words.'});
    const facts = {legs: {}};
    const {page, close} = await launch(app);
    try {
        await signIn(page, U.mgr, {contextPath: T});
        const openTA = async () => {
            await page.goto(
                app.url(`/index.php/${T}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`),
            );
            await page.waitForFunction(() => window.tinymce && window.tinymce.get().length >= 3 && window.tinymce.get().every((e) => e.initialized), null, {timeout: 60_000});
            await idle(page);
            await pause(page, 800);
            return page.evaluate(() => window.tinymce.get().map((e) => e.id).find((i) => /abstract-control/.test(i)));
        };
        const state = (id) =>
            page.evaluate((i) => ({
                editor: !!(window.tinymce && window.tinymce.get(i)),
                panelOpen: !!document.querySelector('[role="dialog"]'),
                url: location.search.replace(/workflowSubmissionId=\d+/, 'workflowSubmissionId=…').slice(0, 120),
            }), id);
        for (const leg of (process.env.LEGS || 'plain,entered,unwrapped,altf10,altplain,fixed').split(',')) {
            const id = await openTA();
            const L = (facts.legs[leg] = {});
            if (leg === 'unwrapped') {
                L.unwrapped = await page.evaluate((i) => {
                    const ed = window.tinymce.get(i);
                    const own = Object.getPrototypeOf(ed).execCommand;
                    const was = ed.execCommand !== own;
                    ed.execCommand = own;
                    return was;
                }, id);
            }
            if (leg === 'fixed') {
                await page.evaluate((i) => {
                    const ed = window.tinymce.get(i);
                    const container = ed.getContainer();
                    const toolbar = container.querySelector('.tox-toolbar__primary');
                    container.addEventListener('keydown', (event) => {
                        if (event.key !== 'Escape' || !toolbar.contains(event.target)) return;
                        ed.focus();
                        event.preventDefault();
                        event.stopImmediatePropagation();
                    }, true);
                }, id);
            }
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.press('ControlOrMeta+a');
            L.in = await press(page, /^alt/.test(leg) ? 'Alt+F10' : 'Shift+Tab');
            if (!['plain', 'fixed', 'altplain'].includes(leg)) {
                L.enter = await press(page, 'Enter');
                L.content = await page.evaluate((i) => window.tinymce.get(i).getContent(), id);
            }
            L.escape = await press(page, 'Escape');
            L.after = await state(id);
            await shot(page, `${leg}-${app.name}`);
        }
        // legacy editor (SiteHandler), in a legacy modal window
        if (!process.env.LEGS) {
            const L = (facts.legs.legacy = {});
            const {NavigationTab} = require('../../../pages/NavigationChromePages');
            const nav = new NavigationTab(page, T);
            await nav.goto();
            const win = await nav.addItem();
            await win.typeSelect.selectOption({label: 'Custom Page'});
            await pause(page, 800);
            const id = await page.locator('textarea[name="content[en]"]').getAttribute('id');
            await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: 30_000});
            L.minified = await page.evaluate(() => !!document.querySelector('script[src*="pkp.min.js"]'));
            L.hasPattern = await page.evaluate(() => typeof $.pkp.controllers.SiteHandler.prototype.applyToolbarKeyboardPattern);
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.type('Legacy words');
            await page.keyboard.press('ControlOrMeta+a');
            L.in = await press(page, 'Shift+Tab');
            L.enter = await press(page, 'Enter');
            L.escape = await press(page, 'Escape');
            L.after = await page.evaluate((i) => ({editor: !!window.tinymce.get(i), windowOpen: !!document.querySelector('.pkp_modal.is_visible, .pkp_modal_panel')}), id);
            await shot(page, `legacy-${app.name}`);
            // the same window, the bar reached with Alt+F10 (the component's own key; works at the base and on a
            // stale compiled bundle): does Escape on a button reach the window (its "data changed" question)?
            L.asked = [];
            page.on('dialog', (d) => { L.asked.push(`${d.type()}: ${d.message()}`); d.dismiss().catch(() => {}); });
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.press('End');
            L.alt = await press(page, 'Alt+F10');
            L.altEscape = await press(page, 'Escape');
            await pause(page, 800);
            L.altAfter = await page.evaluate((i) => ({editor: !!window.tinymce.get(i), windowOpen: !!document.querySelector('.pkp_modal.is_visible, .pkp_modal_panel')}), id);
        }
    } catch (e) {
        facts.error = String(e).slice(0, 800);
        await shot(page, `error-${app.name}`).catch(() => {});
    } finally {
        record(`result-${app.name}`, facts);
        await close();
    }
});
