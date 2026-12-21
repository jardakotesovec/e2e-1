// U16 drift sweep SW1221, part D: the "Browse" block (spec docs/specs/U16-categories.md, the block's Fields
// paragraph, Rules 14 and 15, Settings bullets 7–9, register A10, OMP2, OMP3, OMP4). Drives what the kept check
// K5 (shared/playwright/checks/U16/K5/k5.js) and the browse-block-sidebar walk do not reach:
//   OMP3's "as is the title of every other block in a press's sidebar" (other blocks placed beside "Browse"),
//   OMP4's partial cases ("New releases" unticked on a press with no category and no series; "New releases" and
//   "Categories" unticked on a press with no series; all three unticked read on home, About and two category
//   pages), the inactive-series line, the press with no series leaving "Series" out, and the block "Settings"
//   window left by its "Close" with a box unticked and unsaved (sweep).
//   OJS and OPS: read-only-style controls on a scratch journal/server (the block's title and the other blocks'
//   titles beside it; the Plugins row has no "Settings").
//
// One script, no other script. State in outFile('d-state.json') (carries PROBE_RUN); RESEED=1 seeds afresh.
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared omp -- \
//       node bin/probe.js omp shared/playwright/checks/U16/SW1221/d.js          (ojs, ops the same; then r2)
//   PHASES=seed,base,settings,control (default all, in this order; settings is OMP only, control OJS/OPS only).
// Scratch contexts per app and run (tag prefix u16sw1221d):
//   OMP  P0 no category, no series; P1 "Arts" › "Sculpture", no series; P2 "Arts", series "History" and
//        "Literature" both inactive. Each: "Browse Block" (enabled on a press) placed in the sidebar with the
//        Information and Language Toggle blocks; a manager mg.
//   OJS/OPS  C "Arts" › "Sculpture"; "Browse Block" enabled and placed with the other blocks the form offers;
//        a manager mg.
// Outputs: .reports/U16/ccSW1221/d-<step>-<run>-<app>.json (screen() + block read) and .png;
// d-facts-<run>-<app>.json the digest; run-<run>-<app>-*.json the run record. No assertions.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile} = require('../../../probe');

