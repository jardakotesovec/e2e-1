// PR review of pkp/pkp-lib#14039, round 3: the "Download Invalid XML" link the export's "Error" window gains
// (pkp-lib#14040 / #14048 / #14049 / #14050) and, on OJS, the "Issues" tab's "Export DOIs" (ojs#6262 / #6263 carry
// pkp/pkp-lib#12509's twin for issues: U45 OJS15). Crossref, through the screens, on a dataset fleet freshly reset to
// PKP's default test dataset with its [proxy] on the stand-in (../pkp-lib-13508/crossref-stub.js, started here), as
// ../pkp-lib-13508/walk.js does; side-r3.sh sets it up.
//   1. sign in as dbarnes; "Crossref Manager Plugin" on; DOI prefix 10.1234; "Registration": Crossref
//   2. "Assign DOIs" on INVALID (OJS 17, OPS 2) and VALID (OJS 1, OPS 5); OJS: on the "Issues" tab, the first
//      published issue too
//   3. INVALID's first author loses the given name (by SQL): Crossref's schema refuses the empty <surname>
//   4. "Export DOIs" on INVALID: the answer, the "Error" window's text and its links; the "Download Invalid XML"
//      link pressed: the download, its name and what the file holds; the link's address fetched signed out and as
//      another Journal Manager (rvaca, the dataset's admin, is one too) for whom the file is not theirs
//   5. "Export DOIs" on VALID (control): the answer and the download
//   6. OJS: "Issues" tab, "Export DOIs" on the issue: the answer, the windows, the download, the page's errors
// Usage: PROBE_FEATURE=<fleet feature> PROBE_AGENT=r3 PROBE_RUN=<label> node bin/probe.js <apps> <this file>
// Facts: .reports/pr-14039-r3/<label>-<app>.json, the downloads beside it.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, sql} = require('../../../probe');
const {watchDialogs, takeDialogs, watchDoiAnswers} = require('../../issues/bulk-action-refusal-no-message/lib.js');
const {startStub} = require('../pkp-lib-13508/crossref-stub.js');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const REPO = path.resolve(__dirname, '../../../../..');
// LINK_AGENCY=datacite: DataCite instead of Crossref, step 4 with DataCite's schema switched off (503), the one
// state in which main's export fails on the test installs (Crossref's export is not checked there: U45 q56)
const AGENCY = process.env.LINK_AGENCY || 'crossref';
const ITEMS = {ojs: {invalid: 17, valid: 1}, ops: {invalid: 2, valid: 5}};
const stubPort = (name) => 8770 + 10 * Number(process.env.PKP_E2E_SLOT || 0) + (name === 'ojs' ? 1 : 3);

