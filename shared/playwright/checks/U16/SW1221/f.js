// U16 drift sweep SW1221, part F: the Canonical scenarios 1–4 of docs/specs/U16-categories.md (lines 517–787:
// 1 "Build the category tree", 2 "Delete a category with sub-categories", 3 "Place an article in categories",
// 4 "The author picks categories while submitting"), driven bullet by bullet as the spec writes them, on all three
// apps, through the screens, with the page objects the suites use (shared/playwright/pages/CategoriesPages.js and
// each app's publication, wizard and dashboard pages). Footnote s is the seeding recipe.
//
// Part of the chunk entry script shared/playwright/checks/U16/SW1221/sw1221.js (PART=f). Alone:
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U16/SW1221/f.js        (ojs, omp, ops; then r2)
//   PHASES=s1,s2,s3,s4 (default all). No state file: each phase seeds its own scratch context
//   (tag prefix u16sw1221f), so a phase re-runs alone.
// Outputs (.reports/U16/ccSW1221/): f-<scenario>-<nn>-<step>-<run>-<app>.json, each {facts, error, screen};
// f-facts-<run>-<app>.json the digest; run-<run>-<app>-*.json the run record (crashes, notices, dialogs).
// No assertions: a step that throws records its error and the scenario goes on; the reader judges.
const path = require('path');
const {forEachApp, launch, signIn, screen, record, note, idle, tag, drainJobs} = require('../../../probe');

