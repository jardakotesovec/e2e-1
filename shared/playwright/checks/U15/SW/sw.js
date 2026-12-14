// U15 drift sweep 2026-12-14, checker SW: the lines of docs/specs/U15-search.md that the kept checks (H15, K16b, Y1),
// the filed reports' walks and the suites do not settle. Records only; the reader judges.
//
// Parts (PART=a,b,… ; default all), each on its own scratch context(s) seeded here, per app:
//   chrome   Rule 1: the header "Search" link on every reader page of a context (home, About, Login, Register,
//            archive / catalog / preprints, landing page, Contact, Submissions), on the Search page, on the site's
//            pages, and on the page each role lands on after signing in; the Search page reached from the link
//            (title, heading, breadcrumb).
//   core     Rules 2, 3, 5, 6, 7, 8 (beyond the last page), 11, 14, 15, Side effects (nothing written): a scratch context
//            (en + fr_CA) holding k1 (title, subtitle, abstract, contributor, French title, keyword, subject, cover),
//            k2 and its unpublished / incomplete / OJS-scheduled siblings, three dated items (order, sort);
//            the visitor through the page's own form, the address-only refinements by typed address, then
//            signed in at every level the app has.
//   site     Rule 10: the site-wide page's addresses, results from two contexts, journal names. (One drive of the
//            r1/r2 runs was routed to the private security repo and is not kept in this file.)
//   gate     OJS Rule 13 for every default group + the Site Administrator, the visitor; Rule 16 (a subscription
//            journal's restricted issue); all apps: "Users must be registered and log in to view the … site" (Settings).
//   settings Rule 8 / Settings "Items per page": set to 2 on Settings › Website › Setup › Lists (on screen), the
//            visitor's paging, the sort and address-only refinements across pages; the tab left with a change unsaved.
//   life     Rule 12 / Side effects: OJS "Unpublish Issue" and publishing it again; a second version published and
//            unpublished (A7; all apps); OJS a published article unpublished, declined and deleted before any queue run,
//            then the queue run and the Failed Jobs page (A20); OMP a book's Catalog Entry › "Date Published" saved.
//   admin    A9: Administration › "System Information" (the search section); A20: the Administration page's
//            link to the failed jobs.
//
// Run (twice, PROBE_RUN r1 and r2), under the slot's lock:
//   PROBE_FEATURE=U15 PROBE_AGENT=ccSW PROBE_RUN=r1 bin/app-lock.sh shared ojs,omp,ops -- \
//     node bin/probe.js all shared/playwright/checks/U15/SW/sw.js
// Outputs (.reports/U15/ccSW/): sw-<part>-…-<run>-<app>.json (screen() snapshots), sw-facts-<part>-<run>-<app>.json
// (the per-part facts), a few PNGs, the kit's run record. No other script or file is needed. Never in CI.
// The same sweep also ran Y1 with PHASE=filters (shared/playwright/checks/U15/Y1/y1.js, its own header) and the
// A19 import part of shared/playwright/checks/sync/pkp-lib-8920/metadata-changed.js (PART=import).
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, note, idle, tag, sql, drainJobs} =
    require('../../../probe');

const T = 30_000;
const PARTS = (process.env.PART || 'chrome,core,site,gate,settings,life,admin').split(',');
const on = (p) => PARTS.includes(p);
const RUN = process.env.PROBE_RUN || 'r0';
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log(`[sw ${RUN}]`, ...a);

/** Made-up letters-only words, all of one length, none a stem of another (fn-s). */
function words(n) {
    const pick = (s) => s[Math.floor(Math.random() * s.length)];
    const out = new Set();
    while (out.size < n) {
        let w = '';
        for (let i = 0; i < 4; i++) w += pick('bcdfgklmnprstvz') + pick('aeiou');
        out.add(w + pick('kmnptv'));
    }
    return [...out];
}

