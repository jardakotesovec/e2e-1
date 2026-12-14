// rr9355a: regression read of pkp-lib#9355 (ui-library#991). S1 (Tab in the overflow drawer), S2 (arrows in an
// RTL toolbar, emulated: no RTL locale is installed on the fleet), S3 (Enter on "Insert/edit link").
// Each leg runs twice: "head" as served, and "base" with only the PR's document-level keydown/keyup listener
// withheld (an init script that skips the addEventListener call whose handler names `.tox-tinymce-aux`);
// for S2 "base" also withholds the container-level arrow listener (its handler names `ArrowRight`).
// Run: PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-9355/drawer-rtl.js
const path = require('path');
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const pause = (page, ms = 200) => page.waitForTimeout(ms);

const focusAt = (page) =>
    page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') return `content:${el.id.replace(/_ifr$/, '')}`;
        if (el === document.body) return 'body';
        const name = el.getAttribute('aria-label') || el.getAttribute('title') || (el.innerText || '').trim().slice(0, 40) || el.name || el.id;
        const where = el.closest('.tox-dialog') ? ' [dialog]' : el.closest('.tox-tinymce-aux') ? ' [aux]' : el.closest('.tox-toolbar__primary') ? ' [toolbar]' : '';
        return `${el.tagName.toLowerCase()}:${name}${where}`;
    });
const press = async (page, key, n = 1) => {
    const seq = [];
    for (let i = 0; i < n; i++) {
        await page.keyboard.press(key);
        await pause(page);
        seq.push(await focusAt(page));
    }
    return seq;
};
const drawer = (page) =>
    page.evaluate(() => {
        const o = [...document.querySelectorAll('.tox-tinymce-aux .tox-toolbar__overflow')].filter((e) => e.getClientRects().length);
        return o.length ? o.map((e) => [...e.querySelectorAll('.tox-toolbar__group')].map((g) => [...g.querySelectorAll('.tox-tbtn')].map((b) => b.getAttribute('aria-label')).join('+')).join(' | ')) : false;
    });
