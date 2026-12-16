// Issue report docs/issues/2026-12-16-ojs-6229.md (U63 A29, OJS15): a section abbreviated "0" is
// read as a section without an abbreviation. The report's Steps, through the screens, on a dataset
// fleet freshly reset to PKP's default test dataset, as `dbarnes`. One mode per run (MODE=…), each
// after its own reset:
//   article  Steps "Exporting and importing an article" (OJS, OPS): the "Articles" ("Preprints")
//            section's abbreviation set to "0", OJS submission 17 (OPS preprint 2) exported and
//            the file imported again.
//   issue    Steps "Importing an issue" (OJS): zero-notes-issue.xml, a new section abbreviated "0",
//            imported; the Sections list and Future Issues read after.
//   way      the Impact's way round for the issue file (OJS): "Create Section" "Zero Notes u63rr"
//            abbreviated "0" first, then zero-notes-issue.xml imported.
//   nb       the fix trial's neighbour, on the untouched dataset (OMP: the French catalog's titles): with the interface in French
//            (every French abbreviation and title of the dataset's sections is empty), the same
//            article exported still carries the English abbreviation (OJS, OPS) and the issue's
//            table of contents still heads its section "Articles" (OJS); field-notes-issue.xml,
//            a new section with a title and no abbreviation, is still refused (OJS).
// Every step records what it saw and goes on; nothing throws past a step.
// Run (reset first):
//   npm run fleet-prep -- --feature <feature> --dataset <n> --reset
//   MODE=article PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/ojs-6229/zero-abbrev-walk.js
// Read: fixed when the article mode's file carries section_ref="0" with no warning and the import
// reads "The import completed successfully", and the issue mode imports the issue and the section.
const path = require('path');
const fs = require('fs');
const {forEachApp, launch, signIn, record, serverLog, sql, outFile, idle} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'article';
const ITEM = {
    ojs: {section: 'Articles', abbrev: 'ART', title: 'Antimicrobial, heavy metal resistance and plasmid profile of coliforms isolated from nosocomial infections in a hospital in Isfahan, Iran'},
    ops: {section: 'Preprints', abbrev: 'PRE', title: 'The Facets Of Job Satisfaction: A Nine-Nation Comparative Study Of Construct Equivalence'},
};

