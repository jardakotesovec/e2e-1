// Helpers of walk.js (U41 A36). Runs nothing when required. The Native XML and Contributors helpers are
// copied in part from checks/issues/native-import-publication-not-current/lib.js and checks/U41/I1220/i1220.js.
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');
const {idle, outFile} = require('../../../probe');

const T = 30_000;
const REPO_ROOT = path.join(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const load = () => os.loadavg().map((x) => Number(x.toFixed(1)));
const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';
const LABELS = {
    ojs: {exportTab: 'Export Articles', exportBtn: 'Export Articles'},
    omp: {exportTab: 'Export', exportBtn: 'Export Submissions'},
    ops: {exportTab: 'Export Preprints', exportBtn: 'Export Preprints'},
};
const IMPORT_CALL = /NativeImportExportPlugin\/import(\?|$)/;

// --------------------------------------------------------------- the manager: Tools › Import/Export › "Native XML Plugin"
const tabCount = (page) => page.locator('#importExportTabs > ul > li').count();
const panelText = async (page) => flat(await page.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 700);

async function openNative(app, page) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en${NATIVE}`));
    await page.locator('#importExportTabs').waitFor({timeout: T});
    await idle(page);
}

/** Tick the submissions by title, export, download; returns the file's path. */
async function exportItems(app, page, titles) {
    await page.getByRole('tab', {name: LABELS[app.name].exportTab, exact: true}).first().click();
    const tab = page.locator('#exportSubmissions-tab');
    await tab.locator('.listPanel__item').first().waitFor({timeout: T});
    await idle(page);
    for (const title of titles) await tab.locator('.listPanel__item').filter({hasText: title}).first().locator('input[type=checkbox]').check();
    const before = await tabCount(page);
    await tab.getByRole('button', {name: LABELS[app.name].exportBtn, exact: true}).click();
    for (let i = 0; i < 120 && (await tabCount(page)) <= before; i++) await sleep(500);
    const dl = page.waitForEvent('download', {timeout: T});
    await page.locator('#importExportTabs [role="tabpanel"]:visible').first().getByRole('button', {name: 'Download Exported File'}).click();
    const file = outFile('native.xml');
    await (await dl).saveAs(file);
    return file;
}

/** The text-editor step of the Steps: the exported items repeated `times` times. */
function repeatItems(file, times, pdf) {
    const out = outFile('import.xml');
    execFileSync('php', [path.join(__dirname, 'repeat-items.php'), file, out, String(times), ...(pdf ? [pdf] : [])]);
    const count = (tag) => Number(execFileSync('grep', ['-cE', `<(${tag})[ >]`, out], {encoding: 'utf8'}));
    return {file: out, bytes: fs.statSync(out).size, items: count('article|monograph|preprint'), authors: count('author')};
}

/** "Import" tab: pick the file. */
async function chooseFile(page, file) {
    await page.getByRole('tab', {name: 'Import', exact: true}).first().click();
    await idle(page);
    const up = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 60_000});
    await page.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
    const status = (await up).status();
    await idle(page);
    return status;
}

/** Press "Import"; resolves once the request has left. `state.end` is set when it answers, `state.done` awaits that. */
async function pressImport(page) {
    const state = {start: null, end: null, status: null};
    page.on('request', (r) => { if (IMPORT_CALL.test(r.url()) && !state.start) state.start = Date.now(); });
    const before = await tabCount(page);
    state.done = page.waitForResponse((r) => IMPORT_CALL.test(r.url()), {timeout: 900_000})
        .then(async (r) => {
            state.end = Date.now();
            state.status = r.status();
            for (let i = 0; i < 120 && (await tabCount(page)) <= before; i++) await sleep(500);
            await idle(page);
            await sleep(800);
            state.text = await panelText(page);
        }).catch((e) => { state.error = flat(e.message); });
    await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
    for (let i = 0; i < 100 && !state.start; i++) await sleep(50);
    return state;
}

// --------------------------------------------------------------- the editor: the workflow's "Contributors"
const panel = (page) => page.locator('.listPanel--contributor, .contributorsListPanel, [data-cy="contributor-manager"]').first();

async function openContributors(page, origin, ctx, sub) {
    await page.goto(`${origin}/index.php/${ctx}/en/dashboard/editorial?workflowSubmissionId=${sub.id}&workflowMenuKey=publication_${sub.publicationId}_contributors`);
    await idle(page);
    await panel(page).waitFor({timeout: T});
    await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15_000}).catch(() => {});
    await idle(page);
    await sleep(600);
}

/** Each row's name and role badges. */
const readList = (page) => panel(page).locator('.listPanel__item').evaluateAll((items) => items.map((i) => ({
    name: [...i.querySelectorAll('.listPanel__itemTitle')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()).join(' '),
    badges: [...i.querySelectorAll('.pkpBadge')].filter((b) => b.getClientRects().length).map((b) => b.innerText.trim()),
})));

const form = (page) => page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();

async function openAdd(page, {given, family, email}) {
    await panel(page).getByRole('button', {name: 'Add Contributor', exact: true}).click();
    const d = form(page);
    await d.waitFor({timeout: T});
    await idle(page);
    await d.locator('input[name="givenName-en"]').fill(given);
    await d.locator('input[name="familyName-en"]').fill(family);
    await d.locator('input[name="email"]').fill(email);
    await d.locator('select[name="country"]').selectOption({label: 'Canada'});
    await d.getByRole('checkbox', {name: 'Author', exact: true}).check();
    return d;
}

async function openEdit(page, name) {
    await panel(page).locator('.listPanel__item').filter({hasText: name}).first().getByRole('button', {name: 'Edit', exact: true}).click();
    const d = form(page);
    await d.waitFor({timeout: T});
    await idle(page);
    await sleep(500);
    return d;
}

/** "Add Another Role" in the CRediT table: the nth role on offer. */
async function addCredit(page, d, index) {
    const field = d.locator('#contributor-creditRoles');
    await field.getByRole('button', {name: 'Add Another Role', exact: true}).click();
    await sleep(800);
    const row = field.locator('tbody tr').filter({has: page.locator('select')}).last();
    await row.locator('select').nth(0).selectOption({index});
}

const readForm = async (page, d) => ({
    credit: await d.locator('#contributor-creditRoles tbody tr').filter({has: page.locator('select')}).evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('select')].map((s) => (s.options[s.selectedIndex] || {}).text))),
    roles: await d.locator('input[type=checkbox][name="contributorRoles"]').evaluateAll((bs) => bs.filter((b) => b.checked).map((b) => (b.closest('label') || b).innerText.trim())),
});

/** Press a button and time the answer of the request it sends. */
async function pressAndTime(page, button, urlPart, during = async () => null) {
    const sent = Date.now();
    const resp = page.waitForResponse((r) => urlPart.test(r.url()) && r.request().method() !== 'GET', {timeout: 600_000}).catch(() => null);
    await button.click();
    const extra = await during();
    const r = await resp;
    const out = {sent, status: r && r.status(), seconds: Number(((Date.now() - sent) / 1000).toFixed(1)), request: r && `${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`, load: load()};
    if (extra) out.locks = extra;
    if (r && r.status() >= 400) out.answer = flat(await r.text().catch(() => ''), 300);
    await idle(page);
    await sleep(600);
    return out;
}

/** The lines the editor's own server logged since `from` (the reauth variant's log, or the probe server's). */
function variantLog(app, port) {
    const file = path.join(app.suiteDir, '.server-logs', `server-${port}-reauth.log`);
    const size = () => (fs.existsSync(file) ? fs.statSync(file).size : 0);
    return {
        mark: size,
        since: (from) => (fs.existsSync(file) ? fs.readFileSync(file).subarray(from).toString('utf8').split('\n').filter((l) => /1205|1213|SQLSTATE|deadlock|lock wait|\[5\d\d\]/i.test(l)).map((l) => flat(l, 900)) : []),
    };
}

/** Who waits on what, read from the database as root while the save waits (MySQL and MariaDB lines only). */
function lockState(line) {
    const root = (q) => execFileSync('node', [path.join(REPO_ROOT, 'bin/db-server.js'), 'sql', line, q], {encoding: 'utf8'}).trim().split('\n').filter(Boolean).map((l) => flat(l, 600));
    if (line === 'mariadb') {
        return {
            waits: root('select r.trx_query, l.lock_mode, l.lock_type, l.lock_table, l.lock_index, l.lock_data from information_schema.innodb_lock_waits w join information_schema.innodb_trx r on r.trx_id = w.requesting_trx_id join information_schema.innodb_locks l on l.lock_id = w.requested_lock_id'),
        };
    }
    return {
        waits: root('select r.trx_query, l.lock_mode, l.lock_status, l.object_name, l.index_name, l.lock_data, b.lock_mode, b.lock_data from performance_schema.data_lock_waits w join information_schema.innodb_trx r on r.trx_id = w.requesting_engine_transaction_id join performance_schema.data_locks l on l.engine_lock_id = w.requesting_engine_lock_id join performance_schema.data_locks b on b.engine_lock_id = w.blocking_engine_lock_id'),
        gapsHeld: root("select object_name, index_name, lock_mode, sum(lock_data = 'supremum pseudo-record') as at_the_end, count(*) from performance_schema.data_locks where lock_type = 'RECORD' and lock_status = 'GRANTED' and (lock_mode like '%GAP%' and lock_mode not like '%REC_NOT_GAP%' or lock_data = 'supremum pseudo-record' or lock_mode in ('X', 'S')) group by object_name, index_name, lock_mode"),
    };
}

module.exports = {T, sleep, flat, load, openNative, exportItems, repeatItems, chooseFile, pressImport, openContributors, readList, form, openAdd, openEdit, addCredit, readForm, pressAndTime, variantLog, lockState, panel};
