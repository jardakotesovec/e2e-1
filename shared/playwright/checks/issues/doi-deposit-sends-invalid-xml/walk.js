// Issue report docs/issues/pkp-lib-14039-doi-deposit-sends-invalid-xml.md (from pkp/pkp-lib#14039): the report's
// Steps to reproduce, walked through the screens on PKP's default test dataset (a dataset fleet, harness.md
// "Dataset fleets"), context `publicknowledge`, as the dataset's own `dbarnes`. Nothing reaches an agency: the
// fleet's `[proxy]` is pointed at a local stand-in (lib.js startAgency) that serves the published schemas, keeps
// every file a deposit sends and answers as the agency does.
//
//   AGENCY=datacite (default; OJS)                 AGENCY=crossref (3.5 only, OJS and OPS; main holds the deposit back)
//   1. sign in as dbarnes
//   2-4. the agency's plugin ticked; DOIs › "Setup": prefix 10.1234; "Registration": the agency, made-up
//        credentials, its test system ticked
//   5. submission 17: "Unpublish" ("Unpost")
//   6. DataCite: "Permissions & Disclosure" › "License URL" an address with square brackets in its query, which the
//      form takes and DataCite's schema does not. Crossref: Vajiheh Karbasizaed's "Family Name" 68 characters
//      (the schema takes 60). "Publish" ("Post")
//   7. DOIs: tick 17, "Assign DOIs"
//   8. tick 17, "Deposit DOIs"; the page reloaded until the deposit has run
//   9. the row expanded, "View Error"; what the agency received
//  10. steps 8-9 again, the stand-in now answering as for a known account
//
// Argument `neighbour` (runs alone, for the fix trial; the agency's test system off, a known account): steps 2-7
// with 1 [OPS 2] given a DOI too; 17 (invalid) and 1 [2] (valid) deposited together: the valid one must register;
// then 17 deposited with the schema's address answering 503: it must still be sent.
//
// Prepare:  node shared/playwright/checks/issues/doi-deposit-sends-invalid-xml/lib.js prepare   (prints <ini dir>)
// Reset:    npm run fleet-prep -- --feature <feature> --dataset <n> --reset --apps ojs
//           then its server again, trusting the stand-in: npm run probe-servers -- --stop --dataset <n> --app ojs;
//           PHP_INI_SCAN_DIR=:<ini dir> npm run probe-servers -- --start --dataset <n> --app ojs
// Run:      PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs <this file> [neighbour]
// On 3.5:   PKP_E2E_LINE=stable-3_5_0 in front of each, PROBE_RUN=r35, --apps ojs,ops for AGENCY=crossref
const {forEachApp, launch, signIn, screen, shot, record, outFile} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv.includes('neighbour');
const AGENCY = process.env.AGENCY || 'datacite';
const APPS = {datacite: ['ojs'], crossref: ['ojs', 'ops']}[AGENCY];
const WORK = 17;
const VALID = {ojs: 1, ops: 2};
const LICENSE = 'https://example.org/license?tx_news[news]=12';
const LONG = 'Karbasizaed for the Isfahan Nosocomial Infection Study Group lr1222a'; // 68 characters

forEachApp(async (app) => {
    if (!APPS.includes(app.name)) {
        console.log(`[14039] ${app.name}: no ${AGENCY} plugin; skipped`);
        return;
    }
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    const mode = NEIGHBOUR ? 'neighbour' : 'steps';
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const nm = (s) => `deposit-${AGENCY}-${mode}-${s}${run}`;
    const facts = {app: app.name, line: app.line || 'main', agency: AGENCY, mode, run: process.env.PROBE_RUN || null, steps: {}};
    L.useStandIn(app);
    const agency = await L.startAgency(outFile(`${nm('stand-in')}.log`));
    const {page, close} = await launch(app);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    const step = async (k, fn) => {
        try {
            facts.steps[k] = await fn();
            console.log(`[14039] ${app.name} ${k}: ${L.flat(JSON.stringify(facts.steps[k]), 2500)}`);
        } catch (e) {
            facts.steps[`ERROR ${k}`] = L.flat(String(e && e.stack ? e.stack : e), 1200);
            console.log(`[14039] ${app.name} ERROR ${k}: ${L.flat(String(e), 500)}`);
            await shot(page, nm(`err-${k.replace(/\W+/g, '-')}`)).catch(() => {});
        }
    };
    const deposit = (k, ids, label) =>
        step(k, async () => {
            agency.take();
            const r = await L.depositDois(page, app, ids);
            r.received = agency.take();
            record(nm(label), await screen(page));
            await shot(page, nm(label)).catch(() => {});
            return r;
        });
    try {
        await step('1 sign in', () => signIn(page, 'dbarnes', {contextPath: app.contextPath}));
        await step('2-4 agency', () => L.setupAgency(page, app, AGENCY, {test: !NEIGHBOUR}));
        await step('5 unpublish', async () => {
            await L.workflowFrame(page, app).gotoEditorial(WORK);
            await L.sleep(1000);
            return L.unpostShown(page);
        });
        await step('6 the value the schema refuses', () =>
            AGENCY === 'datacite' ? L.setLicenseUrl(page, app, WORK, LICENSE) : L.renameContributor(page, app, WORK, 'Vajiheh Karbasizaed', LONG));
        await step('6 publish', async () => {
            const opened = await L.openPage(L.workflowFrame(page, app), page, WORK, 'Title & Abstract');
            return {opened, ...(await L.publishShownVersion(page))};
        });
        await step('7 assign', () => L.assignDois(page, app, NEIGHBOUR ? [VALID[app.name], WORK] : [WORK]));
        if (NEIGHBOUR) {
            agency.state.account = true;
            await deposit('8 deposit invalid and valid together', [WORK, VALID[app.name]], 'both');
            agency.stub.setSchemas(false);
            agency.stub.setBlocked(['www.crossref.org']);
            await deposit('9 deposit invalid, schema unreachable', [WORK], 'schema-off');
        } else {
            await deposit('8-9 deposit, made-up credentials', [WORK], 'made-up');
            agency.state.account = true;
            await deposit('10 deposit, a known account', [WORK], 'account');
        }
    } finally {
        record(nm('facts'), facts);
        await close();
        await agency.stub.close();
    }
});
