// Kept check of the PR review of pkp/pkp-lib#13021 on `ore` (pkp-lib#14023, ojs#6243): what "Export DOIs" does for a
// published work with Crossref chosen (U45 Rule 29), now that the plugin skips the local check against the schema
// (crossref 5.5.0 is XSD 1.1, which libxml cannot read). Before: the check fetched crossref5.4.0.xsd through the test
// installs' dead proxy and every export answered 400 "An XML validation error occurred and the XML could not be
// exported." with nothing downloaded. As the dataset's dbarnes on `publicknowledge`: DOIs page, work 17 ticked,
// "Export DOIs" confirmed; recorded: the action's status and body, the "Error" window's text if any, the download's
// name and the file's root element.
// Run after drive.php (work 17 has a DOI, Crossref chosen with a depositor) on the same fleet:
//   PKP_E2E_LINE=ore PROBE_FEATURE=pr13021-ore-ds PROBE_AGENT=x PROBE_RUN=<label> node bin/probe.js ojs \
//     shared/playwright/checks/sync/ore/pkp-lib-13021/export.js
// Facts: .reports/pr13021-ore-ds/x/ore-export-<label>-ojs.json. No assertions: the session judges.
const fs = require('fs');
const {forEachApp, launch, signIn, record, serverLog} = require('../../../../probe');

const WORK = 17;
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const {DoisPage} = require('../../../../pages/DoisPages.js');
    const run = process.env.PROBE_RUN || 'r';
    const facts = {app: app.name, line: app.line, run};
    const log = serverLog(app, {match: /error|exception|fatal|warning|schema/i});
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'dbarnes');
        const dois = new DoisPage(page, app.contextPath);
        await dois.goto();
        await dois.row(WORK).waitFor({timeout: 30000});
        facts.row = flat(await dois.row(WORK).innerText(), 300);
        const mark = log.mark();
        await dois.tick([WORK]);
        const dialog = await dois.chooseBulkAction('Export DOIs');
        facts.question = flat(await dialog.innerText(), 300);
        const download = page.waitForEvent('download', {timeout: 30000}).catch(() => null);
        const acted = page.waitForResponse(
            (r) => /\/api\/v1\/dois\//.test(r.url()) && r.request().method() !== 'GET', {timeout: 60000});
        await dialog.getByRole('button', {name: 'Export DOIs', exact: true}).click();
        const response = await acted;
        facts.status = response.status();
        facts.body = flat(await response.text().catch(() => ''), 400);
        const d = await download;
        if (d) {
            const file = await d.path();
            const xml = fs.readFileSync(file, 'utf8');
            facts.download = {name: d.suggestedFilename(), bytes: xml.length, root: flat((xml.match(/<doi_batch\b[^>]*>/) || [])[0], 400),
                roles: (xml.match(/<role\b[^>]*\/>/g) || []).slice(0, 6)};
        } else {
            facts.download = null;
        }
        await page.waitForTimeout(1000);
        const err = dois.errorDialog();
        facts.errorWindow = (await err.count()) ? flat(await err.innerText(), 600) : null;
        facts.notice = flat(await page.locator('[role="status"], .pkpNotify, .app__notifications').allInnerTexts().then((a) => a.join(' | ')).catch(() => ''), 300);
        facts.serverLog = log.since(mark).slice(0, 8).map((l) => flat(l, 300));
    } catch (e) {
        facts.exception = flat(e.message, 600);
    }
    record(`ore-export-${run}`, facts);
    await close();
});
