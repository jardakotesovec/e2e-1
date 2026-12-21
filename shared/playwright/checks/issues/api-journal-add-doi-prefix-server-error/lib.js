// Helpers of walk.js (pkp/pkp-lib#14080 issue walk). setApiKeySecret, createApiKey, curl and countContexts are
// copies of shared/playwright/checks/issues/api-journal-add-without-required-fields/lib.js, so this folder
// stands alone. Requiring this file runs nothing.
const path = require('path');
const fs = require('fs');
const {execFileSync} = require('child_process');
const {sql} = require('../../../probe');

const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

/** Per app: the Hosted list's words (the U59 suites' LABELS). */
const LABELS = {
    ojs: {hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal'},
    omp: {hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press'},
    ops: {hosted: 'Hosted Servers', table: 'Servers', create: 'Create Server'},
};

/** The issue's body: the fields a journal add needs, for `urlPath`, plus `extra`. */
function body(urlPath, extra = {}) {
    return {
        urlPath,
        name: {en: `${urlPath} journal`},
        primaryLocale: 'en',
        supportedLocales: ['en'],
        contactName: 'Daniel Barnes',
        contactEmail: 'dbarnes@mailinator.com',
        ...extra,
    };
}

/**
 * Set `api_key_secret` in the dataset fleet's config (the dataset leaves it empty, so no API key can be
 * made); every reset rewrites the config, so call it after each reset. A team install sets it in
 * config.inc.php, section [security].
 */
function setApiKeySecret(app, secret = 'lt1221e-api-key-secret-for-testing') {
    const REPO = path.resolve(__dirname, '../../../../..');
    const file = path.resolve(REPO, app.configFile);
    const after = fs.readFileSync(file, 'utf8').replace(/^api_key_secret\s*=.*$/m, `api_key_secret = "${secret}"`);
    fs.writeFileSync(file, after);
    return (after.match(/^api_key_secret\s*=.*$/m) || [])[0];
}

/** Profile > "API Key" > "Create API Key" (when none exists yet), and the key the box shows. */
async function createApiKey(page, app) {
    const {ProfilePage} = require('../../../pages/ProfilePage.js');
    const prof = new ProfilePage(page, app.contextPath);
    await prof.goto('apiKey');
    if (!(await prof.apiKeyBox().inputValue().catch(() => '')).includes('.')) await prof.createApiKey();
    return prof.apiKeyBox().inputValue();
}

/** One REST API call with curl, as a developer sends it: the Bearer key, a JSON body. */
function curl(method, url, token, data) {
    const args = ['-s', '-o', '-', '-w', '\n%{http_code}', '-X', method, '-H', `Authorization: Bearer ${token}`, '-H', 'Accept: application/json'];
    if (data !== undefined) args.push('-H', 'Content-Type: application/json', '--data-binary', JSON.stringify(data));
    args.push(url);
    const out = execFileSync('curl', args, {encoding: 'utf8', timeout: 60_000});
    const i = out.lastIndexOf('\n');
    const text = out.slice(0, i);
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {}
    if (json && typeof json === 'object' && json.trace) json = {...json, trace: `(${json.trace.length} frames)`};
    return {status: Number(out.slice(i + 1)), json, text: json ? null : text.slice(0, 600)};
}

/** An answer, short: the status and the errors (or the error), or the stored record's DOI fields. */
function answer(r) {
    const j = r.json || {};
    if (r.status >= 300) return {status: r.status, body: r.json || r.text};
    return {status: r.status, id: j.id, urlPath: j.urlPath, enableDois: j.enableDois, doiPrefix: j.doiPrefix};
}

/** The context table's rows count. */
const countContexts = (app) => Number(sql(app, `select count(*) from ${app.contextTables.table}`));

/** The stored context of `urlPath`: its id and DOI settings (null when none). */
function stored(app, urlPath) {
    const {table, id, settings} = app.contextTables;
    const cid = sql(app, `select ${id} from ${table} where path = '${urlPath}'`);
    if (!cid) return null;
    const s = sql(app, `select setting_name || '=' || coalesce(setting_value, '(null)') from ${settings} where ${id} = ${cid} and setting_name in ('enableDois', 'doiPrefix') order by 1`);
    return {id: Number(cid), settings: s.split('\n').filter(Boolean)};
}

module.exports = {flat, LABELS, body, setApiKeySecret, createApiKey, curl, answer, countContexts, stored};
