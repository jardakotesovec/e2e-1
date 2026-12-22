// Helpers of walk.js (an issue report of docs/issues/pkp-lib-14039-*.md, from pkp/pkp-lib#14039).
// Requiring this file runs nothing. unpostShown, openPage, renameContributor and publishShownVersion are
// copied from ../doi-export-invalid-xml-no-message/lib.js, so this folder stays self-contained; the agency
// stand-in is checks/sync/pkp-lib-13508/crossref-stub.js, given DataCite's and Crossref's answers here.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {idle, sql} = require('../../../probe');
const {startStub, fetchSchemas} = require('../../sync/pkp-lib-13508/crossref-stub.js');

const T = 30_000;
const REPO = path.resolve(__dirname, '../../../../..');
const STUB_DIR = path.join(REPO, '.reports/issues-doi-stand-in');
const STUB_PORT = Number(process.env.STUB_PORT || 8791 + 10 * Number(process.env.PKP_E2E_SLOT || 0));
const DATACITE_XSD = 'http://schema.datacite.org/meta/kernel-4/metadata.xsd';
const CROSSREF_XSD = 'https://www.crossref.org/schemas/crossref5.4.0.xsd';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** libxml's schema errors of `xml` against the published schema (the stand-in's copy), as [{code, line, message}]. */
function schemaErrors(xml, url) {
    const u = new URL(url);
    const xsd = path.join(STUB_DIR, 'schemas', u.host, ...u.pathname.split('/').filter(Boolean));
    const php =
        'libxml_use_internal_errors(true); $d = new DOMDocument(); $d->loadXML(stream_get_contents(STDIN)); $d->schemaValidate($argv[1]);' +
        'echo json_encode(array_map(fn($e) => ["code" => $e->code, "line" => $e->line, "message" => trim($e->message)], array_values(array_filter(libxml_get_errors(), fn($e) => $e->level >= LIBXML_ERR_ERROR))));';
    return JSON.parse(execFileSync('php', ['-r', php, '--', xsd], {input: xml, encoding: 'utf8'}));
}

/**
 * The agencies' stand-in on STUB_PORT, serving their published schemas. `state.account`: false answers a deposit as
 * the agency answers a login it does not know (401), true as it answers an account's: a file its schema refuses is
 * refused, any other registered. DataCite's answers follow its MDS API's code (datacite/poodle
 * metadata_controller.rb, datacite/lupo xml_schema_validator.rb): 401 "Bad credentials", 422 with the first error
 * as text, 201 "OK (<DOI>)". Crossref's follow the shape crossref-ojs's depositXML() reads. `received` lists every
 * file sent to an agency with this check's own reading of it against the schema.
 */
async function startAgency(logFile) {
    await fetchSchemas(STUB_DIR, DATACITE_XSD);
    await fetchSchemas(STUB_DIR, CROSSREF_XSD);
    const state = {account: false};
    const received = [];
    const crossref = (status, doi, msg, ok) => ({
        status,
        type: 'application/xml',
        body: `<?xml version="1.0" encoding="UTF-8"?>\n<doi_batch_diagnostic status="completed" sp="stand-in"><submission_id>1500000001</submission_id><batch_id>stand-in-batch</batch_id><record_diagnostic status="${ok ? 'Success' : 'Failure'}"><doi>${doi}</doi><msg>${msg}</msg></record_diagnostic><batch_data><record_count>1</record_count><success_count>${ok ? 1 : 0}</success_count><warning_count>0</warning_count><failure_count>${ok ? 0 : 1}</failure_count></batch_data></doi_batch_diagnostic>\n`,
    });
    const handle = (method, address, body) => {
        const u = new URL(address);
        if (method !== 'POST') return null;
        if (/^mds\.(test\.)?datacite\.org$/.test(u.host)) {
            const plain = (status, text) => ({status, type: 'text/plain', body: text, note: text});
            if (u.pathname === '/doi') return state.account ? plain(201, 'OK') : plain(401, 'Bad credentials');
            const doi = (/<identifier[^>]*>([^<]*)</.exec(body) || [])[1] || '';
            const errors = schemaErrors(body, DATACITE_XSD);
            received.push({to: u.host, doi, errors: errors.map((e) => `${e.code} ${e.message}`), rights: (/<rights [^>]*>/.exec(body) || [null])[0]});
            if (!state.account) return plain(401, 'Bad credentials');
            if (errors.length) {
                const text = errors[0].message.split(': ').slice(1).join(': ');
                return plain(422, `DOI ${doi}: ${text} at line ${errors[0].line}, column 0`);
            }
            return plain(201, `OK (${doi.toUpperCase()})`);
        }
        if (u.pathname === '/v2/deposits') {
            const xml = (/<\?xml[\s\S]*<\/doi_batch>/.exec(body) || [''])[0];
            const doi = (/<doi>([^<]*)<\/doi>/.exec(xml) || [])[1] || '';
            const errors = schemaErrors(xml, CROSSREF_XSD);
            received.push({to: u.host, doi, errors: errors.map((e) => `${e.code} ${e.message}`)});
            if (!state.account) return {status: 401, type: 'text/plain', body: 'Unauthorized', note: 'Unauthorized'};
            if (errors.length) return crossref(403, doi, `Deposit failed: ${errors[0].message.replace(/[<&]/g, ' ')}`, false);
            return crossref(200, doi, 'Successfully added', true);
        }
        return null;
    };
    const stub = await startStub({dir: STUB_DIR, port: STUB_PORT, logFile, handle});
    return {stub, state, received, take: () => received.splice(0)};
}