forEachApp(async (app) => {
    if ((MODE === 'issue' || MODE === 'way') && app.name !== 'ojs') return;
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const it = ITEM[app.name];
    const ctx = app.contextPath;
    const f = {mode: MODE, steps: {}};
    const log = serverLog(app);
    const from = log.mark();
    const subs = () => sql(app, 'select count(*) from submissions');
    const sectionRows = () => sql(app, "select s.section_id, coalesce(t.setting_value,'-'), coalesce(a.setting_value,'-') from sections s left join section_settings t on t.section_id=s.section_id and t.setting_name='title' and t.locale='en' left join section_settings a on a.section_id=s.section_id and a.setting_name='abbrev' and a.locale='en' order by 1").split('\n').join('; ');
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    f.responses = L.watch(page);
    f.scriptErrors = L.scriptErrors(page);
    const step = async (name, fn) => {
        try {
            const r = await fn();
            f.steps[name] = r;
            console.log(`[step] ${name} ${L.flat(JSON.stringify(r), 500)}`);
            return r;
        } catch (e) {
            f.steps[name] = {error: L.flat(e.message, 400)};
            console.log(`[step] ${name} ERROR ${L.flat(e.message, 300)}`);
            return null;
        }
    };
    const editWindow = async (title) => {
        const tab = new SectionsTab(page, ctx, {locale: 'en'});
        await tab.goto();
        return {tab, win: await tab.openEdit(title)};
    };
    try {
        await step('1 sign in as dbarnes', async () => { await signIn(page, 'dbarnes', {contextPath: ctx}); return {url: L.rel(page.url())}; });
        if (MODE === 'article') {
            await step(`2-3 Sections › "${it.section}" › Edit › Abbreviation "0" › Save`, async () => {
                const {win} = await editWindow(it.section);
                const before = await win.box('abbrev[en]').inputValue();
                await win.type('abbrev[en]', '0');
                const r = await win.saveAndClose();
                await L.snap(page, 'sections-after-save');
                return {before, status: r.status(), stored: sectionRows()};
            });
            await step(`3b the "${it.section}" Edit window again`, async () => {
                const {win} = await editWindow(it.section);
                const shown = await win.box('abbrev[en]').inputValue();
                await win.cancel().catch(() => {});
                return {abbreviationShown: shown};
            });
            f.countBefore = subs();
            const exp = await step('4-5 Native XML Plugin › Export › the item › Download Exported File', async () => {
                await L.openNative(app, page);
                const r = await L.exportOne(app, page, it.title, 'export');
                fs.writeFileSync(outFile('export.xml'), r.xml);
                return {results: r.res, file: r.file, sectionRefs: r.sectionRefs};
            });
            if (exp) {
                await step('6 Import › the downloaded file › Import', async () => {
                    await L.openNative(app, page);
                    return L.importFile(page, path.resolve(outFile('export.xml')), 'import');
                });
            }
            f.countAfter = subs();
            f.importedSections = sql(app, "select p.submission_id, p.section_id, p.status from publications p where p.submission_id > 19 order by 1");
        } else if (MODE === 'way') {
            await step('w1 Sections › Create Section "Zero Notes u63rr", Abbreviation "0" › Save', async () => {
                const tab = new SectionsTab(page, ctx, {locale: 'en'});
                await tab.goto();
                const win = await tab.openAdd();
                await win.type('title[en]', 'Zero Notes u63rr');
                await win.type('abbrev[en]', '0');
                const r = await win.saveAndClose();
                return {status: r.status(), stored: sectionRows()};
            });
            f.issuesBefore = sql(app, 'select count(*) from issues');
            await step('w2 Native XML Plugin › Import › zero-notes-issue.xml › Import', async () => {
                await L.openNative(app, page);
                return L.importFile(page, path.join(__dirname, 'zero-notes-issue.xml'), 'way-issue-import');
            });
            f.sectionsAfter = sectionRows();
            f.issuesAfter = sql(app, 'select count(*) from issues');
        } else if (MODE === 'issue') {
            f.sectionsBefore = sectionRows();
            f.issuesBefore = sql(app, 'select count(*) from issues');
            await step('2 Native XML Plugin › Import › zero-notes-issue.xml › Import', async () => {
                await L.openNative(app, page);
                return L.importFile(page, path.join(__dirname, 'zero-notes-issue.xml'), 'issue-import');
            });
            await step('3 Settings › Journal › Sections', async () => {
                const tab = new SectionsTab(page, ctx, {locale: 'en'});
                await tab.goto();
                await L.snap(page, 'sections-list');
                return {list: L.flat(await tab.grid().innerText(), 600)};
            });
            await step('4 Issues › Future Issues', async () => {
                await page.goto(app.url(`/index.php/${ctx}/en/manageIssues`));
                await idle(page).catch(() => {});
                await page.getByRole('tab', {name: 'Future Issues'}).first().click().catch(() => {});
                await idle(page).catch(() => {});
                await L.sleep(1500);
                await L.snap(page, 'future-issues');
                return {text: L.flat(await page.locator('main').innerText(), 800)};
            });
            f.sectionsAfter = sectionRows();
            f.issuesAfter = sql(app, 'select count(*) from issues');
        } else {
            // The neighbour: the locale fallback for empty values, which the fix must keep.
            f.countBefore = subs();
            if (app.name === 'omp') {
                // OMP has no section abbreviation in its export (a series is named by its path); its
                // neighbour is the French catalog, where every French title of the dataset is empty.
                await step('nb1 French interface: the press catalog', async () => {
                    await page.goto(app.url(`/index.php/${ctx}/fr_CA/catalog`));
                    await idle(page).catch(() => {});
                    await L.snap(page, 'nb-catalog-fr');
                    return {titles: (await page.locator('.obj_monograph_summary .title').allInnerTexts()).map((t) => L.flat(t, 120))};
                });
            } else await step('nb1 French interface: export the item (its section untouched)', async () => {
                await L.openNative(app, page, 'fr_CA');
                const r = await L.exportOne(app, page, it.title, 'nb-export-fr');
                return {results: r.res, file: r.file, sectionRefs: r.sectionRefs, expected: it.abbrev};
            });
            if (app.name === 'ojs') {
                await step('nb2 French interface: issue Vol. 1 No. 2 (2014) table of contents', async () => {
                    await page.goto(app.url(`/index.php/${ctx}/fr_CA/issue/view/1`));
                    await idle(page).catch(() => {});
                    await L.snap(page, 'nb-toc-fr');
                    return {headings: await page.locator('.sections h2, .obj_issue_toc h2').allInnerTexts()};
                });
                await step('nb3 import field-notes-issue.xml (a new section with a title and no abbreviation)', async () => {
                    await L.openNative(app, page);
                    return L.importFile(page, path.join(__dirname, 'field-notes-issue.xml'), 'nb-issue-import');
                });
                f.sectionsAfter = sectionRows();
            }
            f.countAfter = subs();
        }
    } catch (e) {
        f.error = L.flat(e.message, 400);
        console.log(`[walk] ERROR ${f.error}`);
    } finally {
        f.serverLog = log.since(from).slice(-20).map((l) => L.flat(l, 300));
        record(`walk-${MODE}`, f);
        console.log(`[record] ${L.flat(JSON.stringify({responses: f.responses, scriptErrors: f.scriptErrors, serverLog: f.serverLog}), 1500)}`);
        await close();
    }
});
