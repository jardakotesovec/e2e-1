// Issue report docs/issues/U13-OJS17-rtl-toc-page-numbers-wrong-side.md (U13 OJS17): in a right-to-left language
// an article's page numbers in an issue's table of contents stay at the right, and the authors start further in
// than the title. OJS, on PKP's default test dataset (a dataset fleet, harness.md "Dataset fleets"), journal
// `publicknowledge`, whose article 1 has the pages 71-98. The kit builds nothing; every step is a screen.
// Helpers: ./lib.js.
//
//   P1 admin: "Install Locale": Hebrew, Arabic, Persian    P2 rvaca: "UI" ticked on each
//   1 signed out, 1280 wide: the current issue in English   2 in Hebrew   3 in Arabic
//   4 dbarnes: article 1's unpublished second version: "Publication Settings" (3.5: "Issue"): "Cover Image", "Save"
//   5 "Publish"                                              6 signed out: the issue in Hebrew, Arabic, English
//
// Modes, each run alone after the steps:
//   neighbour  read-only: English at 1280, English, Hebrew and Arabic at 700 (below 768 the page numbers stand on
//              a line of their own), and the home page and a search in English, Hebrew and Arabic at 1280, article 1 with its cover
//   again      read-only: the issue in English, Hebrew and Arabic at 1280 once more
//   sheet      rvaca uploads a "Journal style sheet" with the fix's rules
//
// Run (main): npm run fleet-prep -- --feature issues-rtl1221 --dataset 1 --reset --apps ojs
//             PROBE_FEATURE=issues-rtl1221 PROBE_AGENT=rtl1221 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/walk.js [mode]
// Run (3.5):  PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-rtl1221-3_5 --dataset 1 --reset --apps ojs
//             PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-rtl1221-3_5 PROBE_AGENT=rtl1221 node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-numbers-wrong-side/walk.js [mode]
const {forEachApp, launch, signIn, signOut, shot, record, serverLog} = require('../../../probe');
const L = require('./lib');

const MODE = ['neighbour', 'sheet', 'again'].find((m) => process.argv.includes(m)) || 'steps';
const ISSUE_PAGE = '/issue/current';
const SHEET = `@media (min-width: 768px) {
	body[dir="rtl"] .obj_article_summary { padding-left: 0; }
	body[dir="rtl"] .obj_article_summary .authors { padding-right: 0; padding-left: 5em; }
	body[dir="rtl"] .obj_article_summary .pages { right: auto; left: 0; }
}
`;

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js changes the dataset: run it on a dataset fleet');
    const log = serverLog(app);
    const from = log.mark();
    const facts = {app: app.name, line: app.line || 'main', run: process.env.PROBE_RUN || null, mode: MODE};
    const step = async (k, fn) => {
        try {
            facts[k] = await fn();
        } catch (e) {
            facts[k] = {error: L.flat(e.stack || e.message, 700)};
        }
        console.log(`[fact] ${k}: ${JSON.stringify(facts[k]).slice(0, 1800)}`);
    };
    const {page, close} = await launch(app);
    const read = (label, lang, pathname, width) =>
        step(`${label} ${lang} ${width}`, async () => {
            const status = await L.openPublic(page, app, lang, pathname, width);
            const r = await L.readSummaries(page);
            await shot(page, `ojs17-${label}-${lang}-${width}`, {viewport: true});
            return {status, ...r};
        });
    try {
        if (MODE === 'steps') {
            await signIn(page, 'admin');
            await step('P1 install', () => L.installLocale(page, ['he', 'ar', 'fa']));
            await signOut(page);
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('P2 UI', () => L.tickUi(page, app, ['he', 'ar', 'fa']));
            await signOut(page);
            for (const lang of ['en', 'he', 'ar']) await read('issue', lang, ISSUE_PAGE, 1280);
            const cover = await L.drawCover(page);
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            await step('4 cover', async () => {
                await L.openWorkflow(page, app, 1);
                await L.openEntry(page, app.line === 'stable-3_5_0' ? 'Issue' : 'Publication Settings');
                const r = await L.saveCover(page, cover);
                await shot(page, 'ojs17-cover-form');
                return r;
            });
            await step('5 publish', () => L.publish(page, 'Vol. 1 No. 2 (2014)'));
            await signOut(page);
            for (const lang of ['en', 'he', 'ar']) await read('cover', lang, ISSUE_PAGE, 1280);
        } else if (MODE === 'neighbour') {
            await read('nb-issue', 'en', ISSUE_PAGE, 1280);
            for (const lang of ['en', 'he', 'ar']) await read('nb-issue', lang, ISSUE_PAGE, 700);
            for (const lang of ['en', 'he', 'ar']) {
                await read('nb-home', lang, '', 1280);
                await read('nb-search', lang, '/search?query=signalling', 1280);
            }
        } else if (MODE === 'again') {
            for (const lang of ['en', 'he', 'ar']) await read('again', lang, ISSUE_PAGE, 1280);
        } else {
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('S upload', () => L.uploadStyleSheet(page, app, 'u13rtl.css', SHEET));
            await signOut(page);
            for (const lang of ['en', 'he', 'ar']) await read('sheet', lang, ISSUE_PAGE, 1280);
        }
    } finally {
        facts.serverLog = log.since(from);
        record(`ojs17-facts-${MODE}`, facts);
        await close();
    }
});
