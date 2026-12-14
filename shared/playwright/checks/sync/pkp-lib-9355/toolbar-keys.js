// PR review check — pkp/pkp-lib#9355 (ui-library#991, pkp-lib#13374, ojs#5852): the rich-text editors'
// toolbar as one tab stop (WAI-ARIA toolbar pattern) and the one-line editors' "Formatting" button
// shown at all times. Drives the sync fleet, at the PR heads and (for the before-evidence) at the bases:
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all \
//     shared/playwright/checks/sync/pkp-lib-9355/toolbar-keys.js
//   LEGS=tab,arrows,…   runs only the named legs
//
// Every leg works on the Title & Abstract page of a scratch submission (manager), never saved:
//   tab        Tab from the Prefix box through Title, Subtitle and the Abstract, 14 presses, then Shift+Tab
//              back 14: where the focus lands each time (content of which editor, which toolbar button)
//   arrows     the Abstract's toolbar: Tab in, ArrowRight ×8, Home, End, ArrowLeft; Enter on "Bold";
//              Space on "Italic": where the focus is and whether the text turned bold/italic
//   formatting the Title's "Formatting" button by keyboard: Enter opens the floating bar, the arrows in it,
//              Enter on "Italic", Tab out of it, Shift+Tab out of it
//   mouse      the Subtitle's "Formatting" clicked with the mouse while the focus is elsewhere; then a click
//              into the Abstract, then on the page's heading: is the floating bar still open?
//   narrow     the window at 560 px wide: the Abstract's toolbar overflows; is a button still a tab stop,
//              and does Tab from the Subtitle reach it?
//   reopen     the Formatting popup opened and closed twice by keyboard, then the arrows in the Abstract
//   SOURCES=1  the legacy leg with js/pkp.min.js answered by the concatenated sources its registry lists
//              (registry/minifiedScripts.txt, as lib/pkp/tools/buildjs.sh compiles them): the bundle a
//              rebuild would give, where the committed bundle predates the PR
//   legacy     a legacy (pkp-lib SiteHandler) editor: Settings › Website › Setup › Navigation › "Add item",
//              "Custom Page", the "Content" box: Tab into its toolbar, the arrows, Enter on "Bold"
// No assertions: facts per leg go to result-<app>.json.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const ONLY = (process.env.LEGS || '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (leg) => !ONLY.length || ONLY.includes(leg);
const pause = (page, ms = 250) => page.waitForTimeout(ms);

// Where the focus is, in words: "content:<editor id>", "button:<name> [toolbar|popup] tabindex=…",
// "input:<name>", …
const focusAt = (page) =>
    page.evaluate(() => {
        let el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') {
            const ed = window.tinymce && window.tinymce.get(el.id.replace(/_ifr$/, ''));
            return `content:${el.id.replace(/_ifr$/, '')}${ed && ed.hasFocus() ? '' : ' (iframe, editor says no focus)'}`;
        }
        if (el === document.body) return 'body';
        const name =
            el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || '').trim().slice(0, 40) || el.name || el.id;
        const where = el.closest('.tox-tinymce-aux')
            ? ' [popup]'
            : el.closest('.tox-toolbar__primary')
              ? ` [toolbar of ${(el.closest('.tox-tinymce')?.previousElementSibling?.id || el.closest('.tox-tinymce')?.parentElement?.querySelector('textarea')?.id || '?')}]`
              : '';
        return `${el.tagName.toLowerCase()}:${name}${where} tabindex=${el.getAttribute('tabindex')}`;
    });

