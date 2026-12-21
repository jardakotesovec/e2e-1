// Issue report docs/issues/U13-OJS18-rtl-toc-page-range-order.md (U13 OJS18): in Hebrew and Arabic a page range typed
// with a hyphen ("71-98") reads left to right in an issue's table of contents. OJS, on PKP's default test
// dataset (a dataset fleet, harness.md "Dataset fleets"), journal `publicknowledge`, whose article 1 has the
// pages 71-98. The kit builds nothing; every step is a screen. Helpers: ./lib.js.
//
//   P1 admin: "Install Locale": Arabic, Hebrew, Persian    P2 rvaca: "UI" ticked on each
//   1 signed out: the current issue in Hebrew and Arabic (then Persian, English): the range as drawn
//     Expected: "98-71" in Hebrew and Arabic. Persian and English stay "71-98", the fix in or out.
//
// Modes, each run alone after the steps:
//   neighbour  read-only: the issue page in the four languages, the home page and a search in Hebrew and Arabic
//   endash     dbarnes gives article 17 the pages 99–120 (en dash): the issue page in the four languages, and the
//              generated JATS of articles 1 (hyphen) and 17 (en dash)
//   reversed   dbarnes gives article 17 the pages 120-99 (hyphen, the numbers typed in reverse): the issue page in the
//              four languages, the generated JATS and the article page's Google Scholar tags
//   again      read-only, after reversed: the issue page in the four languages once more
//   cite       after endash: rvaca turns on the "Citation Style Language" plugin: "How to Cite", the RIS and the BibTeX
//              of both articles
//   sheet      rvaca uploads a "Journal style sheet" with the fix's rule, for Arabic and Hebrew
//   sheets     the same upload, the rules of ../rtl-toc-page-numbers-wrong-side (the page numbers' place) in the same file
//   eidos      (main) rvaca chooses the Eidos theme: the article page's "Pages", before and after a
//              "Journal style sheet" with the rule for Eidos
//
// Run (main): npm run fleet-prep -- --feature issues-rtl1221 --dataset 1 --reset --apps ojs
//             PROBE_FEATURE=issues-rtl1221 PROBE_AGENT=rtl1221 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js [mode]
// Run (3.5):  PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-rtl1221-3_5 --dataset 1 --reset --apps ojs
//             PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-rtl1221-3_5 PROBE_AGENT=rtl1221 node bin/probe.js ojs shared/playwright/checks/issues/rtl-toc-page-range-order/walk.js [mode]
const {forEachApp, launch, signIn, signOut, shot, record, serverLog} = require('../../../probe');
const L = require('./lib');