async function sect(app, name, fn) {
    try {
        return await fn();
    } catch (e) {
        log(`${app.name} [${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
        record(`sw-FAILED-${name}`, {error: String(e.stack || e).slice(0, 2000)});
        return null;
    }
}

/** Everything a Search page shows, read in the browser. */
async function readSearch(page) {
    return page.evaluate(() => {
        const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : null);
        const main = document.querySelector('.page_search') || document.querySelector('main') || document.body;
        const items = [...main.querySelectorAll('.search_results > li, .obj_monograph_summary')].map((li) => {
            const a = li.querySelector('.title a, h3 a, h2 a') || li.querySelector('a[href*="/view/"], a[href*="/book/"]');
            return {
                title: t(a), href: a ? a.getAttribute('href') : null,
                subtitle: t(li.querySelector('.subtitle')),
                text: (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 400),
                galleyLinks: li.querySelectorAll('.galleys_links a, a.obj_galley_link').length,
                imgs: [...li.querySelectorAll('img')].map((i) => ({src: (i.getAttribute('src') || '').slice(-70), alt: i.getAttribute('alt')})),
                rowIndex: li.closest('.row') ? [...main.querySelectorAll('.row')].indexOf(li.closest('.row')) : null,
                icons: li.querySelectorAll('.pkp_screen_reader, [class*="lock"], [class*="restricted"]').length,
            };
        });
        const pag = main.querySelector('.cmp_pagination');
        const sel = (s) => (s.selectedIndex < 0 ? null : s.options[s.selectedIndex].text.trim());
        return {
            url: location.pathname + location.search + location.hash,
            title: document.title,
            h1: t(main.querySelector('h1')),
            crumbs: t(document.querySelector('.cmp_breadcrumbs')),
            box: [...document.querySelectorAll('input[name="query"]')].map((i) => i.value),
            items,
            status: t(main.querySelector('div[role="status"]')),
            notice: t(main.querySelector('.cmp_notification')),
            ompCount: t(main.querySelector('.monograph_count')),
            ompSentence: t(main.querySelector('.search_results, .page_search > p, .page_search .cmp_notification')),
            pageInfo: pag ? t(pag) : null,
            pageLinks: pag ? [...pag.querySelectorAll('a, strong')].map((e) => ({tag: e.tagName.toLowerCase(), text: t(e), href: e.getAttribute('href')})) : [],
            selects: Object.fromEntries([...document.querySelectorAll('select')].map((s) => [s.name, sel(s)])),
            mainText: (main.innerText || '').replace(/\n{2,}/g, '\n').slice(0, 2000),
        };
    });
}

/** The header's "Search" links and every link ending in /search on the page. */
async function searchLinks(page) {
    return page.evaluate(() => {
        const t = (e) => e.textContent.replace(/\s+/g, ' ').trim();
        const hdr = document.querySelector('header, .pkp_structure_head, #headerNavigationContainer') || document.body;
        return {
            url: location.pathname,
            title: document.title,
            headerSearch: [...hdr.querySelectorAll('a')].filter((a) => t(a) === 'Search').map((a) => a.getAttribute('href')),
            anySearchHref: [...document.querySelectorAll('a[href]')].filter((a) => /\/search(\?|$|\/)/.test(a.getAttribute('href'))).map((a) => `${t(a).slice(0, 30)} -> ${a.getAttribute('href')}`),
            headerTexts: [...hdr.querySelectorAll('a, button')].map(t).filter(Boolean).slice(0, 30),
        };
    });
}

async function go(page, url) {
    const r = await page.goto(url);
    await idle(page).catch(() => {});
    return r ? r.status() : null;
}

/** Type `q` into the page's own box and press its "Search" button (the button alone). */
async function searchForm(page, q, {dates} = {}) {
    const form = page.locator('form').filter({has: page.locator('input[name="query"]')}).last();
    await form.locator('input[name="query"]').fill(q);
    for (const [k, v] of Object.entries(dates || {})) await form.locator(`select[name="${k}"]`).selectOption({label: v});
    await Promise.all([page.waitForNavigation({timeout: T}), form.locator('button[type="submit"]').filter({hasText: 'Search'}).first().click()]);
    await idle(page).catch(() => {});
}

/** Open the context's Search page and search `q` through the form; record the screen. */
async function doSearch(app, page, ctx, q, name, opts = {}) {
    await go(page, app.url(`/index.php/${ctx}/search`));
    await searchForm(page, q, opts);
    const s = await screen(page);
    if (name) record(`sw-${name}`, s);
    const r = await readSearch(page);
    r.notices = s.notices;
    return r;
}

const brief = (r) => (r ? {n: r.items.length, titles: r.items.map((i) => i.title), notice: r.notice, info: r.pageInfo, omp: r.ompCount} : null);

/** Retitle a version on its Title & Abstract page (the rich-text Title), Save. */
async function retitle(app, page, ctx, submissionId, publicationId, title) {
    await go(page, app.url(`/index.php/${ctx}/dashboard/editorial?workflowSubmissionId=${submissionId}&workflowMenuKey=publication_${publicationId}_titleAbstract`));
    const id = 'titleAbstract-title-control-en';
    await page.waitForFunction((i) => !!window.tinymce?.get(i)?.initialized, id, {timeout: T});
    await page.evaluate(([i, v]) => { const e = window.tinymce.get(i); e.setContent(v); e.fire('change'); }, [id, title]);
    const saved = page.waitForResponse((r) => /\/submissions\/\d+\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await page.locator('[data-cy="workflow-primary-items"]').getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    await idle(page).catch(() => {});
    return r ? r.status() : null;
}

// ----------------------------------------------------------------------------------------------------- chrome
async function partChrome(app, facts) {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp';
    const t = tag('u15swd14c');
    const users = [{username: `${t}m`, roles: ['manager']}, {username: `${t}a`, roles: ['author']}, {username: `${t}r`, roles: ['reader']}];
    if (!isOMP && !isOJS) users.push({username: `${t}s`, roles: ['sectionEditor']});
    else users.push({username: `${t}v`, roles: ['externalReviewer']}, {username: `${t}s`, roles: ['sectionEditor']});
    await app.api.createContext({tag: t, context: {name: `U15 SW chrome ${t}`}, users});
    const [w] = words(1);
    const sub = await app.api.createSubmission({tag: `${t}i`, context: t, submitter: `${t}a`, title: `The ${w} chronicle`, published: true});
    facts.chrome = {ctx: t, word: w, id: sub.submissionId, pages: {}, landing: {}};
    const landing = isOJS ? `article/view/${sub.submissionId}` : isOMP ? `catalog/book/${sub.submissionId}` : `preprint/view/${sub.submissionId}`;
    const archive = isOJS ? 'issue/archive' : isOMP ? 'catalog' : 'preprints';
    const {page, close} = await launch(app);
    try {
        const C = (p) => app.url(`/index.php/${t}/${p}`);
        const pages = {home: C('index'), about: C('about'), login: C('login'), register: C('user/register'), archive: C(archive),
            landing: C(landing), contact: C('about/contact'), submissions: C('about/submissions'), search: C('search'),
            siteHome: app.url('/index.php/index'), siteLogin: app.url('/index.php/index/login'), siteSearch: app.url('/index.php/index/search'),
            siteAbout: app.url('/index.php/index/about')};
        for (const [k, u] of Object.entries(pages)) {
            const status = await go(page, u);
            facts.chrome.pages[k] = {status, ...(await searchLinks(page))};
            if (['home', 'search', 'siteHome'].includes(k)) record(`sw-chrome-${k}`, await screen(page));
        }
        // the header's link pressed from the home page
        await go(page, pages.home);
        await Promise.all([page.waitForNavigation({timeout: T}), page.locator('header a, .pkp_structure_head a').filter({hasText: /^\s*Search\s*$/}).first().click()]);
        await idle(page).catch(() => {});
        record('sw-chrome-from-link', await screen(page));
        facts.chrome.fromLink = await readSearch(page);
        await shot(page, 'sw-chrome-from-link');
        // signed in: where each role lands, and the links there
        const roleUsers = users.map((u) => u.username);
        for (const u of roleUsers) {
            await signIn(page, u, {contextPath: t});
            await idle(page).catch(() => {});
            facts.chrome.landing[u.slice(t.length)] = await searchLinks(page);
            if (u.endsWith('m')) record('sw-chrome-landing-manager', await screen(page));
            await signOut(page);
        }
    } finally {
        await close();
    }
}

// ----------------------------------------------------------------------------------------------------- core
async function partCore(app, facts) {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const t = tag('u15swd14k');
    const [wt1, wsub, wabs, wfam, wfr, wkw, wsubj, wt2, wo, wpre] = words(10);
    const users = [{username: `${t}m`, roles: ['manager']}, {username: `${t}a`, roles: ['author']},
        {username: `${t}r`, roles: ['reader']}, {username: `${t}s`, roles: ['sectionEditor']}];
    if (!isOPS) users.push({username: `${t}v`, roles: ['externalReviewer']});
    const ctx = await app.api.createContext({
        tag: t, context: {name: `U15 SW core ${t}`, supportedLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
        users,
        ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}, {volume: 1, number: 2, year: 2027, published: false}]} : {}),
    });
    const iss = isOJS ? {issue: {volume: 1, number: 1, year: 2026}} : {};
    ctx.id = ctx.id || sql(app, `select ${app.contextTables.id} from ${app.contextTables.table} where path='${t}'`);
    const f = facts.core = {ctx: t, words: {wt1, wsub, wabs, wfam, wfr, wkw, wsubj, wt2, wo, wpre}, seed: {}};
    const mk = async (k, body) => {
        try {
            const r = await app.api.createSubmission({tag: `${t}${k}`, context: t, submitter: `${t}a`, ...body});
            f.seed[k] = {id: r.submissionId, pub: r.publicationId};
        } catch (e) {
            f.seed[k] = {error: flat(e.message, 300)};
        }
    };
    const k1 = {
        title: {en: `The ${wt1} study`, fr_CA: `Une étude ${wfr}`}, subtitle: {en: `with ${wsub} remarks`},
        abstract: `An abstract holding ${wabs} and nothing else.`, published: true, ...iss,
        contributors: [{givenName: 'Zora', familyName: wfam.charAt(0).toUpperCase() + wfam.slice(1), email: `${t}z@mail.test`}],
        keywords: [wkw], subjects: [wsubj], coverImage: {file: 'profile-image-400.png', altText: 'cover'},
    };
    await mk('k1', k1);
    if (f.seed.k1.error) { // without the cover (a press refuses it), then without every display-value key
        f.k1KeysRefused = f.seed.k1.error;
        const {coverImage, ...noCover} = k1;
        await mk('k1', noCover);
        if (f.seed.k1.error) {
            f.k1KeysRefused2 = f.seed.k1.error;
            const {keywords, subjects, ...rest} = noCover;
            await mk('k1', rest);
        }
    }
    await mk('k2', {title: `Notes on ${wt2}`, published: true, ...iss});
    await mk('u2', {title: `Unpublished notes on ${wt2}`});
    await mk('d2', {title: `Incomplete notes on ${wt2}`, submitted: false});
    if (isOJS) await mk('s2', {title: `Scheduled notes on ${wt2}`, published: true, issue: {volume: 1, number: 2, year: 2027}});
    for (const [k, title, d] of [['o1', `Beta ${wo}`, '2024-03-10'], ['o2', `Gamma ${wo}`, '2023-11-05'], ['o3', `Alpha ${wo}`, '2025-07-20']]) {
        await mk(k, {title, published: true, datePublished: d, ...iss});
    }
    f.pubRows = sql(app, `select s.submission_id, p.publication_id, p.status, p.date_published from submissions s join publications p on p.submission_id=s.submission_id where s.context_id=${ctx.id} order by 1`);
    await drainJobs(app).catch((e) => { f.drain = flat(e.message); });
    f.indexRows = sql(app, `select submission_id, locale, left(title,60), left(authors,60) from submissions_fulltext where submission_id in (select submission_id from submissions where context_id=${ctx.id}) order by 1,2`);
    f.sections = isOMP ? '' : sql(app, `select section_id from sections where ${isOJS ? 'journal_id' : 'server_id'}=${ctx.id}`);
    const db0 = dbMarks(app);
    const mail0 = new Date();

    const {page, close} = await launch(app);
    const q = {};
    try {
        const S = app.url(`/index.php/${t}/search`);
        // the bare page, the box holding spaces, a date filter with an empty box
        await go(page, S);
        record('sw-core-bare', await screen(page));
        q.bare = await readSearch(page);
        await shot(page, 'sw-core-bare');
        await searchForm(page, '   ');
        record('sw-core-spaces', await screen(page));
        q.spaces = await readSearch(page);
        if (!isOMP) {
            await go(page, S);
            await searchForm(page, '', {dates: {dateFromYear: '2025', dateFromMonth: 'Jan', dateFromDay: '1'}});
            q.emptyWithAfter2025 = await readSearch(page);
        }
        // a title word: the result's parts; the status line; the title opened; Back
        q.t1 = await doSearch(app, page, t, wt1, 'core-t1');
        await shot(page, 'sw-core-t1');
        q.t1.statusAx = await page.locator('.page_search div[role="status"]').first().evaluate((e) => ({cls: e.className, text: e.textContent.trim(), clip: getComputedStyle(e).clip, w: e.getBoundingClientRect().width})).catch(() => null);
        const link = page.locator('.page_search .search_results > li .title a, .page_search .obj_monograph_summary h2 a, .page_search .obj_monograph_summary .title a').first();
        if (await link.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), link.click()]);
            await idle(page).catch(() => {});
            q.t1Opened = {url: page.url().replace(app.baseURL, ''), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 200)};
            await page.goBack();
            await idle(page).catch(() => {});
            q.t1Back = {url: page.url().replace(app.baseURL, ''), box: await page.locator('input[name="query"]').last().inputValue().catch(() => null)};
        }
        // Rule 3: each searched text, and what is not searched
        for (const [k, w] of Object.entries({sub: wsub, abs: wabs, fam: wfam, fr: wfr, kw: wkw, subj: wsubj, section: isOJS ? 'Articles' : isOPS ? 'Preprints' : null})) {
            if (!w) continue;
            q[`r3-${k}`] = brief(await doSearch(app, page, t, w, `core-r3-${k}`));
        }
        // Rule 2: the published sibling only
        q.t2Visitor = brief(await doSearch(app, page, t, wt2, 'core-t2-visitor'));
        // Rule 11: the same search twice
        q.order1 = brief(await doSearch(app, page, t, wo, 'core-order-1'));
        q.order2 = brief(await doSearch(app, page, t, wo, null));
        // Rule 8: beyond the last page
        await go(page, `${S}/search?query=${wt1}&searchPage=9`);
        record('sw-core-page9', await screen(page));
        q.page9 = await readSearch(page);
        // Rule 14: refinements typed into the address
        const A = (qs) => `${app.url(`/index.php/${t}/search/search`)}?${qs}`;
        const refine = {
            titleOnly_t1: `query=&title=${wt1}`, titleOnly_abs: `query=&title=${wabs}`, abstractOnly_abs: `query=&abstract=${wabs}`,
            authorOnly_fam: `query=&author=${wfam}`, bodyOnly_t1: `query=&body=${wt1}`,
            keywords_exact: `query=&keywords[]=${wkw}`, keywords_other: `query=&keywords[]=${wsubj}`,
            subjects_exact: `query=&subjects[]=${wsubj}`,
            section: f.sections ? `query=&sectionIds[]=${f.sections.split('\n')[0]}` : null,
            sortTitleAsc: `query=${wo}&orderBy=title&orderDir=asc`, sortTitleDesc: `query=${wo}&orderBy=title&orderDir=desc`,
            queryAndTitle_t1: `query=${wo}&title=${wt1}`,
        };
        q.refine = {};
        for (const [k, qs] of Object.entries(refine)) {
            if (!qs) continue;
            const st = await go(page, A(qs));
            if (['titleOnly_t1', 'keywords_exact', 'sortTitleDesc'].includes(k)) record(`sw-core-refine-${k}`, await screen(page));
            q.refine[k] = {status: st, ...brief(await readSearch(page))};
        }
        // Rule 15 / Rule 2: signed in at each level
        q.levels = {};
        for (const u of ['admin', ...users.map((x) => x.username)]) {
            await signIn(page, u, u === 'admin' ? {} : {contextPath: t});
            await idle(page).catch(() => {});
            const k = u === 'admin' ? 'admin' : u.slice(t.length);
            const a = await doSearch(app, page, t, wt2, `core-t2-${k}`);
            const b = await doSearch(app, page, t, wt1, null);
            q.levels[k] = {t2: brief(a), t1: brief(b), t1items: b.items.map((i) => i.text), controls: (b.mainText || '').length};
            await signOut(page);
        }
    } finally {
        await close();
    }
    f.queries = q;
    f.dbAfter = {before: db0, after: dbMarks(app)};
    f.mailSince = await mailSince(app, mail0, t);
}

function dbMarks(app) {
    const one = (qq) => { try { return sql(app, qq); } catch (e) { return `ERR ${flat(e.message, 80)}`; } };
    return {
        event_log: one('select max(log_id) from event_log'),
        email_log: one('select max(log_id) from email_log'),
        notifications: one('select max(notification_id) from notifications'),
        jobs: one('select count(*) from jobs'),
    };
}

async function mailSince(app, since, ctxPath) {
    try {
        const r = await fetch(`${app.mailpitUrl}/api/v1/messages?limit=200`);
        const j = await r.json();
        const msgs = (j.messages || []).filter((m) => new Date(m.Created) >= since);
        return {count: msgs.length, mine: msgs.filter((m) => JSON.stringify(m).includes(ctxPath)).map((m) => `${m.Subject} -> ${(m.To || []).map((x) => x.Address).join(',')}`)};
    } catch (e) {
        return {error: flat(e.message, 200)};
    }
}

// ----------------------------------------------------------------------------------------------------- site
async function partSite(app, facts) {
    const isOJS = app.name === 'ojs';
    const t1 = tag('u15swd14s');
    const [wa, wb] = words(2);
    await app.api.createContext({tag: t1, context: {name: `U15 SW site A ${t1}`}, users: [{username: `${t1}a`, roles: ['author']}]});
    await app.api.createSubmission({tag: `${t1}i`, context: t1, submitter: `${t1}a`, title: `The ${wa} survey`, published: true});
    await app.api.createSubmission({tag: `${t1}j`, context: t1, submitter: `${t1}a`, title: `The ${wb} survey`, published: true});
    await drainJobs(app).catch(() => {});
    const f = facts.site = {ctxA: t1, words: {wa, wb}, addr: {}};
    const {page, close} = await launch(app);
    try {
        for (const [k, u] of Object.entries({
            indexphp: '/index.php/index/search', indexphpEn: '/index.php/index/en/search', homeShownPlus: '/index.php/index/en/index/search',
            homeIndexPlus: '/index.php/index/index/search', bare: '/index.php/search', noIndexphp: '/index/search',
        })) {
            const st = await go(page, app.url(u));
            f.addr[k] = {status: st, landed: page.url().replace(app.baseURL, ''), h1: flat(await page.locator('h1').first().innerText({timeout: 2000}).catch(() => null), 80), title: await page.title()};
        }
        await go(page, app.url('/index.php/index'));
        f.homeShown = page.url().replace(app.baseURL, '');
        await go(page, app.url('/index.php/index/search'));
        record('sw-site-open', await screen(page));
        f.open = await readSearch(page);
        f.contextOptions = await page.locator('select#searchContext option').allInnerTexts().catch(() => null);
        for (const [k, w] of Object.entries({wa, wb})) {
            await go(page, app.url('/index.php/index/search'));
            await searchForm(page, w);
            record(`sw-site-${k}`, await screen(page));
            f[k] = await readSearch(page);
        }
        // the first result's title opens inside its own context
        await go(page, app.url('/index.php/index/search'));
        await searchForm(page, wa);
        const a = page.locator('.page_search .search_results > li .title a, .page_search .obj_monograph_summary h2 a, .page_search .obj_monograph_summary .title a').first();
        if (await a.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), a.click()]);
            await idle(page).catch(() => {});
            f.opened = page.url().replace(app.baseURL, '');
        }
    } finally {
        await close();
    }
}

// ----------------------------------------------------------------------------------------------------- gate
async function partGate(app, facts) {
    const isOJS = app.name === 'ojs';
    const g = facts.gate = {};
    const {page, close} = await launch(app);
    try {
        // Settings › Users & Roles › Site Access Options "must be registered and log in to view the … site"
        const tr = tag('u15swd14r');
        const [wr] = words(1);
        await app.api.createContext({tag: tr, context: {name: `U15 SW restricted ${tr}`}, restrictSiteAccess: true, users: [{username: `${tr}a`, roles: ['author']}, {username: `${tr}r`, roles: ['reader']}]});
        await app.api.createSubmission({tag: `${tr}i`, context: tr, submitter: `${tr}a`, title: `The ${wr} ledger`, published: true});
        await drainJobs(app).catch(() => {});
        const st = await go(page, app.url(`/index.php/${tr}/search?query=${wr}`));
        g.restricted = {visitor: {status: st, landed: page.url().replace(app.baseURL, '')}};
        record('sw-gate-restricted-visitor', await screen(page));
        await signIn(page, `${tr}r`, {contextPath: tr});
        await go(page, app.url(`/index.php/${tr}/search?query=${wr}`));
        g.restricted.reader = {landed: page.url().replace(app.baseURL, ''), ...brief(await readSearch(page))};
        await signOut(page);

        if (app.name === 'omp' || app.name === 'ops') {
            // the control: the context's Distribution tabs and the visitor's page
            const tc = tag('u15swd14g');
            await app.api.createContext({tag: tc, users: [{username: `${tc}m`, roles: ['manager']}]});
            await signIn(page, `${tc}m`, {contextPath: tc});
            await go(page, app.url(`/index.php/${tc}/management/settings/distribution`));
            g.distTabs = (await page.getByRole('tab').allInnerTexts()).map((x) => flat(x, 40));
            record('sw-gate-distribution', await screen(page));
            await signOut(page);
            await go(page, app.url(`/index.php/${tc}/search`));
            g.visitorControl = {landed: page.url().replace(app.baseURL, ''), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 60)};
            return;
        }

        // OJS: every default group + the Site Administrator, on a journal that does not publish online
        const keys = ['manager', 'editor', 'productionEditor', 'sectionEditor', 'guestEditor', 'subscriptionManager', 'copyeditor',
            'designer', 'funding', 'indexer', 'layoutEditor', 'marketing', 'proofreader', 'editorialBoardMember',
            'reader', 'author', 'translator', 'externalReviewer'];
        const tg = tag('u15swd14g');
        const [wg] = words(1);
        await app.api.createContext({tag: tg, context: {name: `U15 SW gate ${tg}`}, users: keys.map((k, i) => ({username: `${tg}u${i}`, roles: [k]}))});
        await app.api.createSubmission({tag: `${tg}i`, context: tg, submitter: `${tg}u15`, title: `The ${wg} register`, published: true});
        await drainJobs(app).catch(() => {});
        const {setPublishingMode} = require(path.join(app.suiteDir, 'pages', 'SearchPages.js'));
        await signIn(page, `${tg}u0`, {contextPath: tg});
        await setPublishingMode(page, tg, 'none');
        record('sw-gate-mode-none-saved', await screen(page));
        await page.reload();
        await idle(page).catch(() => {});
        await page.getByRole('tab', {name: 'Access', exact: true}).click().catch(() => {});
        g.modeAfterReload = await page.getByRole('radio').evaluateAll((rs) => rs.map((r) => `${r.checked ? '[x]' : '[ ]'} ${(r.labels && r.labels[0] ? r.labels[0].textContent : '').trim()}`));
        await signOut(page);
        // the visitor, from the header link
        await go(page, app.url(`/index.php/${tg}/index`));
        g.visitorHeader = await searchLinks(page);
        const hl = page.locator('header a, .pkp_structure_head a').filter({hasText: /^\s*Search\s*$/}).first();
        if (await hl.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), hl.click()]);
            await idle(page).catch(() => {});
        }
        g.visitor = {landed: page.url().replace(app.baseURL, ''), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 80)};
        record('sw-gate-visitor', await screen(page));
        g.roles = {};
        for (const [i, k] of [...keys.map((k, i) => [i, k]), [-1, 'siteAdmin']]) {
            const u = i < 0 ? 'admin' : `${tg}u${i}`;
            await signIn(page, u, i < 0 ? {} : {contextPath: tg});
            await idle(page).catch(() => {});
            const landedAt = page.url().replace(app.baseURL, '');
            await go(page, app.url(`/index.php/${tg}/index`));
            const hdr = (await searchLinks(page)).headerSearch.length;
            const st = await go(page, app.url(`/index.php/${tg}/search?query=${wg}`));
            const s = await screen(page);
            if (['reader', 'manager', 'translator', 'siteAdmin'].includes(k)) record(`sw-gate-role-${k}`, s);
            const r = await readSearch(page);
            g.roles[k] = {landedAt, status: st, landed: page.url().replace(app.baseURL, ''), h1: r.h1, hits: r.items.length,
                sentence: flat((s.text && s.text.main) || '', 2000).includes('This journal does not publish its content online.'), headerSearchLinks: hdr};
            await signOut(page);
        }
        // restored to open access, the visitor again
        await signIn(page, `${tg}u0`, {contextPath: tg});
        await setPublishingMode(page, tg, 'open');
        await signOut(page);
        await go(page, app.url(`/index.php/${tg}/search?query=${wg}`));
        g.visitorAfterOpen = {landed: page.url().replace(app.baseURL, ''), ...brief(await readSearch(page))};

        // Rule 16: a subscription journal, one article in a restricted issue and one in an open issue
        const ts = tag('u15swd14u');
        const [wsub] = words(1);
        await app.api.createContext({tag: ts, context: {name: `U15 SW subs ${ts}`}, publishingMode: 'subscription',
            users: [{username: `${ts}a`, roles: ['author']}],
            issues: [{volume: 1, number: 1, year: 2026, published: true, accessStatus: 'subscription'}, {volume: 1, number: 2, year: 2026, published: true, accessStatus: 'open'}]});
        const rs = await app.api.createSubmission({tag: `${ts}i`, context: ts, submitter: `${ts}a`, title: `Restricted ${wsub} essay`, published: true, issue: {volume: 1, number: 1, year: 2026},
            galleys: [{label: 'PDF', file: 'article.pdf'}]}).catch(async (e) => ({error: flat(e.message, 200), ...(await app.api.createSubmission({tag: `${ts}i2`, context: ts, submitter: `${ts}a`, title: `Restricted ${wsub} essay`, published: true, issue: {volume: 1, number: 1, year: 2026}}))}));
        await app.api.createSubmission({tag: `${ts}j`, context: ts, submitter: `${ts}a`, title: `Open ${wsub} essay`, published: true, issue: {volume: 1, number: 2, year: 2026}});
        await drainJobs(app).catch(() => {});
        g.subs = {ctx: ts, seed: rs, issues: sql(app, `select issue_id, access_status, published from issues where journal_id=(select journal_id from journals where path='${ts}')`)};
        await go(page, app.url(`/index.php/${ts}/search`));
        await searchForm(page, wsub);
        record('sw-gate-subscription', await screen(page));
        await shot(page, 'sw-gate-subscription');
        const r = await readSearch(page);
        g.subs.results = r.items;
        g.subs.html = await page.locator('.search_results > li').evaluateAll((lis) => lis.map((li) => li.innerHTML.replace(/\s+/g, ' ').replace(/href="[^"]*"/g, 'href').replace(/Restricted|Open/g, 'X').replace(/\/view\/\d+/g, '').slice(0, 600)));
        const ra = page.locator('.search_results > li .title a', {hasText: 'Restricted'}).first();
        if (await ra.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), ra.click()]);
            await idle(page).catch(() => {});
            g.subs.opened = {url: page.url().replace(app.baseURL, ''), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 80),
                galleyLinks: await page.locator('a.obj_galley_link').evaluateAll((as) => as.map((a) => `${a.className} ${a.textContent.trim()}`))};
            record('sw-gate-subscription-landing', await screen(page));
        }
    } finally {
        await close();
    }
}

// ----------------------------------------------------------------------------------------------------- settings
async function partSettings(app, facts) {
    const t = tag('u15swd14p');
    const [wp] = words(1);
    await app.api.createContext({tag: t, context: {name: `U15 SW lists ${t}`}, users: [{username: `${t}m`, roles: ['manager']}, {username: `${t}a`, roles: ['author']}],
        ...(app.name === 'ojs' ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {})});
    const names = ['Echo', 'Bravo', 'Delta', 'Alpha', 'Charlie'];
    for (const [i, n] of names.entries()) {
        await app.api.createSubmission({tag: `${t}i${i}`, context: t, submitter: `${t}a`, title: `${n} ${wp}`, published: true,
            ...(app.name === 'ojs' ? {issue: {volume: 1, number: 1, year: 2026}} : {})});
    }
    await drainJobs(app).catch(() => {});
    const f = facts.settings = {ctx: t, word: wp};
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); });
    try {
        await signIn(page, `${t}m`, {contextPath: t});
        await go(page, app.url(`/index.php/${t}/management/settings/website`));
        await page.locator('#setup-button').click();
        await idle(page).catch(() => {});
        await page.getByRole('tab', {name: 'Lists', exact: true}).first().click();
        await idle(page).catch(() => {});
        const box = page.locator('input[name="itemsPerPage"]');
        const form = page.locator('form').filter({has: box});
        f.listsField = await form.evaluate((fm) => (fm.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600));
        f.before = await box.inputValue();
        record('sw-settings-lists', await screen(page));
        await box.fill('2');
        const saved = page.waitForResponse((r) => /\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await form.getByRole('button', {name: 'Save', exact: true}).click();
        const r = await saved;
        f.save = r ? r.status() : null;
        f.savedShown = await form.locator('[role="status"]:has-text("Saved")').waitFor({timeout: 15000}).then(() => true).catch(() => false);
        await page.reload();
        await idle(page).catch(() => {});
        await page.locator('#setup-button').click();
        await page.getByRole('tab', {name: 'Lists', exact: true}).first().click();
        await idle(page).catch(() => {});
        f.afterReload = await page.locator('input[name="itemsPerPage"]').inputValue();
        // left once with a change unsaved: another tab, then another page
        await page.locator('input[name="itemsPerPage"]').fill('3');
        await page.locator('input[name="itemsPerPage"]').blur();
        await page.locator('#appearance-button').click().catch(() => {});
        await idle(page).catch(() => {});
        await page.locator('#setup-button').click().catch(() => {});
        await page.getByRole('tab', {name: 'Lists', exact: true}).first().click().catch(() => {});
        f.afterTabSwitch = await page.locator('input[name="itemsPerPage"]').inputValue().catch(() => null);
        await page.locator('input[name="itemsPerPage"]').fill('4');
        await page.locator('input[name="itemsPerPage"]').blur();
        await go(page, app.url(`/index.php/${t}/submissions`));
        f.leaveDialogs = dialogs.slice();
        await signOut(page);

        // the visitor's paging at 2 a page
        const S = app.url(`/index.php/${t}/search`);
        await go(page, S);
        await searchForm(page, wp);
        record('sw-settings-p1', await screen(page));
        f.p1 = await readSearch(page);
        const two = page.locator('.cmp_pagination a').filter({hasText: /^\s*2\s*$/}).first();
        if (await two.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), two.click()]);
            await idle(page).catch(() => {});
            record('sw-settings-p2', await screen(page));
            f.p2 = await readSearch(page);
        }
        const A = (qs) => `${app.url(`/index.php/${t}/search/search`)}?${qs}`;
        await go(page, A(`query=${wp}&orderBy=title&orderDir=desc`));
        f.sortDesc1 = await readSearch(page);
        const two2 = page.locator('.cmp_pagination a').filter({hasText: /^\s*2\s*$/}).first();
        if (await two2.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), two2.click()]);
            await idle(page).catch(() => {});
            f.sortDesc2 = await readSearch(page);
        }
        await go(page, A(`query=&title=${wp}`));
        f.titleOnly1 = await readSearch(page);
        const two3 = page.locator('.cmp_pagination a').filter({hasText: /^\s*2\s*$/}).first();
        if (await two3.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), two3.click()]);
            await idle(page).catch(() => {});
            f.titleOnly2 = await readSearch(page);
        }
        await go(page, A(`query=${wp}&searchPage=9`));
        f.page9 = await readSearch(page);
        if (app.name !== 'omp') {
            await go(page, S);
            await searchForm(page, wp, {dates: {dateFromYear: '2026', dateFromMonth: 'Jan', dateFromDay: '1'}});
            f.dateP1 = await readSearch(page);
            const two4 = page.locator('.cmp_pagination a').filter({hasText: /^\s*2\s*$/}).first();
            if (await two4.count()) {
                await Promise.all([page.waitForNavigation({timeout: T}), two4.click()]);
                await idle(page).catch(() => {});
                f.dateP2 = await readSearch(page);
            }
        }
    } finally {
        await close();
    }
}

// ----------------------------------------------------------------------------------------------------- life
async function partLife(app, facts) {
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const t = tag('u15swd14l');
    const [wv1, wv2, wi, wf] = words(4);
    await app.api.createContext({tag: t, context: {name: `U15 SW life ${t}`}, users: [{username: `${t}m`, roles: ['manager']}, {username: `${t}a`, roles: ['author']}],
        ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {})});
    const f = facts.life = {ctx: t, words: {wv1, wv2, wi, wf}};
    const v = await app.api.createSubmission({tag: `${t}v`, context: t, submitter: `${t}a`, title: `Version one ${wv1}`, published: true});
    f.v = {id: v.submissionId, pub: v.publicationId};
    let iItem = null;
    if (isOJS) iItem = await app.api.createSubmission({tag: `${t}i`, context: t, submitter: `${t}a`, title: `Issue held ${wi}`, published: true, issue: {volume: 1, number: 1, year: 2026}});
    let fItem = null;
    if (isOJS) fItem = await app.api.createSubmission({tag: `${t}f`, context: t, submitter: `${t}a`, title: `Doomed ${wf}`, published: true});
    await drainJobs(app).catch(() => {});
    const {page, close} = await launch(app);
    const visitor = await launch(app);
    const vp = visitor.page;
    const look = async (w, name) => brief(await doSearch(app, vp, t, w, name));
    try {
        await signIn(page, `${t}m`, {contextPath: t});
        // A7: a second version, retitled, published; then unpublished
        await sect(app, 'versions', async () => {
            f.ver = {before: {v1: await look(wv1, 'life-ver-before')}};
            let newPub;
            if (isOJS) {
                const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
                const ps = new PublicationScreen(page, t);
                await ps.gotoWorkflow(v.submissionId);
                await ps.createNewVersionUntouched();
            } else if (isOPS) {
                const P = require(path.join(app.suiteDir, 'pages', 'PublicationPages.js'));
                await P.openWorkflow(page, t, v.submissionId);
                await P.createNewVersion(page);
            } else {
                const P = require(path.join(app.suiteDir, 'pages', 'PublicationPages.js'));
                await go(page, app.url(`/index.php/${t}/dashboard/editorial?workflowSubmissionId=${v.submissionId}`));
                await P.createNewVersion(page);
            }
            newPub = Number(sql(app, `select max(publication_id) from publications where submission_id=${v.submissionId}`));
            f.ver.newPub = newPub;
            f.ver.retitle = await retitle(app, page, t, v.submissionId, newPub, `Version two ${wv2}`);
            // publish the shown (new) version
            if (isOJS) {
                const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
                await new PublicationScreen(page, t).publish();
            } else if (isOPS) {
                await require(path.join(app.suiteDir, 'pages', 'PublicationPages.js')).postPreprint(page);
            } else {
                await require(path.join(app.suiteDir, 'pages', 'PublicationPages.js')).publishShownVersion(page);
            }
            f.ver.rowsAfterPublish = sql(app, `select publication_id, status, version_major, version_minor from publications where submission_id=${v.submissionId} order by 1`);
            f.ver.published = {v1: await look(wv1), v2: await look(wv2)};
            await drainJobs(app).catch(() => {});
            f.ver.publishedDrained = {v1: await look(wv1), v2: await look(wv2, 'life-ver-v2-drained')};
            // unpublish the newest version
            await go(page, app.url(`/index.php/${t}/dashboard/editorial?workflowSubmissionId=${v.submissionId}&workflowMenuKey=publication_${newPub}_titleAbstract`));
            if (isOJS) {
                // the page object's unpublish() expects "Schedule For Publication" after it, which a second
                // version's page does not show: the same presses, bounded by the unpublish call alone
                await page.getByRole('button', {name: 'Unpublish', exact: true}).click();
                const dlg = page.getByRole('dialog').filter({hasText: "Are you sure you don't want this to be published?"});
                const un = page.waitForResponse((r) => r.url().includes('/unpublish') && r.ok(), {timeout: T});
                await dlg.getByRole('button', {name: 'Unpublish', exact: true}).click();
                await un;
                await idle(page).catch(() => {});
            } else if (isOPS) {
                await require(path.join(app.suiteDir, 'pages', 'PublicationPages.js')).unpostPreprint(page);
            } else {
                await require(path.join(app.suiteDir, 'pages', 'PublicationPages.js')).unpublishFromWorkflow(page);
            }
            record('sw-life-ver-unpublished-workflow', await screen(page));
            f.ver.rowsAfterUnpublish = sql(app, `select publication_id, status, version_major, version_minor from publications where submission_id=${v.submissionId} order by 1`);
            f.ver.unpublishedAtOnce = {v1: await look(wv1, 'life-ver-unpub-v1'), v2: await look(wv2)};
            const landing = isOJS ? `article/view/${v.submissionId}` : isOMP ? `catalog/book/${v.submissionId}` : `preprint/view/${v.submissionId}`;
            const st = await go(vp, app.url(`/index.php/${t}/${landing}`));
            f.ver.landing = {status: st, h1: flat(await vp.locator('h1').first().innerText().catch(() => null), 120)};
            await drainJobs(app).catch(() => {});
            f.ver.unpublishedDrained = {v1: await look(wv1, 'life-ver-unpub-drained-v1'), v2: await look(wv2, 'life-ver-unpub-drained-v2')};
            f.ver.index = sql(app, `select publication_id, left(title,60) from submissions_fulltext where submission_id=${v.submissionId} order by 1`);
        });
        if (isOMP) {
            // Rule 12: a published book's Catalog Entry › "Date Published" saved, no republish; the visitor at once
            await sect(app, 'ompdate', async () => {
                const d = await app.api.createSubmission({tag: `${t}d`, context: t, submitter: `${t}a`, title: `Dated ${wi}`, published: true});
                await drainJobs(app).catch(() => {});
                f.ompDate = {before: await doSearch(app, vp, t, wi, null).then((r) => r.items.map((i) => i.text))};
                await go(page, app.url(`/index.php/${t}/dashboard/editorial?workflowSubmissionId=${d.submissionId}`));
                await require(path.join(app.suiteDir, 'pages', 'PublicationPages.js')).saveCatalogEntryDatePublished(page, '2025-05-05');
                f.ompDate.row = sql(app, `select status, date_published from publications where submission_id=${d.submissionId}`);
                f.ompDate.after = await doSearch(app, vp, t, wi, 'life-ompdate-after').then((r) => r.items.map((i) => i.text));
            });
        }
        if (isOJS) {
            // "Unpublish Issue", then "Publish Issue" again
            await sect(app, 'issue', async () => {
                const {IssuesAdmin, ISSUES_REQUEST} = require(path.join(app.suiteDir, '..', '..', '..', 'shared', 'playwright', 'pages', 'IssuesPages.js'));
                const issueName = 'Vol. 1 No. 1 (2026)';
                f.issue = {before: await look(wi, 'life-issue-before')};
                const ia = new IssuesAdmin(page, t);
                await ia.goto('Back Issues');
                const q = await ia.openQuestion('Back Issues', issueName, 'Unpublish Issue', 'Are you sure you want to unpublish this published issue?');
                await ia.answer(q, 'OK', ISSUES_REQUEST.unpublish);
                f.issue.unpublishedAtOnce = await look(wi, 'life-issue-unpublished');
                const st = await go(vp, app.url(`/index.php/${t}/article/view/${iItem.submissionId}`));
                f.issue.landing = {status: st, h1: flat(await vp.locator('h1').first().innerText().catch(() => null), 80)};
                await ia.goto('Future Issues');
                const win = await ia.openPublish(issueName);
                const mb = win.mailBoxLabel();
                if (await mb.count() && await mb.isChecked()) await mb.uncheck();
                await win.ok();
                await idle(page).catch(() => {});
                f.issue.republishedAtOnce = await look(wi, 'life-issue-republished');
                await drainJobs(app).catch(() => {});
                f.issue.republishedDrained = await look(wi, 'life-issue-republished-drained');
            });
            // A20: unpublished, declined, deleted before any queue run; then the queue; the Failed Jobs page
            await sect(app, 'a20', async () => {
                const {WorkflowPage} = require(path.join(app.suiteDir, '..', '..', '..', 'shared', 'playwright', 'pages', 'WorkflowPage.js'));
                const {DecisionPage} = require(path.join(app.suiteDir, 'pages', 'ReviewStagePages.js'));
                f.a20 = {before: await look(wf), jobsBefore: sql(app, `select count(*) from jobs`), failedBefore: sql(app, 'select count(*) from failed_jobs')};
                const wfp = new WorkflowPage(page, t);
                // "Return to Workflow" alone keeps a journal's article published and queues nothing (read in r1);
                // "Unpublish" queues the rebuild job, then the decline and the delete before any queue run.
                const {PublicationScreen} = require(path.join(app.suiteDir, 'pages', 'PublicationMetadataPages.js'));
                const ps = new PublicationScreen(page, t);
                await ps.gotoWorkflow(fItem.submissionId);
                await ps.openEntry('Title & Abstract');
                await ps.unpublish();
                f.a20.jobsAfterUnpublish = sql(app, `select count(*) from jobs where payload like '%UpdateSubmissionSearchJob%'`);
                await wfp.gotoEditorial(fItem.submissionId);
                await wfp.selectStage('Submission');
                await wfp.actionButton('Decline Submission').click();
                const dp = new DecisionPage(page);
                await dp.expectOpen('Decline Submission');
                await dp.completeAll();
                await wfp.gotoEditorial(fItem.submissionId);
                await wfp.selectStage('Submission').catch(() => {});
                await wfp.deleteSubmission();
                f.a20.afterDelete = await look(wf, 'life-a20-deleted');
                f.a20.jobsQueued = sql(app, `select count(*) from jobs where payload like '%UpdateSubmissionSearchJob%' and payload like '%${fItem.submissionId}%'`);
                const fb = Number(sql(app, 'select count(*) from failed_jobs'));
                await drainJobs(app).catch((e) => { f.a20.drain = flat(e.message, 300); });
                f.a20.failedAfter = sql(app, 'select count(*) from failed_jobs');
                f.a20.failedNew = sql(app, `select id, left(exception, 160) from failed_jobs order by id desc limit ${Math.max(1, Number(f.a20.failedAfter) - fb)}`);
                await signIn(page, 'admin');
                await go(page, app.url('/index.php/index/admin'));
                const fl = page.getByRole('link', {name: /Failed Jobs/}).first();
                f.a20.failedLink = await fl.innerText().catch(() => null);
                if (await fl.count()) {
                    await Promise.all([page.waitForNavigation({timeout: T}), fl.click()]);
                    await idle(page).catch(() => {});
                } else {
                    await go(page, app.url('/index.php/index/admin/failedJobs'));
                }
                f.a20.failedUrl = page.url().replace(app.baseURL, '');
                record('sw-life-a20-failed-jobs', await screen(page));
                await shot(page, 'sw-life-a20-failed-jobs');
                f.a20.failedPage = flat(await page.locator('main, .app__page').first().innerText().catch(() => null), 1500);
            });
        }
    } finally {
        await visitor.close();
        await close();
    }
}

// ----------------------------------------------------------------------------------------------------- admin
// A9: Administration › "System Information" and the search section; A20: the Administration page's link to the failed jobs.
async function partAdmin(app, facts) {
    const f = facts.admin = {};
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'admin');
        await go(page, app.url('/index.php/index/admin'));
        record('sw-admin-index', await screen(page));
        f.adminLinks = await page.locator('main a, .app__page a, .pkp_structure_main a').evaluateAll((as) => as.map((a) => `${a.textContent.replace(/\s+/g, ' ').trim()} -> ${(a.getAttribute('href') || '').replace(/^https?:\/\/[^/]+/, '')}`).filter((x) => /job|system|information/i.test(x)));
        const si = page.getByRole('link', {name: 'System Information', exact: true}).first();
        if (await si.count()) {
            await Promise.all([page.waitForNavigation({timeout: T}), si.click()]);
            await idle(page).catch(() => {});
        } else {
            await go(page, app.url('/index.php/index/admin/systemInfo'));
        }
        record('sw-admin-systeminfo', await screen(page));
        f.systemInfoUrl = page.url().replace(app.baseURL, '');
        f.searchSection = await page.evaluate(() => {
            const txt = document.body.innerText;
            const lines = txt.split('\n').map((l) => l.trim()).filter(Boolean);
            const hits = [];
            lines.forEach((l, i) => { if (/min_word_length|results_per_keyword|search_index_name|^driver|opensearch|^index\[/i.test(l)) hits.push(lines.slice(i, i + 2).join(' | ')); });
            return hits.slice(0, 20);
        });
        const fj = page.getByRole('link', {name: /Failed Jobs/}).first();
        await go(page, app.url('/index.php/index/admin'));
        f.failedJobsLink = await page.getByRole('link', {name: /Failed Jobs/}).allInnerTexts().catch(() => null);
    } finally {
        await close();
    }
}

forEachApp(async (app) => {
    const facts = {run: RUN, app: app.name, parts: PARTS};
    for (const [p, fn] of [['chrome', partChrome], ['core', partCore], ['site', partSite], ['gate', partGate], ['settings', partSettings], ['life', partLife], ['admin', partAdmin]]) {
        if (!on(p)) continue;
        await sect(app, p, () => fn(app, facts));
        record(`sw-facts-${p}`, facts[p] || {failed: true});
        log(app.name, p, 'done');
    }
});
