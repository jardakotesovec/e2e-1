// U16 drift sweep SW1221, part B (Rules 1–7 and register A4, A8, A11, A26 of docs/specs/U16-categories.md):
// what the kept checks K2 and K16c and the A8 / A11 walks do not reach. A8's reach beyond the parent's
// "Subcategories": the category links on an article's (book's, preprint's) own page for a category whose
// path holds "/", pressed by a visitor; {OMP} a press's navigation menu item of type "Category" for such a
// category, pressed in the header; {OMP} a series whose path holds "/", its link on the book page pressed.
//
// Run per app, twice (r1, r2), each run seeding its own scratch context (tag prefix u16sw1221b):
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U16/SW1221/b.js
// PHASES=seed,item,menu,wizard (default all; wizard seeds a second scratch context W (the wizard asks for
// categories; "Science" › "Physics", "Arts"; an author's draft) and reads the "Select Categories" window's
// arrows from the wizard's last step (OPS "For Readers") as the author: names, a pointer press, Enter; on OJS and OPS menu only reads the "Navigation Menu Type" list of
// "Add item", the control for the press's "Category" type). State in outFile('b-state.json') (carries the run).
// Scratch context per app: manager mg, author au; categories "Science" (science), "Science Slash"
// (science/deep), "Nowhere Slash" (nosuch/thing); OMP series "History" (hist), "History Slash" (hist/deep),
// "Nowhere Series" (nosuch/series). Items published: SL in "Science Slash" and "Nowhere Slash" (OMP in
// series "History Slash"), NS {OMP} in series "Nowhere Series". OMP: two custom menu items in the primary
// menu (harness), each edited on screen to "Category" ("Slash Menu" → Nowhere Slash, "Sci Menu" → Science Slash).
// Outputs .reports/U16/ccSW1221/b-<step>-<run>-<app>.json (screen() + facts), b-facts-<run>-<app>.json.
// No assertions: the script records, the reader judges.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, note, idle, tag, outFile} = require('../../../probe');

