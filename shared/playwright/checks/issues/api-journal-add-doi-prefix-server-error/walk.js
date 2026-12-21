// Issue report docs/issues/pkp-lib-14080-api-journal-add-doi-prefix-server-error.md (pkp/pkp-lib#14080): a program
// adding a journal (press, server) through the REST API with a DOI prefix but no "enableDois" gets a server
// error, and no journal is stored.
//
// On a dataset fleet freshly reset to PKP's default test dataset, as `admin`, at the site's address:
//   steps (default)
//     S0  `api_key_secret` set in the fleet's config; Profile > "API Key" > "Create API Key"; the key.
//     S1  control: POST index/api/v1/contexts, the issue's body, no DOI field (lt1221enone).
//     S2  control: the same with "doiPrefix" 10.1234 and "enableDois" true (lt1221eon).
//     S3  the same with "doiPrefix" 10.1234, no "enableDois" (lt1221eprefix).
//     S4  the same with "doiPrefix" "1234" (badly formatted), no "enableDois" (lt1221ebad).
//         Each: the answer, the stored DOI settings, the context count, the server log.
//     S5  screens: Administration > "Hosted Journals" (the lt1221e rows).
//   neighbour (runs alone, read-only on the dataset's journal; what the fix must leave alone):
//     N1  the dataset journal's stored enableDois / doiPrefix.
//     N2  PUT {contextPath}/api/v1/contexts/{id} with {"doiPrefix": ""} and no "enableDois": refused with the
//         "required" error while the stored enableDois is on (the fallback to the journal's own setting).
//     N3  POST index/api/v1/contexts with "enableDois" true and "doiPrefix" "" (lt1221enbempty): refused with the
//         "required" error (the check when the request names enableDois itself).
// The kit builds nothing.
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run:          PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <app|all> shared/playwright/checks/issues/api-journal-add-doi-prefix-server-error/walk.js [steps|neighbour]
// Fix trial:    PROBE_RUN=fix (steps), nb-in / nb-out (neighbour), with fix.diff applied or not.
const {forEachApp, launch, signIn, record, serverLog, screen, idle, sql} = require('../../../probe');
const K = require('./lib.js');

const mode = process.argv[2] || 'steps';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {HostedJournalsPage} = require('../../../pages/HostedJournalsPages.js');
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const facts = {app: app.name, line: app.line || 'main', mode, run: process.env.PROBE_RUN || null};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${K.flat(JSON.stringify(v), 1800)}`);
    };
    const part = async (key, fn) => {
        try {
            await fn();
        } catch (e) {
            fact(`${key} error`, K.flat(e.message, 500));
        }
    };
    const log = serverLog(app);
    const {page, close} = await launch(app);
    let token = null;
    /** One request: the answer, what is stored, the count, the log and its exception line. */
    const send = (key, method, url, data, storedPath) => {
        const before = K.countContexts(app);
        const from = log.mark();
        const r = K.curl(method, url, token, data);
        const lines = log.since(from);
        let exception = null;
        if (r.status >= 500) {
            const raw = require('fs').readFileSync(log.file).subarray(from).toString('utf8');
            exception = (raw.match(/(PHP (Fatal|Warning)[^\n]{0,400}|Call to a member[^\n]{0,300}|Exception[^\n]{0,400})/) || [null])[0];
        }
        fact(key, {sent: data, answer: K.answer(r), stored: storedPath ? K.stored(app, storedPath) : null,
            contextsBefore: before, contextsAfter: K.countContexts(app), log: lines.slice(0, 6), exception});
        return r;
    };
    try {
        fact('S0 api_key_secret', K.setApiKeySecret(app));
        await signIn(page, 'admin');
        await part('S0', async () => {
            token = await K.createApiKey(page, app);
            fact('S0 API key', token ? `${token.length} characters` : null);
        });
        if (!token) throw new Error('no API key');
        const addUrl = app.url('/index.php/index/api/v1/contexts');

        if (mode === 'steps') {
            send('S1 control, no DOI field', 'POST', addUrl, K.body('lt1221enone'), 'lt1221enone');
            send('S2 control, prefix and enableDois', 'POST', addUrl, K.body('lt1221eon', {doiPrefix: '10.1234', enableDois: true}), 'lt1221eon');
            send('S3 prefix, no enableDois', 'POST', addUrl, K.body('lt1221eprefix', {doiPrefix: '10.1234'}), 'lt1221eprefix');
            send('S4 bad prefix, no enableDois', 'POST', addUrl, K.body('lt1221ebad', {doiPrefix: '1234'}), 'lt1221ebad');
            await part('S5', async () => {
                const hosted = new HostedJournalsPage(page, K.LABELS[app.name]);
                await hosted.goto();
                await idle(page);
                record(`s5-hosted${run}`, await screen(page));
                const rows = {};
                for (const p of await hosted.paths()) if (p.startsWith('lt1221e')) rows[p] = await hosted.rowName(p);
                fact('S5 rows (path: name)', rows);
            });
        } else {
            const {table, id} = app.contextTables;
            const cid = sql(app, `select ${id} from ${table} where path = '${app.contextPath}'`);
            fact('N1 dataset journal', K.stored(app, app.contextPath));
            send('N2 edit, empty prefix, no enableDois', 'PUT', app.url(`/index.php/${app.contextPath}/api/v1/contexts/${cid}`), {doiPrefix: ''}, app.contextPath);
            send('N3 add, enableDois true, empty prefix', 'POST', addUrl, K.body('lt1221enbempty', {enableDois: true, doiPrefix: ''}), 'lt1221enbempty');
        }
    } finally {
        record(`facts-${mode}${run}`, facts);
        await close();
    }
});
