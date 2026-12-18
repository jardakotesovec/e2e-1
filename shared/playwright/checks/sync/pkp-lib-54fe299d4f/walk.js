// Issue report docs/issues/2026-12-18-pkp-lib-54fe299d4f.md (U15 A21, U16 A28): the report's
// Steps to reproduce, walked on PKP's default test dataset (a dataset fleet, harness.md
// "Dataset fleets"), as a visitor who is not signed in. The kit builds nothing.
//
// Default mode (OJS, OMP, OPS):
//   1. The home page, /index.php/publicknowledge.
//   2. The header's "Search" link.
//   3. On the Search page, "Signalling" (OMP "Bomb", OPS "Yam") typed into the search box, "Search".
//      When step 2 left no search box, the results address a shared link opens instead
//      (/index.php/publicknowledge/search/search?query=<word>).
//      With results on screen (OJS, OPS): "Published After" set to 31 Dec of the latest year the
//      filter offers, "Search": the filters still narrow the results.
//   4. The category "Applied Science" at its address (OJS, OMP catalog/category/applied-science;
//      OPS preprints/category/applied-science). On 3.5 OPS, whose dataset has no Applied Science,
//      "Social sciences" (preprints/category/social-sciences).
//   Also read: the site-wide Search page, /index.php/index/search.
// `nb` as the argument (the fix in and out; read-only): the pages that never search, which the
//   fix must leave as they are: the home page, the archive (OJS issue/archive, OMP catalog,
//   OPS preprints) and the first item it links to.
// Each step records the state it finds rather than throwing, so the same script reads the fix.
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-54fe299d4f/walk.js [nb]
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=<feature-3_5> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-54fe299d4f/walk.js
// Facts: .reports/<feature>/<id>/facts[-nb][-<run>]-<app>.json
const {forEachApp, launch, screen, shot, record, idle, serverLog} = require('../../../probe');

const MODE = process.argv.includes('nb') ? 'nb' : 'steps';
const WORD = {ojs: 'Signalling', omp: 'Bomb', ops: 'Yam'};
const CATEGORY = {ojs: 'catalog/category/applied-science', omp: 'catalog/category/applied-science', ops: 'preprints/category/applied-science'};
const ARCHIVE = {ojs: 'issue/archive', omp: 'catalog', ops: 'preprints'};
const T = 30_000;
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** What a frontend page shows: status, title, h1, the body's length and its first text, the result rows. */
async function read(page, status) {
    return page.evaluate((st) => {
        const txt = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
        const main = document.querySelector('.pkp_structure_main, main, body');
        return {
            status: st,
            url: location.pathname + location.search,
            title: document.title,
            h1: txt(document.querySelector('h1')),
            bodyLength: (document.body ? document.body.innerHTML.length : 0),
            text: (txt(main) || '').slice(0, 500),
            searchBox: !!document.querySelector('input[name="query"]'),
            results: [...document.querySelectorAll('.search_results .obj_article_summary .title, .search_results h3, .cmp_monographs_list .title, .obj_monograph_summary .title, .obj_preprint_summary .title, .obj_article_summary .title')]
                .map(txt).filter(Boolean).slice(0, 10),
        };
    }, status);
}

/** The page reached by a navigation, its document answer's status, and the server log lines it left. */
async function visit(page, log, go) {
    const from = log.mark();
    let status = null;
    try {
        const r = await go();
        status = r ? r.status() : null;
    } catch (e) {
        status = `error: ${flat(e.message, 200)}`;
    }
    await idle(page).catch(() => {});
    const out = await read(page, status).catch((e) => ({status, error: flat(e.message, 200)}));
    out.log = log.since(from).map((l) => flat(l, 400)).slice(0, 6);
    return out;
}

const docAnswer = (page) => page.waitForResponse((r) => r.request().isNavigationRequest() && r.request().frame() === page.mainFrame(), {timeout: T});

forEachApp(async (app) => {
    const {page, close} = await launch(app);
    const log = serverLog(app);
    const facts = {mode: MODE, line: app.line, dataset: app.dataset};
    const ctx = app.url(`/index.php/${app.contextPath}`);
    try {
        if (MODE === 'steps') {
            // 1. The home page.
            facts.home = await visit(page, log, () => page.goto(ctx));
            record('1-home', await screen(page));

            // 2. The header's "Search" link.
            const link = page.locator('header a.pkp_search, header a[href$="/search"]').first();
            facts.searchLink = {offered: await link.count() > 0, text: flat(await link.innerText().catch(() => null), 60)};
            facts.search = await visit(page, log, async () => {
                const ans = docAnswer(page);
                await link.click();
                return ans;
            });
            record('2-search', await screen(page));
            await shot(page, '2-search');

            // 3. A word typed into the search box, "Search"; or the results address.
            const box = page.locator('input[name="query"]').first();
            if (await box.isVisible().catch(() => false)) {
                facts.resultsBy = 'typed';
                await box.fill(WORD[app.name]);
                facts.results = await visit(page, log, async () => {
                    const ans = docAnswer(page);
                    await box.press('Enter');
                    return ans;
                });
            } else {
                facts.resultsBy = 'address';
                facts.results = await visit(page, log, () => page.goto(`${ctx}/search/search?query=${WORD[app.name]}`));
            }
            record('3-results', await screen(page));
            await shot(page, '3-results');

            // 3, filters (only with results on screen and the date filter offered).
            const year = page.locator('select[name="dateFromYear"]').first();
            if (facts.results.searchBox && await year.count()) {
                const years = (await year.locator('option').allInnerTexts()).map((s) => s.trim()).filter((s) => /^\d{4}$/.test(s));
                const last = years.sort().pop();
                await year.selectOption(last);
                await page.locator('select[name="dateFromMonth"]').first().selectOption('12');
                await page.locator('select[name="dateFromDay"]').first().selectOption('31');
                facts.filtered = await visit(page, log, async () => {
                    const ans = docAnswer(page);
                    await page.locator('form button.submit').first().click();
                    return ans;
                });
                facts.filtered.after = `${last}-12-31`;
                record('3-filtered', await screen(page));
            }

            // 4. The category's page at its address.
            const category = app.line === 'stable-3_5_0' && app.name === 'ops' ? 'preprints/category/social-sciences' : CATEGORY[app.name];
            facts.category = await visit(page, log, () => page.goto(`${ctx}/${category}`));
            record('4-category', await screen(page));
            await shot(page, '4-category');

            // Also: the site-wide Search page.
            facts.siteSearch = await visit(page, log, () => page.goto(app.url('/index.php/index/search')));
        } else {
            facts.home = await visit(page, log, () => page.goto(ctx));
            facts.archive = await visit(page, log, () => page.goto(`${ctx}/${ARCHIVE[app.name]}`));
            const first = page.locator('.pkp_structure_main a[href*="/view/"], .pkp_structure_main a[href*="/book/"]').first();
            const href = await first.getAttribute('href').catch(() => null);
            facts.item = href ? await visit(page, log, () => page.goto(href)) : {status: 'no item link'};
            record('nb-item', await screen(page));
        }
    } finally {
        await sleep(200);
        record(MODE === 'nb' ? 'facts-nb' : 'facts', facts);
        await close();
    }
});