const ALL = ['s1', 's2', 's3', 's4'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const T = 30_000;
const REPO = path.resolve(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const P = require('../../../pages/CategoriesPages.js');
    const {EditorialDashboardPage} = require('../../../pages/EditorialDashboardPage.js');
    const WORD = isOPS ? 'preprints' : 'catalog';
    const ENTRY = isOJS ? 'Publication Settings' : isOMP ? 'Catalog Entry' : 'Preprint entry';
    const ROLE = isOJS ? 'Journal editor' : 'Press editor';
    const EVE = `Assign Eve Editor as ${ROLE}`;
    const ITEM = isOJS ? 'article/view' : isOMP ? 'catalog/book' : 'preprint/view';
    const LAST = isOPS ? 'For Readers' : 'For the Editors';
    const PRODUCTION = isOJS ? ['sendExternalReview', 'accept', 'sendToProduction'] : isOMP ? ['skipExternalReview', 'sendToProduction'] : null;
    const PICTURE = path.join(REPO, 'apps', app.name, 'playwright/fixtures/files/profile-image-400.png');
    const log = (...a) => console.log(`[f ${app.name}]`, new Date().toISOString().slice(11, 19), ...a);
    const digest = {};
    const user = (username, givenName, familyName, roles) => ({username, givenName, familyName, email: `${username}@mail.test`, roles});

    /** One bullet: the action and its reads, then the screen; an error is recorded, never thrown. */
    async function step(name, pg, fn) {
        const facts = {};
        let error = null;
        try { await fn(facts); } catch (e) { error = flat(e.message, 700); }
        let scr = null;
        try { scr = await screen(pg); } catch (e) { scr = {error: flat(e.message, 200)}; }
        record(`f-${name}`, {facts, error, screen: scr});
        digest[name] = {facts, error, notices: scr && scr.notices};
        record('f-facts', {[name]: digest[name]}, {merge: true});
        log(name, error ? `ERROR ${error.slice(0, 300)}` : 'ok', JSON.stringify(facts).slice(0, 900));
        return facts;
    }

    /** The entry page ("Publication Settings", "Catalog Entry", "Preprint entry") of a submission. */
    function entryFor(pg, ctx) {
        if (!isOPS) {
            const e = new P.PublicationEntryPage(pg, ctx, {entry: ENTRY});
            return {goto: (sid) => e.goto(sid), open: (n) => e.openPage(n), save: () => e.save()};
        }
        const {openWorkflow, PublicationScreen} = require(path.join(REPO, 'apps/ops/playwright/pages/PublicationPages.js'));
        const s = new PublicationScreen(pg);
        return {
            goto: async (sid) => { await openWorkflow(pg, ctx, sid); await s.openPage(ENTRY); await pg.getByRole('button', {name: 'Save', exact: true}).waitFor({timeout: T}); },
            open: async (n) => { await s.openPage(n); },
            save: async () => {
                const saved = pg.waitForResponse((r) => /\/publications\/\d+/.test(r.url()) && r.request().method() === 'POST', {timeout: T});
                await pg.getByRole('button', {name: 'Save', exact: true}).click();
                return saved;
            },
        };
    }
    /** The visitor's category page as data: status, heading, crumbs, count, picture, description, sub-categories, items. */
    async function readCat(pg, p) {
        const res = await pg.goto(`/index.php/${ctxOf(pg)}/${WORD}/category/${p}`);
        await idle(pg);
        const d = await pg.evaluate(() => {
            const txt = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
            const pc = document.querySelector('.page_catalog_category');
            const img = pc && pc.querySelector('.cover img, img');
            const r = img && img.getBoundingClientRect();
            return {
                h1: txt(document.querySelector('h1')),
                header: !!document.querySelector('header, .pkp_structure_head'),
                links: document.querySelectorAll('a').length,
                crumbs: [...document.querySelectorAll('.cmp_breadcrumbs li')].map((li) => ({t: txt(li), link: !!li.querySelector('a'), current: li.querySelector('[aria-current]') ? true : false})),
                count: txt(pc && pc.querySelector('[class*=_count]')),
                picture: img ? {complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight, w: Math.round(r.width), h: Math.round(r.height), alt: img.getAttribute('alt')} : null,
                description: txt(pc && pc.querySelector('.description')),
                subHeading: txt(pc && pc.querySelector('nav.subcategories h2, nav.subcategories h3, .subcategories .title')),
                subLinks: pc ? [...pc.querySelectorAll('nav.subcategories a')].map(txt) : [],
                items: pc ? [...pc.querySelectorAll('.obj_article_summary, .obj_preprint_summary, .obj_monograph_summary')].map((e) => txt(e.querySelector('.title, h3, h2, h4'))) : [],
                body: (txt(pc) || txt(document.body) || '').slice(0, 600),
            };
        });
        return {status: res && res.status(), ...d};
    }
    const ctxs = new WeakMap();
    const ctxOf = (pg) => ctxs.get(pg);
    async function readItem(pg, sid) {
        const res = await pg.goto(`/index.php/${ctxOf(pg)}/${ITEM}/${sid}`);
        await idle(pg);
        const d = await pg.evaluate(() => {
            const txt = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
            const main = document.querySelector('.pkp_structure_main') || document.querySelector('main') || document.body;
            return {h1: txt(main.querySelector('h1')), catLinks: [...main.querySelectorAll('a[href*="/category/"]')].map(txt), catItem: [...main.querySelectorAll('.item.categories, .categories')].map(txt).slice(0, 2)};
        });
        return {status: res && res.status(), ...d};
    }
    /** The tab's visible rows' names. */
    const shownNames = async (tab) => (await tab.nameCells().filter({visible: true}).allInnerTexts()).map((x) => x.trim());
    const tasksCount = async (pg) => pg.evaluate(() => { const b = [...document.querySelectorAll('header button, header a')].find((x) => /^\s*Tasks/.test(x.innerText || x.getAttribute('aria-label') || '')); return b ? (b.innerText || b.getAttribute('aria-label')).replace(/\s+/g, ' ').trim() : null; });
    /** The manager's "Active submissions" filtered by one category picked in "Filters". */
    async function filterBy(pg, ctx, typed, line) {
        const dash = new EditorialDashboardPage(pg, ctx);
        await dash.goto('?currentViewId=active');
        await idle(pg);
        const modal = await dash.openFilters();
        await new P.CategoryPicker(pg, modal).choose(typed, line);
        const reloaded = dash.listReload();
        await dash.applyFilters();
        await reloaded;
        await idle(pg); await sleep(500);
        return pg.evaluate(() => ({
            heading: [...document.querySelectorAll('main h1, main h2, #app-main h1')].map((h) => h.innerText.replace(/\s+/g, ' ').trim()).slice(0, 3),
            rows: [...document.querySelectorAll('main table tbody tr, #app-main table tbody tr')].map((tr) => tr.innerText.replace(/\s+/g, ' ').trim().slice(0, 140)),
            chips: [...document.querySelectorAll('button[aria-label^="Clear filter"]')].map((b) => b.getAttribute('aria-label')),
        }));
    }
    const pickerRead = async (picker) => ({
        label: await picker.label().count(),
        group: flat(await picker.groupHeading().innerText().catch(() => null), 80),
        description: flat(await picker.description().innerText().catch(() => null), 200),
        field: flat(await picker.field().innerText().catch(() => null), 300),
        selectButton: await picker.selectButton().count(),
        chips: await picker.chipLines().catch(() => null),
    });

    // ================================================================ scenario 1
    if (on('s1')) {
        const t = tag('u16sw1221f');
        const mg = `${t}mg`;
        await app.api.createContext({
            tag: t,
            context: {supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA']},
            users: [user(mg, 'Mona', 'Manager', ['manager']), user(`${t}au`, 'Ada', 'Author', ['author']), ...(isOPS ? [] : [user(`${t}ed`, 'Eve', 'Editor', ['editor'])])],
        });
        const {submissionId: sid} = await app.api.createSubmission({tag: t, context: t, submitter: `${t}au`, title: `Placement ${t}`, ...(PRODUCTION ? {decisions: PRODUCTION} : {})});
        const M = await launch(app); const pg = M.page; ctxs.set(pg, t);
        const V = await launch(app); const vp = V.page; ctxs.set(vp, t);
        const dialogs = [];
        pg.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); });
        await signIn(pg, mg);
        const tab = new P.CategoriesTab(pg, t);
        const entry = entryFor(pg, t);
        const picker = new P.CategoryPicker(pg);
        let win;
        await step('s1-01-tab-empty', pg, async (f) => {
            await tab.goto(); await idle(pg);
            f.table = await tab.table().count();
            f.headers = (await tab.table().locator('thead th').allInnerTexts()).map((x) => x.trim());
            f.rows = await shownNames(tab);
            const tb = await tab.table().boundingBox(); const ab = await tab.addButton().boundingBox();
            f.addTopRight = !!(tb && ab && ab.x + ab.width > tb.x + tb.width / 2 && ab.y <= tb.y + 10);
        });
        await step('s1-02-entry-no-field', pg, async (f) => {
            await entry.goto(sid); await idle(pg); await sleep(800);
            f.placement = flat(await pg.getByRole('group', {name: 'Placement'}).innerText().catch(() => null), 300);
            f.field = await picker.field().count();
            f.selectButton = await pg.getByRole('button', {name: 'Select Categories', exact: true}).count();
        });
        await step('s1-03-window-empty-save', pg, async (f) => {
            await tab.goto();
            win = await tab.openAdd();
            await sleep(700);
            const vw = pg.viewportSize(); const box = await win.root().boundingBox();
            f.fromRight = !!(box && Math.abs(box.x + box.width - vw.width) <= 2 && box.x > 0);
            f.heading = await win.heading().count();
            f.french = await win.languageButton('French').count();
            f.nameField = flat(await win.field('Name').innerText(), 200);
            f.descField = flat(await win.field('Description').innerText(), 200);
            f.saveBtn = await win.saveButton().count();
            f.sent = await win.saveRefusedInPlace(win.errorSummary()).catch((e) => `err ${flat(e.message, 100)}`);
            f.nameErr = await win.fieldErrors('Name').allInnerTexts();
            f.pathErr = await win.fieldErrors('Path').allInnerTexts();
            f.summary = flat(await win.errorSummary().innerText().catch(() => null), 300);
            f.goTo = [await win.goToButton('Name').count(), await win.goToButton('Path').count()];
            f.stillOpen = await win.root().count();
        });
        await step('s1-04-window-fields', pg, async (f) => {
            await win.languageButton('French').click(); await sleep(400);
            f.nameFr = await win.label('Name in French').filter({visible: true}).count();
            f.descFr = await win.label('Description in French').filter({visible: true}).count();
            f.path = flat(await win.field('Path').innerText(), 300);
            f.orderLabel = await win.label(isOJS ? 'Order of articles' : isOMP ? 'Order of monographs' : 'Order of preprints').count();
            f.order = await win.orderChosen();
            f.eaSentence = await win.root().getByText('Select the editorial users who should be assigned automatically to all new submissions to this category.').count();
            f.roleHeading = isOPS ? null : await win.root().getByText(ROLE, {exact: true}).count();
            f.boxes = await win.editorBoxes().count();
            f.boxLabels = await win.editorBoxes().evaluateAll((els) => els.map((e) => (e.labels && e.labels[0] ? e.labels[0].innerText.trim() : e.getAttribute('aria-label')) + (e.checked ? ' [x]' : ' [ ]')));
            f.eaGroup = flat(await win.root().locator('fieldset, .pkpFormField').filter({hasText: 'Select the editorial users'}).last().innerText().catch(() => null), 400);
        });
        await step('s1-05-top-level-save', pg, async (f) => {
            await win.nameBox('en').fill('Science');
            await win.nameBox('fr_CA').fill('Sciences');
            await win.pathBox().fill('science');
            if (!isOPS) await win.editorBox(EVE).check();
            f.status = (await win.save()).status();
            await sleep(500);
            f.windowGone = (await win.root().count()) === 0;
            const n = tab.savedNotice().first();
            f.notice = flat(await n.innerText().catch(() => null), 80);
            const b = await n.boundingBox().catch(() => null); const vw = pg.viewportSize();
            f.noticeTopRight = !!(b && b.x + b.width > vw.width / 2 && b.y < vw.height / 3);
            f.rows = await shownNames(tab);
            f.assignedTo = flat(await tab.assignedTo('Science').innerText().catch(() => null), 80);
        });
        await step('s1-06-refused-taken', pg, async (f) => {
            await sleep(5500);
            win = await tab.openAdd();
            await win.nameBox('en').fill('Arts');
            await win.pathBox().fill('science');
            f.status = (await win.save()).status();
            await sleep(400);
            f.pathErr = await win.fieldErrors('Path').allInnerTexts();
            f.summary = flat(await win.errorSummary().innerText().catch(() => null), 300);
            f.open = await win.root().count();
            f.saveDisabled = await win.saveButton().isDisabled();
        });
        await step('s1-07-refused-space', pg, async (f) => {
            await win.pathBox().fill('my arts');
            f.status = (await win.save()).status();
            await sleep(400);
            f.pathErr = await win.fieldErrors('Path').allInnerTexts();
            f.open = await win.root().count();
        });
        await step('s1-08-arts-saved', pg, async (f) => {
            await win.pathBox().fill('arts');
            f.status = (await win.save()).status();
            await sleep(400);
            f.windowGone = (await win.root().count()) === 0;
            f.rows = await shownNames(tab);
        });
        await step('s1-09-crafts-ARTS', pg, async (f) => {
            win = await tab.openAdd();
            await win.nameBox('en').fill('Crafts');
            await win.pathBox().fill('ARTS');
            f.status = (await win.save()).status();
            await sleep(400);
            f.pathErr = await win.fieldErrors('Path').allInnerTexts().catch(() => null);
            f.windowGone = (await win.root().count()) === 0;
            if (!f.windowGone) { await win.pathBox().fill('crafts'); f.retry = (await win.save()).status(); }
            f.rows = await shownNames(tab);
        });
        await step('s1-10-sub-menu-physics', pg, async (f) => {
            await tab.openMenu('Science');
            f.menu = (await tab.menuItems().allInnerTexts()).map((x) => x.trim());
            await pg.getByRole('menuitem', {name: 'Add', exact: true}).click();
            win = new P.CategoryWindow(pg, 'Add Category');
            await win.expectOpen(); await sleep(500);
            f.title = flat(await win.heading().innerText(), 80);
            f.namesScience = /Science/.test(await win.root().innerText());
            await win.nameBox('en').fill('Physics');
            await win.pathBox().fill('physics');
            f.status = (await win.save()).status();
            await sleep(600);
            f.rows = await shownNames(tab);
            f.indent = [await tab.indent('Science'), await tab.indent('Physics')];
        });
        await step('s1-11-optics', pg, async (f) => {
            win = await tab.openRowAdd('Physics');
            await win.nameBox('en').fill('Optics');
            await win.pathBox().fill('optics');
            f.status = (await win.save()).status();
            await sleep(600);
            f.rows = await shownNames(tab);
            f.indent = [await tab.indent('Physics'), await tab.indent('Optics')];
        });
        await step('s1-12-arrows', pg, async (f) => {
            await tab.reload(); await idle(pg);
            f.onload = await shownNames(tab);
            await tab.toggle('Science'); await sleep(300); f.science = await shownNames(tab);
            await tab.toggle('Physics'); await sleep(300); f.physics = await shownNames(tab);
            await tab.toggle('Science'); await sleep(300); f.closed = await shownNames(tab);
            await tab.toggle('Science'); await sleep(300); f.reopened = await shownNames(tab);
        });
        await step('s1-13-edit', pg, async (f) => {
            win = await tab.openEdit('Science');
            f.name = await win.nameBox('en').inputValue();
            f.path = await win.pathBox().inputValue();
            f.eve = isOPS ? null : await win.editorBox(EVE).isChecked();
            await win.languageButton('French').click(); await sleep(300);
            f.nameFr = await win.nameBox('fr_CA').inputValue();
            await win.typeDescription('Work in the natural sciences.');
            const up = await win.uploadCover(PICTURE);
            f.upload = up && up.status ? up.status() : null;
            await win.pathBox().fill('natural-science');
            f.status = (await win.save()).status();
            await sleep(400);
            f.notice = flat(await tab.savedNotice().first().innerText().catch(() => null), 80);
        });
        await step('s1-14-visitor-page', vp, async (f) => {
            Object.assign(f, await readCat(vp, 'natural-science'));
            await sleep(1500);
            f.picture2 = await vp.evaluate(() => { const i = document.querySelector('.page_catalog_category .cover img, .page_catalog_category img'); if (!i) return null; const r = i.getBoundingClientRect(); return {complete: i.complete, nw: i.naturalWidth, nh: i.naturalHeight, w: Math.round(r.width), h: Math.round(r.height)}; });
            f.emptyMsg = /Nothing has been published|No titles have been published|No preprints/i.test(f.body);
        });
        await step('s1-15-old-and-capitals', vp, async (f) => {
            f.science = await readCat(vp, 'science');
            f.arts = await readCat(vp, 'arts');
            f.ARTS = await readCat(vp, 'ARTS');
            for (const k of ['science', 'arts', 'ARTS']) f[k] = {status: f[k].status, h1: f[k].h1, header: f[k].header, links: f[k].links};
        });
        await step('s1-16-case-change', pg, async (f) => {
            await sleep(5500);
            win = await tab.openEdit('Science');
            f.before = await win.pathBox().inputValue();
            await win.pathBox().fill('NATURAL-SCIENCE');
            f.status = (await win.save()).status();
            await sleep(400);
            f.notice = flat(await tab.savedNotice().first().innerText().catch(() => null), 80);
            for (const p of ['NATURAL-SCIENCE', 'natural-science', 'Arts']) { const r = await readCat(vp, p); f[p] = {status: r.status, h1: r.h1, header: r.header, links: r.links}; }
        });
        await step('s1-17-control-entry', pg, async (f) => {
            await entry.goto(sid); await pg.reload(); await idle(pg);
            await picker.label().waitFor({timeout: T}).catch(() => {});
            Object.assign(f, await pickerRead(picker));
        });
        await step('s1-18-leave-unsaved-window', pg, async (f) => {
            await tab.goto();
            win = await tab.openAdd();
            await win.nameBox('en').fill('Unsaved Leaver');
            await win.nameBox('en').blur();
            dialogs.length = 0;
            await pg.goto(`/index.php/${t}/management/settings/website`).catch((e) => { f.gotoError = flat(e.message, 120); });
            await idle(pg); await sleep(800);
            f.dialogs = [...dialogs];
            f.url = pg.url().replace(/^https?:\/\/[^/]+/, '');
            await tab.goto();
            f.rows = await shownNames(tab);
        });
        await M.close(); await V.close();
    }

    // ================================================================ scenario 2
    if (on('s2')) {
        const t = tag('u16sw1221f');
        const mg = `${t}mg`, au = `${t}au`;
        await app.api.createContext({
            tag: t,
            users: [user(mg, 'Mona', 'Manager', ['manager']), user(au, 'Ada', 'Author', ['author'])],
            categories: [
                {path: 'arts', title: 'Arts'},
                {path: 'history', title: 'History', children: [{path: 'modern-history', title: 'Modern History', children: [{path: 'cold-war', title: 'Cold War'}]}]},
            ],
        });
        const empires = await app.api.createSubmission({tag: `${t}a1`, context: t, submitter: au, title: 'Empires', categories: ['history'], published: true});
        const posters = await app.api.createSubmission({tag: `${t}a2`, context: t, submitter: au, title: 'Wall Posters', categories: ['cold-war', 'arts'], published: true});
        const drained = drainJobs(app);
        log('jobs', JSON.stringify(drained).slice(0, 200));
        const M = await launch(app); const pg = M.page; ctxs.set(pg, t);
        const V = await launch(app); const vp = V.page; ctxs.set(vp, t);
        await signIn(pg, mg);
        const tab = new P.CategoriesTab(pg, t);
        let dlg;
        let before = {};
        const since = new Date();
        await step('s2-00-visitor-before', vp, async (f) => {
            f.empires = await readItem(vp, empires.submissionId);
            f.posters = await readItem(vp, posters.submissionId);
            const a = await readCat(vp, 'arts'); f.arts = {h1: a.h1, count: a.count, items: a.items};
        });
        await step('s2-01-dialog', pg, async (f) => {
            await tab.goto(); await idle(pg);
            before.tasks = f.tasks = await tasksCount(pg);
            before.mg = await app.mail.count({to: `${mg}@mail.test`, since}); before.au = await app.mail.count({to: `${au}@mail.test`, since});
            f.rows = await shownNames(tab);
            dlg = await tab.openDelete('History');
            f.named = await pg.getByRole('dialog', {name: 'Are you absolutely sure you want to delete "History" category?'}).count();
            f.text = flat(await dlg.root().innerText(), 1200);
            f.points = (await dlg.points().allInnerTexts()).map((x) => x.trim());
            f.box = await dlg.confirmBox().count();
            f.boxName = await dlg.confirmBox().evaluate((e) => e.getAttribute('aria-label') || (e.labels && e.labels[0] ? e.labels[0].innerText : '') || e.getAttribute('aria-labelledby') || '');
            f.deleteText = flat(await dlg.deleteButton().innerText(), 100);
            f.deleteDisabled = await dlg.deleteButton().isDisabled();
            f.cancel = await dlg.cancelButton().count();
        });
        await step('s2-02-cancel', pg, async (f) => {
            await dlg.cancel(); await sleep(500);
            f.dialogOpen = await dlg.root().count();
            f.rows = await shownNames(tab);
        });
        await step('s2-03-name-typed', pg, async (f) => {
            dlg = await tab.openDelete('History');
            await dlg.confirmBox().fill('history');
            f.lower = await dlg.deleteButton().isDisabled();
            await dlg.confirmBox().fill('History');
            f.exact = await dlg.deleteButton().isDisabled();
        });
        await step('s2-04-deleted', pg, async (f) => {
            f.status = (await dlg.confirm()).status();
            await dlg.deletedDialog().waitFor({timeout: T});
            f.deletedText = flat(await dlg.deletedDialog().innerText(), 600);
            f.buttons = (await dlg.deletedDialog().getByRole('button').allInnerTexts()).map((x) => x.trim());
            await dlg.backButton().click(); await sleep(600);
            f.deletedOpen = await dlg.deletedDialog().count();
            f.rows = await shownNames(tab);
        });
        await step('s2-05-visitor-after', vp, async (f) => {
            f.empires = await readItem(vp, empires.submissionId);
            f.posters = await readItem(vp, posters.submissionId);
            for (const p of ['history', 'modern-history', 'cold-war']) { const r = await readCat(vp, p); f[p] = {status: r.status, h1: r.h1, header: r.header, links: r.links}; }
        });
        await step('s2-06-filter-window', pg, async (f) => {
            const dash = new EditorialDashboardPage(pg, t);
            await dash.goto('?currentViewId=active'); await idle(pg);
            const modal = await dash.openFilters();
            const w = await new P.CategoryPicker(pg, modal).openWindow();
            f.names = (await w.read()).map((r) => r.name);
            await w.close();
        });
        await step('s2-07-no-mail-no-notice', pg, async (f) => {
            await vp.goto(`/index.php/${t}/login/lostPassword`);
            await vp.locator('form#lostPasswordForm input#email').fill(`${mg}@mail.test`);
            await vp.locator('form#lostPasswordForm').getByRole('button', {name: 'Reset Password'}).click();
            await app.mail.find({to: `${mg}@mail.test`, subject: 'Password Reset Confirmation', since}).catch(() => null);
            f.mg = [before.mg, await app.mail.count({to: `${mg}@mail.test`, since})];
            f.au = [before.au, await app.mail.count({to: `${au}@mail.test`, since})];
            await tab.goto(); await idle(pg);
            f.tasks = [before.tasks, await tasksCount(pg)];
        });
        await step('s2-08-control-arts', vp, async (f) => {
            const a = await readCat(vp, 'arts'); f.status = a.status; f.h1 = a.h1; f.count = a.count; f.items = a.items;
        });
        await M.close(); await V.close();
    }

    // ================================================================ scenario 3
    if (on('s3')) {
        const t = tag('u16sw1221f');
        const mg = `${t}mg`, se = `${t}se`;
        await app.api.createContext({
            tag: t,
            users: [user(mg, 'Mona', 'Manager', ['manager']), user(`${t}au`, 'Ada', 'Author', ['author']), user(se, 'Sol', 'Sectioned', ['sectionEditor'])],
            ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {}),
            categories: [
                {path: 'arts', title: 'Arts'},
                {path: 'applied-science', title: 'Applied Science', children: [
                    {path: 'computer-science', title: 'Computer Science', children: [{path: 'computer-vision', title: 'Computer Vision'}]},
                    {path: 'engineering', title: 'Engineering'},
                ]},
            ],
        });
        const title = `Vision Paper ${t}`;
        const {submissionId: sid} = await app.api.createSubmission({tag: t, context: t, submitter: `${t}au`, title, ...(PRODUCTION ? {decisions: PRODUCTION} : {}), participants: [{username: se, role: 'sectionEditor'}]});
        const M = await launch(app); const mp = M.page; ctxs.set(mp, t);
        const E = await launch(app); const pg = E.page; ctxs.set(pg, t);
        const dialogs = [];
        pg.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); });
        await signIn(mp, mg); await signIn(pg, se);
        const AS = 'Applied Science', CS = 'Applied Science > Computer Science', CV = 'Applied Science > Computer Science > Computer Vision';
        const entry = entryFor(pg, t);
        const picker = new P.CategoryPicker(pg);
        let w;
        await step('s3-00-control-filter', mp, async (f) => { f.arts = await filterBy(mp, t, 'Arts', 'Arts'); });
        await step('s3-01-field', pg, async (f) => {
            await entry.goto(sid); await idle(pg);
            await picker.label().waitFor({timeout: T});
            Object.assign(f, await pickerRead(picker));
        });
        await step('s3-02-typing', pg, async (f) => {
            await picker.type('sci'); await sleep(400);
            f.sci = (await picker.options().allInnerTexts()).map((x) => x.trim());
            await picker.options().filter({hasText: new RegExp(`^\\s*${CV}\\s*$`)}).click(); await sleep(300);
            f.chips = await picker.chipLines();
            f.removeCV = await picker.removeButton(CV).count();
            f.field = flat(await picker.field().innerText(), 300);
            await picker.type('SCI'); await sleep(400);
            f.SCI = (await picker.options().allInnerTexts()).map((x) => x.trim());
            await picker.clearTyping();
        });
        await step('s3-03-leave-unsaved', pg, async (f) => {
            dialogs.length = 0;
            await entry.open('Title & Abstract'); await idle(pg);
            await entry.open(ENTRY); await idle(pg);
            await picker.label().waitFor({timeout: T}); await sleep(500);
            f.dialogs = [...dialogs];
            f.field = flat(await picker.field().innerText(), 300);
            f.chips = await picker.chipLines();
        });
        await step('s3-04-window', pg, async (f) => {
            w = await picker.openWindow(); await sleep(600);
            const vw = pg.viewportSize(); const box = await w.root().boundingBox();
            f.fromRight = !!(box && Math.abs(box.x + box.width - vw.width) <= 2 && box.x > 0);
            f.heading = await w.root().getByRole('heading', {name: 'Select Categories'}).count();
            f.nameHeader = await w.nameHeader().count();
            f.rows = await w.read();
        });
        await step('s3-05-window-save', pg, async (f) => {
            await w.box('Computer Vision').check(); await w.box('Arts').check();
            await w.save(); await sleep(500);
            f.chips = await picker.chipLines();
        });
        await step('s3-06-window-close', pg, async (f) => {
            w = await picker.openWindow(); await sleep(400);
            f.checked = {arts: await w.box('Arts').isChecked(), cv: await w.box('Computer Vision').isChecked(), as: await w.box('Applied Science').isChecked()};
            await w.box('Arts').uncheck();
            await w.close(); await sleep(500);
            f.chips = await picker.chipLines();
        });
        if (isOJS) {
            await step('s3-07-issue-refused', pg, async (f) => {
                let sent = 0; const count = (r) => { if (/\/publications\/\d+/.test(r.url()) && r.method() === 'POST') sent++; };
                pg.on('request', count);
                await pg.getByRole('button', {name: 'Save', exact: true}).click(); await sleep(1500);
                pg.off('request', count);
                f.sent = sent;
                f.summary = flat(await pg.getByText('Please correct one error.').first().locator('xpath=..').innerText().catch(() => null), 300);
                f.chips = await picker.chipLines();
                await pg.getByRole('radio', {name: "Don't Assign To An Issue"}).check();
            });
        }
        await step('s3-08-saved-reload', pg, async (f) => {
            const r = await entry.save(); f.status = r && r.status ? r.status() : null;
            await sleep(800);
            f.sameRead = await picker.chipLines();
            await pg.reload(); await idle(pg);
            await picker.label().waitFor({timeout: T}); await sleep(600);
            f.chips = await picker.chipLines();
        });
        await step('s3-09-saved-removed-unsaved', pg, async (f) => {
            await picker.removeButton('Arts').click(); await sleep(300);
            f.afterRemove = await picker.chipLines();
            dialogs.length = 0;
            await entry.open('Title & Abstract'); await idle(pg);
            await entry.open(ENTRY); await idle(pg);
            await picker.label().waitFor({timeout: T}); await sleep(500);
            f.dialogs = [...dialogs];
            f.chips = await picker.chipLines();
        });
        await step('s3-10-filters', mp, async (f) => {
            f.arts = await filterBy(mp, t, 'Arts', 'Arts');
            f.cv = await filterBy(mp, t, 'Vision', CV);
            f.as = await filterBy(mp, t, 'Applied', AS);
            f.title = title;
        });
        await M.close(); await E.close();
    }

    // ================================================================ scenario 4
    if (on('s4')) {
        const t = tag('u16sw1221f');
        const mg = `${t}mg`, au = `${t}au`;
        await app.api.createContext({
            tag: t,
            users: [user(mg, 'Mona', 'Manager', ['manager']), user(au, 'Ada', 'Author', ['author'])],
            categories: [{path: 'arts', title: 'Arts'}, {path: 'science', title: 'Science'}],
        });
        const {submissionId: sid} = await app.api.createSubmission({tag: t, context: t, submitter: au, title: `Draft ${t}`, submitted: false, ...(isOPS ? {} : {files: [{file: 'article.pdf'}]})});
        const A = await launch(app); const ap = A.page; ctxs.set(ap, t);
        const M = await launch(app); const mp = M.page; ctxs.set(mp, t);
        await signIn(ap, au); await signIn(mp, mg);
        const W = isOJS ? null : require(path.join(REPO, 'apps', app.name, 'playwright/pages/SubmissionWizardPages.js'));
        const ojsWizard = isOJS ? new (require(path.join(REPO, 'apps/ojs/playwright/pages/SubmissionWizardPage.js')).SubmissionWizardPage)(ap, t) : null;
        const picker = new P.CategoryPicker(ap);
        const current = async () => flat(await ap.locator('.pkpSteps__step__label--current').first().innerText().catch(() => null), 80);
        const toLast = async () => {
            if (isOJS) { await ojsWizard.continueTo('Details'); await ojsWizard.continueTo('Contributors'); await ojsWizard.continueTo('For the Editors'); return; }
            await W.continueTo(ap, W.STEPS.details); await W.continueTo(ap, W.STEPS.contributors); await W.continueTo(ap, isOPS ? W.STEPS.readers : W.STEPS.editors);
        };
        await step('s4-00-control-step', ap, async (f) => {
            if (isOJS) await ojsWizard.goto(sid);
            else { await ap.goto(W.wizardUrl(t, sid)); await W.expectWizardOpen(ap); }
            if (isOPS) await W.addGalleyFile(ap);
            await toLast(); await idle(ap); await sleep(600);
            f.current = await current();
            f.field = await picker.field().count();
            f.selectButton = await ap.getByRole('button', {name: 'Select Categories', exact: true}).count();
            f.stepText = flat(await ap.locator('.submissionWizard').innerText().catch(() => null), 600);
        });
        let no, yes, form;
        await step('s4-01-setting', mp, async (f) => {
            await mp.goto(`/index.php/${t}/management/settings/workflow`); await idle(mp);
            if (await mp.locator('#submission-button').first().isVisible().catch(() => false)) await mp.locator('#submission-button').first().click();
            await mp.locator('#metadata-button').first().click(); await idle(mp);
            no = mp.getByRole('radio', {name: 'No, do not show authors this field.', exact: true});
            yes = mp.getByRole('radio', {name: 'Yes, add a categories field to the submission wizard.', exact: true});
            await no.waitFor({timeout: T});
            form = mp.locator('form').filter({has: no});
            f.question = /Should the submitting author be asked to select a category when they make a new submission\?/.test(await form.innerText());
            f.no = await no.isChecked(); f.yes = await yes.isChecked();
            f.group = flat(await form.locator('fieldset').filter({has: no}).innerText().catch(() => null), 300);
        });
        await step('s4-02-yes-saved', mp, async (f) => {
            await yes.check();
            const saved = mp.waitForResponse((r) => r.url().includes('/api/v1/contexts/') && r.request().method() === 'POST', {timeout: T});
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            f.status = (await saved).status();
            await sleep(400);
            f.saved = await form.locator('[role="status"]').filter({hasText: 'Saved'}).count();
            await mp.reload(); await idle(mp);
            if (await mp.locator('#submission-button').first().isVisible().catch(() => false)) await mp.locator('#submission-button').first().click();
            await mp.locator('#metadata-button').first().click(); await idle(mp);
            f.afterReloadYes = await mp.getByRole('radio', {name: 'Yes, add a categories field to the submission wizard.', exact: true}).isChecked();
        });
        await step('s4-03-author-step', ap, async (f) => {
            await ap.reload(); await idle(ap); await sleep(800);
            f.afterReload = await current();
            await toLast(); await idle(ap); await sleep(600);
            f.current = await current();
            await picker.label().waitFor({timeout: T}).catch(() => {});
            Object.assign(f, await pickerRead(picker));
        });
        await step('s4-04-picked', ap, async (f) => {
            await picker.type('ar'); await sleep(400);
            f.offered = (await picker.options().allInnerTexts()).map((x) => x.trim());
            await picker.options().first().click(); await sleep(300);
            f.chips = await picker.chipLines();
            f.removeArts = await picker.removeButton('Arts').count();
        });
        await step('s4-05-review', ap, async (f) => {
            if (isOJS) { await ojsWizard.continueToReview(sid); f.panel = flat(await ojsWizard.reviewPanel('For the Editors').innerText(), 400); }
            else {
                if (isOPS) await W.setRelationStatus(ap);
                await W.openReview(ap);
                f.panel = flat(await W.reviewPanel(ap, LAST).innerText().catch(() => null), 400);
            }
            f.categoriesItem = flat(await ap.locator('.submissionWizard__reviewPanel__item').filter({has: ap.getByText('Categories', {exact: true})}).innerText().catch(() => null), 200);
        });
        await step('s4-06-editor-side', mp, async (f) => {
            if (isOJS) await ojsWizard.submitAndConfirm(); else await W.confirmSubmit(ap);
            await sleep(800);
            const entry = entryFor(mp, t);
            await entry.goto(sid); await idle(mp);
            const pk = new P.CategoryPicker(mp);
            await pk.label().waitFor({timeout: T}).catch(() => {});
            await sleep(500);
            f.chips = await pk.chipLines();
        });
        await A.close(); await M.close();
    }
    note(`ccSW1221 f (${app.name}): scenarios 1–4 driven with the suites' page objects from a probe (CategoriesPages.js, PublicationEntryPage for OJS/OMP, apps/ops PublicationPages openWorkflow + PublicationScreen.openPage for OPS); script shared/playwright/checks/U16/SW1221/f.js.`);
});
