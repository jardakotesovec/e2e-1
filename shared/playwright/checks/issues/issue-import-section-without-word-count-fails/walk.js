// pkp/pkp-lib#14058 (OJS only: the issue import is OJS's): a Native XML issue file whose
// <section> has no abstract_word_count attribute is refused on import. Walks the report's Steps on
// a dataset fleet (PKP's default test dataset, journal `publicknowledge`), as dbarnes:
//   Tools › Import/Export › "Native XML Plugin" › "Export Issues" › "Vol. 1 No. 2 (2014)" ›
//   "Export Issues" › "Download Exported File"; the attribute deleted from the file's <section>;
//   "Import" of the edited file; then the control: "Import" of the file as downloaded; then the
//   "Articles" section's Word Count box (Settings › Journal › "Sections").
// MODE (one per run, each after a reload of the dataset):
//   walk  the Steps and the control (default);
//   fix   the same, with the fix applied, then a file with a NEW section and no attribute, and that
//         section's Word Count box (what the fix stores);
//   nb    the neighbour, read with the fix in and out: a file with a new section carrying
//         abstract_word_count="250", and that section's Word Count box.
// Run (dataset fleet loaded first):
//   MODE=walk PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/issue-import-section-without-word-count-fails/walk.js
const fs = require('fs');
const {forEachApp, launch, signIn, record, sql, serverLog, outFile} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'walk';
const ISSUE = 'Vol. 1 No. 2 (2014)';

forEachApp(async (app) => {
    if (app.name !== 'ojs') {
        record('skipped', {app: app.name, reason: 'no issues, so no issue import (OJS only)'});
        return;
    }
    const {NativeXmlPage} = require('../../../pages/ImportExportPages.js');
    const ctx = app.contextPath;
    const f = {mode: MODE, line: app.line, steps: {}};
    const counts = () => ({
        submissions: Number(sql(app, 'select count(*) from submissions where context_id = 1')),
        issues: Number(sql(app, 'select count(*) from issues where journal_id = 1')),
        sections: sql(app, "select s.section_id || ':' || coalesce(t.setting_value, '-') || ':' || coalesce(s.abstract_word_count::text, 'NULL') from sections s left join section_settings t on t.section_id = s.section_id and t.setting_name = 'title' and t.locale = 'en' where s.journal_id = 1 order by 1").split('\n'),
    });
    const log = serverLog(app);
    const from = log.mark();
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    const responses = L.watch(page);
    const tool = new NativeXmlPage(page, ctx, {exportTab: 'Export Articles', exportButton: 'Export Articles', importResults: 'Import Results'});
    const step = async (name, fn) => {
        try {
            f.steps[name] = await fn();
        } catch (e) {
            f.steps[name] = {error: L.trimRoot(app, L.flat(e.message, 400))};
        }
        console.log(`[step] ${name} ${JSON.stringify(f.steps[name]).slice(0, 600)}`);
    };
    try {
        // 1. Sign in as dbarnes.
        await signIn(page, 'dbarnes', {contextPath: ctx});
        f.before = counts();

        if (MODE === 'walk' || MODE === 'fix') {
            // 2.–4. Export Issues › "Vol. 1 No. 2 (2014)" › Export Issues › Download Exported File.
            let downloaded;
            await step('export', async () => {
                await tool.goto();
                await tool.openIssuesTab();
                await tool.issues.box(ISSUE).check();
                const panel = await tool.issues.pressExport(tool);
                await L.snap(app, page, `export-results-${MODE}`);
                downloaded = await tool.download(panel);
                const sections = [...downloaded.text.matchAll(/<section [^>]*>/g)].map((m) => m[0]);
                return {file: downloaded.name, bytes: downloaded.text.length, sections, articles: (downloaded.text.match(/<article /g) || []).length};
            });
            const asDownloaded = outFile(`issue-as-downloaded-${MODE}.xml`);
            fs.writeFileSync(asDownloaded, downloaded.text);
            // 5. Delete abstract_word_count="500" from <section ref="ART" …>.
            const edited = outFile(`issue-edited-${MODE}.xml`);
            const editedText = downloaded.text.replace(/(<section ref="ART"[^>]*?) abstract_word_count="500"/, '$1');
            f.edit = {changed: editedText !== downloaded.text, section: (editedText.match(/<section ref="ART"[^>]*>/) || [null])[0]};
            fs.writeFileSync(edited, editedText);
            // 6. Import the edited file.
            await step('import edited file', async () => {
                const panel = await L.importOnScreen(app, tool, edited);
                await L.snap(app, page, `import-edited-${MODE}`);
                return {panel, after: counts()};
            });
            // Control: import the file as downloaded.
            await step('control: import file as downloaded', async () => {
                const panel = await L.importOnScreen(app, tool, asDownloaded);
                await L.snap(app, page, `import-control-${MODE}`);
                return {panel, after: counts()};
            });
            // The "Articles" section's Word Count box.
            await step('Articles Word Count', async () => ({box: await L.wordCountOnScreen(page, ctx, 'Articles')}));
        }

        const newSection = async (name, wordCount, volume, title, abbrev) => {
            const file = outFile(`issue-${name}-${MODE}.xml`);
            fs.writeFileSync(file, L.newSectionIssueXml({volume, title, abbrev, wordCount}));
            await step(`import ${name}`, async () => {
                const panel = await L.importOnScreen(app, tool, file);
                await L.snap(app, page, `import-${name}-${MODE}`);
                return {panel, after: counts()};
            });
            await step(`${name} Word Count`, async () => ({box: await L.wordCountOnScreen(page, ctx, title)}));
        };
        if (MODE === 'fix') await newSection('new-section-no-attribute', null, 8, 'Letters lt1221f', 'LETlt');
        if (MODE === 'nb') await newSection('new-section-250', 250, 9, 'Notes lt1221f', 'NOTlt');
    } finally {
        f.responses = responses;
        f.serverLog = log.since(from).map((l) => L.trimRoot(app, L.flat(l, 300)));
        record(`walk-${MODE}`, f);
        await close();
    }
});
