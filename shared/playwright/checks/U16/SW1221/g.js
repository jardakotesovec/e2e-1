// U16 drift sweep SW1221, part G: canonical scenarios 5 ("A visitor browses by category"), 7 ("The "Browse"
// block on a journal" {OJS OPS}) and 8 ("The press's "Browse" block" {OMP}) driven with the scenarios' own
// givens, as a signed-out visitor, where the kept checks drove the same rules on other shapes (K4: one item
// per page; K2/K5: larger trees). Scenario 6 is the kept check INC1204's (inc1204.js) and is not repeated here;
// the block's Plugins row, "Sidebar" box and the press's block "Settings" are K5's (k5.js).
// Spec: docs/specs/U16-categories.md scenarios 5, 7, 8; footnote s.
//
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U16/SW1221/g.js          (then PROBE_RUN=r2)
//   PHASES=s5,s7,s8 (default all; s7 runs on OJS and OPS only, s8 on OMP only). No state file: every run
//   seeds its own scratch contexts (tag prefix u16sw1221g) and reads them at once.
//
// Seeds (scratch, through the test API, as footnote s says):
//   s5  itemsPerPage 2; "Science" › "Astronomy", "Physics"; "Sun Study", "Moon Study" published in science;
//       "Alpha/Beta/Gamma Result" published in physics; "Draft Theory" submitted in physics, not published;
//       the jobs drained before the reads. OMP also reads publicknowledge's "applied-science" (read only).
//   s7  en + fr_CA; "Arts" (Beaux-arts), "Zoology" (Animaux), "Science" (Sciences) › "Physics" (Physique) ›
//       "Optics" (Optique), "Mathematics" (en only); the Browse block enabled and in the sidebar by key.
//   s8  "Arts", "Science" › "Physics"; the Browse block enabled and in the sidebar by key.
// Outputs: .reports/U16/ccSW1221/g-<step>-<run>-<app>.json (screen() + facts), g-facts-<run>-<app>.json.
// No assertions: the script records, the reader judges.
const {forEachApp, launch, screen, shot, record, loc, idle, tag, drainJobs} = require('../../../probe');

