// Kept check of the regression read of pkp/crossref-ojs#111 and pkp/crossref-ops#84 (pkp/pkp-lib#13021) on `main`, OJS
// and OPS: what "Export DOIs" does on the DOIs page for a published work with a DOI, with the context's agency as
// agency.php left it (Crossref, then DataCite). The `main` variant of checks/sync/ore/pkp-lib-13021/export.js, with the
// work per app and the screen's notices. Before the change Crossref's export checked the file against
// crossref5.4.0.xsd, which the test installs cannot fetch (dead proxy): 400 and the "Error" window. DataCite keeps its
// check. As the dataset's dbarnes on publicknowledge: the work ticked, "Export DOIs" confirmed; recorded: the action's
// status and body, the download's name (the file kept beside the facts), root element and role elements, the "Error" window's text, the notices.
// Run after drive.php and agency.php on a dataset fleet (PROBE_RUN names the agency):
//   PROBE_FEATURE=rr1214a-ds PROBE_AGENT=rr1214a PROBE_RUN=crossref node bin/probe.js ojs \
//     shared/playwright/checks/sync/crossref-ojs-111/export.js
// ACTION='Deposit DOIs' presses "Deposit DOIs" instead, runs the queued job and reads the DOI's status and messages.
// Facts: .reports/rr1214a-ds/rr1214a/export-<run>-<app>.json. No assertions: the session judges.
const fs = require('fs');
const {forEachApp, launch, signIn, record, screen, serverLog, outFile, drainJobs, sql} = require('../../../probe');

const WORK = {ojs: 17, ops: 19};
const ACTION = process.env.ACTION || 'Export DOIs'; // or 'Deposit DOIs'
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const run = process.env.PROBE_RUN || 'r';
    const work = Number(process.env.WORK || WORK[app.name]);
    const facts = {app: app.name, line: app.line, run, work};
    const log = serverLog(app, {match: /error|exception|fatal|warning|schema/i});
    const {page, close} = await launch(app);
    try {
        await signIn(page, 'dbarnes', {contextPath: app.contextPath});
        const dois = new DoisPage(page, app.contextPath);
        await dois.goto();
        await dois.row(work).waitFor({timeout: 30000});
        facts.row = flat(await dois.row(work).innerText(), 300);
        await screen(page); // take the notices so far
        const mark = log.mark();
        await dois.tick([work]);
        const dialog = await dois.chooseBulkAction(ACTION);
        facts.question = flat(await dialog.innerText(), 300);
        const download = page.waitForEvent('download', {timeout: 30000}).catch(() => null);
        const acted = page.waitForResponse(
            (r) => /\/api\/v1\/dois\//.test(r.url()) && r.request().method() !== 'GET', {timeout: 60000});
        await dialog.getByRole('button', {name: ACTION, exact: true}).click();
        const response = await acted;
        facts.request = response.url().replace(/^https?:\/\/[^/]+/, '');
        facts.status = response.status();
        facts.body = flat(await response.text().catch(() => ''), 400);
        const d = await download;
        if (d) {
            const file = await d.path();
            const xml = fs.readFileSync(file, 'utf8');
            const kept = outFile(`export-${run}.xml`);
            fs.writeFileSync(kept, xml);
            facts.download = {name: d.suggestedFilename(), kept, bytes: xml.length,
                root: flat((xml.match(/<(doi_batch|resource)\b[^>]*>/) || [])[0], 400),
                roles: (xml.match(/<role\b[^>]*\/>/g) || []).slice(0, 6)};
        } else {
            facts.download = null;
        }
        await page.waitForTimeout(1500);
        const err = dois.errorDialog();
        facts.errorWindow = (await err.count()) && (await err.isVisible()) ? flat(await err.innerText(), 800) : null;
        const s = await screen(page);
        facts.notices = s.notices;
        facts.dialog = s.text && s.text.dialog ? flat(s.text.dialog, 800) : null;
        if (ACTION === 'Deposit DOIs') {
            // The deposit is a queued job: run it, then read the DOI's status and the agency's message
            facts.jobs = flat(JSON.stringify(await drainJobs(app)), 600);
            facts.doi = sql(app, `SELECT d.status, ds.setting_name, left(ds.setting_value, 400) FROM dois d
                JOIN publications p ON p.doi_id = d.doi_id JOIN submissions s ON s.current_publication_id = p.publication_id
                LEFT JOIN doi_settings ds ON ds.doi_id = d.doi_id WHERE s.submission_id = ${work}`).split('\n');
            await dois.goto();
            facts.rowAfter = flat(await dois.row(work).innerText(), 300);
        }
        facts.serverLog = log.since(mark).slice(0, 8).map((l) => flat(l, 300));
    } catch (e) {
        facts.exception = flat(e.message, 600);
    }
    record(`export-${run}`, facts);
    await close();
});
