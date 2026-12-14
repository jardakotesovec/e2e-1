// U57 claim check I1 (housekeeping 2026-12-14): two incidentals rows of 2026-12-08.
//   Row 1: Rule 21b (a right-to-left language turns the pages right to left) and the PDF and HTML reader pages,
//          which stay left to right in Arabic (U13 A19, U69's PDF view page). Spec lines: Rule 21b, footnote q.
//   Row 2: LocaleMetadata::getDisplayName(null, true) under a Montenegrin (cnr) or a Mongo (lol) interface
//          ("{$stavka} (Brazil)" / "##common.withParenthesis##" from the command line). Spec lines: Fields
//          "Locale" (the site's list, "Website Languages", "Submission Languages"), the paragraph on two scripts,
//          Rule 21a; footnotes a, f, p.
// Starts from U13's kept check shared/playwright/checks/U13/I08D/i08d.js (its rtl phase and READER read).
//
// Phases (PHASES=, comma separated; default: seed,rtl,names):
//   install  ONCE before the runs: `admin` reads the "Install Locale" window's labels (English) and installs
//            ar, fr, cnr, lol, uz, uz_Latn in one "Save" (fr beside the seeded fr_CA and uz beside uz_Latn give
//            two languages sharing a code, so their names carry the country or the script).
//   seed     per run: scratch context A (en + ar under "UI", sidebar "Language Toggle Block", manager mg, author
//            au; OJS an issue) with one published item: OJS/OPS galleys "PDF" and "HTML", OMP formats "PDF" and
//            "HTML"; scratch context N (en, fr_CA, fr, cnr, lol, uz, uz_Latn under "UI"; en, fr_CA, fr under
//            "Forms"; the block; manager mg).
//   rtl      per run: signed out, /ar then /en: A's home, the item's page, its "PDF" pressed (reader / OMP view
//            page) and its "HTML" pressed, each page's direction facts (<html lang/dir>, the body's computed
//            direction, where the header bar's arrow, title and "Download" sit, the pdf.js frame's <html dir>);
//            in Arabic the reader's return arrow and "Download" pressed alone. Then mg in Arabic: the editorial
//            dashboard and Settings › Website (the right-to-left editorial pages beside the readers).
//   names    per run: admin, English: the site's list and "Change Language" (control); Administration's
//            "Change Language" › Montenegrin link pressed; in Montenegrin the site's list, "Install Locale"
//            (labels read; a box ticked and the window's close pressed: the question), "Change Language"; the
//            same at the typed address /index/lol/admin/settings (Mongo); then mg on N in en, cnr, lol:
//            "Website Languages", "Submission Languages", "Add/Remove Languages" (labels read, window closed
//            unchanged), "Change Language", Settings › Journal's language
//            buttons; a visitor on N's home in en, cnr, lol: the sidebar "Language" block. Raw keys counted.
//   cleanup  ONCE after both runs: `admin` (English) removes the six languages from the site.
//
// Run (main, slot fleet; the site's languages change, so ONE exclusive command per app, which installs, runs r1
// and r2 and removes; the apps may run side by side):
//   bin/app-lock.sh exclusive ojs -- bash -c 'export PROBE_FEATURE=U57 PROBE_AGENT=ccI1 PROBE_NOTES_FEATURE=U57;
//     S=shared/playwright/checks/U57/I1/i1.js; PHASES=install node bin/probe.js ojs $S;
//     PROBE_RUN=r1 node bin/probe.js ojs $S; PROBE_RUN=r2 node bin/probe.js ojs $S; PHASES=cleanup node bin/probe.js ojs $S'
//   (then omp, ops). State: outFile('i1-state.json') (i1-state-<run>-<app>.json), written by seed and read by
//   rtl and names of the same run. Facts: i1-facts-<run>-<app>.json. Outputs: .reports/U57/ccI1/.
//   No assertions: the script records, the reader judges.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql, rawKeys} = require('../../../probe');

