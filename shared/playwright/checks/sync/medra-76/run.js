// PR review of pkp/medra#76 (medra#77 on stable-3_5_0, #78 on main; bozana): the issue's four cases on one OJS
// dataset fleet with the mEDRA plugin, its [proxy] on the stand-in (../pkp-lib-13508/crossref-stub.js), which here
// also answers mEDRA's web service (www.medra.org/servlet/ws/medraWS) the way the current step asks:
//   1. remote galley: work 1 gets a remote galley (a URL with a query string); its XML (schema check on) and deposit
//   2. license URL: work 17's license URL gets `&`; its XML (the <License> text, the schema check) and deposit
//   3. connection errors, each a deposit of 17 and the DOI's status and message after it: mEDRA answers 500 with an
//      empty body; 200 with an empty body; 500 with a SOAP fault (the path the PR keeps); 503 with a plain-text
//      body; closes the connection without an answer; cannot be reached (the proxy answers the CONNECT 502)
//   4. a successful deposit of 17 after the errors (the message is cleared)
//   5. missing credentials: the password, then both, emptied; a deposit of 17 each time
// setup, deposit and read are ../pkp-lib-14039/drive.php's; galley, license, creds and xml this folder's.
// Usage: node run.js --root <app root> --config <fleet config> --label <name> [--port <n>]
// Facts: .reports/medra-76/<label>/facts.json, the stand-in's log and the deposited files beside it.
const fs = require('fs');
const path = require('path');
const {spawn, spawnSync} = require('child_process');
const {startStub, fetchSchemas} = require('../pkp-lib-13508/crossref-stub.js');

const REPO = path.resolve(__dirname, '../../../../..');
const args = process.argv.slice(2);
const opt = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback);
const root = path.resolve(opt('--root'));
const config = path.resolve(opt('--config'));
const label = opt('--label');
const port = Number(opt('--port', 8770 + 10 * Number(process.env.PKP_E2E_SLOT || 0) + 1));
const out = path.join(REPO, '.reports/medra-76', label);
const stubDir = path.join(REPO, '.reports/pr-13507/stub');
const MEDRA_SCHEMA = 'http://www.medra.org/schema/onix/DOIMetadata/2.0/ONIX_DOIMetadata_2.0.xsd';
const REMOTE = 'https://example.org/fulltext?id=1&format=pdf';
const LICENSE = 'https://example.org/license?a=1&b=2';

const soap = (inner) => '<?xml version="1.0" encoding="UTF-8"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/" '
    + `xmlns:med="http://www.medra.org"><SOAP-ENV:Body>${inner}</SOAP-ENV:Body></SOAP-ENV:Envelope>`;
// written to the shapes MedraWebservice::doRequest() reads, not captured from mEDRA
const ANSWERS = {
    ok: {status: 200, type: 'text/xml', body: soap('<med:uploadResponse><med:returnCode>success</med:returnCode></med:uploadResponse>')},
    empty500: {status: 500, type: 'text/xml', body: ''},
    empty200: {status: 200, type: 'text/xml', body: ''},
    fault: {status: 500, type: 'text/xml', body: soap('<SOAP-ENV:Fault><faultcode>SOAP-ENV:Client</faultcode><faultstring>e2e stand-in: authentication failed</faultstring></SOAP-ENV:Fault>')},
    text503: {status: 503, type: 'text/plain', body: 'Service Unavailable\n'},
    destroy: {destroy: true},
};

