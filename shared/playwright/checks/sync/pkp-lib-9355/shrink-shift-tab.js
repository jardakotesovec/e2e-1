// PR review check, round 3 — pkp/pkp-lib#9355: Shift+Tab from the "Abstract"'s text after the window narrows and
// the button last reached with the keys moves into "More" (U77's OMP test author, T-omp-2: the focus went to the
// workflow panel instead of "More").
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js omp shared/playwright/checks/sync/pkp-lib-9355/shrink-shift-tab.js
//
// Legs (Title & Abstract, manager; 1280 × 900, then 560 × 900), each on a page opened afresh, REMEMBER the button
// reached with the arrows before the window narrows:
//   tabout   Shift+Tab into the bar, arrows to REMEMBER, Tab out to the text, narrow, Shift+Tab
//   click    the same, then a click into the text after narrowing, Shift+Tab
//   altclick Alt+F10, the component's own keys to REMEMBER (ArrowRight within a group, Tab between groups: works at
//            the base too), a click back into the text, narrow: where is the focus? (LEGS=altclick for the base)
// Each records every .tox-tbtn with tabindex 0 in the document (where it sits, visible or not) before the key.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const pause = (page, ms = 250) => page.waitForTimeout(ms);
const focusAt = (page) =>
    page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') return `content:${el.id.replace(/_ifr$/, '')}`;
        if (el === document.body) return 'body';
        const name = el.getAttribute('aria-label') || (el.innerText || '').trim().slice(0, 30) || el.id;
        const where = el.closest('.tox-tinymce-aux') ? ' [aux]' : el.closest('.tox-toolbar__primary') ? ' [toolbar]' : ` [${el.getAttribute('role') || el.tagName}]`;
        return `${el.tagName.toLowerCase()}:${name}${where}`;
    });
const stops = (page) =>
    page.evaluate(() =>
        [...document.querySelectorAll('.tox-tbtn[tabindex="0"], .tox-split-button[tabindex="0"]')].map((b) => ({
            name: b.getAttribute('aria-label'),
            in: b.closest('.tox-tinymce-aux') ? 'aux' : b.closest('.tox-toolbar__primary') ? 'primary' : b.closest('.tox-toolbar__overflow') ? 'overflow' : 'other',
            visible: b.getClientRects().length > 0,
            connected: b.isConnected,
        })),
    );

forEachApp(async (app) => {
    const T = tag('sst9355');
    const U = {mgr: `${T}mgr`, au: `${T}au`};
    await app.api.createContext({tag: T, users: [{username: U.mgr, roles: ['manager'], givenName: 'Mia', familyName: 'M'}, {username: U.au, roles: ['author'], givenName: 'Ann', familyName: 'A'}]});
    const sub = await app.api.createSubmission({tag: T, context: T, submitter: U.au, title: 'Shrink keys', abstract: 'Seeded abstract words.'});
    const facts = {legs: {}};
    const {page, close} = await launch(app);
    try {
        await signIn(page, U.mgr, {contextPath: T});
        for (const remember of (process.env.REMEMBER || 'Insert/edit link,Bold,Numbered list').split(',')) {
            for (const leg of (process.env.LEGS || 'tabout,click,altclick').split(',')) {
                await page.setViewportSize({width: 1280, height: 900});
                await page.goto(app.url(`/index.php/${T}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`));
                await page.waitForFunction(() => window.tinymce && window.tinymce.get().length >= 3 && window.tinymce.get().every((e) => e.initialized), null, {timeout: 60_000});
                await idle(page);
                await pause(page, 800);
                const abs = await page.evaluate(() => window.tinymce.get().map((e) => e.id).find((i) => /abstract-control/.test(i)));
                const L = (facts.legs[`${remember}/${leg}`] = {});
                await page.frameLocator(`#${abs}_ifr`).locator('body').click();
                if (leg === 'altclick') {
                    await page.keyboard.press('Alt+F10');
                    await pause(page);
                    for (let n = 0; n < 10 && !(await focusAt(page)).includes(remember); n++) {
                        await page.keyboard.press('ArrowRight');
                        await pause(page, 100);
                        if ((await focusAt(page)).includes(remember)) break;
                        if (n % 4 === 3) await page.keyboard.press('Tab');
                    }
                    L.remembered = await focusAt(page);
                    await page.frameLocator(`#${abs}_ifr`).locator('body').click();
                    await pause(page);
                    L.tabOut = await focusAt(page);
                } else {
                await page.keyboard.press('Shift+Tab');
                await page.keyboard.press('Home');
                for (let n = 0; n < 8 && !(await focusAt(page)).includes(remember); n++) {
                    await page.keyboard.press('ArrowRight');
                    await pause(page, 100);
                }
                L.remembered = await focusAt(page);
                L.tabOut = (await page.keyboard.press('Tab'), await pause(page), await focusAt(page));
                }
                await page.setViewportSize({width: 560, height: 900});
                await pause(page, 1200);
                if (leg === 'click') await page.frameLocator(`#${abs}_ifr`).locator('body').click();
                await pause(page);
                L.before = await focusAt(page);
                L.stops = await stops(page);
                await page.keyboard.press('Shift+Tab');
                await pause(page);
                L.shiftTab = await focusAt(page);
                await shot(page, `${leg}-${remember.replace(/\W+/g, '')}-${app.name}`);
            }
        }
    } catch (e) {
        facts.error = String(e).slice(0, 800);
    } finally {
        record(`result-${app.name}`, facts);
        await close();
    }
});
