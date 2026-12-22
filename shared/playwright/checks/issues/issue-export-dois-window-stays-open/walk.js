// Kept walk of issue report docs/issues/U45-OJS15-issue-export-dois-window-stays-open.md (U45 OJS15): on the DOIs
// page's "Issues" tab, "Export DOIs" on a published issue leaves its window open, shows no message and downloads
// nothing. PKP's default test dataset (docs/process/dataset.md), as `dbarnes`; OJS only (no other app has issues).
// It changes the dataset and the fleet's config file: reset the fleet before each run (the reset writes both afresh).
//
// WALK=steps (default)  the report's Steps:
//   1 sign in; 2 the agency's plugin on; 3 DOIs › Setup: "Issues" ticked, prefix; 4 Registration: the agency;
//   5 "Issues" tab: "Assign DOIs" on issue 1; 6 "Export DOIs" on it (the finding); 7 "Export DOIs" pressed again in
//   the window left open; 8 "Cancel", then a reload;
//   9 the control: "Articles" tab, "Assign DOIs" and "Export DOIs" on article 17.
// WALK=nb       steps 1-5, then what a fix must leave alone: a. issue 1 and the unpublished issue 2 exported together
//               (refused); b. article 17's export.
// WALK=notar    steps 1-6 on DataCite with `[cli] tar` empty (the neighbouring fault, U45 OJS16).
// AGENCY=datacite takes DataCite instead of Crossref.
// The agency's schema: on `main` a Crossref export is not checked; on 3.5, and with DataCite, the server fetches the
// schema, so the script empties the test install's dead [proxy] there. Nothing is ever deposited.
// The script records and never asserts.
//
//   npm run fleet-prep -- --feature <feature> --apps ojs --dataset <n> --reset
//   PROBE_FEATURE=<feature> PROBE_AGENT=walk node bin/probe.js ojs shared/playwright/checks/issues/issue-export-dois-window-stays-open/walk.js
//   3.5: PKP_E2E_LINE=stable-3_5_0 in front of both, a 3.5 fleet's feature, PROBE_RUN=r35.
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, sql, serverLog, outFile} = require('../../../probe');
const {T, sleep, flat, rel, noticeRecorder, takeNotices, clearDeadProxy, setTar} = require('./lib');

const WALK = process.env.WALK || 'steps';
const AG = WALK === 'notar' ? 'datacite' : process.env.AGENCY || 'crossref';
const AGENCY = {
    crossref: {plugin: 'crossrefplugin', label: 'Crossref', fields: {depositorName: 'Public Knowledge Project', depositorEmail: 'dbarnes@mailinator.com'}},
    datacite: {plugin: 'dataciteplugin', label: 'DataCite', fields: {}},
}[AG];
const ISSUE = 1; // "Vol. 1 No. 2 (2014)", published
const UNPUBLISHED = 2; // "Vol. 2 No. 1 (2015)"
const ARTICLE = 17; // published, in issue 1

