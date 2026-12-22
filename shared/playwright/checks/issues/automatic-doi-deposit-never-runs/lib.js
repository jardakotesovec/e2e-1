// Helpers for walk.js (issue report pkp-lib-14036). Runs nothing when required.
// configPath and the config edit follow checks/issues/preprint-deposit-job-tool-site-address/lib.js;
// depositAll is copied from checks/issues/deposit-without-doi-reports-success/lib.js.
const fs = require('fs');
const path = require('path');
const {execFileSync, spawnSync} = require('child_process');
const {expect} = require('@playwright/test');

const REPO = path.resolve(__dirname, '../../../../..');
const T = 30_000;
const PLUGIN = 'standInAgency';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const configPath = (app) => (path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile));

/** Packs standInAgency/ as `<dir>/standInAgency.tar.gz`, the archive "Upload A New Plugin" takes. */
function packStandIn(dir) {
    fs.mkdirSync(dir, {recursive: true});
    const file = path.join(dir, `${PLUGIN}.tar.gz`);
    execFileSync('tar', ['-czf', file, '-C', __dirname, PLUGIN]);
    return file;
}

/** Removes the installed stand-in's folder from the checkout (the fleet's database goes with its reset). */
function removeStandIn(app) {
    const dir = path.join(app.root, 'plugins/generic', PLUGIN);
    fs.rmSync(dir, {recursive: true, force: true});
    return !fs.existsSync(dir);
}

/** `php lib/pkp/tools/scheduler.php <args>` in the app root under the install's config. */
function scheduler(app, args) {
    const r = spawnSync('php', ['lib/pkp/tools/scheduler.php', ...args], {
        cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: configPath(app), COLUMNS: '160'}, encoding: 'utf8', timeout: 120_000,
    });
    const clean = (s) => String(s || '').replace(/\x1b\[[0-9;]*m/g, '').trim();
    return {code: r.status, out: clean(r.stdout), err: clean(r.stderr)};
}

/** The task classes `scheduler.php list` names, one per line. */
function scheduledTasks(app) {
    const r = scheduler(app, ['list']);
    return {code: r.code, err: flat(r.err, 300), tasks: (r.out.match(/(?:PKP|APP)\\[A-Za-z\\]+/g) || [])};
}

/** The install's `files_dir`. */
function filesDir(app) {
    const cfg = fs.readFileSync(configPath(app), 'utf8');
    return (cfg.match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
}

/** The scheduled tasks' own log files (`files_dir/scheduledTaskLogs/<Task>-<id>-<date>.log`). */
function taskLogs(app) {
    const dir = path.join(filesDir(app), 'scheduledTaskLogs');
    return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

/**
 * Makes a minute close by the schedule's midnight, so the daily tasks fall
 * due without waiting for the night. `main` builds its schedule from
 * `[general] timezone` (any offset): the next whole minute, set in the
 * install's config. 3.5's web task runner takes PHP's own `date.timezone`
 * (its schedule is built before `[general] time_zone` is applied), so the
 * probe server is started with a zone whose midnight is near, in an ini
 * file, and WALK_ZONE names that zone (walk.js, head). Returns the minute
 * and `restore()`.
 */
function midnightSoon(app) {
    if (app.line && app.line !== 'main') {
        const zone = process.env.WALK_ZONE;
        if (!zone) throw new Error('3.5: set WALK_ZONE to the date.timezone the probe server runs with');
        const clock = new Intl.DateTimeFormat('en-GB', {timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
        const at = new Date(Date.now() + 20_000);
        at.setUTCSeconds(0, 0);
        do at.setUTCMinutes(at.getUTCMinutes() + 1); while (clock.format(at) !== '00:00');
        return {at, zone, restore: () => {}};
    }
    const file = configPath(app);
    const before = fs.readFileSync(file, 'utf8');
    const at = new Date(Date.now() + 75_000);
    at.setUTCSeconds(0, 0);
    at.setUTCMinutes(at.getUTCMinutes() + 1);
    const pad = (n) => String(n).padStart(2, '0');
    const mins = at.getUTCHours() * 60 + at.getUTCMinutes();
    const zone = mins <= 720 ? `-${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`
        : `+${pad(Math.floor((1440 - mins) / 60))}:${pad((1440 - mins) % 60)}`;
    fs.writeFileSync(file, before.replace(/^time_zone\s*=.*$/m, (l) => `${l}\ntimezone = "${zone}"`));
    return {at, zone, restore: () => fs.writeFileSync(file, before)};
}

/**
 * Press "Deposit All" above the DOIs list and confirm its window with
 * "Deposit all DOIs"; returns {status, window}.
 */
async function depositAll(page, dois) {
    await dois.depositAllButton().click();
    const dialog = dois.dialog('Deposit all DOIs');
    await expect(dialog).toBeVisible({timeout: T});
    const window = flat(await dialog.innerText());
    const acted = page.waitForResponse((r) => /\/api\/v1\/dois\/depositAll/.test(r.url()) && r.request().method() !== 'GET', {timeout: T});
    await dialog.getByRole('button', {name: 'Deposit all DOIs', exact: true}).click();
    const response = await acted;
    return {status: response.status(), window};
}

module.exports = {PLUGIN, sleep, flat, packStandIn, removeStandIn, scheduler, scheduledTasks, taskLogs, midnightSoon, depositAll};
