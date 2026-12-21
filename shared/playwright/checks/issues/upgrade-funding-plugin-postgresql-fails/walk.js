// Written for issue report U43 A19 (pkp-e2e#1187, closed 2026-12-21: fixed by pkp/pkp-lib#13917,
// d08bbe78ae): upgrading a PostgreSQL install whose Funding plugin holds a funder to 3.6 (`main`)
// stopped at the step that moves the plugin's funders; it now completes. Kept for U43 A21's
// evidence (IR_MODE=noid below). The Steps, per app:
//   precondition: the stable-3_5_0 default dataset install (the 3.5 dataset fleet), the Funding
//     plugin installed and enabled for publicknowledge, one funder ("National Science Foundation",
//     Fundref 100000001, grant u43ir1208f-1) on OJS submission 5 / OMP 4 / OPS 1. The test install
//     cannot reach the Plugin Gallery or Crossref, so this is written as the plugin writes it
//     (lib.js plantFundingPlugin names the plugin's classes), in a scratch copy of the 3.5 database;
//   1. the code replaced with the line's checkout (main), the 3.5 install's config.inc.php kept
//      (a config of the walk's own: the 3.5 one pointed at the scratch copy);
//   2. php tools/upgrade.php upgrade;
//   3. the site opened and dbarnes signed in on a server of the walk's own; the submission's
//      Publication › "Funding".
//   When step 2 fails, it is run a second time (what an admin tries next) and recorded.
// IR_MODE=nb is the neighbour check, which runs alone: the same upgrade of the same dataset with no
// Funding plugin, which must complete with no funder rows and funding left off, fix in or out.
// IR_MODE=noid is a second fault of the same step, not this report's: the one funder has a name and
// no Funder Registry ID; the upgrade completes, and the funder is gone (the legacy tables dropped).
//
// Before each run reset the 3.5 fleet (its database is the copy's template; this script only reads
// it), then run under the slot's lock on the app checkouts:
//   PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-ir1208f-3_5 --dataset 6 --reset
//   bin/app-lock.sh shared ojs,omp,ops -- env PROBE_FEATURE=issues-ir1208f PROBE_AGENT=ir1208f \
//     node bin/probe.js all shared/playwright/checks/issues/upgrade-funding-plugin-postgresql-fails/walk.js
// On the 3.5 line (PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=issues-ir1208f-3_5 PROBE_RUN=r35) step 2
// runs the 3.5 code's own upgrade tool on the 3.5 database: there is no 3.6 step to reach.
// Records: walk[-<run>]-<app> or nb[-<run>]-<app>, screens and the upgrade logs in the agent folder.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, idle, screen, shot, record, outFile} = require('../../../probe');
const L = require('./lib');

const MODE = ['nb', 'noid'].includes(process.env.IR_MODE) ? process.env.IR_MODE : 'walk';
const RUN = process.env.PROBE_RUN || 'main';
const MIGRATION = 'lib/pkp/classes/migration/upgrade/v3_6_0/I12392_Funders.php';
const CONTEXT = {
    ojs: {settingsTable: 'journal_settings', settingsKey: 'journal_id', table: 'journals', heading: 'Publication: Funding'},
    omp: {settingsTable: 'press_settings', settingsKey: 'press_id', table: 'presses', heading: 'Publication: Funding'},
    ops: {settingsTable: 'server_settings', settingsKey: 'server_id', table: 'servers', heading: 'Preprint: Funding'},
};
const log = (...a) => console.log('[ir1208f]', new Date().toISOString().slice(11, 19), ...a);

