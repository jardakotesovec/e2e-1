// U16 drift sweep SW1221, part A: what the kept checks (K1, K16c, the filed reports' walks) leave unread in
// spec lines 10–104 (the "Categories" tab, the category window and its fields, the delete dialog), Settings
// bullets 2–4 and 6, and register A9, A16, A17, A18, A21, A24, A25. Spec: docs/specs/U16-categories.md;
// footnotes d, m, f-a16, f-a17, f-a24, f-a25.
//
// One script, no state file and no other script; part of the chunk entry shared/playwright/checks/U16/SW1221/
// (the entry's header names every part). Run per app, twice (PROBE_RUN r1, r2), under the slot's lock:
//
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared ojs -- \
//       node bin/probe.js ojs shared/playwright/checks/U16/SW1221/a.js        (omp, ops the same; then r2)
//   PHASES=a16,cover,favicon,ompsize,series (default all; each phase seeds its own scratch context, tag u16sw1221a).
//
// Phases, as a throwaway manager of a fresh scratch context (categories "Arts" (arts), "Pictured" (pictured)):
//   a16      "Edit Category" on "Arts": name changed, Escape; the row; "Edit" again; Close; the "Masthead" tab and
//            back; "Edit" again; an unchanged "Save"; the row after the save and after a reload (A16).
//   cover    "Add Category" with a damaged PNG (bad IDAT checksum) as "Cover Image", "Save" (A24): answer, notice,
//            window; after a reload the row and its "Edit". "Pictured" given a sound 400×400 PNG, saved; its
//            "Edit" preview (the stored file's name, A25); then the damaged PNG on "Pictured", "Save"; after a
//            reload the picture's addresses as a visitor (small copy and full size: status, type, file name).
//   favicon  Settings › Website › "Appearance" › "Advanced" › "Favicon": a text file named .png (A17's "every image
//            upload box"): preview, the "[object Event]" request, the form's "Save".
//   ompsize  {OMP} "Cover Image Max Width/Height" as a new press has them; set to 50 × 40 and saved; a new category
//            with the 400×400 PNG; the press's category page's small copy size (Settings bullet 6); a resave of
//            an older category; restored to 106 × 100. OJS/OPS: the "Advanced" tab read (no such fields).
//   series   {OMP} Settings › Press › "Series" › "Add Series" with the path "my path" (A9's twin, Sections OMP2).
// Outputs (.reports/U16/ccSW1221/): a-<step>-<run>-<app>.json (screen() + facts), a-facts-<run>-<app>.json the
// digest, .png shots; run-<run>-<app>-*.json the run record. No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const os = require('os');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, outFile} = require('../../../probe');

const PHASES = (process.env.PHASES || 'a16,cover,favicon,ompsize,series').split(',');
const on = (p) => PHASES.includes(p);
const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 800) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[sw-a]', ...a);

// ---- picture files ----------------------------------------------------------
const crcTable = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data, badCrc = false) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(badCrc ? (crc32(td) ^ 0xdeadbeef) >>> 0 : crc32(td));
    return Buffer.concat([len, td, crc]);
};
const png = (w, h, [r, g, b], damaged = false) => {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw), damaged), chunk('IEND', Buffer.alloc(0))]);
};
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'u16sw1221a-'));
const FILE = {
    sound: path.join(dir, 'sound-400.png'),
    damaged: path.join(dir, 'damaged-2x3.png'),
    fake: path.join(dir, 'not-a-picture.png'),
};
fs.writeFileSync(FILE.sound, png(400, 400, [220, 0, 0]));
fs.writeFileSync(FILE.damaged, png(2, 3, [0, 0, 200], true));
fs.writeFileSync(FILE.fake, 'This is a plain-text file, not a picture.\n');