// Each editor's toolbar as the Tab key meets it: the buttons, which one is the tab stop, the role.
const toolbars = (page) =>
    page.evaluate(() =>
        [...document.querySelectorAll('.tox-tinymce')].map((c) => {
            const tb = c.querySelector('.tox-toolbar__primary');
            const btns = tb ? [...tb.querySelectorAll('.tox-tbtn, .tox-split-button')] : [];
            const header = c.querySelector('.tox-editor-header');
            return {
                editor: c.parentElement?.querySelector('textarea')?.id || c.previousElementSibling?.id || null,
                headerShown: !!header && header.getClientRects().length > 0,
                role: tb && tb.getAttribute('role'),
                groupRoles: tb ? [...tb.querySelectorAll('.tox-toolbar__group')].map((g) => g.getAttribute('role')) : [],
                buttons: btns.map((b) => `${b.getAttribute('aria-label') || b.innerText.trim()}${b.hasAttribute('disabled') ? ' (disabled)' : ''}${b.getAttribute('aria-disabled') === 'true' ? ' (aria-disabled)' : ''}=${b.getAttribute('tabindex')}`),
                tabStops: btns.filter((b) => b.getAttribute('tabindex') === '0').length,
            };
        }),
    );

const popupOpen = (page) =>
    page.evaluate(() => {
        const o = [...document.querySelectorAll('.tox-toolbar__overflow')].filter((e) => e.getClientRects().length);
        return o.length ? o.map((e) => [...e.querySelectorAll('.tox-tbtn')].map((b) => b.getAttribute('aria-label')).join(',')) : false;
    });

const press = async (page, key, n = 1) => {
    const seq = [];
    for (let i = 0; i < n; i++) {
        await page.keyboard.press(key);
        await pause(page, 150);
        seq.push(await focusAt(page));
    }
    return seq;
};

const content = (page, id) => page.evaluate((i) => window.tinymce.get(i).getContent(), id);