const ALL = ['seed', 'item', 'menu', 'wizard'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rel = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
const log = (...a) => console.log('[b]', ...a);

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const sp = outFile('b-state.json');
    const S = fs.existsSync(sp) && !process.env.RESEED ? JSON.parse(fs.readFileSync(sp, 'utf8')) : {};
    const save = () => fs.writeFileSync(sp, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('b-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 1500)); };

    if (on('seed') && !S.seeded) {
        const t = tag('u16sw1221b');
        const users = [
            {username: `${t}mg`, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: `${t}au`, roles: ['author'], givenName: 'Ari', familyName: 'Author'},
        ];
        const body = {
            tag: t,
            categories: [
                {path: 'science', title: 'Science'},
                {path: 'science/deep', title: 'Science Slash'},
                {path: 'nosuch/thing', title: 'Nowhere Slash'},
            ],
            users,
        };
        if (isOMP) {
            body.series = [{path: 'hist', title: 'History'}, {path: 'hist/deep', title: 'History Slash'}, {path: 'nosuch/series', title: 'Nowhere Series'}];
            body.navigationMenuItems = [
                {title: 'Slash Menu', path: 'slashmenu', content: 'placeholder', menu: 'primary'},
                {title: 'Sci Menu', path: 'scimenu', content: 'placeholder', menu: 'primary'},
            ];
        }
        const rc = await app.api.createContext(body);
        S.t = t; S.path = rc.path || t; S.cats = rc.categories; S.nmi = rc.navigationMenuItems || null;
        const sub = async (key, spec) => {
            const r = await app.api.createSubmission({tag: `${t}${key}`, context: S.path, submitter: `${t}au`, title: `SW1221 B ${key} ${t}`, abstract: `${key} abstract.`, published: true, ...spec});
            return {id: r.submissionId, pub: r.publicationId, status: r.status};
        };
        S.SL = await sub('sl', {categories: ['science/deep', 'nosuch/thing'], ...(isOMP ? {series: 'hist/deep'} : {})});
        if (isOMP) S.NS = await sub('ns', {series: 'nosuch/series'});
        S.seeded = true; save();
        fact('seed', S);
    }
    if (!S.seeded) { log('no state; run seed first'); return; }

    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message().slice(0, 200)}); await d.accept().catch(() => {}); });
    const snap = async (name, extra = {}) => {
        const s = await screen(page).catch((e) => ({url: page.url(), error: String(e.message).slice(0, 200)}));
        record(`b-${name}`, {...s, ...extra});
        await shot(page, `b-${name}`).catch(() => {});
        return s;
    };
    const itemUrl = (id) => app.url(`/index.php/${S.path}/${isOJS ? 'article/view' : isOPS ? 'preprint/view' : 'catalog/book'}/${id}`);
    const landing = async (resp) => ({
        status: resp ? resp.status() : null,
        url: rel(page.url()),
        h1: await page.locator('h1').first().innerText().catch(() => null),
        breadcrumb: (await page.locator('.cmp_breadcrumbs').first().innerText().catch(() => '')).replace(/\s+/g, ' ').trim() || null,
    });
    // press a link on the page (the visitor's click), recording the main-frame response it leads to
    const press = async (link, name) => {
        const href = await link.getAttribute('href');
        const navResp = page.waitForResponse((r) => r.request().isNavigationRequest() && r.request().frame() === page.mainFrame(), {timeout: T}).catch(() => null);
        await link.click();
        const resp = await navResp;
        await page.waitForLoadState('domcontentloaded').catch(() => {});
        await idle(page).catch(() => {});
        const out = {href: rel(href), ...(await landing(resp))};
        await snap(name, {landing: out});
        return out;
    };

    try {
        // ------------------------------------------------------------ item: the item page's own category (and series) links
        if (on('item')) {
            const out = {};
            await signOut(page).catch(() => {});
            await page.goto(itemUrl(S.SL.id)); await idle(page);
            const scr = await snap('01-item-page');
            const main = page.locator('.pkp_structure_main');
            const catLinks = main.locator(`a[href*="/category/"]`);
            out.itemLinks = await catLinks.evaluateAll((as) => as.map((a) => ({t: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), box: a.closest('[class]') ? a.closest('[class]').className : null})));
            if (isOMP) out.seriesLinks = await main.locator('a[href*="/catalog/series/"]').evaluateAll((as) => as.map((a) => ({t: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href')})));
            out.notices = scr.notices;
            for (const [key, name] of [['sci', 'Science Slash'], ['nowhere', 'Nowhere Slash']]) {
                await page.goto(itemUrl(S.SL.id)); await idle(page);
                const link = main.locator('a[href*="/category/"]').filter({hasText: new RegExp(`^\\s*${name}\\s*$`)}).first();
                out[`press-${key}`] = (await link.count()) ? await press(link, `02-item-${key}-pressed`) : 'no link';
            }
            if (isOMP) {
                await page.goto(itemUrl(S.SL.id)); await idle(page);
                const sl = main.locator('a[href*="/catalog/series/"]').first();
                out['press-series-slash'] = (await sl.count()) ? await press(sl, '03-book-series-slash-pressed') : 'no link';
                await page.goto(itemUrl(S.NS.id)); await idle(page);
                await snap('04-book-ns-page');
                const ns = main.locator('a[href*="/catalog/series/"]').first();
                out.nsSeriesLinks = await main.locator('a[href*="/catalog/series/"]').evaluateAll((as) => as.map((a) => ({t: a.innerText.trim(), href: a.getAttribute('href')})));
                out['press-series-nowhere'] = (await ns.count()) ? await press(ns, '05-book-series-nowhere-pressed') : 'no link';
                // the control: an ordinary series path
                const r = await page.goto(app.url(`/index.php/${S.path}/catalog/series/hist`)); await idle(page);
                out.controlHist = await landing(r);
            }
            out.dialogs = dialogs.slice();
            fact('item', out);
        }

        // ------------------------------------------------------------ wizard: the "Select Categories" window's arrows from the wizard (A11)
        if (on('wizard')) {
            if (!S.W) {
                const w = tag('u16sw1221bw');
                await app.api.createContext({tag: w, submitWithCategories: true,
                    categories: [{path: 'sci', title: 'Science', children: [{path: 'phys', title: 'Physics'}]}, {path: 'arts', title: 'Arts'}],
                    users: [{username: `${w}au`, roles: ['author'], givenName: 'Wes', familyName: 'Author'}]});
                const d = await app.api.createSubmission({tag: `${w}d`, context: w, submitter: `${w}au`, title: `SW1221 B draft ${w}`, abstract: 'Draft abstract.', submitted: false});
                S.W = {path: w, au: `${w}au`, draft: d.submissionId}; save();
            }
            const out = {};
            const lastStep = isOPS ? 'For Readers' : 'For the Editors';
            const currentStep = () => page.locator('.pkpSteps__step__label--current');
            const continueTo = async (label) => {
                const button = page.locator('.submissionWizard__footer').getByRole('button', {name: 'Continue', exact: true});
                for (let attempt = 0; ; attempt++) {
                    await button.click();
                    try { await currentStep().filter({hasText: label}).waitFor({timeout: 6000}); return; } catch (e) { if (attempt >= 2) throw e; }
                }
            };
            await signIn(page, S.W.au, {contextPath: S.W.path}); await idle(page);
            await page.goto(app.url(`/index.php/${S.W.path}/submission?id=${S.W.draft}`));
            await currentStep().first().waitFor({timeout: T}); await idle(page);
            await continueTo('Details'); await continueTo('Contributors'); await continueTo(lastStep);
            await idle(page); await sleep(600);
            out.step = (await currentStep().first().innerText()).trim();
            await snap('20-wizard-step');
            await page.getByRole('button', {name: 'Select Categories'}).first().click();
            const win = page.getByRole('dialog', {name: 'Select Categories'}).last();
            await win.waitFor({timeout: T}); await idle(page); await sleep(600);
            const rows = () => win.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => {
                const b = tr.querySelector('td:last-child button'); const r = b ? b.getBoundingClientRect() : null;
                return {name: (tr.querySelector('td') || tr).innerText.replace(/\s+/g, ' ').trim(), arrow: b ? {name: b.textContent.trim(), expanded: b.getAttribute('aria-expanded'), w: Math.round(r.width)} : null};
            }));
            out.onOpen = await rows();
            await snap('21-wizard-window-open', {rows: out.onOpen});
            const sciRow = win.locator('tbody tr').filter({hasText: /^\s*Science/}).first();
            const sciArrow = sciRow.locator('td:last-child button');
            await sciArrow.click(); await sleep(600);
            out.afterPointer = await rows();
            await snap('22-wizard-window-science-pressed', {rows: out.afterPointer});
            await sciArrow.focus(); await page.keyboard.press('Enter'); await sleep(600);
            out.afterEnter = await rows();
            await page.keyboard.press('Space'); await sleep(600);
            out.afterSpace = await rows();
            await snap('23-wizard-window-keyboard', {enter: out.afterEnter, space: out.afterSpace});
            await win.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {}); await sleep(600);
            out.dialogs = dialogs.slice();
            fact('wizard', out);
        }

        // ------------------------------------------------------------ menu {OMP}: a "Category" menu item for a slashed path
        // the control on a journal and a preprint server: what "Navigation Menu Type" offers (read only, "Add item" then the window's back arrow)
        if (on('menu') && !isOMP) {
            const {NavigationTab} = require('../../../pages/NavigationChromePages.js');
            await signIn(page, `${S.t}mg`, {contextPath: S.path}); await idle(page);
            const nav = new NavigationTab(page, S.path);
            await nav.goto();
            await snap('10-navigation-tab');
            const win = await nav.addItem();
            const typeOptions = (await win.typeSelect.locator('option').allInnerTexts()).map((s) => s.trim());
            await snap('11-add-item-window', {typeOptions});
            fact('menu', {typeOptions});
            // the back arrow; the script's own dialog listener answers the window's confirm()
            await win.closeButton.click().catch(() => {}); await sleep(800);
            fact('menu', {afterClose: dialogs.slice()});
        }
        if (on('menu') && isOMP) {
            const out = {};
            const {NavigationTab} = require('../../../pages/NavigationChromePages.js');
            await signIn(page, `${S.t}mg`, {contextPath: S.path}); await idle(page);
            const nav = new NavigationTab(page, S.path);
            await nav.goto();
            await snap('10-navigation-tab');
            for (const [title, cat, key] of [['Slash Menu', 'Nowhere Slash', 'nowhere'], ['Sci Menu', 'Science Slash', 'sci']]) {
                const win = await nav.editItem(title);
                const typeOptions = await win.typeSelect.locator('option').allInnerTexts();
                await win.chooseType('Category'); await sleep(400);
                const catSelect = win.form.locator('select[name="relatedCategoryId"]');
                await catSelect.waitFor({state: 'visible', timeout: T});
                const catOptions = (await catSelect.locator('option').allInnerTexts()).map((s) => s.trim());
                await catSelect.selectOption({label: cat});
                await snap(`11-item-window-${key}`, {typeOptions, catOptions});
                const saved = await win.save();
                out[key] = {typeOptions, catOptions, save: {status: saved.status, ok: saved.body && saved.body.status}};
                await sleep(1200);
                await nav.goto();
            }
            await signOut(page).catch(() => {});
            for (const [title, key] of [['Slash Menu', 'nowhere'], ['Sci Menu', 'sci']]) {
                await page.goto(app.url(`/index.php/${S.path}`)); await idle(page);
                if (key === 'nowhere') await snap('12-home-menu');
                const all = await page.locator('#navigationPrimary a').evaluateAll((as) => as.map((a) => ({t: a.innerText.trim(), href: a.getAttribute('href')})));
                out[`menuLinks-${key}`] = all;
                // the item shows under its own title or under the category's name
                const link = page.locator('#navigationPrimary a[href*="/category/"]').filter({hasText: key === 'nowhere' ? /Nowhere Slash|Slash Menu/ : /Science Slash|Sci Menu/}).first();
                out[`press-${key}`] = (await link.count()) ? await press(link, `13-menu-${key}-pressed`) : 'no link';
            }
            out.dialogs = dialogs.slice();
            fact('menu', out);
        }
    } catch (e) {
        fact('FAILED', String(e.stack || e).split('\n').slice(0, 5).join(' | '));
        await snap('zz-failed').catch(() => {});
    } finally {
        await close();
    }
});
