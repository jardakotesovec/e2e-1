// PR review of pkp/pkp-lib#13144 round 3 (pkp/ojs#6229 f3eb46820b main, #6228 1c51ce24e5 3.5), OJS:
// the issue import's new refusal of a section without a title or an abbreviation
// (NativeXmlIssueFilter::parseSection). Scratch journal on the sync fleet, one issue file per case,
// each imported on screen (Tools › "Native XML Plugin" › "Import"), the journal's issues and sections
// counted before and after:
//   I1 a new section with a title and no abbreviation; I2 a new section abbreviated "0";
//   I3 a new section with a title and the abbreviation "NEW" (control); I4 a new section with an
//   abbreviation and no title; I5 a section without an abbreviation whose title matches an existing
//   section (reused, not new).
// Run at the PR head and at the tip (the before-evidence):
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/ojs-6229/issue-import.js
const fs = require('fs');
const {forEachApp, launch, signIn, record, serverLog, sql, tag, outFile} = require('../../../probe');
const L = require('../../issues/oai-listsets-500-section-without-abbreviation/lib');

const issueXml = (volume, sectionInner) => `<?xml version="1.0" encoding="utf-8"?>
<issues xmlns="http://pkp.sfu.ca" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <issue published="0" current="0" access_status="1">
    <issue_identification>
      <volume>${volume}</volume>
      <number>1</number>
      <year>2026</year>
    </issue_identification>
    <sections>
      <section seq="3" editor_restricted="0" meta_indexed="1" meta_reviewed="1" abstracts_not_required="0" hide_title="0" hide_author="0" abstract_word_count="0">
        ${sectionInner}
      </section>
    </sections>
    <articles/>
  </issue>
</issues>
`;

forEachApp(async (app) => {
    if (app.name !== 'ojs') return;
    const {NativeXmlPage} = require('../../../pages/ImportExportPages.js');
    const t = tag('ii');
    const mgr = `${t}mgr`;
    const f = {tag: t, steps: {}};
    const log = serverLog(app);
    const m0 = log.mark();
    const ctx = await app.api.createContext({
        tag: t,
        sections: [{abbrev: 'ART', title: 'Articles'}],
        users: [{username: mgr, roles: ['manager']}],
    });
    f.contextId = ctx.contextId;
    const counts = () => ({
        issues: Number(sql(app, `select count(*) from issues where journal_id=${ctx.contextId}`)),
        sections: sql(app, `select s.section_id, coalesce(t.setting_value,'-'), coalesce(a.setting_value,'-') from sections s left join section_settings t on t.section_id=s.section_id and t.setting_name='title' and t.locale='en' left join section_settings a on a.section_id=s.section_id and a.setting_name='abbrev' and a.locale='en' where s.journal_id=${ctx.contextId} order by 1`).split('\n').join('; '),
    });
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    const bad = L.watch(page);
    const importFile = async (file) => {
        const n = new NativeXmlPage(page, t, {exportTab: 'Export Articles', exportButton: 'Export Articles', importResults: 'Import Results'});
        await n.goto();
        await n.openTab('Import');
        await n.upload(file);
        const panel = await n.pressImport();
        return L.flat(await panel.innerText(), 1200);
    };
    const CASES = [
        ['I1 title, no abbreviation', 91, `<title locale="en">Field Notes ${t}</title>`],
        ['I2 abbreviation "0"', 92, `<abbrev locale="en">0</abbrev>\n        <title locale="en">Zero Notes ${t}</title>`],
        ['I3 control NEW', 93, `<abbrev locale="en">NEW</abbrev>\n        <title locale="en">New Notes ${t}</title>`],
        ['I4 abbreviation, no title', 94, `<abbrev locale="en">NOT</abbrev>`],
        ['I5 existing title, no abbreviation', 95, '<title locale="en">Articles</title>'],
    ];
    try {
        await signIn(page, mgr, {contextPath: t});
        for (const [name, volume, inner] of CASES) {
            const file = outFile(`issue-${volume}.xml`);
            fs.writeFileSync(file, issueXml(volume, inner));
            const before = counts();
            let panel;
            try { panel = await importFile(file); } catch (e) { panel = `ERROR ${L.flat(e.message, 300)}`; }
            const after = counts();
            f.steps[name] = {panel, before, after};
            console.log(`[step] ${name} ${JSON.stringify(f.steps[name])}`);
        }
    } catch (e) {
        f.error = L.flat(e.message, 400);
        console.log(`[walk] ERROR ${f.error}`);
    } finally {
        f.responses = bad;
        f.serverLog = log.since(m0).slice(-30).map((l) => L.flat(l, 300));
        record('ii', f);
        await close();
    }
});