const T = 30_000;
const SITE_CHANGE = 480_000;
const RUN = process.env.PROBE_RUN || 'r0';
const PHASES = (process.env.PHASES || 'seed,rtl,names').split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[u57i1]', ...a);
const LANGS = ['ar', 'fr', 'cnr', 'lol', 'uz', 'uz_Latn'];
const NAME_LOCALES = ['en', 'fr_CA', 'fr', 'cnr', 'lol', 'uz', 'uz_Latn'];

// Direction facts of any page (public, editorial).
const DIR = () => {
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return {x: Math.round(b.x), w: Math.round(b.width)}; };
    const q = (s) => document.querySelector(s);
    return {
        title: document.title, lang: document.documentElement.getAttribute('lang'), htmlDir: document.documentElement.getAttribute('dir'),
        bodyDir: document.body.getAttribute('dir'), bodyDirection: getComputedStyle(document.body).direction, vw: innerWidth,
        main: r(q('.pkp_structure_main') || q('main')), sidebar: r(q('.pkp_structure_sidebar')), siteName: r(q('.pkp_site_name')),
        appNav: r(q('.app__nav, nav[aria-label]')), appMain: r(q('.app__main, main')), userNav: r(q('[data-cy="app-user-nav"]')),
        h1: [...document.querySelectorAll('h1')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()).slice(0, 3),
    };
};
// A reader or view page (i08d's READER, with the OMP view page's header).
const READER = () => {
    const f = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return {x: Math.round(b.x), w: Math.round(b.width)}; };
    const h = document.querySelector('header.header_view, header.header_viewable_file');
    const ret = h && h.querySelector('a.return');
    const ti = h && h.querySelector('a.title, span.title');
    const dl = h && h.querySelector('a.download');
    const ifr = document.querySelector('.galley_view iframe, .viewable_file_frame iframe, iframe');
    return {
        title: document.title, lang: document.documentElement.getAttribute('lang'), htmlDir: document.documentElement.getAttribute('dir'),
        bodyDir: document.body.getAttribute('dir'), bodyDirection: getComputedStyle(document.body).direction, vw: innerWidth,
        header: h ? {rect: r(h), direction: getComputedStyle(h).direction, text: f(h.innerText)} : null,
        ret: ret ? {srText: f(ret.innerText), rect: r(ret), glyph: getComputedStyle(ret, '::before').content} : null,
        titleLink: ti ? {t: f(ti.innerText), rect: r(ti), textAlign: getComputedStyle(ti).textAlign, direction: getComputedStyle(ti).direction} : null,
        download: dl ? {t: f(dl.innerText), rect: r(dl)} : null,
        iframe: ifr ? {title: ifr.getAttribute('title'), src: (ifr.getAttribute('src') || '').replace(/^https?:\/\/[^/]+/, '').slice(0, 160), name: ifr.getAttribute('name')} : null,
    };
};

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs', isOPS = app.name === 'ops', isOMP = app.name === 'omp';
    const sf = outFile('i1-state.json');
    const S = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    const save = () => fs.writeFileSync(sf, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${RUN} ${k}]`, flat(JSON.stringify(v), 4000)); };
    const strip = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
    const installed = () => sql(app, 'select installed_locales || \' | \' || supported_locales from site');
    const view = isOPS ? 'preprint' : 'article';
    const pageOf = (ctx, id, l) => `/index.php/${ctx}/${l}/${isOMP ? 'catalog/book' : `${view}/view`}/${id}`;

    // ------------------------------------------------------------------ seed (no browser)
    if (on('seed') && !S.seeded) {
        const site = installed();
        if (!LANGS.every((l) => site.includes(`"${l}"`))) { log('the six languages are not all installed: run PHASES=install first', site); return; }
        const t = tag('u57i1d14');
        S.t = t;
        const mk = (k, extra) => ({tag: `${t}${k}`, users: [{username: `${t}${k}mg`, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'}, {username: `${t}${k}au`, roles: ['author'], givenName: 'Ari', familyName: 'Author'}],
            sidebar: ['languagetoggleblockplugin'], ...extra});
        const specA = mk('a', {context: {name: `U57 I1 RTL ${t}`, acronym: 'UIA', contactName: 'I1 Contact', contactEmail: `${t}a@mail.test`, supportedLocales: ['en', 'ar']}});
        if (isOJS) specA.issues = [{volume: 1, number: 1, year: 2026, published: true}];
        const a = await app.api.createContext(specA);
        S.A = {path: a.path || `${t}a`, mg: `${t}amg`, au: `${t}aau`};
        const r = await app.api.createSubmission({tag: `${t}s`, context: S.A.path, submitter: S.A.au, title: `U57 I1 Quokka ${t}`, published: true,
            ...(isOMP ? {decisions: ['skipExternalReview', 'sendToProduction'], publicationFormats: [{name: 'PDF', file: 'article.pdf'}, {name: 'HTML', file: 'article.html'}]}
                : {galleys: [{label: 'PDF', file: isOPS ? 'preprint.pdf' : 'article.pdf'}, {label: 'HTML', file: isOPS ? 'preprint.html' : 'article.html'}], ...(isOJS ? {issue: {volume: 1, number: 1, year: 2026}} : {})})});
        S.A.item = r.submissionId;
        const n = await app.api.createContext(mk('n', {context: {name: `U57 I1 Names ${t}`, acronym: 'UIN', contactName: 'I1 Contact', contactEmail: `${t}n@mail.test`,
            supportedLocales: NAME_LOCALES, supportedFormLocales: ['en', 'fr_CA', 'fr']}}));
        S.N = {path: n.path || `${t}n`, mg: `${t}nmg`};
        S.siteAtSeed = site;
        S.seeded = true;
        save();
        fact('seed', S);
    }
    if (!S.seeded && !on('install') && !on('cleanup')) { log('no state; run seed first'); return; }

    // ------------------------------------------------------------------ browser and helpers
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 300), url: strip(page.url())}); d.accept().catch(() => {}); });
    const dialogsSince = (s) => dialogs.filter((d) => d.at >= s);
    const fileTraffic = [];
    page.on('response', (x) => {
        if (!/\/(download|view)\//.test(x.url())) return;
        fileTraffic.push({at: Date.now(), url: strip(x.url()).slice(0, 160), status: x.status(), type: x.headers()['content-type'] || null, disposition: x.headers()['content-disposition'] || null});
    });
    const trafficSince = (s) => fileTraffic.filter((x) => x.at >= s);

    async function snap(name, extra = {}) {
        let s;
        try { s = await Promise.race([screen(page), sleep(45_000).then(() => null)]); } catch (e) { s = {url: page.url(), error: String(e.message).slice(0, 200)}; }
        if (!s) s = {url: page.url(), unsettled: true};
        Object.assign(s, extra);
        record(name, s);
        await shot(page, name).catch(() => {});
        return s;
    }
    async function sect(name, fn) {
        try { return await fn(); } catch (e) {
            log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
            fact(`${name}.FAILED`, String(e.message || e).slice(0, 600));
            await snap(`zz-failed-${name}`).catch(() => {});
            return null;
        }
    }
    const as = async (user, ctx) => { await signIn(page, user, {contextPath: ctx}); await idle(page); };
    const keys = async () => {
        const ph = await page.evaluate(() => (document.body.innerText.match(/\{\$[A-Za-z]+\}[^\n]{0,40}/g) || []).slice(0, 12)).catch(() => null);
        try { const k = (await rawKeys(page)) || []; return {count: k.length, sample: k.slice(0, 12), placeholders: ph}; } catch (e) { return {err: String(e.message).slice(0, 120), placeholders: ph}; }
    };
    async function go(url, name, extra) {
        await page.goto(app.url(url)); await idle(page).catch(() => {}); await sleep(400);
        const d = await page.evaluate(extra || DIR).catch((e) => ({err: String(e.message).slice(0, 160)}));
        await snap(name, {facts: d});
        return d;
    }
    // Press a link: what opens or downloads (i08d's press).
    async function press(locator, name) {
        const before = page.url(), t0 = Date.now();
        const out = {href: strip(await locator.getAttribute('href').catch(() => null)), text: flat(await locator.innerText().catch(() => null), 100)};
        const dlP = page.waitForEvent('download', {timeout: 20000}).then((d) => ({d}), () => null);
        const navP = page.waitForURL((x) => x.href !== before, {timeout: 20000, waitUntil: 'load'}).then(() => ({nav: true}), () => new Promise(() => {}));
        await locator.click();
        const r = await Promise.race([dlP, navP, sleep(21000).then(() => null)]);
        if (r && r.d) { out.kind = 'download'; out.file = r.d.suggestedFilename(); out.failure = await r.d.failure().catch(() => null); await sleep(800); }
        else if (r && r.nav) { out.kind = 'navigation'; await idle(page).catch(() => {}); await sleep(500); }
        else out.kind = 'nothing';
        out.after = strip(page.url());
        out.traffic = trafficSince(t0);
        out.dialogs = dialogsSince(t0);
        await snap(name, {press: out});
        return out;
    }
    async function reader(name) {
        await idle(page).catch(() => {});
        await sleep(1200);
        const d = await page.evaluate(READER).catch((e) => ({err: String(e.message).slice(0, 200)}));
        const pf = page.frames().find((x) => /pdf\.js\/web\/viewer\.html/.test(x.url()));
        if (pf) {
            const until = Date.now() + 20000;
            let st = null;
            while (Date.now() < until) {
                st = await pf.evaluate(() => ({pages: window.PDFViewerApplication && window.PDFViewerApplication.pagesCount})).catch(() => null);
                if (st && st.pages > 0) break;
                await sleep(500);
            }
            d.pdfjs = {...st, ...(await pf.evaluate(() => {
                const tb = document.querySelector('#toolbarContainer');
                const btns = [...document.querySelectorAll('#toolbarContainer button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
                    .map((b) => ({id: b.id, x: Math.round(b.getBoundingClientRect().x)}));
                return {htmlDir: document.documentElement.getAttribute('dir'), htmlLang: document.documentElement.getAttribute('lang'), toolbarDirection: tb ? getComputedStyle(tb).direction : null, buttons: btns.slice(0, 8)};
            }).catch((e) => ({err: String(e.message).slice(0, 120)})))};
        }
        const hf = page.frames().find((x) => x !== page.mainFrame() && !/pdf\.js/.test(x.url()) && /\/(view|download)\//.test(x.url()));
        if (hf) {
            await hf.waitForLoadState('load', {timeout: 15000}).catch(() => {});
            d.htmlFrame = {url: strip(hf.url()).slice(0, 160), dir: await hf.evaluate(() => ({htmlDir: document.documentElement.getAttribute('dir'), htmlLang: document.documentElement.getAttribute('lang'),
                bodyDirection: document.body ? getComputedStyle(document.body).direction : null})).catch(() => null)};
        }
        await snap(name, {reader: d});
        return d;
    }
    // The site's list (Administration › Site Settings › Site Setup › Languages), opened by the tabs' ids.
    async function landSite(l = 'en') {
        await page.goto(app.url(`/index.php/index/${l}/admin/settings`)); await idle(page);
        await page.locator('#setup-button').first().click().catch(() => {});
        await page.locator('#languages-button').filter({visible: true}).first().click().catch(() => {});
        await page.locator('#languageGridContainer tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(500);
    }
    const gridRows = (id) => page.locator(`#${id} tbody tr.gridRow`).evaluateAll((rs) => rs.map((r) => ({code: r.id.replace(/^.*-row-/, ''),
        cells: [...r.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim())}))).catch(() => []);
    const gridHead = (id) => page.locator(`#${id}`).evaluate((g) => ({title: (g.querySelector('.header h4, .header .pkp_controllers_grid_header, h4') || {}).innerText || null,
        cols: [...g.querySelectorAll('thead th')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()), foot: (g.querySelector('.footer, .gridFooter, .pkp_form_error') ? g.innerText.split('\n').slice(-3).join(' | ') : null)})).catch(() => null);
    async function landContextLanguages(ctx, l) {
        await page.goto(app.url(`/index.php/${ctx}/${l}/management/settings/website`)); await idle(page);
        await page.locator('#setup-button').first().click().catch(() => {});
        await page.locator('#languages-button').filter({visible: true}).first().click().catch(() => {});
        await page.locator('#languageGridContainer tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(500);
    }
    // "Change Language" in the initials menu, as data (text, href, ticked); the menu closed again.
    const menuBtn = () => page.locator('[data-cy="app-user-nav"] button').first();
    const menuNav = () => page.locator('[data-cy="app-user-nav"] nav:visible').first();
    async function menuRead() {
        if (!(await menuBtn().count())) return null;
        await menuBtn().click(); await menuNav().waitFor({timeout: 10_000}).catch(() => {});
        const items = await menuNav().evaluate((nav) => [...nav.querySelectorAll('div.text-base-bold, a')].map((e) => ({t: e.textContent.replace(/\s+/g, ' ').trim(),
            h: e.tagName === 'A' ? (e.getAttribute('href') || '').replace(/^https?:\/\/[^/]+/, '') : null, ticked: e.tagName === 'A' ? !!e.querySelector('svg') : null}))).catch((e) => ({err: String(e.message).slice(0, 100)}));
        await menuBtn().click().catch(() => {}); await sleep(400);
        return items;
    }
    async function installWindowLabels() {
        const f = page.locator('form#installLanguageForm').first();
        await f.waitFor({timeout: T}); await idle(page);
        return f.locator('input[type=checkbox]').evaluateAll((bs) => bs.map((b) => {
            const l = b.closest('label') || document.querySelector(`label[for="${b.id}"]`) || b.parentElement;
            return {v: b.value, l: (l ? l.innerText : '').replace(/\s+/g, ' ').trim()};
        }));
    }
    const pick = (labels, codes) => labels.filter((x) => codes.includes(x.v));
    const blockRead = () => page.evaluate(() => {
        const b = document.querySelector('.block_language');
        return b ? {heading: (b.querySelector('h2') || {}).innerText || null, links: [...b.querySelectorAll('li')].map((li) => ({t: li.innerText.replace(/\s+/g, ' ').trim(), current: li.classList.contains('current'),
            h: ((li.querySelector('a') || {}).getAttribute ? li.querySelector('a').getAttribute('href') : '').replace(/^https?:\/\/[^/]+/, '')}))} : null;
    }).catch(() => null);

    try {
        // ============================================================ install (once)
        if (on('install')) await sect('install', async () => {
            const out = {siteBefore: installed()};
            await as('admin', 'index');
            await landSite('en');
            out.rowsBefore = await gridRows('languageGridContainer');
            await snap('in-01-site-list-en-before', {rows: out.rowsBefore});
            await page.locator('#languageGridContainer .header a').filter({hasText: 'Install Locale'}).first().click();
            const labels = await installWindowLabels();
            out.offeredCount = labels.length;
            out.labels = pick(labels, [...LANGS, 'pt', 'pt_BR', 'pt_PT', 'sr_Cyrl', 'sr_Latn', 'zh_Hans', 'zh_Hant', 'es', 'es_MX', 'fr_CA']);
            await snap('in-02-install-window-en', {labels: out.labels});
            await loc(page, 'Install Locale window box cnr', page.locator('form#installLanguageForm input[type=checkbox][value="cnr"]'));
            await loc(page, 'Install Locale window box lol', page.locator('form#installLanguageForm input[type=checkbox][value="lol"]'));
            const f = page.locator('form#installLanguageForm').first();
            const want = LANGS.filter((l) => !out.rowsBefore.some((r) => r.code === l));
            for (const l of want) await f.locator(`input[type=checkbox][value="${l}"]`).first().check();
            const t0 = Date.now();
            const w = page.waitForResponse((x) => /save-install-locale|saveInstallLocale/.test(x.url()), {timeout: SITE_CHANGE}).catch(() => null);
            await f.getByRole('button', {name: 'Save', exact: true}).first().click();
            const r = await w;
            out.installStatus = r ? r.status() : null;
            out.installSeconds = Math.round((Date.now() - t0) / 1000);
            await idle(page);
            const s = await snap('in-03-install-done');
            out.notices = s.notices;
            await landSite('en');
            out.rowsAfter = await gridRows('languageGridContainer');
            await snap('in-04-site-list-en-after', {rows: out.rowsAfter});
            out.siteAfter = installed();
            fact('install', out);
        });

        // ============================================================ rtl: Rule 21b and the reader pages
        if (on('rtl')) await sect('rtl', async () => {
            const o = {};
            await signOut(page).catch(() => {});
            for (const lc of ['ar', 'en']) {
                const r = {};
                r.home = await go(`/index.php/${S.A.path}/${lc}`, `rtl-${lc}-01-home`);
                const lp = pageOf(S.A.path, S.A.item, lc);
                r.landing = await go(lp, `rtl-${lc}-02-item-page`);
                const linkSel = isOMP ? `a[href*="/catalog/view/${S.A.item}/"]` : 'a.obj_galley_link';
                r.links = await page.locator(linkSel).evaluateAll((els) => els.map((a) => ({t: a.innerText.replace(/\s+/g, ' ').trim(), h: a.getAttribute('href').replace(/^https?:\/\/[^/]+/, '')}))).catch(() => []);
                for (const kind of ['PDF', 'HTML']) {
                    const l = r.links.find((x) => new RegExp(`^${kind}`).test(x.t));
                    if (!l) { r[kind] = {missing: true}; continue; }
                    await page.goto(app.url(lp)); await idle(page);
                    const opened = await press(page.locator(`a[href$="${l.h}"]`).first(), `rtl-${lc}-03-${kind}-open`);
                    const k = {open: opened};
                    if (opened.kind === 'navigation') {
                        const readerUrl = page.url();
                        k.reader = await reader(`rtl-${lc}-04-${kind}-reader`);
                        if (lc === 'ar') {
                            const ret = page.locator('header.header_view a.return, header.header_viewable_file a.return').first();
                            const dl = page.locator('header.header_view a.download, header.header_viewable_file a.download').first();
                            await loc(page, `${kind} reader/view page in Arabic: return arrow`, ret);
                            if (await dl.count()) {
                                await loc(page, `${kind} reader/view page in Arabic: Download`, dl);
                                k.download = await press(dl, `rtl-${lc}-05-${kind}-download`);
                                if (page.url() !== readerUrl) { await page.goto(readerUrl); await idle(page); }
                            }
                            if (await ret.count()) {
                                k.ret = await press(ret, `rtl-${lc}-06-${kind}-return`);
                                k.retFacts = await page.evaluate(DIR).catch(() => null);
                            }
                        }
                    }
                    r[kind] = k;
                }
                o[lc] = r;
            }
            // the editorial side in Arabic beside the readers
            await as(S.A.mg, S.A.path);
            o.edDashboard = await go(`/index.php/${S.A.path}/ar/dashboard/editorial`, 'rtl-ed-01-dashboard-ar');
            o.edWebsite = await go(`/index.php/${S.A.path}/ar/management/settings/website`, 'rtl-ed-02-website-ar');
            o.edWebsiteEn = await go(`/index.php/${S.A.path}/en/management/settings/website`, 'rtl-ed-03-website-en');
            await signOut(page).catch(() => {});
            fact('rtl', o);
        });

        // ============================================================ names: Fields "Locale", Rule 21a under cnr and lol
        if (on('names')) await sect('names', async () => {
            const o = {};
            await as('admin', 'index');
            // English control
            await landSite('en');
            o.siteEn = {rows: await gridRows('languageGridContainer'), head: await gridHead('languageGridContainer')};
            await snap('nm-01-site-list-en', o.siteEn);
            o.menuSiteEn = await menuRead();
            // Administration's own "Change Language" › Montenegrin, pressed
            await page.goto(app.url('/index.php/index/en/admin')); await idle(page);
            o.menuAdminEn = await menuRead();
            await snap('nm-02-administration-en', {menu: o.menuAdminEn});
            const cnrItem = (o.menuAdminEn || []).find((x) => x.h && /\/cnr(\/|$|\?)|setLocale\/cnr|locale=cnr/.test(x.h));
            o.cnrMenuItem = cnrItem || null;
            if (cnrItem) {
                await menuBtn().click(); await menuNav().waitFor({timeout: 10_000});
                const link = menuNav().locator('a').filter({hasText: cnrItem.t}).first();
                await loc(page, 'Administration "Change Language" Montenegrin link', link);
                o.cnrPress = await press(link, 'nm-03-pressed-cnr');
            }
            for (const l of ['cnr', 'lol']) {
                const x = {};
                await landSite(l);
                x.rows = await gridRows('languageGridContainer');
                x.head = await gridHead('languageGridContainer');
                x.rawKeys = await keys();
                await snap(`nm-${l}-01-site-list`, {rows: x.rows, head: x.head, rawKeys: x.rawKeys});
                x.menu = await menuRead();
                // "Install Locale" in this language: the labels, then one box ticked and the window's close pressed
                await page.locator('#languageGridContainer .header a').first().click();
                const labels = await installWindowLabels();
                x.installOffered = labels.length;
                x.installLabels = pick(labels, ['pt', 'pt_BR', 'pt_PT', 'sr_Cyrl', 'sr_Latn', 'zh_Hans', 'zh_Hant', 'es', 'es_MX', 'fa', 'fa_AF', 'bs', 'bs_Latn']);
                x.installFirst = labels.slice(0, 4);
                await snap(`nm-${l}-02-install-window`, {labels: x.installLabels});
                const box = page.locator('form#installLanguageForm input[type=checkbox]').first();
                await box.check();
                await page.locator('form#installLanguageForm input[type=text], form#installLanguageForm label').first().click().catch(() => {});
                const t0 = Date.now();
                const closeBtn = page.getByRole('dialog').filter({has: page.locator('form#installLanguageForm')}).last().getByRole('button', {name: l === 'cnr' ? 'Zatvori' : '##common.close##', exact: true});
                await loc(page, `Install Locale window close (${l})`, closeBtn);
                await closeBtn.click().catch((e) => { x.closeErr = String(e.message).slice(0, 120); });
                await sleep(2500);
                x.closeDialogs = dialogsSince(t0);
                x.windowOpenAfterClose = await page.locator('form#installLanguageForm').isVisible().catch(() => null);
                await snap(`nm-${l}-03-install-window-closed`, {dialogs: x.closeDialogs, open: x.windowOpenAfterClose});
                o[`site_${l}`] = x;
            }
            o.siteAfterReads = installed();
            // back to English for admin's session
            await page.goto(app.url('/index.php/index/en/admin')); await idle(page);
            await signOut(page).catch(() => {});
            // the scratch journal N, as its manager
            await as(S.N.mg, S.N.path);
            for (const l of ['en', 'cnr', 'lol']) {
                const x = {};
                await landContextLanguages(S.N.path, l);
                x.website = await gridRows('languageGridContainer');
                x.submission = await gridRows('submissionLanguageGridContainer');
                x.rawKeys = await keys();
                await snap(`nm-N-${l}-01-languages-tab`, {website: x.website, submission: x.submission, rawKeys: x.rawKeys});
                x.menu = await menuRead();
                // "Add/Remove Languages": the labels of a few languages with a country or a script, then the window closed unchanged
                try {
                    await page.locator('[id="submissionLanguageGridContainer"] .header a[id*="addLanguageModal"]').first().click();
                    const af = page.locator('form#addLanguageForm').first();
                    await af.waitFor({timeout: T}); await idle(page);
                    x.addLabels = await af.locator('input[type=checkbox]').evaluateAll((bs) => bs.filter((b) => ['fr_CA', 'pt_BR', 'uz_Latn', 'sr_Cyrl', 'zh_Hant', 'en'].includes(b.value))
                        .map((b) => ({v: b.value, l: ((b.closest('label') || b.parentElement).innerText || '').replace(/\s+/g, ' ').trim()})));
                    await snap(`nm-N-${l}-01b-add-remove-window`, {labels: x.addLabels});
                    await page.getByRole('dialog').filter({has: af}).last().getByRole('button', {name: {en: 'Close', cnr: 'Zatvori', lol: '##common.close##'}[l], exact: true}).click();
                    await sleep(1200);
                } catch (e) { x.addErr = String(e.message).slice(0, 160); }
                await page.goto(app.url(`/index.php/${S.N.path}/${l}/management/settings/context`)); await idle(page); await sleep(800);
                x.formLocales = await page.locator('.pkpFormLocales').first().evaluate((e) => [...e.querySelectorAll('button, .pkpFormLocales__locale')].map((b) => b.innerText.replace(/\s+/g, ' ').trim())).catch(() => null);
                await snap(`nm-N-${l}-02-settings-context`, {formLocales: x.formLocales});
                o[`N_${l}`] = x;
            }
            await signOut(page).catch(() => {});
            for (const l of ['en', 'cnr', 'lol']) {
                await page.goto(app.url(`/index.php/${S.N.path}/${l}`)); await idle(page);
                const b = await blockRead();
                await snap(`nm-N-${l}-03-visitor-home`, {block: b});
                o[`block_${l}`] = b;
            }
            fact('names', o);
        });

        // ============================================================ cleanup (once): the six languages off the site
        if (on('cleanup')) await sect('cleanup', async () => {
            const o = {before: installed(), removed: {}};
            await as('admin', 'index');
            for (const l of LANGS) {
                await landSite('en');
                const row = page.locator(`#languageGridContainer tr.gridRow[id$="-row-${l}"]`).first();
                if (!(await row.count())) continue;
                const t0 = Date.now();
                await row.locator('a.show_extras').first().click();
                await sleep(400);
                await page.locator(`#languageGridContainer tr[id$="-row-${l}-control-row"] a`).filter({hasText: /^\s*Remove\s*$/}).first().click();
                const d = page.locator('[role=dialog]:visible').last();
                await d.waitFor({timeout: 10_000});
                const w = page.waitForResponse((x) => x.request().method() === 'POST' && /admin-language-grid\//.test(x.url()), {timeout: SITE_CHANGE}).catch(() => null);
                await d.getByRole('button', {name: 'OK', exact: true}).first().click();
                const resp = await w;
                await idle(page); await sleep(1200);
                const s = await screen(page).catch(() => ({}));
                o.removed[l] = {status: resp ? resp.status() : null, seconds: Math.round((Date.now() - t0) / 1000), notices: s.notices};
            }
            await landSite('en');
            o.rowsAfter = await gridRows('languageGridContainer');
            await snap('cl-01-site-list-after', {rows: o.rowsAfter});
            o.after = installed();
            fact('cleanup', o);
        });
    } finally {
        await close();
    }
});
