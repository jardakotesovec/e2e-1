// PR review of pkp/pkp-lib#14039: drive.php's sequence for DataCite and mEDRA on one OJS dataset fleet, with the
// stand-in (../pkp-lib-13508/crossref-stub.js) as the fleet's proxy, started here on the port side.sh points the
// fleet's [proxy] at. Crossref is ../pkp-lib-13508/walk.js's (side.sh runs it on 3.5).
//   1. the issue's step 2: the first author of work 17 loses the given name
//   2. DataCite: "Export DOIs" of works 1 and 17 with both files invalid (an empty <publisher>, drive.php
//      --blank-publisher); "Deposit DOIs" of 17 (invalid) then 1 (valid) in one process; then, with the schema
//      switched off (503) as when DataCite's site cannot be reached (the test installs' state), "Export DOIs" of 1
//      and 17 and "Deposit DOIs" of 17 (invalid) again
//   3. mEDRA (when the plugin is installed): "Export DOIs" of 17 and 1; "Deposit DOIs" of 17 then 1; then 17 again
//      with the schema switched off; then work 1 gets two references (drive.php break … cite), and its export and
//      deposit
//   4. Crossref: "Deposit DOIs" of 17 (invalid) then 1 (valid), then the same and an "Export DOIs" of 1 with
//      w3.org's schema files refused (503) while crossref.org's are served
// Every step: drive.php's JSON and what the stand-in received meanwhile (the deposits; schema fetches left out).
// Usage: node run.js --root <app root> --config <fleet config> --label <name> [--port <n>] [--no-medra]
// Facts: .reports/pr-14039/<label>/facts.json, the stand-in's log beside it.
const fs = require('fs');
const path = require('path');
const {spawn, spawnSync} = require('child_process');
const {startStub} = require('../pkp-lib-13508/crossref-stub.js');

const REPO = path.resolve(__dirname, '../../../../..');
const args = process.argv.slice(2);
const opt = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback);
const root = path.resolve(opt('--root'));
const config = path.resolve(opt('--config'));
const label = opt('--label');
const port = Number(opt('--port', 8770 + 10 * Number(process.env.PKP_E2E_SLOT || 0) + 1));
const withMedra = !args.includes('--no-medra') && fs.existsSync(path.join(root, 'plugins/generic/medra/version.xml'));
const out = path.join(REPO, '.reports/pr-14039', label);
const stubDir = path.join(REPO, '.reports/pr-13507/stub');

(async () => {
    fs.mkdirSync(out, {recursive: true});
    const stub = await startStub({dir: stubDir, port, logFile: path.join(out, 'stub.log'), depositDir: path.join(out, 'deposits')});
    const facts = {label, root, port, git: {}, steps: []};
    for (const [k, dir] of [['app', '.'], ['lib/pkp', 'lib/pkp'], ['ui-library', 'lib/ui-library'], ['crossref', 'plugins/generic/crossref'], ['medra', 'plugins/generic/medra']]) {
        const r = spawnSync('git', ['-C', path.join(root, dir), 'log', '-1', '--format=%h %s'], {encoding: 'utf8'});
        facts.git[k] = r.status === 0 ? r.stdout.trim() : null;
    }
    // async: the stand-in answers from this process, so PHP must not block it
    const php = (a) => new Promise((resolve) => {
        const child = spawn('php', [path.join(__dirname, 'drive.php'), ...a], {
            cwd: root, env: {...process.env, PKP_CONFIG_FILE: config, PHP_INI_SCAN_DIR: `:${path.join(stubDir, 'php')}`},
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => (stdout += d));
        child.stderr.on('data', (d) => (stderr += d));
        child.on('close', (status) => resolve({status, stdout, stderr}));
    });
    const drive = async (name, ...a) => {
        const mark = stub.mark();
        const r = await php(a);
        let json = null;
        try {
            json = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
        } catch (e) {
            json = {unparsed: r.stdout.slice(-2000)};
        }
        const received = stub.since(mark).map((l) => l.replace(/^\S+ /, '')).filter((l) => !/\/schemas\/|schema copy|^CONNECT|^\[stub\] schemas/.test(l));
        const step = {name, args: a, exit: r.status, json, received, stderr: (r.stderr || '').split('\n').filter((l) => /Fatal|Uncaught|TypeError|Error:/.test(l)).slice(0, 5)};
        facts.steps.push(step);
        console.log(`[14039 ${label}] ${name}: exit ${r.status}; received ${JSON.stringify(received)}`);
        return step;
    };
    const ctx = 'publicknowledge';
    await drive('break 17 given', 'break', ctx, '17', 'given');

    await drive('datacite setup', 'setup', ctx, 'dataciteplugin');
    await drive('datacite export 1+17 both invalid', 'export', ctx, '1', '17', '--blank-publisher');
    await drive('datacite deposit 17 invalid then 1 valid', 'deposit', ctx, '17', '1', '--blank-publisher=17');
    stub.setSchemas(false);
    await drive('datacite export 1+17, schema unreachable', 'export', ctx, '1', '17');
    await drive('datacite deposit 17 invalid, schema unreachable', 'deposit', ctx, '17', '--blank-publisher=17');
    stub.setSchemas(true);

    // the 3.5 regression reader's hunch: Crossref's schema imports xml.xsd and MathML from w3.org, which can refuse
    // them (pkp/pkp-lib#13842's 429s) while crossref.org answers. Does a valid file still go out, an invalid one not?
    await drive('crossref setup', 'setup', ctx, 'crossrefplugin');
    await drive('crossref deposit 17 invalid then 1 valid', 'deposit', ctx, '17', '1');
    stub.setBlocked(['www.w3.org']);
    await drive('crossref deposit 17 invalid then 1 valid, w3.org refused', 'deposit', ctx, '17', '1');
    await drive('crossref export 1 valid, w3.org refused', 'export', ctx, '1');
    stub.setBlocked([]);

    if (withMedra) {
        await drive('medra setup', 'setup', ctx, 'medraplugin');
        await drive('medra export 17+1', 'export', ctx, '17', '1');
        await drive('medra deposit 17 then 1', 'deposit', ctx, '17', '1');
        stub.setSchemas(false);
        await drive('medra deposit 17, schema unreachable', 'deposit', ctx, '17');
        stub.setSchemas(true);
        // the regression reader's S1: a work with references (the file's CitationList)
        await drive('cite 1', 'break', ctx, '1', 'cite');
        await drive('medra export 1 with references', 'export', ctx, '1');
        await drive('medra deposit 1 with references', 'deposit', ctx, '1');
    }
    fs.writeFileSync(path.join(out, 'facts.json'), JSON.stringify(facts, null, 2));
    await stub.close();
    console.log(`[14039 ${label}] facts ${path.relative(REPO, path.join(out, 'facts.json'))}`);
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
