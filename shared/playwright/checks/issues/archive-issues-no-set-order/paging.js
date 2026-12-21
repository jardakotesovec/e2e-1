// Paging check for docs/issues/U50-A13-archive-issues-no-set-order.md (U50 A13): with no order
// saved on "Back Issues", is every published issue on exactly one page of "Archives"? Walked on
// PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"), as `dbarnes`, on
// `publicknowledge`. OJS only.
//   1. sign in as dbarnes
//   2. Issues › "Future Issues" › "Vol. 2 No. 1 (2015)" › "Publish Issue", box unticked, "OK"
//   3. "Create Issue": Volume 3, Number 1, Year 2016, Title "u50hk1221g 3", "Save"; then its
//      "Publish Issue", box unticked, "OK"; the same for Volumes 4 to 9 (Years 2017 to 2022), so
//      nine issues are published
//   4. Settings › Website › "Setup" › "Lists": "Items per page" 2, "Save"
//   5. "Back Issues": the list
//   6. "Archives", pages 1 to 5 (the page links' addresses, issue/archive/2 and on)
// Expected: the five pages list the nine issues once each (in "Back Issues" order).
// Reset first, run as walk.js with paging.js (PROBE_RUN=paging). Facts:
// .reports/<feature>/<id>/paging-facts[-<run>]-ojs.json, with the database read of lib.js's dbArchive.
const {forEachApp, launch, signIn, record, serverLog} = require('../../../probe');
const L = require('./lib');

const VOLUMES = [3, 4, 5, 6, 7, 8, 9];

forEachApp(async (app) => {
    if (app.name !== 'ojs') return;
    if (!app.dataset) throw new Error('paging.js runs on a dataset fleet');
    const f = {app: app.name, line: app.line || 'main', created: {}, pages: {}};
    const log = serverLog(app);
    const mark = log.mark();
    const scriptErrors = [];
    const {page, close} = await launch(app);
    page.setDefaultTimeout(L.T);
    page.on('pageerror', (e) => scriptErrors.push(String(e && e.message || e)));
    try {
        await signIn(page, 'dbarnes');
        await L.publishIssue(page, app.contextPath, 'Vol. 2 No. 1 (2015)');
        for (const v of VOLUMES) {
            const title = `u50hk1221g ${v}`;
            f.created[v] = await L.createIssue(L.issuesAdmin(page, app.contextPath), {volume: v, number: 1, year: 2013 + v, title});
            await L.publishIssue(page, app.contextPath, `Vol. ${v} No. 1 (${2013 + v}): ${title}`);
        }
        f.itemsPerPage = await L.setItemsPerPage(page, app.contextPath, 2);
        f.backIssues = await L.backIssues(page, app.contextPath);
        for (let n = 1; n <= 5; n++) f.pages[n] = await L.archivePage(page, app.contextPath, n, 'paging');
        f.db = L.dbArchive(app);
        const shown = Object.values(f.pages).flatMap((p) => p.list);
        const count = {};
        for (const t of shown) count[t] = (count[t] || 0) + 1;
        f.result = {
            published: f.backIssues.length,
            rowsShown: shown.length,
            distinct: Object.keys(count).length,
            twice: Object.keys(count).filter((t) => count[t] > 1),
            missing: f.backIssues.filter((b) => !shown.some((t) => b.includes(t) || t.includes(b.replace(/^.*: /, '')))),
        };
        console.log(`[fact] ${f.line} backIssues: ${f.backIssues.join(' | ')}`);
        for (const [n, p] of Object.entries(f.pages)) console.log(`[fact] page ${n} [${p.status}] ${p.heading}: ${p.list.join(' | ')}`);
        console.log(`[fact] result ${JSON.stringify(f.result)} itemsPerPage ${f.itemsPerPage}`);
        console.log(`[fact] db ${JSON.stringify(f.db)}`);
    } finally {
        f.serverErrors = log.since(mark, {only: app.contextPath});
        f.scriptErrors = scriptErrors;
        console.log(`[fact] serverErrors ${f.serverErrors.length} scriptErrors ${scriptErrors.length}`);
        record('paging-facts', f);
        await close();
    }
});