const ALL = ['seed', 'base', 'settings', 'control'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

// the sidebar as the visitor gets it: every block's title (element, text) and the Browse block's lines and links
function READ_SIDEBAR() {
    const txt = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
    const side = document.querySelector('.pkp_structure_sidebar');
    const blocks = side ? [...side.querySelectorAll('.pkp_block')].map((b) => {
        const t = b.querySelector('.title');
        return {cls: b.className, titleTag: t ? t.tagName : null, title: txt(t)};
    }) : [];
    const b = document.querySelector('.block_browse');
    return {
        url: location.pathname,
        h1: [...document.querySelectorAll('h1')].map(txt),
        crumbLast: txt(document.querySelector('.cmp_breadcrumbs li:last-child')),
        blocks,
        browse: b ? {
            text: txt(b),
            lines: [...b.querySelectorAll('li.has_submenu, .category_header')].map((li) => [...li.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ') || txt(li.querySelector('.category_header'))).filter(Boolean),
            links: [...b.querySelectorAll('a')].map((a) => `${txt(a)}|${a.getAttribute('href').replace(/^https?:\/\/[^/]+/, '')}|${a.parentElement.className}`),
            height: Math.round(b.getBoundingClientRect().height),
        } : null,
    };
}

forEachApp(async (app) => {
    const isOMP = app.name === 'omp';
    const word = app.name === 'ops' ? 'preprints' : 'catalog';
    const sp = outFile('d-state.json');
    const S = (!process.env.RESEED && fs.existsSync(sp)) ? JSON.parse(fs.readFileSync(sp, 'utf8')) : {};
    const save = () => fs.writeFileSync(sp, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('d-facts', {[k]: v}, {merge: true}); console.log(`[d ${app.name} ${k}]`, JSON.stringify(v).slice(0, 2500)); };

    if (on('seed') && !S.seeded) {
        const t = tag('u16sw1221d');
        const mgr = (p) => [{username: `${p}mg`, roles: ['manager'], givenName: 'Dana', familyName: 'Manager'}];
        const ctx = (p, n) => ({name: `U16 SW1221 D ${n} ${p}`, acronym: 'SWD', contactName: 'D Contact', contactEmail: `${p}c@mail.test`});
        if (isOMP) {
            const side = ['browseblockplugin', 'informationblockplugin', 'languagetoggleblockplugin'];
            const r0 = await app.api.createContext({tag: `${t}0`, context: ctx(`${t}0`, 'bare'), sidebar: side, users: mgr(`${t}0`)});
            const r1 = await app.api.createContext({tag: `${t}1`, context: ctx(`${t}1`, 'cats'), sidebar: side, users: mgr(`${t}1`),
                categories: [{path: 'arts', title: 'Arts', children: [{path: 'sculpture', title: 'Sculpture'}]}]});
            const r2 = await app.api.createContext({tag: `${t}2`, context: ctx(`${t}2`, 'inactive'), sidebar: ['browseblockplugin'], users: mgr(`${t}2`),
                categories: [{path: 'arts', title: 'Arts'}],
                series: [{path: 'hist', title: 'History', isInactive: true}, {path: 'lit', title: 'Literature', isInactive: true}]});
            S.P0 = {path: r0.path || `${t}0`, mg: `${t}0mg`};
            S.P1 = {path: r1.path || `${t}1`, mg: `${t}1mg`};
            S.P2 = {path: r2.path || `${t}2`, mg: `${t}2mg`};
        } else {
            const side = app.name === 'ojs' ? ['browseblockplugin', 'informationblockplugin', 'languagetoggleblockplugin'] : ['browseblockplugin', 'languagetoggleblockplugin'];
            const r = await app.api.createContext({tag: `${t}c`, context: ctx(`${t}c`, 'control'), plugins: {browseblockplugin: {enabled: true}}, sidebar: side, users: mgr(`${t}c`),
                categories: [{path: 'arts', title: 'Arts', children: [{path: 'sculpture', title: 'Sculpture'}]}]});
            S.C = {path: r.path || `${t}c`, mg: `${t}cmg`};
        }
        S.seeded = true;
        save();
        fact('seed', S);
    }
    if (!S.seeded) { console.log('no state; run seed first'); return; }

    const B = await launch(app);
    const page = B.page;
    const dialogs = [];
    let answer = 'dismiss';   // how a confirm() is answered: 'dismiss' (Cancel) or 'accept' (OK)
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300), answer: d.type() === 'beforeunload' ? 'accept' : answer}); if (d.type() === 'beforeunload' || answer === 'accept') await d.accept().catch(() => {}); else await d.dismiss().catch(() => {}); });
    const V = await launch(app);
    const vis = V.page;
    const cu = (p, rest = '') => app.url(`/index.php/${p}/en${rest}`);
    const land = async (pg, url, name) => {
        let status = null;
        try { const r = await pg.goto(url); status = r ? r.status() : null; } catch (e) { status = flat(e.message, 200); }
        await idle(pg).catch(() => {});
        const scr = await screen(pg);
        const read = await pg.evaluate(READ_SIDEBAR).catch((e) => ({error: flat(e.message, 200)}));
        record(`d-${name}`, {status, read, screen: scr});
        await shot(pg, `d-${name}`).catch(() => {});
        return {status, ...read, aria: (typeof scr.aria === 'string' ? scr.aria : JSON.stringify(scr.aria || '', null, 1)).split('\n').filter((l) => /heading|Browse|Information|Language/.test(l)).slice(0, 12)};
    };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { fact(`ERROR-${name}`, flat(e.stack || e, 1200)); await shot(page, `d-zz-error-${name}`).catch(() => {}); }
    };

    // ---------------------------------------------------------------- base: the visitor's reads before any change
    if (on('base')) await sect('base', async () => {
        const out = {};
        for (const k of (isOMP ? ['P0', 'P1', 'P2'] : ['C'])) {
            out[`${k}-home`] = await land(vis, cu(S[k].path), `base-${k}-home`);
            if (k !== 'P0') out[`${k}-arts`] = await land(vis, cu(S[k].path, `/${word}/category/arts`), `base-${k}-arts`);
        }
        fact('base', out);
    });

    // ---------------------------------------------------------------- settings {OMP}: the block's "Settings" window
    if (on('settings') && isOMP) await sect('settings', async () => {
        const out = {};
        const pluginRow = () => page.locator('tr.gridRow[id$="-row-browseblockplugin"]').first();
        const openSettings = async (C) => {
            await page.goto('about:blank');
            await page.goto(cu(C.path, '/management/settings/website'));
            await idle(page);
            await page.locator('#plugins-button').click();
            await idle(page);
            const row = pluginRow();
            await row.waitFor({timeout: T});
            await row.locator('a.show_extras').click(); await sleep(600);
            await row.locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'Settings', exact: true}).click();
            const w = page.getByRole('dialog', {name: 'Browse Block'});
            await w.getByRole('checkbox', {name: 'Categories', exact: true}).waitFor({timeout: T});
            await idle(page); await sleep(400);
            return w;
        };
        const boxes = (w) => w.locator('input[type=checkbox]').evaluateAll((els) => els.map((e) => `${e.checked ? '[x]' : '[ ]'} ${e.labels && e.labels[0] ? e.labels[0].innerText.trim() : e.name}`));
        const setBoxes = async (w, want) => { for (const [n, v] of Object.entries(want)) await w.getByRole('checkbox', {name: n, exact: true}).setChecked(v); };
        const submit = async (w, name) => {
            const resp = page.waitForResponse((r) => r.request().method() === 'POST' && /settings-plugin-grid\/manage/.test(r.url()), {timeout: T}).catch(() => null);
            await w.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await resp;
            let body = null; try { body = r ? JSON.parse(await r.text()).status : null; } catch (e) { body = 'unparsed'; }
            await idle(page); await sleep(600);
            const scr = await screen(page);
            record(`d-${name}`, {screen: scr});
            return {status: r ? r.status() : null, jsonStatus: body, windowOpen: await w.isVisible().catch(() => false), notices: scr.notices};
        };
        const asMgr = async (C) => { await signIn(page, C.mg, {contextPath: C.path}); await idle(page); };

        // P0 (no category, no series): "New releases" unticked alone
        await asMgr(S.P0);
        let w = await openSettings(S.P0);
        record('d-set-P0-window', {screen: await screen(page), boxes: await boxes(w)});
        await shot(page, 'd-set-P0-window');
        await loc(page, 'Browse Block settings window (by role and name)', page.getByRole('dialog', {name: 'Browse Block'}));
        out.P0before = await boxes(w);
        await setBoxes(w, {'New releases': false});
        out.P0save = await submit(w, 'set-P0-saved');
        w = await openSettings(S.P0);
        out.P0after = await boxes(w);
        record('d-set-P0-reopened', {screen: await screen(page), boxes: out.P0after});
        await w.getByRole('button', {name: 'Cancel'}).or(w.getByRole('link', {name: 'Cancel'})).first().click(); await sleep(500);
        out.P0home = await land(vis, cu(S.P0.path), 'set-P0-home');
        out.P0about = await land(vis, cu(S.P0.path, '/about'), 'set-P0-about');
        await signOut(page);

        // P1 (categories, no series): sweep the window's "Close" with a box unticked, then two saves
        await asMgr(S.P1);
        w = await openSettings(S.P1);
        await setBoxes(w, {Categories: false});
        const n0 = dialogs.length;
        const closeBtn = w.getByRole('button', {name: 'Close', exact: true});
        out.P1closeCount = await closeBtn.count();
        await closeBtn.click();
        await sleep(2500);
        out.P1closeDialogs = dialogs.slice(n0);
        out.P1closeStillOpen = await page.getByRole('dialog', {name: 'Browse Block'}).isVisible().catch(() => false);
        record('d-set-P1-after-close', {screen: await screen(page), dialogs: out.P1closeDialogs, stillOpen: out.P1closeStillOpen});
        // the question answered with OK this time
        answer = 'accept';
        const n1 = dialogs.length;
        if (out.P1closeStillOpen) { await closeBtn.click(); await sleep(2500); }
        answer = 'dismiss';
        out.P1closeOkDialogs = dialogs.slice(n1);
        out.P1closeOkStillOpen = await page.getByRole('dialog', {name: 'Browse Block'}).isVisible().catch(() => false);
        record('d-set-P1-after-close-ok', {screen: await screen(page), dialogs: out.P1closeOkDialogs, stillOpen: out.P1closeOkStillOpen});
        // and "Cancel" with a box unticked
        w = await openSettings(S.P1);
        await setBoxes(w, {Series: false});
        const n2 = dialogs.length;
        await w.getByRole('button', {name: 'Cancel'}).or(w.getByRole('link', {name: 'Cancel'})).first().click();
        await sleep(2500);
        out.P1cancelDialogs = dialogs.slice(n2);
        out.P1cancelStillOpen = await page.getByRole('dialog', {name: 'Browse Block'}).isVisible().catch(() => false);
        record('d-set-P1-after-cancel', {screen: await screen(page), dialogs: out.P1cancelDialogs, stillOpen: out.P1cancelStillOpen});
        w = await openSettings(S.P1);
        out.P1afterClose = await boxes(w);
        await setBoxes(w, {'New releases': false, Categories: false});
        out.P1saveSeriesOnly = await submit(w, 'set-P1-saved-series-only');
        out.P1homeSeriesOnly = await land(vis, cu(S.P1.path), 'set-P1-home-series-only');
        w = await openSettings(S.P1);
        out.P1beforeNone = await boxes(w);
        await setBoxes(w, {Series: false});
        out.P1saveNone = await submit(w, 'set-P1-saved-none');
        w = await openSettings(S.P1);
        out.P1afterNone = await boxes(w);
        await w.getByRole('button', {name: 'Cancel'}).or(w.getByRole('link', {name: 'Cancel'})).first().click(); await sleep(500);
        out.P1homeNone = await land(vis, cu(S.P1.path), 'set-P1-home-none');
        out.P1aboutNone = await land(vis, cu(S.P1.path, '/about'), 'set-P1-about-none');
        out.P1artsNone = await land(vis, cu(S.P1.path, '/catalog/category/arts'), 'set-P1-arts-none');
        out.P1sculptureNone = await land(vis, cu(S.P1.path, '/catalog/category/sculpture'), 'set-P1-sculpture-none');
        out.P1catalogNone = await land(vis, cu(S.P1.path, '/catalog'), 'set-P1-catalog-none');
        // back to the default (all ticked) so a re-read of base sees the press as it was
        w = await openSettings(S.P1);
        await setBoxes(w, {'New releases': true, Categories: true, Series: true});
        out.P1saveAll = await submit(w, 'set-P1-saved-all');
        out.P1homeAll = await land(vis, cu(S.P1.path), 'set-P1-home-all');
        await signOut(page);
        out.dialogs = dialogs;
        fact('settings', out);
    });

    // ---------------------------------------------------------------- control {OJS OPS}: the Plugins row as the manager
    if (on('control') && !isOMP) await sect('control', async () => {
        const out = {};
        await signIn(page, S.C.mg, {contextPath: S.C.path}); await idle(page);
        await page.goto(cu(S.C.path, '/management/settings/website')); await idle(page);
        await page.locator('#plugins-button').click(); await idle(page);
        const row = page.locator('tr.gridRow[id$="-row-browseblockplugin"]').first();
        await row.waitFor({timeout: T});
        record('d-control-plugins', {screen: await screen(page)});
        out.row = await row.evaluate((tr) => ({text: tr.innerText.replace(/\s+/g, ' ').trim(), checked: tr.querySelector('input[type=checkbox]')?.checked, arrow: !!tr.querySelector('a.show_extras'),
            next: tr.nextElementSibling && /row_controls/.test(tr.nextElementSibling.className) ? tr.nextElementSibling.innerText.trim() : null}));
        await signOut(page);
        fact('control', out);
    });
    fact('dialogs', dialogs);
});