/** Point the fleet's `[proxy]` at the stand-in, so the schema and the agency are reachable; a reset undoes it. */
function useStandIn(app) {
    const before = fs.readFileSync(app.configFile, 'utf8');
    fs.writeFileSync(app.configFile, before.replace(/^(https?_proxy) = .*$/gm, `$1 = "http://127.0.0.1:${STUB_PORT}"`));
}

const AGENCY = {
    datacite: {plugin: 'dataciteplugin', label: 'DataCite', testBox: 'Use the DataCite test system',
        fields: {username: 'lr1222a.user', password: 'lr1222a-pass'},
        test: {testUsername: 'lr1222a.test', testPassword: 'lr1222a-testpass', testDOIPrefix: '10.5072'}},
    crossref: {plugin: 'crossrefplugin', label: 'Crossref', testBox: 'Use the Crossref test API',
        fields: {depositorName: 'Public Knowledge Project', depositorEmail: 'dbarnes@mailinator.com', username: 'lr1222a', password: 'lr1222a-pass'}, test: {}},
};

/** The agency's plugin ticked; "Setup": the prefix; "Registration": the agency, its fields, its test box. */
async function setupAgency(page, app, name, {test}) {
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const agency = AGENCY[name];
    const settings = new DoiSettings(page, app.contextPath);
    const out = {};
    await settings.gotoPlugins(agency.plugin);
    if (!(await settings.pluginBox(agency.plugin).isChecked())) await settings.setPluginEnabled(agency.plugin, true);
    await settings.goto('Setup');
    await settings.prefixBox().fill('10.1234');
    out.setupSave = (await settings.save(settings.setup)).status();
    await settings.goto('Registration');
    await settings.chooseAgency(agency.label);
    await settings.field(Object.keys(agency.fields)[0]).waitFor({timeout: T});
    for (const [k, v] of Object.entries(agency.fields)) await settings.field(k).fill(v);
    out.boxes = await settings.registration.locator('label').allInnerTexts().then((a) => a.map((x) => flat(x, 160)));
    if (test) {
        await settings.testingBox(agency.testBox).check();
        for (const [k, v] of Object.entries(agency.test)) await settings.field(k).fill(v);
    }
    out.registrationSave = (await settings.save(settings.registration)).status();
    return out;
}

/** The workflow frame, with the publication group's label per app ("Preprint" on a server). */
function workflowFrame(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: app.name === 'ops' ? 'Preprint' : 'Publication'}});
}

/** "Unpublish" ("Unpost") on the open workflow and its confirmation. */
async function unpostShown(page) {
    const header = page.locator('[data-cy="workflow-controls-right"]').getByRole('button', {name: /^(Unpost|Unpublish)$/});
    await header.first().waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.first().innerText())};
    const done = page.waitForResponse((r) => /\/unpublish$/.test(new URL(r.url()).pathname), {timeout: T}).catch(() => null);
    await header.first().click();
    const dlg = page.getByRole('dialog').last();
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().waitFor({state: 'visible', timeout: T});
    await dlg.getByRole('button', {name: /^(Unpost|Unpublish)$/}).last().click();
    const r = await done;
    out.status = r ? r.status() : null;
    await idle(page);
    await sleep(800);
    return out;
}

/** A workflow menu entry of the newest version (main has version nodes, 3.5 none), pressed. */
async function openPage(wf, page, sub, label) {
    await wf.gotoEditorial(sub);
    await idle(page);
    await wf.expandLatestVersionNode().catch(() => {});
    const links = wf.menuLink(label);
    const n = await links.count();
    for (let i = n - 1; i >= 0; i--) {
        if (await links.nth(i).isVisible().catch(() => false)) {
            await links.nth(i).click();
            await idle(page);
            await sleep(500);
            return true;
        }
    }
    return false;
}

/** Publication › "Permissions & Disclosure": "License URL" typed, "Save". */
async function setLicenseUrl(page, app, sub, url) {
    const wf = workflowFrame(page, app);
    const out = {opened: await openPage(wf, page, sub, 'Permissions & Disclosure')};
    const box = page.locator('[role="dialog"]:visible').first().getByLabel('License URL', {exact: true});
    await box.waitFor({timeout: T});
    out.before = await box.inputValue();
    await box.fill(url);
    const answer = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
    await page.locator('[role="dialog"]:visible').first().getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answer;
    const j = await r.json().catch(() => null);
    Object.assign(out, {save: r.status(), stored: j && (j.licenseUrl || flat(JSON.stringify(j), 300))});
    await idle(page);
    return out;
}