const MODE = ['neighbour', 'endash', 'reversed', 'again', 'cite', 'sheets', 'sheet', 'eidos'].find((m) => process.argv.includes(m)) || 'steps';
const LANGS = ['ar', 'he', 'fa', 'en'];
const ISSUE_PAGE = '/issue/current';
const ISSUE = 'Vol. 1 No. 2 (2014)';
const SHEET = '.obj_article_summary .pages:lang(he)::before,\n.obj_article_summary .pages:lang(ar)::before {\n\tcontent: "\\061C";\n}\n';
const EIDOS_RULE = '.metadata-block-id-pages .metadata-block-content:lang(he)::before,\n.metadata-block-id-pages .metadata-block-content:lang(ar)::before {\n\tcontent: "\\061C";\n}\n';
const PLACE = `@media (min-width: 768px) {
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
    const readIssue = async (label) => {
        for (const lang of LANGS) {
            await step(`${label} issue ${lang}`, async () => {
                const status = await L.openPublic(page, app, lang, ISSUE_PAGE);
                const r = await L.readSummaries(page);
                await shot(page, `ojs18-${label}-issue-${lang}`, {viewport: true});
                return {status, lang: r.lang, dir: r.dir, pages: r.summaries.map((s) => s.pages && {text: s.pages.text, drawn: s.pages.drawnLeftToRight, l: s.pages.l, r: s.pages.r})};
            });
        }
    };
    // A plugin's box in Settings › Website › "Plugins", ticked when it is not.
    const turnOn = async (name) => {
        await L.openPlugins(page, app);
        const row = page.locator('tr.gridRow').filter({hasText: name}).first();
        await row.waitFor({timeout: L.T});
        const id = (await row.getAttribute('id')).replace(/^.*-row-/, '');
        const checked = await row.locator('input[type=checkbox]').first().isChecked();
        return {id, checked, pressed: checked ? null : await L.pressBox(page, id)};
    };
    const readCite = async (lang, id) =>
        step(`cite ${lang} article ${id}`, async () => {
            const status = await L.openPublic(page, app, lang, `/article/view/${id}`);
            const cite = page.locator('#citationOutput').first();
            await cite.scrollIntoViewIfNeeded({timeout: 5000});
            await shot(page, `ojs18-cite-${lang}-${id}`, {viewport: true});
            const out = {status, typed: L.flat(await cite.innerText(), 500), drawnLines: await L.readDrawn(cite)};
            if (lang === 'en') {
                for (const kind of ['ris', 'bibtex']) {
                    const href = await page.locator(`a[href*="citationstylelanguage/download/${kind}"]`).first().getAttribute('href');
                    const text = await (await page.request.get(href)).text();
                    out[kind] = text.split('\n').filter((l) => /^(SP|EP)\s|pages/i.test(l.trim())).map((l) => l.trim());
                }
            }
            return out;
        });
    try {
        if (MODE === 'steps') {
            await signIn(page, 'admin');
            await step('P1 install', () => L.installLocale(page, ['ar', 'he', 'fa']));
            await signOut(page);
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('P2 UI', () => L.tickUi(page, app, ['ar', 'he', 'fa']));
            await signOut(page);
            await readIssue('steps');
        } else if (MODE === 'neighbour') {
            await readIssue('nb');
            for (const [name, p] of [['home', ''], ['search', '/search?query=signalling']]) {
                for (const lang of ['he', 'ar']) {
                    await step(`nb ${name} ${lang}`, async () => {
                        const status = await L.openPublic(page, app, lang, p);
                        const r = await L.readSummaries(page);
                        await shot(page, `ojs18-nb-${name}-${lang}`);
                        return {status, summaries: r.summaries};
                    });
                }
            }
        } else if (MODE === 'again') {
            await readIssue('again');
        } else if (MODE === 'endash' || MODE === 'reversed') {
            const typed = MODE === 'endash' ? '99–120' : '120-99';
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            await step('W unpublish 17', async () => {
                await L.openWorkflow(page, app, 17);
                await L.openEntry(page, 'Title & Abstract');
                return L.unpublish(page);
            });
            await step(`W pages ${typed}`, async () => {
                await L.openEntry(page, L.entryName(app));
                const r = await L.savePages(page, typed);
                await shot(page, 'ojs18-pages-form');
                return r;
            });
            await step('W publish 17', () => L.publish(page, ISSUE));
            await step(`JATS 17 (${typed})`, () => L.readJatsPages(page));
            await step('JATS 1 (hyphen)', async () => {
                await L.openWorkflow(page, app, 1);
                return L.readJatsPages(page);
            });
            await signOut(page);
            await step('Google Scholar tags 17', async () => {
                await L.openPublic(page, app, 'en', '/article/view/17');
                return page.locator('meta[name="citation_firstpage"], meta[name="citation_lastpage"]').evaluateAll((e) => e.map((x) => `${x.name} ${x.content}`));
            });
            await readIssue(MODE);
        } else if (MODE === 'cite') {
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('C plugin box', () => turnOn('Citation Style Language'));
            await signOut(page);
            for (const lang of ['en', 'ar', 'he']) for (const id of [1, 17]) await readCite(lang, id);
        } else if (MODE === 'sheet' || MODE === 'sheets') {
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('S upload', () => L.uploadStyleSheet(page, app, 'u13rtl.css', MODE === 'sheets' ? SHEET + PLACE : SHEET));
            await signOut(page);
            await readIssue(MODE);
        } else {
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('E plugin box', () => turnOn('Eidos'));
            await step('E choose Eidos', () => L.setTheme(page, app, 'Eidos'));
            await signOut(page);
            const readPages = async (label, lang) =>
                step(`${label} article 1 ${lang}`, async () => {
                    const status = await L.openPublic(page, app, lang, '/article/view/1');
                    const tabs = await page.getByRole('tab').allInnerTexts();
                    const block = page.locator('.metadata-block-id-pages .metadata-block-content').first();
                    for (const t of await page.getByRole('tab').all()) {
                        if (await block.isVisible().catch(() => false)) break;
                        await t.click();
                        await L.sleep(500);
                    }
                    await block.scrollIntoViewIfNeeded({timeout: 5000}).catch(() => {});
                    await shot(page, `ojs18-eidos-${label}-article-${lang}`, {viewport: true});
                    return {status, tabs: tabs.map((x) => L.flat(x)), blocks: await block.count(), visible: await block.isVisible(), drawn: await L.readDrawn(block)};
                });
            for (const lang of LANGS) {
                await readPages('E', lang);
                await step(`E issue ${lang} prints pages`, async () => {
                    await L.openPublic(page, app, lang, ISSUE_PAGE);
                    return (await page.locator('body').innerText()).includes('71-98');
                });
            }
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            // The page object of "Advanced" knows the default theme's options, so the upload is made under that theme.
            await step('E back to the default theme', () => L.setTheme(page, app, 'Default Theme'));
            await step('E upload', () => L.uploadStyleSheet(page, app, 'u13eidos.css', EIDOS_RULE));
            await step('E choose Eidos again', () => L.setTheme(page, app, 'Eidos'));
            await signOut(page);
            for (const lang of LANGS) await readPages('E with rule', lang);
        }
    } finally {
        facts.serverLog = log.since(from);
        record(`ojs18-facts-${MODE}`, facts);
        await close();
    }
});
