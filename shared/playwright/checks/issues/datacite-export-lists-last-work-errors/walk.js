// Issue report docs/issues/pkp-lib-14039-datacite-export-lists-last-work-errors.md (from pkp/pkp-lib#14039): the
// report's Steps to reproduce, walked through the screens on PKP's default test dataset (a dataset fleet,
// harness.md "Dataset fleets"), OJS, context `publicknowledge`, as the dataset's own `dbarnes`. No deposit is made;
// the script empties the test install's dead `[proxy]` keys, so the server reaches schema.datacite.org.
//
//   1. sign in as dbarnes
//   2-4. "DataCite Manager Plugin" ticked; DOIs › "Setup": prefix 10.1234; "Registration": DataCite, made-up login
//   5. submission 17: "Unpublish"; "Permissions & Disclosure" › "License URL" an address with square brackets in its
//      query, which the form takes and DataCite's schema does not; "Publish"
//   6. submission 1 (it opens on its unpublished version 1.1): another such address; "Publish"
//   7. DOIs: tick 1 and 17, "Assign DOIs"
//   8. tick both, "Export DOIs": the "Error" window's lines
//   control: 1 alone, then 17 alone
//
// Argument `neighbour` (runs alone, for the fix trial): steps 1-5; 1 and 17 given DOIs; the valid 1 alone must
// download its file, and 1 with the invalid 17 must list 17's error alone.
//
// Reset:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset --apps ojs
// Run:    PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs <this file> [neighbour]
const {forEachApp, launch, signIn, screen, shot, record} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv.includes('neighbour');
const LICENSE = {17: 'https://example.org/license?tx_news[news]=17', 1: 'https://example.org/license?tx_news[news]=1'};

forEachApp(async (app) => {
    if (app.name !== 'ojs') {
        console.log(`[14039b] ${app.name}: no DataCite plugin; skipped`);
        return;
    }
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    const mode = NEIGHBOUR ? 'neighbour' : 'steps';
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const nm = (s) => `export-${mode}-${s}${run}`;
    const facts = {app: app.name, line: app.line || 'main', mode, run: process.env.PROBE_RUN || null, steps: {}};
    L.clearDeadProxy(app);
    const {page, close} = await launch(app);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    const step = async (k, fn) => {
        try {
            facts.steps[k] = await fn();
            console.log(`[14039b] ${app.name} ${k}: ${L.flat(JSON.stringify(facts.steps[k]), 2500)}`);
        } catch (e) {
            facts.steps[`ERROR ${k}`] = L.flat(String(e && e.stack ? e.stack : e), 1200);
            console.log(`[14039b] ${app.name} ERROR ${k}: ${L.flat(String(e), 500)}`);
            await shot(page, nm(`err-${k.replace(/\W+/g, '-')}`)).catch(() => {});
        }
    };
    const publish = async (id) => {
        const opened = await L.openPage(L.workflowFrame(page, app), page, id, 'Title & Abstract');
        return {opened, ...(await L.publishShownVersion(page))};
    };
    const exportWorks = (k, ids, label) =>
        step(k, async () => {
            const r = await L.exportDois(page, app, ids);
            record(nm(label), await screen(page));
            await shot(page, nm(label)).catch(() => {});
            return r;
        });
    try {
        await step('1 sign in', () => signIn(page, 'dbarnes', {contextPath: app.contextPath}));
        await step('2-4 DataCite', () => L.setupDatacite(page, app));
        await step('5 unpublish 17', async () => {
            await L.workflowFrame(page, app).gotoEditorial(17);
            await L.sleep(1000);
            return L.unpostShown(page);
        });
        await step('5 license 17', () => L.setLicenseUrl(page, app, 17, LICENSE[17]));
        await step('5 publish 17', () => publish(17));
        if (!NEIGHBOUR) {
            await step('6 license 1', () => L.setLicenseUrl(page, app, 1, LICENSE[1]));
            await step('6 publish 1', () => publish(1));
        }
        await step('7 assign', () => L.assignDois(page, app, [1, 17]));
        if (NEIGHBOUR) {
            await exportWorks('8 export the valid work', [1], 'valid');
            await exportWorks('9 export the valid and the invalid work', [1, 17], 'mixed');
        } else {
            await exportWorks('8 export both', [1, 17], 'both');
            await exportWorks('control: 1 alone', [1], 'one');
            await exportWorks('control: 17 alone', [17], 'seventeen');
        }
    } finally {
        record(nm('facts'), facts);
        await close();
    }
});