forEachApp(async (app) => {
    if (app.name !== 'ojs') {
        console.log(`[walk] ${app.name}: no issues, no surface; skipped`);
        return;
    }
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {expect} = require('@playwright/test');
    const {DoiSettings, DoisPage} = require('../../../pages/DoisPages.js');
    const pre = `ojs15-${WALK}-${AG}`;
    const facts = {line: app.line || 'main', walk: WALK, agency: AG};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${k}: ${flat(JSON.stringify(v), 1600)}`);
    };
    if (app.line === 'stable-3_5_0' || AG === 'datacite') fact('0 proxy', clearDeadProxy(app));
    if (WALK === 'notar') fact('0 tar', setTar(app, ''));

    const {page, close} = await launch(app);
    let errors = [], downloads = [], calls = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${flat(e.message, 200)}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${flat(m.text(), 200)}`); });
    page.on('download', (d) => downloads.push(d));
    page.on('response', async (r) => {
        if (!/\/api\/v1\/dois\//.test(r.url())) return;
        const e = {url: rel(r.url()), method: r.request().method(), override: r.request().headers()['x-http-method-override'] || null, status: r.status()};
        calls.push(e);
        if (/\/export$/.test(r.url())) e.body = flat(await r.text().catch(() => null), 500);
    });
    const slog = serverLog(app);

    try {
        await noticeRecorder(page);
        // 1
        await signIn(page, 'dbarnes', {contextPath: app.contextPath});
        const settings = new DoiSettings(page, app.contextPath);
        const dois = new DoisPage(page, app.contextPath);

        // 2
        await settings.gotoPlugins(AGENCY.plugin);
        if (!(await settings.pluginBox(AGENCY.plugin).isChecked())) await settings.setPluginEnabled(AGENCY.plugin, true);

        // 3
        await settings.goto('Setup');
        await settings.kindBox('Issues').check();
        await settings.prefixBox().fill('10.1234');
        const r3 = await settings.save(settings.setup);

        // 4
        await settings.goto('Registration');
        await settings.chooseAgency(AGENCY.label);
        for (const [name, value] of Object.entries(AGENCY.fields)) {
            await expect(settings.field(name)).toBeVisible({timeout: T});
            await settings.field(name).fill(value);
        }
        const r4 = await settings.save(settings.registration);
        fact('1-4 set up', {setup: r3.status(), registration: r4.status()});

        // 5
        await dois.goto();
        await dois.openTab('Issues');
        await dois.row(ISSUE, 'issue').waitFor({timeout: T});
        const a5 = await dois.runBulk('Assign DOIs', [ISSUE], {type: 'issue', list: 'issues'});
        const issueDoi = sql(app, `select d.doi from issues i join dois d on d.doi_id = i.doi_id where i.issue_id = ${ISSUE}`);
        fact('5 assigned', {status: a5.status(), rows: await dois.rowNames(), issueDoi});

        /** Press `label` in the open window and read, after a while, what is on screen. */
        const press = async (key, win, ids, type) => {
            errors = []; downloads = []; calls = [];
            await takeNotices(page);
            const from = slog.mark();
            const question = flat(await win.innerText());
            const answered = page.waitForResponse((r) => /\/api\/v1\/dois\/\w+\/export$/.test(r.url()), {timeout: 90_000});
            await win.getByRole('button', {name: 'Export DOIs', exact: true}).click();
            await answered;
            await sleep(5000);
            const open = page.getByRole('dialog');
            const files = [];
            for (const d of downloads) {
                const e = {name: d.suggestedFilename(), url: rel(d.url()), failure: await d.failure()};
                if (!e.failure) {
                    const f = outFile(`${pre}-${key}-${d.suggestedFilename()}`);
                    await d.saveAs(f);
                    const text = fs.readFileSync(f, 'utf8');
                    e.bytes = text.length;
                    e.holdsIssueDoi = issueDoi !== '' && text.includes(issueDoi);
                    e.journalArticles = (text.match(/<journal_article[ >]/g) || []).length;
                }
                files.push(e);
            }
            const out = {
                question,
                calls,
                openWindow: (await open.count()) ? flat(await open.last().innerText()) : null,
                buttons: (await open.count()) ? await open.last().getByRole('button').allInnerTexts() : [],
                notices: await takeNotices(page),
                files,
                errors,
                ticked: await Promise.all(ids.map((id) => dois.rowCheckbox(dois.row(id, type)).isChecked())),
                serverLog: slog.since(from).slice(0, 5),
                url: rel(page.url()),
            };
            await shot(page, `${pre}-${key}`, {viewport: true}).catch(() => {});
            fact(key, out);
            return out;
        };
        const exportTicked = async (key, ids, type) => {
            await dois.tick(ids, type);
            return press(key, await dois.chooseBulkAction('Export DOIs'), ids, type);
        };
        const exportArticle = async (key) => {
            await dois.goto();
            await dois.row(ARTICLE).waitFor({timeout: T});
            await dois.runBulk('Assign DOIs', [ARTICLE]);
            return exportTicked(key, [ARTICLE], 'submission');
        };

        if (WALK === 'nb') {
            await exportTicked('a issue 1 and unpublished issue 2', [ISSUE, UNPUBLISHED], 'issue');
            await exportArticle('b article');
            return;
        }

        // 6
        await exportTicked('6 issue export', [ISSUE], 'issue');
        record(`${pre}-6-screen`, await screen(page));
        if (WALK === 'notar') return;

        // 7, 8: only when the window stayed
        const win = dois.dialog('Export DOIs');
        if (await win.count()) {
            await press('7 pressed again', win, [ISSUE], 'issue');
            if (await win.count()) await win.getByRole('button', {name: 'Cancel', exact: true}).click();
            await sleep(1500);
            const box = () => dois.rowCheckbox(dois.row(ISSUE, 'issue')).isChecked();
            const afterCancel = {windows: await page.getByRole('dialog').count(), ticked: await box()};
            await dois.goto();
            await dois.openTab('Issues');
            await dois.row(ISSUE, 'issue').waitFor({timeout: T});
            fact('8 cancel, then reload', {afterCancel, tickedAfterReload: await box()});
        } else {
            fact('7-8', 'the window had closed: nothing to press');
        }

        // 9
        await exportArticle('9 article export (control)');
    } finally {
        record(`${pre}-facts`, facts);
        await close();
    }
});