/** Step 3: the site opened, dbarnes signed in, the submission's workflow and its "Funding" entry. */
async function step3(app, scratch, submissionId, label) {
    const out = {};
    const b = await launch(app);
    const page = b.page;
    try {
        const resp = await page.goto(`${scratch.baseURL}/index.php/${app.contextPath}`).catch((e) => ({error: e.message}));
        await idle(page).catch(() => {});
        out.home = {status: resp && typeof resp.status === 'function' ? resp.status() : resp && resp.error, url: page.url(), title: await page.title(), body: L.flat(await page.locator('body').innerText().catch(() => ''), 400)};
        record(`${label}-home`, await screen(page).catch((e) => ({error: e.message})));
        await shot(page, `${label}-home`);
        try {
            await signIn(page, 'dbarnes', {origin: scratch.baseURL, contextPath: app.contextPath});
            await idle(page).catch(() => {});
            out.signedIn = {url: page.url(), title: await page.title()};
        } catch (e) {
            out.signedIn = {error: L.flat(e.message, 300), url: page.url(), body: L.flat(await page.locator('body').innerText().catch(() => ''), 400)};
            record(`${label}-signin`, await screen(page).catch((err) => ({error: err.message})));
            await shot(page, `${label}-signin`);
            return out;
        }
        const wf = await page.goto(`${scratch.baseURL}/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${submissionId}`).catch((e) => ({error: e.message}));
        out.workflowStatus = wf && typeof wf.status === 'function' ? wf.status() : wf && wf.error;
        await page.getByRole('link', {name: 'Publication', exact: true}).first().waitFor({timeout: 30_000}).catch(() => {});
        await idle(page).catch(() => {});
        const funding = page.getByRole('link', {name: 'Funding', exact: true});
        out.fundingEntry = await funding.count();
        if (out.fundingEntry === 0) {
            const pubLink = page.getByRole('link', {name: 'Publication', exact: true}).first();
            if (await pubLink.count()) {
                await pubLink.click().catch(() => {});
                await idle(page).catch(() => {});
                out.fundingEntry = await funding.count();
            }
        }
        out.menu = (await page.locator('[data-cy="active-modal"] nav, [data-cy="active-modal"] [role="navigation"]').first().innerText().catch(() => '')).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 40);
        if (out.fundingEntry > 0) {
            await funding.first().click();
            await page.getByRole('heading', {name: CONTEXT[app.name].heading}).waitFor({timeout: 30_000}).catch(() => {});
            await idle(page).catch(() => {});
            const table = page.getByRole('table', {name: 'Funders', exact: true});
            out.fundersTable = (await table.count()) ? L.flat(await table.innerText(), 800) : null;
        }
        record(`${label}-workflow`, await screen(page).catch((e) => ({error: e.message})));
        await shot(page, `${label}-workflow`);
        return out;
    } finally {
        await b.close();
    }
}

forEachApp(async (app) => {
    const root = path.resolve(L.REPO, app.root);
    const src = L.source35(app.name);
    const port = Number(new URL(app.baseURL).port) + 31;
    const dir = outFile(`scratch-${MODE}`);
    const scratch = {
        db: `${src.db}_ir1208f`,
        dir,
        filesDir: path.join(dir, 'files'),
        cacheDir: path.join(dir, 'cache'),
        configFile: path.join(dir, 'config.inc.php'),
        serverLog: path.join(dir, 'server.log'),
        port,
        baseURL: `http://127.0.0.1:${port}`,
    };
    const ctx = CONTEXT[app.name];
    const submissionId = L.SUBMISSION[app.name];
    const result = {
        app: app.name,
        mode: MODE,
        run: RUN,
        line: app.line || 'main',
        code: {root: app.root, migrationPresent: fs.existsSync(path.join(root, MIGRATION))},
        source: {db: src.db, version: src.version},
        scratch: {db: scratch.db, baseURL: scratch.baseURL, config: path.relative(L.REPO, scratch.configFile)},
    };
    log(app.name, MODE, RUN, 'copy', src.db, '→', scratch.db);
    L.scratchCopy(src, scratch);
    const contextId = Number(L.psql(src, scratch.db, `SELECT ${ctx.settingsKey} FROM ${ctx.table} WHERE path = '${app.contextPath}'`)[0][0]);
    result.submission = {id: submissionId, title: (L.psql(src, scratch.db, `SELECT setting_value FROM publication_settings ps JOIN submissions s ON s.current_publication_id = ps.publication_id WHERE s.submission_id = ${submissionId} AND ps.setting_name = 'title' AND ps.locale = 'en'`)[0] || [])[0]};
    const state = {settingsTable: ctx.settingsTable, settingsKey: ctx.settingsKey, contextId, submissionId};
    if (MODE === 'walk') {
        L.plantFundingPlugin(src, scratch.db, {contextId, submissionId});
    } else if (MODE === 'noid') {
        // A second fault of the same step (not A19): the funder saved with a name and no Funder
        // Registry ID (an empty funder_identification, which the plugin's server-side check accepts).
        L.plantFundingPlugin(src, scratch.db, {contextId, submissionId, identification: ''});
    }
    result.before = L.dbState(src, scratch.db, state);
    L.writeConfig(src, scratch, {line: app.line || 'main'});

    // Step 2
    result.upgrade = L.upgrade(root, scratch, `upgrade-1`);
    log(app.name, 'upgrade exit', result.upgrade.exit, result.upgrade.errorLine || result.upgrade.successLine || '');
    result.after = L.dbState(src, scratch.db, state);

    // Step 3, on a server of the walk's own
    const server = await L.startServer(root, scratch);
    try {
        result.screens = await step3(app, scratch, submissionId, MODE);
    } finally {
        server.kill('SIGTERM');
    }
    result.serverErrors = L.serverErrors(scratch);

    // What an admin tries next when step 2 failed: the same command again.
    if (MODE === 'walk' && result.upgrade.exit !== 0) {
        result.upgradeAgain = L.upgrade(root, scratch, `upgrade-2`);
        log(app.name, 'upgrade again exit', result.upgradeAgain.exit, result.upgradeAgain.errorLine || result.upgradeAgain.successLine || '');
        result.afterAgain = {coreVersion: L.dbState(src, scratch.db, state).coreVersion};
    }
    record(MODE, result);
    L.dropScratch(src, scratch);
    log(app.name, 'done');
});