forEachApp(async (app) => {
    const {CategoriesTab, CategoryWindow} = require('../../../pages/CategoriesPages.js');
    const isOMP = app.name === 'omp';
    const word = app.name === 'ops' ? 'preprints' : 'catalog';
    const facts = {};
    const fact = (k, v) => { facts[k] = v; record('a-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 1500)); };

    async function seed(key) {
        const t = tag('u16sw1221a');
        const mg = `${t}mg`;
        const r = await app.api.createContext({
            tag: t,
            categories: [{path: 'arts', title: 'Arts'}, {path: 'pictured', title: 'Pictured'}],
            users: [{username: mg, givenName: 'Ada', familyName: 'Manager', email: `${mg}@mail.test`, roles: ['manager']}],
        });
        log(app.name, key, 'seeded', r.path || t);
        return {path: r.path || t, mg};
    }

    const {page, close} = await launch(app);
    const visitor = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); });
    const odd = [];
    page.on('request', (rq) => { if (/object%20Event|\[object/.test(rq.url())) odd.push(rq.url().replace(app.baseURL, '')); });
    page.on('response', (rs) => { if (/object%20Event|\[object/.test(rs.url())) odd.push(`${rs.status()} ${rs.url().replace(app.baseURL, '')}`); });

    async function snap(name, data = {}, p = page) {
        const scr = await screen(p);
        record(`a-${name}`, {...data, screen: scr});
        await shot(p, `a-${name}`).catch(() => {});
        return scr;
    }
    // the "Categories" table's name cells (Settings › Journal also holds the legacy sections grid)
    const rowNames = async () => page.getByRole('table', {name: 'Categories'}).locator('tbody tr > :first-child').evaluateAll((els) => els.map((e) => e.innerText.trim()).filter(Boolean));

    try {
        // ---------------------------------------------------------------- a16
        if (on('a16')) {
            const C = await seed('a16');
            await signIn(page, C.mg);
            const tab = new CategoriesTab(page, C.path);
            await tab.goto(); await idle(page);
            const out = {};
            await snap('a16-01-tab');
            let w = await tab.openEdit('Arts');
            await w.nameBox().fill('Arts unsaved');
            const d0 = dialogs.length;
            await w.nameBox().press('Escape'); await sleep(1200);
            out.afterEscape = {windowOpen: await w.root().isVisible().catch(() => false), rows: await rowNames(), dialogs: dialogs.slice(d0)};
            await snap('a16-02-after-escape', out.afterEscape);
            w = await tab.openEdit('Arts');
            out.reopened = {name: await w.nameBox().inputValue(), path: await w.pathBox().inputValue()};
            await snap('a16-03-reopened', out.reopened);
            await w.closeButton().click(); await sleep(1200);
            await page.locator('#masthead-button').click(); await idle(page); await sleep(500);
            await snap('a16-04-masthead');
            await tab.tabButton().click(); await idle(page); await sleep(500);
            w = await tab.openEdit('Arts');
            out.afterMasthead = {name: await w.nameBox().inputValue(), path: await w.pathBox().inputValue()};
            await snap('a16-05-reopened-after-masthead', out.afterMasthead);
            const resp = await w.save();
            out.unchangedSave = {status: resp.status(), body: flat(await resp.text().catch(() => ''), 300)};
            await sleep(1200);
            out.rowsAfterSave = await rowNames();
            await snap('a16-06-after-unchanged-save', out);
            await tab.reload(); await idle(page);
            out.rowsAfterReload = await rowNames();
            w = await tab.openEdit(out.rowsAfterReload.includes('Arts unsaved') ? 'Arts unsaved' : 'Arts');
            out.afterReload = {name: await w.nameBox().inputValue()};
            await snap('a16-07-after-reload', out);
            await w.closeButton().click(); await sleep(800);
            out.dialogsAll = dialogs.slice(d0);
            fact('a16', out);
        }

        // ---------------------------------------------------------------- cover (A24, A25)
        if (on('cover')) {
            const C = await seed('cover');
            await signIn(page, C.mg);
            const tab = new CategoriesTab(page, C.path);
            await tab.goto(); await idle(page);
            const out = {};
            // a new category with the damaged picture
            let w = await tab.openAdd();
            await w.nameBox().fill('Damaged'); await w.pathBox().fill('damaged');
            const up = await w.uploadCover(FILE.damaged);
            out.newUpload = up.status();
            await snap('a-cover-01-damaged-in');
            let resp = await w.save();
            await sleep(1500);
            out.newSave = {status: resp.status(), body: flat(await resp.text().catch(() => ''), 300),
                windowOpen: await w.root().isVisible().catch(() => false),
                fieldErrors: await w.root().locator('.pkpFieldError:visible').allInnerTexts().catch(() => [])};
            const s2 = await snap('a-cover-02-damaged-save', out.newSave);
            out.newSave.notices = s2.notices;
            if (out.newSave.windowOpen) { await w.closeButton().click().catch(() => {}); await sleep(1000); }
            await tab.reload(); await idle(page);
            out.rowsAfterReload = await rowNames();
            if (out.rowsAfterReload.includes('Damaged')) {
                w = await tab.openEdit('Damaged');
                out.damagedReopened = await w.root().locator('.pkpFormField--uploadImage img').evaluateAll((els) => els.map((i) => i.getAttribute('src')));
                await snap('a-cover-03-damaged-reopened', {imgs: out.damagedReopened});
                await w.closeButton().click(); await sleep(1000);
            }
            // a sound picture on "Pictured"
            w = await tab.openEdit('Pictured');
            await w.uploadCover(FILE.sound);
            await w.altTextBox().fill('Red square');
            resp = await w.save(); await sleep(1200);
            const saved = await resp.json().catch(() => ({}));
            out.soundSave = {status: resp.status(), id: saved.id, image: saved.image ? {uploadName: saved.image.uploadName, thumbnailName: saved.image.thumbnailName, altText: saved.image.altText} : null};
            await snap('a-cover-04-sound-saved', out.soundSave);
            w = await tab.openEdit('Pictured');
            out.soundPreview = await w.root().locator('.pkpFormField--uploadImage img').evaluateAll((els) => els.map((i) => ({src: i.getAttribute('src'), alt: i.getAttribute('alt'), nw: i.naturalWidth})));
            await snap('a-cover-05-sound-reopened', {imgs: out.soundPreview});
            const addr = async (kind) => {
                const u = `/index.php/${C.path}/${word}/${kind}?type=category&id=${out.soundSave.id}`;
                const r = await visitor.page.goto(u, {timeout: 60_000}).catch((e) => ({err: String(e.message).slice(0, 200)}));
                if (!r || r.err) return {u, err: r && r.err};
                const h = r.headers();
                return {u, status: r.status(), type: h['content-type'], disposition: h['content-disposition'] || null, bytes: (await r.body().catch(() => Buffer.alloc(0))).length};
            };
            out.addrBefore = {thumb: await addr('thumbnail'), full: await addr('fullSize')};
            // the damaged picture on "Pictured" (an existing picture)
            await w.root().getByRole('button', {name: /^Remove/}).first().click().catch(() => {});
            await sleep(400);
            await w.uploadCover(FILE.damaged);
            resp = await w.save(); await sleep(1500);
            out.existingSave = {status: resp.status(), body: flat(await resp.text().catch(() => ''), 300), windowOpen: await w.root().isVisible().catch(() => false)};
            const s6 = await snap('a-cover-06-existing-damaged-save', out.existingSave);
            out.existingSave.notices = s6.notices;
            if (out.existingSave.windowOpen) { await w.closeButton().click().catch(() => {}); await sleep(1000); }
            await tab.reload(); await idle(page);
            w = await tab.openEdit('Pictured');
            out.afterExisting = await w.root().locator('.pkpFormField--uploadImage img').evaluateAll((els) => els.map((i) => ({src: i.getAttribute('src'), nw: i.naturalWidth})));
            await snap('a-cover-07-existing-reopened', {imgs: out.afterExisting});
            await w.closeButton().click(); await sleep(800);
            out.addrAfter = {thumb: await addr('thumbnail'), full: await addr('fullSize')};
            await visitor.page.goto(`/index.php/${C.path}/${word}/category/pictured`); await idle(visitor.page);
            out.page = await visitor.page.locator('.page_catalog_category img').evaluateAll((els) => els.map((i) => ({src: i.getAttribute('src'), alt: i.getAttribute('alt'), nw: i.naturalWidth, nh: i.naturalHeight})));
            await snap('a-cover-08-visitor-page', {imgs: out.page}, visitor.page);
            out.odd = odd.slice();
            fact('cover', out);
        }

        // ---------------------------------------------------------------- favicon (A17's other boxes)
        if (on('favicon')) {
            const C = await seed('favicon');
            await signIn(page, C.mg);
            const out = {};
            const o0 = odd.length;
            await page.goto(`/index.php/${C.path}/management/settings/website`); await idle(page);
            await page.locator('#appearance-button').click(); await idle(page);
            await page.locator('#advanced-button').first().click(); await idle(page); await sleep(600);
            await snap('a-fav-01-advanced');
            const panel = page.locator('[id="advanced"]');
            const fav = panel.locator('.pkpFormField--uploadImage').filter({hasText: /Favicon/}).first();
            out.favField = await fav.count();
            const upl = page.waitForResponse((r) => /temporaryFiles/.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
            await fav.locator('input[type=file]').first().setInputFiles(FILE.fake);
            const ur = await upl; out.upload = ur ? ur.status() : null;
            await sleep(1500);
            out.previews = await fav.locator('img').evaluateAll((els) => els.map((i) => ({src: (i.getAttribute('src') || '').slice(0, 60), nw: i.naturalWidth})));
            out.altBox = await fav.getByRole('textbox', {name: /Alternate text/i}).count();
            await snap('a-fav-02-fake-in', out);
            const sv = page.waitForResponse((r) => /api\/v1\/contexts\//.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
            await panel.getByRole('button', {name: 'Save', exact: true}).click();
            const sr = await sv; out.save = sr ? {status: sr.status(), body: flat(await sr.text().catch(() => ''), 300)} : null;
            await sleep(1200);
            out.fieldErrors = await fav.locator('.pkpFieldError:visible').allInnerTexts().catch(() => []);
            const s3 = await snap('a-fav-03-save', out);
            out.notices = s3.notices;
            out.odd = odd.slice(o0);
            fact('favicon', out);
        }

        // ---------------------------------------------------------------- ompsize (Settings bullet 6)
        if (on('ompsize')) {
            const C = await seed('ompsize');
            await signIn(page, C.mg);
            const out = {};
            const openAdvanced = async () => {
                await page.goto(`/index.php/${C.path}/management/settings/website`); await idle(page);
                await page.locator('#appearance-button').click(); await idle(page);
                await page.locator('#advanced-button').first().click(); await idle(page); await sleep(600);
            };
            await openAdvanced();
            const wBox = page.locator('[id="advanced"] input[name="coverThumbnailsMaxWidth"]');
            const hBox = page.locator('[id="advanced"] input[name="coverThumbnailsMaxHeight"]');
            out.fields = {w: await wBox.count(), h: await hBox.count()};
            out.labels = await page.locator('[id="advanced"] .pkpFormFieldLabel').allInnerTexts();
            if (isOMP && out.fields.w && out.fields.h) {
                out.defaults = {w: await wBox.inputValue(), h: await hBox.inputValue()};
                await snap('a-size-01-advanced-defaults', out);
                // the picture first given at the defaults (the older category), then the sizes changed
                const tab = new CategoriesTab(page, C.path);
                await tab.goto(); await idle(page);
                let w = await tab.openEdit('Arts');
                await w.uploadCover(FILE.sound);
                let r = await w.save(); out.artsSave = r.status(); out.artsId = (await r.json().catch(() => ({}))).id; await sleep(1200);
                await openAdvanced();
                await wBox.fill('50'); await hBox.fill('40');
                const sv = page.waitForResponse((x) => /api\/v1\/contexts\//.test(x.url()) && x.request().method() !== 'GET', {timeout: T}).catch(() => null);
                await page.locator('[id="advanced"]').getByRole('button', {name: 'Save', exact: true}).click();
                const sr = await sv; out.sizeSave = sr ? sr.status() : null; await sleep(1200);
                await snap('a-size-02-advanced-50x40', out);
                await page.reload(); await idle(page);
                await page.locator('#appearance-button').click(); await idle(page);
                await page.locator('#advanced-button').first().click(); await idle(page); await sleep(600);
                out.afterReload = {w: await wBox.inputValue(), h: await hBox.inputValue()};
                // a new picture on "Pictured" at 50 × 40, and an unchanged resave of "Arts"
                await tab.goto(); await idle(page);
                w = await tab.openEdit('Pictured');
                await w.uploadCover(FILE.sound);
                r = await w.save(); out.picturedSave = r.status(); out.picturedId = (await r.json().catch(() => ({}))).id; await sleep(1200);
                w = await tab.openEdit('Arts');
                r = await w.save(); out.artsResave = r.status(); await sleep(1200);
                const readPage = async (p) => {
                    await visitor.page.goto(`/index.php/${C.path}/catalog/category/${p}`); await idle(visitor.page);
                    return visitor.page.locator('.page_catalog_category .cover img, .page_catalog_category img').evaluateAll((els) => els.map((i) => ({src: (i.getAttribute('src') || '').replace(/^https?:\/\/[^/]+/, ''), nw: i.naturalWidth, nh: i.naturalHeight})));
                };
                out.picturedPage = await readPage('pictured');
                await snap('a-size-03-pictured-page', {imgs: out.picturedPage}, visitor.page);
                out.artsPage = await readPage('arts');
                await snap('a-size-04-arts-page', {imgs: out.artsPage}, visitor.page);
                // restore
                await openAdvanced();
                await wBox.fill('106'); await hBox.fill('100');
                await page.locator('[id="advanced"]').getByRole('button', {name: 'Save', exact: true}).click(); await sleep(1500);
            } else {
                await snap('a-size-01-advanced', out);
            }
            fact('ompsize', out);
        }
        // ---------------------------------------------------------------- series {OMP} (A9's "a press's series path")
        if (on('series') && isOMP) {
            const {SectionsTab} = require('../../../pages/SectionsPages.js');
            const C = await seed('series');
            await signIn(page, C.mg);
            const out = {};
            const tab = new SectionsTab(page, C.path, {tab: 'Series', addLabel: 'Add Series'});
            await tab.goto(); await idle(page);
            const win = await tab.openAdd();
            await snap('a-series-01-add');
            await win.type('title[en]', 'Spaced Series');
            await win.box('path').fill('my path');
            const r = await win.save(); await sleep(800);
            out.save = {status: r.status(), body: flat(await r.text().catch(() => ''), 200)};
            out.errors = await win.visibleErrors().allInnerTexts().catch(() => []);
            const sc = await snap('a-series-02-refused', out);
            out.notices = sc.notices;
            await win.cancel().catch(() => {});
            fact('series', out);
        }
    } catch (e) {
        log(app.name, 'FAILED', String(e && e.stack || e).slice(0, 1500));
        fact('failed', String(e && e.message || e).slice(0, 800));
        await snap('a-failed').catch(() => {});
    } finally {
        fact('dialogs', dialogs);
        await visitor.close().catch(() => {});
        await close();
    }
});