// Visual order of the Abstract's toolbar buttons, left to right
const visual = (page, id) =>
    page.evaluate((i) => {
        const c = document.getElementById(i).parentElement.querySelector('.tox-tinymce') || document.querySelector(`#${i} ~ .tox-tinymce`);
        return [...c.querySelectorAll('.tox-toolbar__primary .tox-tbtn')].map((b) => [b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().left)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    }, id);

const withhold = (needles) => `(() => {
    const needles = ${JSON.stringify(needles)};
    const orig = EventTarget.prototype.addEventListener;
    window.__withheld = [];
    EventTarget.prototype.addEventListener = function (type, fn, opts) {
        if ((type === 'keydown' || type === 'keyup') && (opts === true || (opts && opts.capture)) && typeof fn === 'function') {
            const src = String(fn);
            if (needles.some((n) => src.includes(n))) { window.__withheld.push(type + ':' + needles.find((n) => src.includes(n))); return; }
        }
        return orig.call(this, type, fn, opts);
    };
})();`;

forEachApp(async (app) => {
    const T = tag('rr9355a');
    const U = {mgr: `${T}mgr`, au: `${T}au`};
    await app.api.createContext({tag: T, users: [{username: U.mgr, roles: ['manager']}, {username: U.au, roles: ['author']}]});
    const sub = await app.api.createSubmission({tag: T, context: T, submitter: U.au, title: 'Drawer keys', abstract: 'Seeded abstract words.'});
    const facts = {};
    const url = app.url(`/index.php/${T}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`);

    const run = async (mode) => {
        const F = (facts[mode] = {});
        const {page, close} = await launch(app);
        page.on('pageerror', (e) => (F.pageErrors = [...(F.pageErrors || []), String(e).slice(0, 200)]));
        try {
            if (mode === 'base') await page.addInitScript(withhold(['.tox-tinymce-aux']));
            if (mode === 'baseRtl') await page.addInitScript(withhold(['.tox-tinymce-aux', 'ArrowRight']));
            await signIn(page, U.mgr, {contextPath: T});
            const open = async (width) => {
                await page.setViewportSize({width, height: 900});
                await page.goto(url);
                await page.waitForFunction(() => window.tinymce && window.tinymce.get().length >= 3 && window.tinymce.get().every((e) => e.initialized), null, {timeout: 60_000});
                await idle(page);
                await pause(page, 800);
                F.withheld = await page.evaluate(() => window.__withheld || []);
                const ids = await page.evaluate(() => window.tinymce.get().map((e) => e.id));
                return {abs: ids.find((i) => /abstract-control/.test(i)), sub: ids.find((i) => /subtitle-control/.test(i))};
            };
            // Into the Abstract's toolbar: from the Subtitle's content, Tab twice (Formatting, then the bar).
            // In "base" the bar is not a tab stop of the head's making unless the container listener runs; it does
            // (only the document listener is withheld), so the same path works in both modes. Alt+F10 is the fallback.
            const intoBar = async (ids) => {
                await page.frameLocator(`#${ids.sub}_ifr`).locator('body').click();
                const seq = await press(page, 'Tab', 2);
                if (!seq[1].includes('[toolbar]')) {
                    await page.frameLocator(`#${ids.abs}_ifr`).locator('body').click();
                    seq.push(...(await press(page, 'Alt+F10')));
                }
                return seq;
            };

            if (mode !== 'baseRtl') {
                // S1: narrow, open the More drawer, Tab inside it
                let ids = await open(Number(process.env.WIDTH || 560));
                const S1 = (F.s1 = {});
                S1.into = await intoBar(ids);
                S1.end = await press(page, 'End');
                if (!S1.end[0].includes('Reveal')) S1.toMore = await press(page, 'ArrowRight', 1);
                S1.enter = await press(page, 'Enter');
                S1.drawer = await drawer(page);
                S1.arrowInDrawer = await press(page, 'ArrowRight', 2);
                S1.tab = await press(page, 'Tab');
                S1.drawerAfterTab = await drawer(page);
                S1.tab2 = await press(page, 'Tab');
                S1.drawerAfterTab2 = await drawer(page);
                await shot(page, `s1-${mode}-${app.name}`);

                // S3: wide, Enter on Insert/edit link
                ids = await open(1280);
                const S3 = (F.s3 = {});
                S3.into = await intoBar(ids);
                S3.home = await press(page, 'Home');
                for (let i = 0; i < 6; i++) {
                    const f = (await press(page, 'ArrowRight'))[0];
                    if (f.includes('Insert/edit link')) break;
                }
                S3.on = await focusAt(page);
                await page.keyboard.press('Enter');
                await pause(page, 50);
                S3.at50 = await focusAt(page);
                await pause(page, 600);
                S3.at650 = await focusAt(page);
                S3.dialogOpen = await page.locator('.tox-dialog').isVisible().catch(() => false);
                await shot(page, `s3-${mode}-${app.name}`);
                if (S3.dialogOpen) await page.locator('.tox-dialog').getByRole('button', {name: 'Cancel'}).click();
            }

            if (mode === 'head' || mode === 'baseRtl') {
                // S2 (emulated): the Abstract's container set to dir=rtl, as TinyMCE does for an RTL UI language
                const ids = await open(1280);
                const S2 = (F.s2 = {});
                await page.evaluate(() => document.querySelectorAll('.tox-tinymce').forEach((c) => c.setAttribute('dir', 'rtl')));
                await pause(page, 300);
                S2.visualLeftToRight = await visual(page, ids.abs);
                await page.frameLocator(`#${ids.abs}_ifr`).locator('body').click();
                S2.altF10 = await press(page, 'Alt+F10');
                S2.right = await press(page, 'ArrowRight', 3);
                S2.left = await press(page, 'ArrowLeft', 3);
            }
        } catch (e) {
            F.error = String(e).slice(0, 600);
            await shot(page, `error-${mode}-${app.name}`).catch(() => {});
        } finally {
            await close();
        }
    };
    await run('head');
    await run('base');
    await run('baseRtl');
    record(`s-${app.name}`, facts);
});