const ALL = ['s5', 's7', 's8'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const strip = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');

// the category page as data (the parts scenario 5 names)
const READ = () => {
    const txt = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
    const pg = document.querySelector('.page_catalog_category');
    if (!pg) {
        return {page: false, h1: txt(document.querySelector('h1')), body: (txt(document.body) || '').slice(0, 300),
            headers: document.querySelectorAll('header, .pkp_structure_head').length, links: document.querySelectorAll('a').length};
    }
    const crumbs = [...pg.querySelectorAll('.cmp_breadcrumbs li')].map((li) => {
        const a = li.querySelector('a');
        return {text: txt(li).replace(/\s*\/\s*$/, ''), href: a ? a.getAttribute('href') : null, current: li.getAttribute('aria-current')};
    });
    const subs = pg.querySelector('nav.subcategories');
    const pager = [...pg.querySelectorAll('a')].filter((a) => /categoryPage=/.test(a.getAttribute('href') || '')).map((a) => txt(a));
    const h2 = [...pg.querySelectorAll('h2')].map((h) => { const cs = getComputedStyle(h); const r = h.getBoundingClientRect(); return {text: txt(h), drawn: r.width > 2 && r.height > 2 && cs.clip === 'auto'}; });
    const range = (pg.innerText.match(/\d+ - \d+ of \d+ items/) || [null])[0];
    return {
        page: true, h1: txt(pg.querySelector('h1')),
        count: txt(pg.querySelector('.article_count, .monograph_count, .preprint_count')),
        crumbs, subcategories: subs ? [...subs.querySelectorAll('a')].map(txt) : null, h2,
        items: [...pg.querySelectorAll('.obj_article_summary .title, .obj_preprint_summary .title, .obj_monograph_summary .title')].map(txt),
        range, pager,
    };
};

// the sidebar's "Browse" block as data: tree, marked links (left bar), the breadcrumb's last step's bar
const BLOCK = () => {
    const txt = (e) => (e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null);
    const b = document.querySelector('.pkp_structure_sidebar .block_browse');
    const crumb = document.querySelector('.cmp_breadcrumbs li[aria-current="page"]');
    const cb = crumb ? getComputedStyle(crumb) : null;
    if (!b) return {present: false, crumbBar: cb ? `${cb.borderLeftWidth} ${cb.borderLeftStyle}` : null};
    const walk = (ul) => [...ul.children].filter((li) => li.tagName === 'LI').map((li) => {
        const a = li.querySelector(':scope > a'); const sub = li.querySelector(':scope > ul');
        return {name: a ? txt(a) : null, children: sub ? walk(sub) : []};
    });
    const list = b.querySelector('.categories_list') || b.querySelector('nav ul');
    const links = [...b.querySelectorAll('nav a')].map((a) => { const s = getComputedStyle(a); return {t: txt(a), x: Math.round(a.getBoundingClientRect().x), color: s.color, bar: `${s.borderLeftWidth} ${s.borderLeftStyle} ${s.borderLeftColor}`}; });
    return {
        present: true, heading: txt(b.querySelector('.title')), headingTag: (b.querySelector('.title') || {}).tagName || null,
        categoriesLine: txt(b.querySelector('.category_header')) || ([...b.querySelectorAll('li.has_submenu')].map((li) => (li.firstChild && li.firstChild.textContent || '').trim()).filter(Boolean)[0] || null),
        text: (b.innerText || '').replace(/\s+/g, ' ').trim(),
        tree: list ? walk(list) : [],
        links, marked: links.filter((l) => !/^0px|none/.test(l.bar.split(' ').slice(0, 2).join(' ')) && !/ none /.test(` ${l.bar} `)).map((l) => l.t),
        crumbBar: cb ? `${cb.borderLeftWidth} ${cb.borderLeftStyle}` : null,
    };
};

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const W = isOPS ? 'preprints' : 'catalog';
    const facts = {};
    const fact = (k, v) => { facts[k] = v; record('g-facts', {[k]: v}, {merge: true}); console.log(`[g ${app.name}] ${k}`, JSON.stringify(v).slice(0, 1500)); };
    const addr = (ctx, p, locale = 'en') => app.url(`/index.php/${ctx}${locale ? `/${locale}` : ''}${p}`);

    async function step(p, name, extra = {}) {
        await idle(p);
        const scr = await screen(p);
        const data = await p.evaluate(READ);
        const block = await p.evaluate(BLOCK);
        record(`g-${name}`, {url: strip(p.url()), ...extra, data, block, screen: scr});
        await shot(p, `g-${name}`);
        return {url: strip(p.url()), ...data, block, notices: scr.notices};
    }

    // ------------------------------------------------------------------ s5
    if (on('s5')) {
        const t = `${tag('u16sw1221g')}5`;
        await app.api.createContext({
            tag: t, context: {name: `U16 SW1221 S5 ${t}`, acronym: 'SWG5'}, itemsPerPage: 2,
            users: [{username: `${t}au`, roles: ['author'], givenName: 'Gil', familyName: 'Author'}],
            categories: [{path: 'science', title: 'Science', children: [{path: 'astronomy', title: 'Astronomy'}, {path: 'physics', title: 'Physics'}]}],
            ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {}),
        });
        const iss = isOJS ? {issue: {volume: 1, number: 1, year: 2026}} : {};
        const mk = async (k, title, cats, pub = true) => {
            await app.api.createSubmission({tag: `${t}${k}`, context: t, submitter: `${t}au`, title, submitted: true, categories: cats, ...(pub ? {published: true, ...iss} : {})});
            await sleep(1100); // distinct publication dates
        };
        await mk('sun', 'Sun Study', ['science']);
        await mk('moon', 'Moon Study', ['science']);
        await mk('alpha', 'Alpha Result', ['physics']);
        await mk('beta', 'Beta Result', ['physics']);
        await mk('gamma', 'Gamma Result', ['physics']);
        await mk('draft', 'Draft Theory', ['physics'], false);
        fact('s5-jobs', await drainJobs(app));

        const {page: v, close} = await launch(app);
        try {
            const r0 = await v.goto(addr(t, `/${W}/category/science`));
            const sci = await step(v, 's5-science', {status: r0.status()});
            fact('s5-science', sci);
            await loc(v, 'S5 Subcategories link "Physics"', v.locator('nav.subcategories').getByRole('link', {name: 'Physics', exact: true}));
            await v.locator('nav.subcategories').getByRole('link', {name: 'Physics', exact: true}).click();
            const phys1 = await step(v, 's5-physics-p1');
            fact('s5-physics-p1', phys1);
            const p2 = v.locator('.page_catalog_category').getByRole('link', {name: '2', exact: true});
            if (await p2.count()) {
                await p2.click();
                fact('s5-physics-p2', await step(v, 's5-physics-p2'));
            } else fact('s5-physics-p2', {noPageLink2: true});
            await v.locator('.cmp_breadcrumbs').getByRole('link', {name: 'Science', exact: true}).click();
            fact('s5-crumb-science', await step(v, 's5-crumb-science'));
            await v.locator('.cmp_breadcrumbs').getByRole('link', {name: 'Home', exact: true}).click();
            await idle(v);
            fact('s5-crumb-home', {url: strip(v.url()), h1: flat(await v.locator('h1').first().innerText().catch(() => null))});
            const r4 = await v.goto(addr(t, `/${W}/category/nowhere`));
            fact('s5-nowhere', {status: r4.status(), ...(await step(v, 's5-nowhere'))});
            if (isOMP) {
                const r5 = await v.goto(addr('publicknowledge', '/catalog/category/applied-science'));
                fact('s5-seeded', {status: r5.status(), ...(await step(v, 's5-seeded'))});
            }
        } finally { await close(); }
    }

    // ------------------------------------------------------------------ s7 {OJS OPS}
    if (on('s7') && !isOMP) {
        const t = `${tag('u16sw1221g')}7`;
        await app.api.createContext({
            tag: t, context: {name: `U16 SW1221 S7 ${t}`, acronym: 'SWG7', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA']},
            plugins: {browseblockplugin: {enabled: true}}, sidebar: ['browseblockplugin'],
            categories: [
                {path: 'arts', title: {en: 'Arts', fr_CA: 'Beaux-arts'}},
                {path: 'zoology', title: {en: 'Zoology', fr_CA: 'Animaux'}},
                {path: 'science', title: {en: 'Science', fr_CA: 'Sciences'}, children: [
                    {path: 'physics', title: {en: 'Physics', fr_CA: 'Physique'}, children: [{path: 'optics', title: {en: 'Optics', fr_CA: 'Optique'}}]}]},
                {path: 'mathematics', title: {en: 'Mathematics'}},
            ],
        });
        const {page: v, close} = await launch(app);
        try {
            const r = await v.goto(addr(t, `/${W}/category/arts`));
            fact('s7-arts', {status: r.status(), ...(await step(v, 's7-arts'))});
            await loc(v, 'S7 Browse block link "Optics"', v.locator('.pkp_structure_sidebar .block_browse').getByRole('link', {name: 'Optics', exact: true}));
            await v.locator('.pkp_structure_sidebar .block_browse').getByRole('link', {name: 'Optics', exact: true}).click();
            fact('s7-optics', await step(v, 's7-optics'));
            const rf = await v.goto(addr(t, `/${W}/category/arts`, 'fr_CA'));
            fact('s7-arts-fr', {status: rf.status(), ...(await step(v, 's7-arts-fr'))});
        } finally { await close(); }
    }

    // ------------------------------------------------------------------ s8 {OMP}
    if (on('s8') && isOMP) {
        const t = `${tag('u16sw1221g')}8`;
        await app.api.createContext({
            tag: t, context: {name: `U16 SW1221 S8 ${t}`, acronym: 'SWG8'},
            plugins: {browseblockplugin: {enabled: true}}, sidebar: ['browseblockplugin'],
            categories: [{path: 'arts', title: 'Arts'}, {path: 'science', title: 'Science', children: [{path: 'physics', title: 'Physics'}]}],
        });
        const {page: v, close} = await launch(app);
        try {
            const r = await v.goto(addr(t, '/catalog/category/arts'));
            fact('s8-arts', {status: r.status(), ...(await step(v, 's8-arts'))});
            await v.locator('.pkp_structure_sidebar .block_browse').getByRole('link', {name: 'Science', exact: true}).click();
            fact('s8-science', await step(v, 's8-science'));
        } finally { await close(); }
    }
});
