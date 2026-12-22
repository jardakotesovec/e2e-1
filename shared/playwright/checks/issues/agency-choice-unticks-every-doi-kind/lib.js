// Helpers for walk.js (issue report U45 A19). Runs nothing when required.
// Copied from checks/issues/automatic-doi-deposit-never-runs/lib.js.
const path = require('path');
const {spawnSync} = require('child_process');

const REPO = path.resolve(__dirname, '../../../../..');
const configPath = (app) => (path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile));

/** `php lib/pkp/tools/scheduler.php <args>` in the app root under the install's config. */
function scheduler(app, args) {
    const r = spawnSync('php', ['lib/pkp/tools/scheduler.php', ...args], {
        cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: configPath(app), COLUMNS: '160'}, encoding: 'utf8', timeout: 120_000,
    });
    const clean = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '').trim();
    return {code: r.status, out: clean(r.stdout), err: clean(r.stderr)};
}

/** The task classes `scheduler.php list` names. */
function scheduledTasks(app) {
    const r = scheduler(app, ['list']);
    return {code: r.code, err: r.err.slice(0, 300), tasks: (r.out.match(/(?:PKP|APP)\\[A-Za-z\\]+/g) || [])};
}

module.exports = {scheduler, scheduledTasks};