forEachApp(async (app) => {
    if (!ITEMS[app.name]) {
        console.log(`[link-walk] ${app.name}: no registration agency; skipped`);
        return;
    }
    if (!app.dataset) throw new Error('link-walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {DoiSettings, DoisPage, recordNotices} = require('../../../pages/DoisPages.js');
    const {expect, request: pwRequest} = require('@playwright/test');
    const label = process.env.PROBE_RUN || 'run';
    const out = path.join(REPO, '.reports/pr-14039-r3', `${label}-${app.name}`);
    fs.rmSync(out, {recursive: true, force: true});
    fs.mkdirSync(out, {recursive: true});
    const {invalid, valid} = ITEMS[app.name];
    const facts = {app: app.name, label, items: ITEMS[app.name]};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${flat(JSON.stringify(v), 1800)}`);
    };
    const stub = await startStub({dir: path.join(REPO, '.reports/pr-13507/stub'), port: stubPort(app.name), logFile: path.join(out, 'stub.log'), depositDir: path.join(out, 'deposits')});

    const {page, close} = await launch(app);
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(flat(e.message, 200)));
    let downloads = [];
    page.on('download', async (d) => {
        const file = path.join(out, `dl-${downloads.length}-${d.suggestedFilename()}`);
        const entry = {name: d.suggestedFilename(), url: d.url().replace(/^https?:\/\/[^/]+/, '')};
        downloads.push(entry);
        try {
            await d.saveAs(file);
            const body = fs.readFileSync(file);
            entry.bytes = body.length;
            entry.file = path.relative(REPO, file);
        } catch (e) {
            entry.failure = flat(e.message, 200);
        }
    });
    try {
        await recordNotices(page);
        await watchDialogs(page);
        const answers = watchDoiAnswers(page);
        const settings = new DoiSettings(page, app.contextPath);
        const dois = new DoisPage(page, app.contextPath);
        const openWindow = () => page.getByRole('dialog').last();
        const closeOpenWindow = async () => {
            const open = page.getByRole('dialog');
            if (await open.count()) {
                await open.last().getByRole('button', {name: /^(OK|Close|Cancel)$/}).first().click().catch(() => {});
                await expect(open).toHaveCount(0, {timeout: T}).catch(() => {});
            }
        };
        const bulk = async (step, labelText, ids, type = 'submission') => {
            takeDialogs(page);
            answers.take();
            downloads = [];
            pageErrors.length = 0;
            await dois.tick(ids, type);
            const win = await dois.chooseBulkAction(labelText);
            const done = page.waitForResponse((r) => /\/api\/v1\/dois\//.test(r.url()) && r.request().method() !== 'GET', {timeout: 90_000});
            await win.getByRole('button', {name: labelText, exact: true}).click();
            await done;
            await expect(win).toBeHidden({timeout: 15_000}).catch(() => {});
            await sleep(2500);
            const open = page.getByRole('dialog');
            const o = {
                answers: answers.take().map((a) => ({...a, body: flat(a.body, 700)})),
                windowsSeen: (await takeDialogs(page)).map((t) => flat(t, 600)),
                openNow: (await open.count()) ? flat(await open.last().innerText(), 900) : null,
                links: (await open.count()) ? await open.last().locator('a').evaluateAll((as) => as.map((a) => ({text: a.innerText.trim(), href: a.getAttribute('href')}))) : [],
                notices: await page.evaluate(() => window.__doiNotices || []),
                downloads: [...downloads],
                pageErrors: [...pageErrors],
            };
            record(`${label}-${app.name}-${step}`, await screen(page));
            await shot(page, `${label}-${app.name}-${step}`).catch(() => {});
            return o;
        };

        // 1
        await signIn(page, 'dbarnes');
        await settings.gotoPlugins(AGENCY === 'datacite' ? 'dataciteplugin' : 'crossrefplugin');
        await settings.setPluginEnabled(AGENCY === 'datacite' ? 'dataciteplugin' : 'crossrefplugin', true);
        await settings.goto('Setup');
        await settings.prefixBox().fill('10.1234');
        if (app.name === 'ojs') {
            const issues = settings.kindBox('Issues');
            if (!(await issues.isChecked())) await issues.check();
        }
        await settings.save(settings.setup);
        await settings.goto('Registration');
        await settings.chooseAgency(AGENCY === 'datacite' ? 'DataCite' : 'Crossref');
        const fields = AGENCY === 'datacite' ? {} : {depositorName: 'Public Knowledge Project', depositorEmail: 'dbarnes@mailinator.com'};
        for (const [name, value] of Object.entries(fields)) {
            await expect(settings.field(name)).toBeVisible({timeout: T});
            await settings.field(name).fill(value);
        }
        const saved = await settings.save(settings.registration);
        fact('1 setup', {registration: saved.status()});

        // 2
        await dois.goto();
        await dois.row(invalid).waitFor({timeout: T});
        const assigned = await dois.runBulk('Assign DOIs', [invalid, valid]);
        await closeOpenWindow();
        let issueId = null;
        if (app.name === 'ojs' && AGENCY !== 'datacite') {
            issueId = Number(sql(app, 'select issue_id from issues where published = 1 order by issue_id limit 1'));
            await dois.openTab('Issues');
            await dois.row(issueId, 'issue').waitFor({timeout: T});
            const ia = await dois.runBulk('Assign DOIs', [issueId], {type: 'issue', list: 'issues'}).catch((e) => ({status: () => flat(e.message, 200)}));
            await closeOpenWindow();
            fact('2 issue DOI', {issueId, status: ia.status(), doi: sql(app, `select d.doi from dois d join issues i on i.doi_id = d.doi_id where i.issue_id = ${issueId}`)});
            await dois.goto();
        }
        fact('2 assign works', {status: assigned.status()});

        // 3 (DataCite: no broken work; the schema is switched off for step 4 instead)
        const first = sql(app, `select a.author_id from authors a join submissions s on s.current_publication_id = a.publication_id where s.submission_id = ${invalid} order by a.seq, a.author_id limit 1`);
        const family = sql(app, `select setting_value from author_settings where author_id = ${first} and setting_name = 'familyName' limit 1`);
        if (AGENCY !== 'datacite') sql(app, `delete from author_settings where author_id = ${first} and setting_name = 'givenName'`);
        fact('3 given name removed', {authorId: first, familyName: family});
        await dois.reload();

        // 4
        if (AGENCY === 'datacite') stub.setSchemas(false);
        const e4 = await bulk('4-export-invalid', 'Export DOIs', [invalid]);
        if (AGENCY === 'datacite') stub.setSchemas(true);
        const link = openWindow().getByRole('link', {name: 'Download Invalid XML'});
        const linkFacts = {count: await link.count()};
        if (linkFacts.count) {
            linkFacts.href = await link.first().getAttribute('href');
            downloads = [];
            const dl = page.waitForEvent('download', {timeout: 20_000}).catch(() => null);
            const before = page.url();
            await link.first().click();
            const d = await dl;
            await sleep(1500);
            linkFacts.download = d ? {name: d.suggestedFilename()} : null;
            linkFacts.pageAfter = page.url() === before ? 'unchanged' : page.url().replace(/^https?:\/\/[^/]+/, '');
            linkFacts.windowStillOpen = await page.getByRole('dialog').count();
            linkFacts.saved = [...downloads];
            const saved0 = downloads.find((x) => x.file);
            if (saved0) {
                const body = fs.readFileSync(path.join(REPO, saved0.file), 'utf8');
                linkFacts.file = {
                    bytes: body.length,
                    startsXml: body.startsWith('<?xml'),
                    doiBatch: /<doi_batch\b/.test(body),
                    hasDoi: (body.match(/<doi>([^<]+)<\/doi>/g) || []).map((s) => s.replace(/<\/?doi>/g, '')),
                    datacite: /<resource\b[^>]*datacite/.test(body) || /^\x1f\x8b/.test(body),
                    emptySurname: /<surname\s*\/>|<surname><\/surname>/.test(body),
                    familyWhereGiven: family ? body.includes(`<surname>${family}</surname>`) : null,
                    personNameHead: flat((body.match(/<person_name[\s\S]{0,300}/) || [''])[0], 300),
                };
            }
            // the link's address: signed out, and as another Journal Manager whose file it is not
            const abs = new URL(linkFacts.href, page.url()).toString();
            const anon = await pwRequest.newContext({ignoreHTTPSErrors: true});
            const ra = await anon.get(abs, {maxRedirects: 0}).catch((e) => ({status: () => flat(e.message, 120), text: async () => ''}));
            linkFacts.signedOut = {status: ra.status(), body: flat(await ra.text().catch(() => ''), 160)};
            await anon.dispose();
            const other = await launch(app);
            try {
                await signIn(other.page, 'rvaca');
                const ro = await other.page.request.get(abs, {maxRedirects: 0});
                linkFacts.otherManager = {status: ro.status(), contentType: ro.headers()['content-type'], body: flat(await ro.text().catch(() => ''), 160)};
            } catch (e) {
                linkFacts.otherManager = {failed: flat(e.message, 200)};
            } finally {
                await other.close();
            }
        }
        fact('4 export INVALID', {...e4, link: linkFacts});
        await closeOpenWindow();

        // 5
        const e5 = await bulk('5-export-valid', 'Export DOIs', [valid]);
        await sleep(1500);
        fact('5 export VALID (control)', {...e5, downloads: [...downloads]});
        await closeOpenWindow();

        // 6
        if (issueId) {
            await dois.goto();
            await dois.openTab('Issues');
            const e6 = await bulk('6-export-issue', 'Export DOIs', [issueId], 'issue');
            await sleep(1500);
            e6.downloads = [...downloads];
            e6.issueStillTicked = await dois.rowCheckbox(dois.row(issueId, 'issue')).isChecked().catch(() => null);
            const saved6 = downloads.find((x) => x.file);
            if (saved6) {
                const body = fs.readFileSync(path.join(REPO, saved6.file), 'utf8');
                e6.file = {bytes: body.length, doiBatch: /<doi_batch\b/.test(body), journalIssue: /<journal_issue\b/.test(body), doi: (body.match(/<doi>([^<]+)<\/doi>/g) || []).map((s) => s.replace(/<\/?doi>/g, ''))};
            }
            fact('6 export issue', e6);
            await closeOpenWindow();
        }
    } finally {
        record(`link-walk-${label}-${app.name}`, facts);
        fs.writeFileSync(path.join(out, 'facts.json'), JSON.stringify(facts, null, 2));
        await close();
        await stub.close();
    }
});
