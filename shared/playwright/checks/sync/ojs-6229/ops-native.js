// PR review of pkp/pkp-lib#13144 (pkp/ops#1576), rr13144b S1 (an unknown section_ref refuses the whole file) and S2 ("0" section round trip), OPS.
// Run: PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ops shared/playwright/checks/sync/ojs-6229/ops-native.js
const fs = require('fs');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, record, tag, serverLog, sql, outFile, idle, screen, shot} = require('../../../probe');
const L = require('./oai-lib');
const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';
const tabs = (page) => page.locator('#importExportTabs > ul [role="tab"]').evaluateAll((ts) => ts.map((t) => t.innerText.trim())).catch(() => []);
const panelText = async (page) => L.flat(await page.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 1500);

async function importFile(app, page, ctx, file, name) {
    await page.goto(app.url(`/index.php/${ctx}/en${NATIVE}`));
    await page.locator('#importExportTabs').waitFor({timeout: 20_000});
    await idle(page).catch(() => {});
    await page.getByRole('tab', {name: 'Import', exact: true}).first().click();
    await idle(page).catch(() => {});
    const up = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000});
    await page.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
    const u = await up;
    await idle(page).catch(() => {});
    await L.sleep(500);
    const before = (await tabs(page)).length;
    const imported = page.waitForResponse((r) => /NativeImportExportPlugin\/import/.test(r.url()), {timeout: 60_000}).catch(() => null);
    await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
    const ir = await imported;
    for (let i = 0; i < 40; i++) {
        await L.sleep(500);
        if ((await tabs(page)).length > before && /completed|failed|error|warning/i.test((await panelText(page)) || '')) break;
    }
    await idle(page).catch(() => {});
    record(`import-${name}`, await screen(page));
    await shot(page, `import-${name}`).catch(() => {});
    return {upload: u.status(), importStatus: ir ? ir.status() : null, panel: await panelText(page)};
}

forEachApp(async (app) => {
    const f = {steps: []};
    const log = serverLog(app);
    const from = log.mark();
    const C = tag('rrnx');
    const mgr = `${C}mgr`;
    const count = () => sql(app, `select s.submission_id, coalesce(s.current_publication_id::text,'NULL'), coalesce((select string_agg(p.section_id::text, ',') from publications p where p.submission_id=s.submission_id),'-') from submissions s join servers j on j.server_id=s.context_id where j.path='${C}' order by 1`).split('\n').filter(Boolean);
    const cli = (args) => {
        try {
            return {code: 0, out: execFileSync('php', ['tools/importExport.php', 'NativeImportExportPlugin', ...args], {cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: app.configFile}, encoding: 'utf8', timeout: 120_000}).slice(-1500)};
        } catch (e) {
            return {code: e.status, out: String(e.stdout || '').slice(-1500), err: String(e.stderr || '').slice(-1500)};
        }
    };
    try {
        await app.api.createContext({tag: C, users: [{username: mgr, roles: ['manager']}],
            sections: [{abbrev: 'PRE', title: {en: 'Preprints'}}, {abbrev: '0', title: {en: 'Zero Notes'}}]});
        const q1 = await app.api.createSubmission({tag: `${C}a`, context: C, submitter: mgr, title: `rr ${C} A in PRE`, published: true, section: 'PRE'});
        const q2 = await app.api.createSubmission({tag: `${C}b`, context: C, submitter: mgr, title: `rr ${C} B in Zero`, published: true, section: '0'});
        f.ids = {a: q1.submissionId, b: q2.submissionId};
        f.sections = sql(app, `select section_id, setting_value from section_settings where setting_name='abbrev' and section_id in (select section_id from sections s join servers j on j.server_id=s.server_id where j.path='${C}')`);
        f.before = count();
        const full = outFile('full.xml'), ctrl = outFile('control.xml'), unk = outFile('unknown.xml');
        f.steps.push({name: 'CLI export A+B', ...cli(['export', full, C, 'preprints', String(q1.submissionId), String(q2.submissionId)])});
        f.steps.push({name: 'CLI export A', ...cli(['export', ctrl, C, 'preprints', String(q1.submissionId)])});
        const xml = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
        f.sectionRefs = [...xml.matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1]);
        let n = 0;
        fs.writeFileSync(unk, xml.replace(/section_ref="([^"]*)"/g, (m, v) => (n++ === 1 ? 'section_ref="NOPE"' : m)));
        f.unknownRefs = [...fs.readFileSync(unk, 'utf8').matchAll(/section_ref="([^"]*)"/g)].map((m) => m[1]);
        const {page, close} = await launch(app);
        page.setDefaultTimeout(30_000);
        try {
            await signIn(page, mgr);
            f.steps.push({name: 'UI import A+B ("0" round trip, S2)', ...(await importFile(app, page, C, full, 'full'))});
            f.afterFull = count();
            f.steps.push({name: 'UI import A + B(NOPE) (S1)', ...(await importFile(app, page, C, unk, 'unknown'))});
            f.afterUnknown = count();
            f.steps.push({name: 'UI import A only (control)', ...(await importFile(app, page, C, ctrl, 'control'))});
            f.afterControl = count();
        } finally {
            await close();
        }
    } catch (e) {
        f.error = String(e.stack || e).slice(0, 800);
    }
    f.log = log.since(from, {only: `/${C}/`}).filter((l) => !/latest version info/.test(l)).slice(0, 20);
    record('native', f);
    console.log(JSON.stringify(f, null, 1).slice(0, 9000));
});