forEachApp(async (app) => {
    const T = tag('tb9355');
    const U = {mgr: `${T}mgr`, au: `${T}au`};
    await app.api.createContext({
        tag: T,
        users: [
            {username: U.mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U.au, roles: ['author'], givenName: 'Ann', familyName: 'Author'},
        ],
    });
    const sub = await app.api.createSubmission({tag: T, context: T, submitter: U.au, title: 'Toolbar keys', abstract: 'Seeded abstract words.'});
    const facts = {pins: {}, legs: {}};
    const {page, close} = await launch(app);
    page.on('pageerror', (e) => (facts.pageErrors = [...(facts.pageErrors || []), String(e).slice(0, 300)]));
    try {
        await signIn(page, U.mgr, {contextPath: T});
        const openTA = async () => {
            await page.goto(
                app.url(`/index.php/${T}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`),
            );
            await page.waitForFunction(
                () => window.tinymce && window.tinymce.get().length >= 3 && window.tinymce.get().every((e) => e.initialized),
                null,
                {timeout: 60_000},
            );
            await idle(page);
            await pause(page, 800);
        };
        const ids = async () => page.evaluate(() => window.tinymce.get().map((e) => e.id));
        const prefix = () => page.locator('[id^="titleAbstract-prefix-control"]').first();

        if (want('tab')) {
            await openTA();
            const L = (facts.legs.tab = {editors: await ids(), toolbars: await toolbars(page)});
            await prefix().focus();
            L.start = await focusAt(page);
            L.forward = await press(page, 'Tab', 14);
            L.back = await press(page, 'Shift+Tab', 14);
            await shot(page, `tab-${app.name}`);
        }

        if (want('arrows')) {
            await openTA();
            const L = (facts.legs.arrows = {});
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            L.abstractId = abs;
            // into the Abstract's toolbar: focus the Subtitle's content and Tab until a button of the Abstract's bar
            const sub2 = (await ids()).find((i) => /subtitle-control/.test(i));
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.toToolbar = [];
            for (let i = 0; i < 6; i++) {
                const f = (await press(page, 'Tab'))[0];
                L.toToolbar.push(f);
                if (f.includes(`[toolbar of ${abs}]`)) break;
            }
            L.right = await press(page, 'ArrowRight', 8);
            L.home = await press(page, 'Home');
            L.end = await press(page, 'End');
            L.left = await press(page, 'ArrowLeft');
            // select the abstract's text, then back to the bar's Bold by Shift+Tab and Home
            await page.frameLocator(`#${abs}_ifr`).locator('body').click();
            await page.keyboard.press('ControlOrMeta+a');
            L.shiftTabFromContent = await press(page, 'Shift+Tab');
            L.homeAgain = await press(page, 'Home');
            L.enterOnFirst = await press(page, 'Enter');
            L.afterEnterContent = await content(page, abs);
            L.rightToSecond = await press(page, 'ArrowRight');
            await page.keyboard.down(' ');
            await pause(page, 50);
            await page.keyboard.up(' ');
            await pause(page, 300);
            L.afterSpace = await focusAt(page);
            L.afterSpaceContent = await content(page, abs);
            L.tabOut = await press(page, 'Tab');
            L.toolbarsAfter = (await toolbars(page)).filter((t) => t.editor === abs);
        }

        if (want('formatting')) {
            await openTA();
            const L = (facts.legs.formatting = {});
            const title = (await ids()).find((i) => /-title-control/.test(i));
            await page.frameLocator(`#${title}_ifr`).locator('body').click();
            await page.keyboard.press('ControlOrMeta+a');
            L.tabToButton = await press(page, 'Tab');
            L.enter = await press(page, 'Enter');
            L.popupAfterEnter = await popupOpen(page);
            L.right = await press(page, 'ArrowRight', 2);
            L.enterOnItem = await press(page, 'Enter');
            L.popupAfterItem = await popupOpen(page);
            L.titleAfterItem = await content(page, title);
            L.tab = await press(page, 'Tab');
            L.popupAfterTab = await popupOpen(page);
            // again, leaving by Shift+Tab
            await page.frameLocator(`#${title}_ifr`).locator('body').click();
            await press(page, 'Tab');
            L.enter2 = await press(page, 'Enter');
            L.shiftTab = await press(page, 'Shift+Tab');
            L.popupAfterShiftTab = await popupOpen(page);
            // Escape from the popup
            await page.frameLocator(`#${title}_ifr`).locator('body').click();
            await press(page, 'Tab');
            await press(page, 'Enter');
            L.escape = await press(page, 'Escape');
            L.popupAfterEscape = await popupOpen(page);
            await shot(page, `formatting-${app.name}`);
        }

        if (want('mouse')) {
            await openTA();
            const L = (facts.legs.mouse = {});
            L.toolbars = (await toolbars(page)).map((t) => ({editor: t.editor, headerShown: t.headerShown}));
            await prefix().click();
            const fmt = page.getByRole('button', {name: 'Formatting'});
            L.formattingButtons = await fmt.count();
            // the Subtitle's Formatting (the second), with the focus in Prefix
            await fmt.nth(L.formattingButtons - 1).click();
            await pause(page, 400);
            L.afterClick = {focus: await focusAt(page), popup: await popupOpen(page)};
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            await page.frameLocator(`#${abs}_ifr`).locator('body').click();
            await pause(page, 400);
            L.afterAbstractClick = {focus: await focusAt(page), popup: await popupOpen(page)};
            await prefix().click();
            await pause(page, 400);
            L.afterPrefixClick = {focus: await focusAt(page), popup: await popupOpen(page)};
            await shot(page, `mouse-${app.name}`);
            // the Title's Formatting with the mouse, then the Subtitle's
            await fmt.first().click();
            await pause(page, 400);
            L.titleOpen = await popupOpen(page);
            await fmt.nth(L.formattingButtons - 1).click();
            await pause(page, 400);
            L.thenSubtitleOpen = {focus: await focusAt(page), popup: await popupOpen(page)};
            await shot(page, `mouse-two-${app.name}`);
            await page.mouse.click(5, 450);
            await pause(page, 400);
            L.afterOutsideClick = {focus: await focusAt(page), popup: await popupOpen(page)};
            await shot(page, `mouse2-${app.name}`);
        }

        if (want('narrow')) {
            await page.setViewportSize({width: 560, height: 900});
            await openTA();
            const L = (facts.legs.narrow = {});
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            L.toolbarAtLoad = (await toolbars(page)).filter((t) => t.editor === abs);
            const sub2 = (await ids()).find((i) => /subtitle-control/.test(i));
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabs = await press(page, 'Tab', 2);
            L.arrows = await press(page, 'End');
            L.enterOnMore = await press(page, 'Enter');
            L.popupAfterMore = await popupOpen(page);
            L.inMore = await press(page, 'ArrowRight', 2);
            L.tabInMore = await press(page, 'Tab');
            L.popupAfterTab = await popupOpen(page);
            // widen again: the bar re-renders
            await page.setViewportSize({width: 1280, height: 900});
            await pause(page, 800);
            L.toolbarAfterWiden = (await toolbars(page)).filter((t) => t.editor === abs);
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabsAfterWiden = await press(page, 'Tab', 2);
            L.arrowsAfterWiden = await press(page, 'ArrowRight', 3);
            await shot(page, `narrow-${app.name}`);
        }

        // the remembered button moves into the overflow when the window narrows (a zoom does the same)
        if (want('shrink')) {
            await page.setViewportSize({width: 1280, height: 900});
            await openTA();
            const L = (facts.legs.shrink = {});
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            const sub2 = (await ids()).find((i) => /subtitle-control/.test(i));
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabs = await press(page, 'Tab', 2);
            L.end = await press(page, 'End');
            L.tabOut = await press(page, 'Tab');
            await page.setViewportSize({width: 560, height: 900});
            await pause(page, 1000);
            L.toolbarNarrow = (await toolbars(page)).filter((t) => t.editor === abs);
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabsNarrow = await press(page, 'Tab', 3);
            L.shiftTabFromContent = await press(page, 'Shift+Tab');
            // and the other way: the tab stop on "More" when the window widens again
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabsNarrow2 = await press(page, 'Tab', 2);
            L.endNarrow = await press(page, 'End');
            L.tabOut2 = await press(page, 'Tab');
            await page.setViewportSize({width: 1280, height: 900});
            await pause(page, 1000);
            L.toolbarWide = (await toolbars(page)).filter((t) => t.editor === abs);
            await page.frameLocator(`#${sub2}_ifr`).locator('body').click();
            L.tabsWide = await press(page, 'Tab', 3);
            await shot(page, `shrink-${app.name}`);
        }

        // the "More" popup of a narrow Abstract bar: every button in it by keyboard? (its buttons sit in
        // two groups: "Insert/edit link" | "Bullet list", "Numbered list")
        if (want('more')) {
            await page.setViewportSize({width: 560, height: 900});
            await openTA();
            const L = (facts.legs.more = {});
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            await page.frameLocator(`#${abs}_ifr`).locator('body').click();
            await page.keyboard.press('ControlOrMeta+a');
            // into the bar: Alt+F10 (TinyMCE's own way, works at the base too), then End
            L.altF10 = await press(page, 'Alt+F10');
            L.end = await press(page, 'End');
            if (!L.end[0].includes('Reveal')) L.endByArrows = await press(page, 'ArrowRight', 4);
            L.enter = await press(page, 'Enter');
            L.popup = await popupOpen(page);
            L.right = await press(page, 'ArrowRight', 2);
            L.down = await press(page, 'ArrowDown');
            L.tab = await press(page, 'Tab');
            L.popupAfterTab = await popupOpen(page);
            L.tab2 = await press(page, 'Tab');
            L.enterOnIt = await press(page, 'Enter');
            L.abstract = await content(page, abs);
            await shot(page, `more-${app.name}`);
            await page.setViewportSize({width: 1280, height: 900});
        }

        if (want('reopen')) {
            await openTA();
            const L = (facts.legs.reopen = {});
            const title = (await ids()).find((i) => /-title-control/.test(i));
            for (let r = 0; r < 2; r++) {
                await page.frameLocator(`#${title}_ifr`).locator('body').click();
                await press(page, 'Tab');
                await press(page, 'Enter');
                await press(page, 'Escape');
            }
            L.toolbars = await toolbars(page);
        }

        // round 2: the execCommand wrapper (skip_focus while a button has the focus). The mouse: a click on
        // "Bold" in the Abstract's bar, then typing; the keyboard: Enter on "Bold", Escape, typing; Enter on
        // "Insert/edit link", the URL typed, Enter: where the focus lands and what the text holds.
        if (want('commands')) {
            await page.setViewportSize({width: 1280, height: 900});
            await openTA();
            const L = (facts.legs.commands = {});
            const abs = (await ids()).find((i) => /abstract-control/.test(i));
            const body = page.frameLocator(`#${abs}_ifr`).locator('body');
            const bar = page.locator('.tox-tinymce').filter({has: page.locator(`#${abs}_ifr`)});
            await body.click();
            await page.keyboard.press('ControlOrMeta+End');
            await page.keyboard.type(' plain');
            await bar.getByRole('button', {name: 'Bold'}).click();
            await pause(page, 300);
            L.mouseBoldFocus = await focusAt(page);
            await page.keyboard.type(' clicked');
            L.mouseBoldContent = await content(page, abs);
            // the keyboard
            await page.keyboard.press('ControlOrMeta+End');
            L.toBar = await press(page, 'Shift+Tab');
            L.home = await press(page, 'Home');
            L.enterBold = await press(page, 'Enter');
            // back to the text by Tab (Escape closes the side panel: escape.js)
            L.tabBack = await press(page, 'Tab');
            await page.keyboard.type(' keyed');
            L.keyBoldContent = await content(page, abs);
            // the link dialog by keyboard
            await page.keyboard.press('ControlOrMeta+a');
            await press(page, 'Shift+Tab');
            await press(page, 'Home');
            const toLink = [];
            for (let i = 0; i < 6; i++) {
                const f = (await press(page, 'ArrowRight'))[0];
                toLink.push(f);
                if (/Insert\/edit link/.test(f)) break;
            }
            L.toLink = toLink;
            L.enterLink = await press(page, 'Enter');
            L.dialog = await page.locator('.tox-dialog').count();
            await page.keyboard.type('https://example.org/');
            L.enterInDialog = await press(page, 'Enter');
            L.linkContent = await content(page, abs);
            L.typedAfterLink = await (async () => { await page.keyboard.type('Z'); return content(page, abs); })();
            await shot(page, `commands-${app.name}`);
        }

        if (want('legacymouse')) {
            await page.setViewportSize({width: 1280, height: 900});
            const L = (facts.legs.legacymouse = {});
            const {NavigationTab} = require('../../../pages/NavigationChromePages');
            const nav = new NavigationTab(page, T);
            await nav.goto();
            const win = await nav.addItem();
            await win.typeSelect.selectOption({label: 'Custom Page'});
            await pause(page, 800);
            const id = await page.locator('textarea[name="content[en]"]').getAttribute('id');
            await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: 30_000});
            L.hasPattern = await page.evaluate(() => typeof $.pkp.controllers.SiteHandler.prototype.applyToolbarKeyboardPattern);
            const bar = page.locator('.tox-tinymce').filter({has: page.locator(`#${id}_ifr`)});
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.type('Legacy plain');
            await bar.getByRole('button', {name: 'Bold'}).click();
            await pause(page, 300);
            L.mouseBoldFocus = await focusAt(page);
            await page.keyboard.type(' clicked');
            L.mouseBoldContent = await content(page, id);
            await page.keyboard.press('ControlOrMeta+End');
            await press(page, 'Shift+Tab');
            await press(page, 'Home');
            L.enterBold = await press(page, 'Enter');
            L.escape = await press(page, 'Escape');
            await page.keyboard.type(' keyed');
            L.keyBoldContent = await content(page, id);
            await shot(page, `legacymouse-${app.name}`);
        }

        if (want('legacy')) {
            await page.setViewportSize({width: 1280, height: 900});
            const L = (facts.legs.legacy = {sources: !!process.env.SOURCES});
            if (process.env.SOURCES) {
                const fs = require('fs');
                const path = require('path');
                const files = fs.readFileSync(path.join(app.root, 'registry/minifiedScripts.txt'), 'utf8').split('\n').filter((l) => /^[^#\s]/.test(l));
                const body = files.map((f) => fs.readFileSync(path.join(app.root, f.trim()), 'utf8')).join(';\n');
                await page.route('**/js/pkp.min.js*', (route) => route.fulfill({status: 200, contentType: 'application/javascript', body}));
            }
            L.bundleLoaded = null;
            page.on('response', (r) => { if (/pkp\.min\.js/.test(r.url())) L.bundleLoaded = r.url(); });
            const {NavigationTab} = require('../../../pages/NavigationChromePages');
            const nav = new NavigationTab(page, T);
            await nav.goto();
            const win = await nav.addItem();
            await win.typeSelect.selectOption({label: 'Custom Page'});
            await pause(page, 800);
            const ta = page.locator('textarea[name="content[en]"]');
            const id = await ta.getAttribute('id');
            await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: 30_000});
            L.editor = id;
            L.toolbars = (await toolbars(page)).filter((t) => t.editor === id);
            // Tab into the bar from the Path box (the field before "Content")
            await page.locator('input[name="path"]').focus();
            L.fromPath = await press(page, 'Tab', 4);
            L.shiftBack = await press(page, 'Shift+Tab', 4);
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await page.keyboard.type('Legacy words');
            await page.keyboard.press('ControlOrMeta+a');
            L.shiftTabFromContent = await press(page, 'Shift+Tab');
            L.right = await press(page, 'ArrowRight', 6);
            L.home = await press(page, 'Home');
            L.enterOnFirst = await press(page, 'Enter');
            L.contentAfter = await content(page, id);
            L.tabFromBar = await press(page, 'Tab');
            // Tab after Enter on a button that opens a menu ("Insert Tag") and one that opens a dialog
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await press(page, 'Shift+Tab');
            L.endToTag = await press(page, 'End');
            L.enterOnTag = await press(page, 'Enter');
            L.escapeFromTag = await press(page, 'Escape');
            L.hasPattern = await page.evaluate(() => typeof $.pkp.controllers.SiteHandler.prototype.applyToolbarKeyboardPattern);
            // the tab stop left on "Insert Tag", the last button, then the window narrowed
            await page.frameLocator(`#${id}_ifr`).locator('body').click();
            await press(page, 'Shift+Tab');
            await press(page, 'End');
            await press(page, 'Tab');
            await page.setViewportSize({width: 560, height: 900});
            await pause(page, 1000);
            L.toolbarsNarrow = (await toolbars(page)).filter((t) => t.editor === id);
            await page.locator('input[name="path"]').focus();
            L.fromPathNarrow = await press(page, 'Tab', 2);
            await page.setViewportSize({width: 1280, height: 900});
            await shot(page, `legacy-${app.name}`);
        }
    } catch (e) {
        facts.error = String(e).slice(0, 800);
        await shot(page, `error-${app.name}`).catch(() => {});
    } finally {
        facts.pins = await page
            .evaluate(() => ({tinymce: window.tinymce && window.tinymce.majorVersion + '.' + window.tinymce.minorVersion}))
            .catch(() => ({}));
        record(`result-${app.name}`, facts);
        await close();
    }
});
