// PR review of pkp/pkp-lib#13144 (pkp/ojs#6229 main, #6228 3.5), regression reader rr13144a, OJS:
// S2 the "0" section round trip (export writes section_ref="", import refuses), S3 the OAI set-id
// fallback colliding with a numeric abbreviation, S4 deleted records; S1 a control article followed by one in an
// unknown section, in one <articles> file (malformed until 2026-12-16). Scratch journal on the sync fleet, PR head
// checked out.
// Run: PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/ojs-6229/ojs.js
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, record, serverLog, sql, tag, outFile, idle} = require('../../../probe');
const L = require('./oai-lib');

forEachApp(async (app) => {
    if (app.name !== 'ojs') return;
    const {NativeXmlPage} = require('../../../pages/ImportExportPages.js');
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const t = tag('rr');
    const mgr = `${t}mgr`;
    const f = {tag: t, steps: {}};
    const log = serverLog(app);
    const issue = {volume: 1, number: 1, year: 2026};
    const ctx = await app.api.createContext({
        tag: t,
        sections: [
            {abbrev: 'ART', title: 'Articles'},
            {abbrev: 'ZRO', title: 'Zero Notes'},
            {abbrev: 'PLS', title: 'Plus Notes'},
            {abbrev: 'NUM', title: 'Numbered Notes'},
        ],
        issues: [{...issue, published: true}],
        users: [{username: mgr, roles: ['manager']}],
    });
    f.contextId = ctx.contextId;
    const T = {ART: `Control ${t}`, ZRO: `Zero ${t}`, PLS: `Plus ${t}`, NUM: `Numbered ${t}`};
    f.subs = {};
    for (const [abbr, title] of Object.entries(T)) {
        const r = await app.api.createSubmission({tag: `${t}${abbr.toLowerCase()}`, context: t, submitter: mgr, title, section: abbr, published: true, issue});
        f.subs[abbr] = r.submissionId || r.id || r;
    }
    const subCount = () => sql(app, `select count(*) from submissions where context_id=${ctx.contextId}`);
    const secIds = Object.fromEntries(sql(app, `select ss.setting_value, s.section_id from sections s join section_settings ss on ss.section_id=s.section_id and ss.setting_name='abbrev' where s.journal_id=${ctx.contextId}`).split('\n').map((l) => l.split('|')));
    f.sectionIds = secIds;
    const {page, close} = await launch(app);
    page.setDefaultTimeout(30_000);
    const bad = L.watch(page);
    const step = async (name, fn) => {
        try { const r = await fn(); f.steps[name] = r; console.log(`[step] ${name} ${L.flat(JSON.stringify(r), 300)}`); return r; } catch (e) { f.steps[name] = {error: L.flat(e.message, 400)}; console.log(`[step] ${name} ERROR ${L.flat(e.message, 300)}`); return null; }
    };
    const setAbbrev = async (title, abbrev) => {
        const tab = new SectionsTab(page, t, {locale: 'en'});
        await tab.goto();
        const win = await tab.openEdit(title);
        const before = await win.box('abbrev[en]').inputValue();
        await win.type('abbrev[en]', abbrev);
        const r = await win.saveAndClose();
        return {title, before, typed: abbrev, status: r.status()};
    };
    const native = () => new NativeXmlPage(page, t, {exportTab: 'Export Articles', exportButton: 'Export Articles', importResults: 'Import Results'});
    const exportOne = async (title, name) => {
        const n = native();
        await n.goto();
        await n.openExportTab();
        await n.list.box(title).check();
        const panel = await n.list.pressExport(n);
        const shown = L.flat(await panel.innerText(), 600);
        const d = await n.download(panel).catch((e) => ({error: e.message}));
        if (d.text) fs.writeFileSync(outFile(`${name}.xml`), d.text);
        return {shown, file: d.name, sectionRef: d.text ? (d.text.match(/section_ref="([^"]*)"/) || [])[1] : null, error: d.error};
    };
    const importFile = async (file) => {
        const n = native();
        await n.goto();
        await n.openTab('Import');
        await n.upload(file);
        const panel = await n.pressImport();
        return {panel: L.flat(await panel.innerText(), 1200)};
    };
    try {
        await signIn(page, mgr, {contextPath: t});
        // section abbreviations typed on screen
        await step('abbrev ZRO->0', () => setAbbrev('Zero Notes', '0'));
        await step('abbrev PLS->+', () => setAbbrev('Plus Notes', '+'));
        await step(`abbrev NUM->${secIds.PLS}`, () => setAbbrev('Numbered Notes', String(secIds.PLS)));
        f.abbrevRows = sql(app, `select s.section_id, ss.locale, ss.setting_value from sections s join section_settings ss on ss.section_id=s.section_id and ss.setting_name='abbrev' where s.journal_id=${ctx.contextId} order by 1`);
        // S3
        await step('S3 ListSets', () => L.ask(page, app, log, 's3-listsets', t, 'verb=ListSets'));
        await step(`S3 ListIdentifiers set=${t}:${secIds.PLS}`, () => L.ask(page, app, log, 's3-set-plus-id', t, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${t}:${secIds.PLS}`));
        await step(`S3 ListIdentifiers set=${t}:${secIds.ZRO}`, () => L.ask(page, app, log, 's3-set-zero-id', t, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${t}:${secIds.ZRO}`));
        // the merged fallback name is section-{id} (ojs 2fa13d285b; added 2026-12-16, U19 S13144): the two asks above
        // now read the numeric abbreviation's set and nothing
        await step(`S3 ListIdentifiers set=${t}:section-${secIds.ZRO}`, () => L.ask(page, app, log, 's3-set-zero-section-id', t, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${t}:section-${secIds.ZRO}`));
        await step(`S3 ListIdentifiers set=${t}:section-${secIds.PLS}`, () => L.ask(page, app, log, 's3-set-plus-section-id', t, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${t}:section-${secIds.PLS}`));
        await step('S3 ListIdentifiers all', () => L.ask(page, app, log, 's3-all', t, 'verb=ListIdentifiers&metadataPrefix=oai_dc'));
        // S1: control export, control import, two-article file
        const ctl = await step('S1 export control', () => exportOne(T.ART, 'control'));
        f.countStart = subCount();
        await step('S1 import control file', () => importFile(outFile('control.xml')));
        f.countAfterControl = subCount();
        if (ctl && fs.existsSync(outFile('control.xml'))) {
            const x = fs.readFileSync(outFile('control.xml'), 'utf8');
            const m = x.match(/<article[\s>][\s\S]*<\/article>/);
            const second = m[0].split(T.ART).join(`Unknown section ${t}`).replace(/section_ref="ART"/, 'section_ref="ZZZ"');
            // one <articles> root holding both (two <article> roots side by side are not XML; fixed 2026-12-16, U63 S13144)
            const ns = (m[0].match(/^<article\s[^>]*>/)[0].match(/\sxmlns(:\w+)?="[^"]*"|\sxsi:schemaLocation="[^"]*"/g) || []).join('');
            const strip = (a) => a.replace(/\sxmlns(:\w+)?="[^"]*"|\sxsi:schemaLocation="[^"]*"/g, '');
            fs.writeFileSync(outFile('two.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<articles${ns}>\n${strip(m[0])}\n${strip(second)}\n</articles>\n`);
        }
        await step('S1 import two-article file (screen)', () => importFile(outFile('two.xml')));
        f.countAfterTwo = subCount();
        await step('S1 import two-article file (CLI)', async () => {
            let out;
            try {
                out = execFileSync('php', ['tools/importExport.php', 'NativeImportExportPlugin', 'import', path.resolve(outFile('two.xml')), t, mgr], {cwd: path.resolve(app.root), env: {...process.env, PKP_CONFIG_FILE: path.resolve(app.root, 'config.test.inc.php')}, encoding: 'utf8', timeout: 120_000});
            } catch (e) { out = `${e.stdout || ''}\n${e.stderr || ''}\nexit ${e.status}`; }
            return {out: L.flat(out.replace(/\x1b\[[0-9;]*m/g, ''), 1200)};
        });
        f.countAfterCli = subCount();
        // S2
        await step('S2 export zero', () => exportOne(T.ZRO, 'zero'));
        await step('S2 import zero file', () => importFile(outFile('zero.xml')));
        f.countAfterZero = subCount();
        // S4
        await step('S4 unpublish zero', () => L.unpublish(page, app, t, f.subs.ZRO));
        await step('S4 ListIdentifiers', () => L.ask(page, app, log, 's4-listidentifiers', t, 'verb=ListIdentifiers&metadataPrefix=oai_dc'));
        await step('S4 ListSets', () => L.ask(page, app, log, 's4-listsets', t, 'verb=ListSets'));
        f.tombstones = sql(app, `select set_spec, set_name, oai_identifier from data_object_tombstones dot join data_object_tombstone_oai_set_objects o on o.tombstone_id=dot.tombstone_id and o.assoc_type=256 where o.assoc_id=${ctx.contextId}`);
    } catch (e) {
        f.error = L.flat(e.message, 400);
        console.log(`[walk] ERROR ${f.error}`);
    } finally {
        f.responses = bad;
        record('rr', f);
        await close();
    }
});
