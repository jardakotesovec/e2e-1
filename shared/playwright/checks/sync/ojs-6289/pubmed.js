// Kept check for pkp/ojs#6289 (main) and #6288 (stable-3_5_0), for pkp/pkp-lib#4325: the PubMed export's
// CopyrightInformation, CoiStatement and grant Objects. Seeds a scratch journal with an online ISSN (PubMed's
// format requires one) and one published article, then `pubmed-driver.php` plants each case's copyright,
// competing interests and funders on it and runs the tool's own export filter with its bundled-DTD check. On
// main the funders are pkp-lib's; on stable-3_5_0 they are the funding plugin's tables, which #6288's first head
// (`02a14df1e9`) read only while a generic plugin named FundingPlugin was registered (cases "absent", "off") and its
// second (`f65b54af48`) reads whenever they exist (case "noTables" drops them, last). Then, on main, the real
// command-line tool exports the same article (U63 Rule 32a). Run:
//   PROBE_FEATURE=sync PROBE_AGENT=pr4325 node bin/probe.js ojs shared/playwright/checks/sync/ojs-6289/pubmed.js
//   PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=sync PROBE_AGENT=pr4325-35 node bin/probe.js ojs <same>
// Records `pubmed-<case>.json` (the article's XML and the check's errors) and `pubmed-summary.json`.
const {execFileSync} = require('child_process');
const path = require('path');
const fs = require('fs');
const {forEachApp, record, tag, outDir} = require('../../../probe');

const FULL = {
    copyrightHolder: 'Ada Lovelace & Co <Press>',
    copyrightYear: 2025,
    authors: [
        {givenName: 'Ada', familyName: 'Lovelace', competingInterests: '<p>Fees from Acme &amp; Sons.</p><p>Board member of the <em>Society</em>.</p>'},
        {givenName: 'Ben', familyName: 'Okafor', competingInterests: 'None.'},
        {givenName: 'Chen', familyName: 'Wu', competingInterests: null},
    ],
    funders: [
        {name: {en: 'National Institutes of Health'}, grants: ['R01 GM123456', 'R01 GM654321']},
        {name: {en: 'Wellcome Trust'}, grants: []},
    ],
};
const CASES = {
    full: {...FULL, fundingPlugin: 'stub'},
    // main: a funder whose name exists only in another language than the article's
    otherLocaleName: {...FULL, fundingPlugin: 'stub', funders: [{name: {fr_CA: 'Fonds de recherche du Québec'}, grants: ['FRQ-1']}]},
    none: {copyrightHolder: null, copyrightYear: 2025, authors: FULL.authors.map((a) => ({...a, competingInterests: null})), funders: [], fundingPlugin: 'stub'},
    // stable-3_5_0: the funders' rows are there but no generic plugin named FundingPlugin is registered
    absent: {...FULL, fundingPlugin: 'absent'},
    // stable-3_5_0: the plugin installed but off for the journal, as the command line registers it (item 1)
    off: {...FULL, fundingPlugin: 'stub-off'},
    // stable-3_5_0: the plugin never installed, so none of its tables (ojs#6288's second head reads them when they exist)
    noTables: {...FULL, fundingPlugin: 'no-tables'},
};

const pick = (xml, re) => [...xml.matchAll(re)].map((m) => m[0]);

forEachApp(async (app) => {
    const t = tag('pm4325');
    await app.api.createContext({tag: t, onlineIssn: '1234-5679', issues: [{volume: 1, number: 1, year: 2025, published: true}], users: [{username: `${t}au`, roles: ['author'], givenName: 'Ada', familyName: 'Lovelace'}]});
    const sub = await app.api.createSubmission({tag: `${t}p1`, context: t, submitter: `${t}au`, title: 'Axolotl limb memory', submitted: true, decisions: ['skipExternalReview', 'sendToProduction'], published: true, issue: {volume: 1, number: 1, year: 2025}});
    const submissionId = sub.submissionId;
    const root = path.resolve(app.root);
    const env = {...process.env, PKP_CONFIG_FILE: path.join(root, 'config.test.inc.php')};
    const summary = {journal: t, submissionId};
    for (const [name, c] of Object.entries(CASES)) {
        const caseFile = path.join(outDir(), `case-${name}.json`);
        fs.writeFileSync(caseFile, JSON.stringify({submissionId, ...c}));
        let out;
        try {
            out = JSON.parse(execFileSync('php', [path.resolve(__dirname, 'pubmed-driver.php'), caseFile], {cwd: root, env, encoding: 'utf8', maxBuffer: 16 << 20}));
        } catch (e) {
            out = {xml: '', errors: [`driver failed: ${(e.stdout || '').slice(-1500)} ${(e.stderr || '').slice(-1500)} ${e.message.slice(0, 300)}`]};
        }
        record(`pubmed-${name}`, out);
        summary[name] = {
            errors: out.errors,
            copyright: pick(out.xml, /<CopyrightInformation>[\s\S]*?<\/CopyrightInformation>/g),
            coi: pick(out.xml, /<CoiStatement>[\s\S]*?<\/CoiStatement>/g),
            objects: pick(out.xml, /<Object Type="[^"]*">[\s\S]*?<\/Object>/g).map((s) => s.replace(/\s+/g, ' ')),
            order: pick(out.xml, /<(Abstract|OtherAbstract|CopyrightInformation|CoiStatement|ObjectList|ReferenceList)[ >]/g).map((s) => s.slice(1, -1)),
        };
    }
    // The real command-line tool on the data the last main case left (U63 Rule 32a); 3.5 has no stand-in there.
    if (!process.env.PKP_E2E_LINE) {
        execFileSync('php', [path.resolve(__dirname, 'pubmed-driver.php'), path.join(outDir(), 'case-full.json')], {cwd: root, env, encoding: 'utf8'});
        const file = path.join(outDir(), 'cli-export.xml');
        let cli;
        try {
            cli = execFileSync('php', ['tools/importExport.php', 'PubMedExportPlugin', file, t, 'articles', String(submissionId)], {cwd: root, env, encoding: 'utf8'});
        } catch (e) {
            cli = `ERR ${(e.stdout || '').slice(-1500)} ${(e.stderr || '').slice(-800)}`;
        }
        const xml = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
        summary.cli = {output: cli.slice(0, 1500), wrote: !!xml, coi: pick(xml, /<CoiStatement>[\s\S]*?<\/CoiStatement>/g), grants: pick(xml, /<Object Type="grant">/g).length};
    }
    record('pubmed-summary', summary);
    console.log(JSON.stringify(summary, null, 1));
});
