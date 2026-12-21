// U16 drift sweep SW1221, part C: a category's page (the visitor's side), what the kept checks K4 and
// INC1204 and the filed reports' walks do not reach. Spec: docs/specs/U16-categories.md, the
// "A category's page" table, Rules 9 (9a), 10 and 12, Settings bullet 5; register A6, A7, A23, A25 (as
// Rule 12 states it); footnotes g, i, td9, td11, td16, pr13242, f-a23, f-a25.
//
// What it drives, per app (all three; a visitor signed out unless named):
//   pic    as the manager, Settings › Journal (Press, Server) › "Categories" › "Big Picture" › "More Actions" ›
//          "Edit", a 1300 × 1100 PNG as "Cover Image", "Save"; the page read as a visitor and as the manager (the
//          picture's natural size: kept whole up to 1024 × 1024, Rule 12's other end); the full-size and small
//          copies' addresses typed, their Content-Type and Content-Disposition (the file name a visitor saves).
//          "Described" (a description, no picture): the page's description without a picture.
//   paged  "Items per page" 1 (the context key), "Paged" with three items: ?categoryPage=3 (the last), =4 and
//          =9 (past the last, Rule 9a's several-page end); OMP also =2 (a press shows no page links).
//   feat   {OMP} Content › Catalog, "Filters" › the series "Ser": "Gamma Ser" featured in the series alone;
//          "Filters" › the category "Other": "Gamma Other" featured in "Other" alone; then the pages of
//          "Ordering Ser" and "Ordering Other" (Rule 10: a book featured in its series or in another
//          category comes first). The featuring press is a second scratch press with the default "Items per page".
//
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U16/SW1221/c.js          (then PROBE_RUN=r2)
//   PHASES=seed,pic,paged,feat (default all, in order); state in outFile('c-state.json') (carries PROBE_RUN),
//   so a phase re-runs alone; RESEED=1 seeds afresh. No other script. Outputs .reports/U16/ccSW1221/c-*.
// Scratch contexts per app and run, tag prefix u16sw1221c. No assertions: the script records, the reader judges.
const fs = require('fs');
const zlib = require('zlib');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, drainJobs} =
    require('../../../probe');

const ALL = ['seed', 'pic', 'paged', 'feat'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[c]', new Date().toISOString().slice(11, 19), ...a);

// ---- a solid PNG of any size -------------------------------------------------------------
const crcTable = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
};
const png = (w, h, [r, g, b]) => {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; } }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};
const HUGE = {name: 'sw-green-1300x1100.png', mimeType: 'image/png', buffer: png(1300, 1100, [0, 160, 0])};

// the visitor's category page as data (K4's readCategory, trimmed)
const readCategory = async (p) => p.evaluate(() => {
    const txt = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
    const pg = document.querySelector('.page_catalog_category');
    if (!pg) return {page: false, h1: txt(document.querySelector('h1')), body: (txt(document.querySelector('.pkp_structure_main, main, body')) || '').slice(0, 300)};
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return {x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height)}; };
    const cover = pg.querySelector('.about_section .cover');
    const img = cover ? cover.querySelector('img') : pg.querySelector('.about_section img');
    const desc = pg.querySelector('.about_section .description');
    return {
        page: true,
        h1: txt(pg.querySelector('h1')),
        count: txt(pg.querySelector('.article_count, .monograph_count, .preprint_count, [class*=_count]')),
        items: [...pg.querySelectorAll('.obj_article_summary, .obj_preprint_summary, .obj_monograph_summary')].map((e) => txt(e.querySelector('.title, h3, h2, h4')) || txt(e).slice(0, 80)),
        pager: [...pg.querySelectorAll('.cmp_pagination, .pkp_pagination, nav[class*=pagination], .page_info, .page_links')].map(txt),
        pageLinks: [...pg.querySelectorAll('a')].filter((a) => /categoryPage=/.test(a.getAttribute('href') || '')).map((a) => ({t: txt(a), href: (a.getAttribute('href') || '').replace(/^https?:\/\/[^/]+/, '')})),
        description: txt(desc),
        descBox: box(desc),
        aboutBox: box(pg.querySelector('.about_section')),
        cover: cover ? {tag: cover.tagName, href: cover.getAttribute('href'), box: box(cover)} : null,
        img: img ? {src: img.getAttribute('src'), alt: img.getAttribute('alt'), naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, width: img.clientWidth, height: img.clientHeight, complete: img.complete, inLink: !!img.closest('a'), box: box(img)} : null,
        text: txt(pg).slice(0, 1500),
    };
});