/** Publication › "Contributors", "Edit" on the contributor, the English "Family Name" set to `family`, "Save". */
async function renameContributor(page, app, sub, name, family) {
    const wf = workflowFrame(page, app);
    const out = {opened: await openPage(wf, page, sub, 'Contributors')};
    const item = wf.dialog().locator('li.listPanel__item, tr').filter({hasText: name}).first();
    await item.waitFor({timeout: T});
    await item.getByRole('button', {name: /^Edit/}).first().click();
    const dlg = page.getByRole('dialog', {name: 'Edit', exact: true});
    await dlg.waitFor({timeout: T});
    await idle(page);
    const box = dlg.locator('input[name^="familyName"]').first();
    await box.waitFor({timeout: T});
    await box.fill(family);
    const answer = page.waitForResponse((r) => /\/contributors\/\d+/.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await dlg.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await answer;
    out.save = r ? r.status() : null;
    await dlg.waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await idle(page);
    return out;
}

/** The header's "Publish" / "Post", then whatever confirms it, until the publish call answers. */
async function publishShownVersion(page) {
    const published = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 60_000});
    let done = false;
    published.then(() => { done = true; }).catch(() => { done = true; });
    const header = page.locator('[data-cy="workflow-controls-right"]').getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/});
    await header.first().waitFor({state: 'visible', timeout: T});
    const out = {button: flat(await header.first().innerText()), windows: []};
    await header.first().click();
    for (let i = 0; i < 4 && !done; i++) {
        const btn = page.getByRole('dialog').last().getByRole('button', {name: /^(Confirm|Publish|Post)$/}).last();
        const shown = await btn.waitFor({state: 'visible', timeout: 15_000}).then(() => true).catch(() => false);
        if (done) break;
        if (!shown) continue;
        await sleep(600);
        out.windows.push(flat(await page.getByRole('dialog').last().innerText().catch(() => null), 160));
        await btn.click();
        await sleep(1200);
    }
    const r = await published.catch(() => null);
    out.publish = r ? r.status() : null;
    await idle(page);
    await sleep(1000);
    return out;
}

/** DOIs page, the works ticked, "Assign DOIs" confirmed. */
async function assignDois(page, app, ids) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    for (const i of ids) await dois.row(i).waitFor({timeout: T});
    const r = await dois.runBulk('Assign DOIs', ids);
    await sleep(600);
    return {status: r.status()};
}

/**
 * DOIs page, the works ticked, "Deposit DOIs" confirmed, the page reloaded until the queued deposits have run (the
 * queue is read to know when to stop); then each work's badge and its agency panel's "View Error" window.
 */
async function depositDois(page, app, ids) {
    const {DoisPage} = require('../../../pages/DoisPages.js');
    const dois = new DoisPage(page, app.contextPath);
    await dois.goto();
    for (const i of ids) await dois.row(i).waitFor({timeout: T});
    const r = await dois.runBulk('Deposit DOIs', ids);
    const out = {status: r.status(), works: {}};
    for (let i = 0; i < 30; i++) {
        await sleep(3000);
        await dois.reload();
        if (Number(sql(app, "select count(*) from jobs where payload like '%Deposit%'") || 0) === 0) break;
    }
    await sleep(1500);
    await dois.reload();
    for (const id of ids) {
        const row = dois.row(id);
        const w = {badge: flat(await dois.rowBadge(row).innerText())};
        await dois.expand(row, id);
        w.panel = flat(await dois.agencyPanel(row).innerText().catch(() => null), 300);
        if (await dois.agencyViewError(row).count()) {
            const win = await dois.openErrorMessage(dois.agencyViewError(row));
            w.viewError = await win.innerText();
            w.leftOpen = id === ids[ids.length - 1];
            if (!w.leftOpen) await dois.closeErrorMessage();
        }
        out.works[id] = w;
    }
    out.failedJobs = Number(sql(app, 'select count(*) from failed_jobs') || 0);
    return out;
}

module.exports = {T, REPO, STUB_DIR, sleep, flat, startAgency, useStandIn, setupAgency, workflowFrame, unpostShown, openPage, setLicenseUrl, renameContributor, publishShownVersion, assignDois, depositDois};

// `node lib.js prepare`: the stand-in's certificate authority and its copy of the agencies' schemas, needed before
// the fleet's server is started with PHP_INI_SCAN_DIR=:<STUB_DIR>/php
if (require.main === module && process.argv[2] === 'prepare') {
    const {ensureCa} = require('../../sync/pkp-lib-13508/crossref-stub.js');
    const ca = ensureCa(STUB_DIR);
    fetchSchemas(STUB_DIR, DATACITE_XSD).then(() => fetchSchemas(STUB_DIR, CROSSREF_XSD)).then(() => console.log(ca.iniDir));
}