(async () => {
    fs.mkdirSync(out, {recursive: true});
    // the schema and what it includes; mEDRA itself answers 404 for DOIMetadata2.0_Citations.xsd, which the copy then
    // lacks as the site does (libxml reports it at every validation, here as there)
    for (const file of ['ONIX_DOIMetadata_2.0.xsd', 'ONIX_XHTML_Subset.xsd', 'ONIX_BookProduct_CodeLists.xsd', 'ONIX_DOICitations_2.0.xsd', 'DOIMetadata2.0_Citations.xsd']) {
        try {
            await fetchSchemas(stubDir, new URL(file, MEDRA_SCHEMA).href);
        } catch (e) {
            console.log(`[medra-76 ${label}] schema copy: ${e.message}`);
        }
    }
    let answer = 'ok';
    let deposited = 0;
    const handle = (method, address, body) => {
        if (!/medra\.org\/servlet\/ws\//.test(address)) return null;
        const xml = (/<ONIXDOISerialArticleWorkRegistrationMessage[\s\S]*?<\/ONIXDOISerialArticleWorkRegistrationMessage>/.exec(body) || [''])[0];
        const n = ++deposited;
        fs.mkdirSync(path.join(out, 'deposits'), {recursive: true});
        fs.writeFileSync(path.join(out, 'deposits', `medra-${n}.txt`), body);
        const doi = (/<DOI>([^<]*)<\/DOI>/.exec(xml) || [])[1] || '?';
        const lic = (/<License>[^<]*<\/License>|<License\/>/.exec(xml) || ['no <License>'])[0];
        const a = ANSWERS[answer];
        return a.destroy ? a : {...a, note: `(mEDRA stand-in: ${answer}) #${n} doi=${doi} ${lic}`};
    };
    const stub = await startStub({dir: stubDir, port, logFile: path.join(out, 'stub.log'), depositDir: path.join(out, 'crossref-deposits'), handle});
    const facts = {label, root, port, git: {}, steps: []};
    for (const [k, dir] of [['app', '.'], ['lib/pkp', 'lib/pkp'], ['medra', 'plugins/generic/medra']]) {
        const r = spawnSync('git', ['-C', path.join(root, dir), 'log', '-1', '--format=%h %s'], {encoding: 'utf8'});
        facts.git[k] = r.status === 0 ? r.stdout.trim() : null;
    }
    const php = (script, a) => new Promise((resolve) => {
        const child = spawn('php', [script, ...a], {
            cwd: root, env: {...process.env, PKP_CONFIG_FILE: config, PHP_INI_SCAN_DIR: `:${path.join(stubDir, 'php')}`},
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => (stdout += d));
        child.stderr.on('data', (d) => (stderr += d));
        child.on('close', (status) => resolve({status, stdout, stderr}));
    });
    const OLD = path.join(__dirname, '../pkp-lib-14039/drive.php');
    const OWN = path.join(__dirname, 'drive.php');
    const drive = async (name, script, ...a) => {
        const mark = stub.mark();
        const r = await php(script, a);
        let json = null;
        try {
            json = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
        } catch (e) {
            json = {unparsed: r.stdout.slice(-2000)};
        }
        const received = stub.since(mark).map((l) => l.replace(/^\S+ /, '')).filter((l) => !/\/schema|^CONNECT .* 200|^\[stub\]/.test(l));
        const step = {name, answer, args: a, exit: r.status, json, received,
            stderr: (r.stderr || '').split('\n').filter((l) => /Fatal|Uncaught|TypeError|Warning|Error/.test(l)).slice(0, 6)};
        facts.steps.push(step);
        const doi = json && json.dois ? Object.entries(json.dois).map(([id, d]) => `${id}:${d.map((x) => x.status).join(',')}`).join(' ') : '';
        const msg = json && json.doiSettings ? Object.values(json.doiSettings).flat().filter((s) => /failedMsg/.test(s.setting_name)).map((s) => JSON.stringify(String(s.setting_value).slice(0, 140))).join(' ') : '';
        const handled = json && json.handled ? JSON.stringify(json.handled).slice(0, 220) : '';
        console.log(`[medra-76 ${label}] ${name}: exit ${r.status}; ${handled} status ${doi} msg ${msg || '-'}; received ${JSON.stringify(received).slice(0, 300)}`);
        return step;
    };
    const ctx = 'publicknowledge';
    await drive('setup', OLD, 'setup', ctx, 'medraplugin');

    // 1. remote galley
    await drive('remote galley on 1', OWN, 'galley', ctx, '1', REMOTE);
    await drive('xml 1 (remote galley)', OWN, 'xml', ctx, '1');
    await drive('deposit 1 (remote galley)', OLD, 'deposit', ctx, '1');

    // 2. license URL with &
    await drive('license on 17', OWN, 'license', ctx, '17', LICENSE);
    await drive('xml 17 (license &)', OWN, 'xml', ctx, '17');
    await drive('deposit 17 (license &)', OLD, 'deposit', ctx, '17');

    // 3. connection errors
    for (const a of ['empty500', 'empty200', 'fault', 'text503', 'destroy']) {
        answer = a;
        await drive(`deposit 17, mEDRA ${a}`, OLD, 'deposit', ctx, '17');
    }
    answer = 'ok';
    stub.setRefused(['www.medra.org']);
    await drive('deposit 17, mEDRA unreachable (CONNECT 502)', OLD, 'deposit', ctx, '17');
    stub.setRefused([]);

    // 4. success after the errors
    await drive('deposit 17, mEDRA ok again', OLD, 'deposit', ctx, '17');

    // 5. missing credentials
    await drive('password emptied', OWN, 'creds', ctx, 'E2E.USER', '-');
    await drive('deposit 17, no password', OLD, 'deposit', ctx, '17');
    await drive('both emptied', OWN, 'creds', ctx, '-', '-');
    await drive('deposit 17, no credentials', OLD, 'deposit', ctx, '17');

    fs.writeFileSync(path.join(out, 'facts.json'), JSON.stringify(facts, null, 2));
    await stub.close();
    console.log(`[medra-76 ${label}] facts ${path.relative(REPO, path.join(out, 'facts.json'))}`);
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