forEachApp(async (app) => {
    const isOmp = app.name === 'omp';
    const isOps = app.name === 'ops';
    const CAT = isOps ? 'preprints' : 'catalog';
    const stateFile = outFile('c-state.json');
    const st = (!process.env.RESEED && fs.existsSync(stateFile)) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {};
    const save = () => fs.writeFileSync(stateFile, JSON.stringify(st, null, 1));
    const fact = (k, v) => { record('c-facts', {[k]: v}, {merge: true}); log(app.name, k, JSON.stringify(v).slice(0, 1500)); };
    const ctxUrl = (ctx, p = '') => app.url(`/index.php/${ctx}/en${p}`);

    // ================================================================ seed
    if (on('seed') && !st.seeded) {
        const t = tag('u16sw1221c');
        st.t = t;
        const u = (key, roles, g, f) => ({username: `${t}${key}`, roles, givenName: g, familyName: f});
        const ctx = await app.api.createContext({
            tag: t, context: {name: `U16 SW1221 C ${t}`, acronym: 'SWC'}, itemsPerPage: 1,
            users: [u('mg', ['manager'], 'Cleo', 'Manager'), u('au', ['author'], 'Cal', 'Author')],
            categories: [
                {path: 'big', title: 'Big Picture'},
                {path: 'described', title: 'Described', description: 'Only words, no picture.'},
                {path: 'paged', title: 'Paged'},
            ],
        });
        st.path = ctx.path || t; st.mg = `${t}mg`; st.cats = ctx.categories; st.subs = {};
        if (isOmp) {
            // the featuring press keeps the default "Items per page" (25), so every book of a category shows
            const t2 = `${t}f`;
            const ctx2 = await app.api.createContext({
                tag: t2, context: {name: `U16 SW1221 C F ${t2}`, acronym: 'SWCF'},
                users: [{username: `${t2}mg`, roles: ['manager'], givenName: 'Fay', familyName: 'Manager'}, {username: `${t2}au`, roles: ['author'], givenName: 'Fin', familyName: 'Author'}],
                categories: [{path: 'ordser', title: 'Ordering Ser'}, {path: 'ordother', title: 'Ordering Other'}, {path: 'other', title: 'Other'}],
                series: [{path: 'ser', title: 'Ser'}],
            });
            st.path2 = ctx2.path || t2; st.mg2 = `${t2}mg`; st.au2 = `${t2}au`;
        }
        const mk = async (key, title, cats, extra = {}, two = false) => {
            const r = await app.api.createSubmission({tag: `${t}${key}`, context: two ? st.path2 : st.path, submitter: two ? st.au2 : `${t}au`, title, submitted: true, published: true, categories: cats, ...extra});
            st.subs[key] = r.submissionId; save();
            await sleep(1100);
        };
        for (const n of [1, 2, 3]) await mk(`p${n}`, `Paged Item ${n}`, ['paged']);
        if (isOmp) {
            await mk('bs', 'Beta Ser', ['ordser'], {}, true);
            await mk('as', 'Alpha Ser', ['ordser'], {}, true);
            await mk('gs', 'Gamma Ser', ['ordser'], {series: 'ser'}, true);
            await mk('bo', 'Beta Other', ['ordother'], {}, true);
            await mk('ao', 'Alpha Other', ['ordother'], {}, true);
            await mk('go', 'Gamma Other', ['ordother', 'other'], {}, true);
        }
        st.seeded = true; save();
        fact('seed', {path: st.path, subs: st.subs, cats: st.cats, jobs: flat(JSON.stringify(await drainJobs(app)), 300)});
    }
    if (!st.seeded) { log(app.name, 'no seed state; run the seed phase'); return; }

    const {page, close} = await launch(app);
    const vis = await page.context().browser().newContext({viewport: {width: 1280, height: 900}}).then((c) => c.newPage());
    const visErrors = [];
    vis.on('response', (r) => { if (r.status() >= 400) visErrors.push({status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, '')}); });
    vis.on('pageerror', (e) => visErrors.push({pageerror: flat(e.message, 300)}));
    const snap = async (p, name, extra = {}) => {
        const s = await screen(p).catch((e) => ({error: flat(e.message, 300)}));
        record(name, {...s, ...extra});
        await shot(p, name).catch(() => {});
        return s;
    };
    const visit = async (catPath, name, query = '', p = vis, ctx = st.path) => {
        const r = await p.goto(ctxUrl(ctx, `/${CAT}/category/${catPath}${query}`)).catch((e) => ({error: flat(e.message, 200)}));
        await idle(p).catch(() => {});
        await snap(p, name);
        return {status: r && r.status ? r.status() : r && r.error, title: await p.title().catch(() => null), ...(await readCategory(p).catch((e) => ({readError: flat(e.message, 200)})))};
    };
    const step = async (name, fn) => {
        log(app.name, '== phase', name);
        try { await fn(); } catch (e) {
            fact(`ERROR-${name}`, flat(e.stack || e, 900));
            await shot(page, `c-error-${name}`).catch(() => {});
        }
    };

    try {
        // ============================================================ pic
        if (on('pic')) await step('pic', async () => {
            const o = {};
            await signIn(page, st.mg, {contextPath: st.path});
            await page.goto(ctxUrl(st.path, '/management/settings/context')); await idle(page);
            await page.locator('#categories-button').click(); await idle(page);
            await snap(page, 'c-pic-tab');
            const table = page.getByRole('table', {name: 'Categories'});
            const row = table.locator('tbody tr').filter({has: page.getByRole('cell', {name: 'Big Picture', exact: true})}).first();
            await row.getByRole('button', {name: 'More Actions'}).click();
            await page.getByRole('menuitem', {name: 'Edit', exact: true}).click();
            const dlg = page.getByRole('dialog', {name: /Edit Category/});
            await dlg.waitFor({timeout: T});
            await dlg.locator('input[name="path"]').first().waitFor({timeout: T});
            for (let i = 0; i < 20 && !(await dlg.locator('input[name="path"]').first().inputValue().catch(() => '')); i++) await sleep(250);
            await snap(page, 'c-pic-window');
            const fileIn = dlg.locator('input[type="file"]').first();
            await loc(page, 'category window: Cover Image file input', fileIn);
            const up = page.waitForResponse((r) => /temporaryFiles/.test(r.url()), {timeout: T}).catch(() => null);
            await fileIn.setInputFiles(HUGE);
            const upR = await up;
            o.upload = upR ? upR.status() : null;
            const alt = dlg.getByRole('textbox', {name: /Alternate text/i}).first();
            o.altBox = await alt.waitFor({timeout: T}).then(() => true).catch(() => false);
            if (o.altBox) await alt.fill('A green field');
            await snap(page, 'c-pic-window-uploaded');
            const saveR = page.waitForResponse((r) => /\/api\/v1\/categories\//.test(r.url()) && r.request().method() === 'POST', {timeout: 60_000}).catch(() => null);
            const saveBtn = dlg.getByRole('button', {name: 'Save', exact: true});
            await loc(page, 'category window: Save', saveBtn);
            await saveBtn.click();
            const sr = await saveR;
            o.save = sr ? sr.status() : null;
            await sleep(1200); await idle(page);
            o.windowOpenAfterSave = await page.getByRole('dialog', {name: /Edit Category/}).count();
            await snap(page, 'c-pic-after-save');
            // the visitor's page, and the two picture addresses typed
            const imgResp = [];
            const onR = (x) => { if (/thumbnail|fullSize/.test(x.url())) imgResp.push({status: x.status(), url: x.url().replace(/^https?:\/\/[^/]+/, ''), type: x.headers()['content-type'] || null, disposition: x.headers()['content-disposition'] || null}); };
            vis.on('response', onR);
            o.page = await visit('big', 'c-pic-page');
            await sleep(400);
            vis.off('response', onR);
            o.imgResponses = imgResp;
            await loc(vis, 'category page: picture', vis.locator('.about_section .cover img').first());
            for (const [k, u] of [['fullSize', o.page.cover && o.page.cover.href], ['thumbnail', o.page.img && o.page.img.src]]) {
                if (!u) continue;
                const r = await vis.request.get(u).catch((e) => ({err: flat(e.message, 200)}));
                o[k] = r && r.status ? {status: r.status(), type: r.headers()['content-type'] || null, disposition: r.headers()['content-disposition'] || null, length: (await r.body().catch(() => Buffer.alloc(0))).length, url: u.replace(/^https?:\/\/[^/]+/, '')} : r;
            }
            // the same page signed in as the manager
            o.pageSignedIn = await visit('big', 'c-pic-page-signedin', '', page);
            await signOut(page);
            o.described = await visit('described', 'c-described-page');
            fact('pic', o);
        });

        // ============================================================ paged
        if (on('paged')) await step('paged', async () => {
            const o = {};
            o.p1 = await visit('paged', 'c-paged-p1');
            for (const n of (isOmp ? [2, 3, 4, 9] : [3, 4, 9])) o[`p${n}`] = await visit('paged', `c-paged-p${n}`, `?categoryPage=${n}`);
            fact('paged', o);
        });

        // ============================================================ feat {OMP}
        if (on('feat') && isOmp) await step('feat', async () => {
            const o = {};
            o.serBefore = (await visit('ordser', 'c-feat-ordser-before', '', vis, st.path2)).items;
            o.otherBefore = (await visit('ordother', 'c-feat-ordother-before', '', vis, st.path2)).items;
            await signIn(page, st.mg2, {contextPath: st.path2});
            const row = (title) => page.locator('.listPanel__item--catalog').filter({has: page.locator('.listPanel__itemSubtitle', {hasText: title})}).first();
            const featuredBox = (title) => row(title).locator('button.listPanel__item--catalog__select--first');
            for (const [label, title, key] of [['Ser', 'Gamma Ser', 'ser'], ['Other', 'Gamma Other', 'other']]) {
                const r = {};
                await page.goto(ctxUrl(st.path2, '/manageCatalog')); await idle(page);
                await page.locator('.listPanel__item--catalog, .listPanel__empty').first().waitFor({timeout: T}).catch(() => {});
                const col = page.locator('button.pkpFilter__label').filter({hasText: new RegExp(`^\\s*${label}\\s*$`)});
                if (!(await col.first().isVisible().catch(() => false))) {
                    await page.getByRole('button', {name: 'Filters', exact: true}).click();
                    await col.first().waitFor({timeout: T});
                }
                const got = page.waitForResponse((x) => /_submissions\?/.test(x.url()) && x.request().method() === 'GET', {timeout: T}).catch(() => null);
                await col.first().click(); await got; await idle(page);
                await snap(page, `c-feat-catalog-${key}`);
                r.listed = await page.locator('.listPanel__item--catalog .listPanel__itemSubtitle').allInnerTexts().then((a) => a.map((x) => flat(x, 80))).catch(() => null);
                r.boxName = flat(await featuredBox(title).locator('.-screenReader').innerText().catch(() => null));
                const done = page.waitForResponse((x) => /saveDisplayFlags/.test(x.url()), {timeout: T}).catch(() => null);
                await featuredBox(title).click();
                const d = await done;
                r.save = d ? d.status() : null;
                await idle(page); await sleep(400);
                r.boxNameAfter = flat(await featuredBox(title).locator('.-screenReader').innerText().catch(() => null));
                await snap(page, `c-feat-catalog-${key}-after`);
                o[key] = r;
            }
            await signOut(page);
            o.jobs = flat(JSON.stringify(await drainJobs(app)), 300);
            o.serAfter = (await visit('ordser', 'c-feat-ordser-after', '', vis, st.path2)).items;
            o.otherAfter = (await visit('ordother', 'c-feat-ordother-after', '', vis, st.path2)).items;
            o.seriesPage = (await (async () => { await vis.goto(ctxUrl(st.path2, '/catalog/series/ser')); await idle(vis); await snap(vis, 'c-feat-series-page'); return vis.locator('.obj_monograph_summary .title').allInnerTexts().then((a) => a.map((x) => flat(x, 80))); })());
            fact('feat', o);
        });
        fact('visitorErrors', visErrors);
    } finally {
        await vis.context().close().catch(() => {});
        await close();
    }
});
