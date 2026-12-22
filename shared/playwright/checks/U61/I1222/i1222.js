// U61 claim check, chunk I1222 (housekeeping 2026-12-22): the incidentals row of 2026-12-22 on the hour the daily routine
// tasks run, and the spec lines it bears on: Rules 20 and 21 and Settings bullet 5 of docs/specs/U61-system-administration.md.
// OJS and OMP `main` on a dataset fleet (its configuration has `task_runner = On`, `task_runner_interval = 60`,
// `time_zone = UTC`); the campaign fleet has the runner off. The script edits the fleet's own configuration file
// (config.test.ds<n>.inc.php) and puts it back at the end of every part, also after a failure. Failed jobs are the test
// API's (`createJob({state: 'failed'})`), their dates then set in the database.
//
// Parts, in this order (PART=zone,miss,hit,interval,off,jobs narrows):
//   zone      `[general] time_zone` = the zone whose midnight is the next full UTC hour (ZONES), nothing else changed:
//             System Information's rows; the scheduler tool's "Next Due"; one page opened 3 s into that zone's 00:00
//             minute, and one a minute for the two minutes after; the task logs written; "View Failed Jobs" after.
//             It waits for the hour, so start it at about five minutes to (skipped when more than 25 minutes away)
//   miss      the undocumented key `[general] timezone` set beside it so that the schedule's midnight falls in a minute
//             close by (as midnightSoon of checks/issues/automatic-doi-deposit-never-runs/lib.js does): no page opened in
//             that minute, one opened in the minute after and one a minute later; the task logs
//   hit       the same, a page opened in that minute: the task logs, and which of three failed jobs are left (failed 181
//             days, 180 days and 3 hours, and 179 days ago); once with `time_zone` in the zone's first hour of the day
//             (hit-early), once with it at 14 hours ahead of UTC, in the evening (hit-late)
//   interval  a page every 10 s for 130 s: the task logs and their times
//   off       `task_runner = Off`: a page every 25 s for 75 s: the task logs
//   jobs      `job_runner = Off` with `process_jobs_at_task_scheduler` Off, then On: a waiting job (the test API's, put on
//             the default queue in the database), a page every 25 s for 75 s: is it still on the Jobs page
// Run from the repo root, OJS and OMP, twice each (one run per hour), on dataset fleet 4 prepared with
//   npm run fleet-prep -- --feature U61-ds --dataset 4 --reset --notes U61
// under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U61-ds PROBE_AGENT=ccI1222 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U61/I1222/i1222.js        (the same with omp, and PROBE_RUN=r2)
// Outputs: .reports/U61-ds/ccI1222/u61i1222-<nnn>-<label>-<run>-<app>.json/.png, facts-<run>-<app>.json. No other script or
// file is read. No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {forEachApp, launch, signIn, screen, shot, record, note, idle, sql} = require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const RUN = process.env.PROBE_RUN || 'r0';
const PARTS = (process.env.PART || 'zone,miss,hit,interval,off,jobs').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
// by the UTC hour of their midnight, no daylight saving
const ZONES = {3: 'America/Argentina/Buenos_Aires', 4: 'America/La_Paz', 5: 'America/Bogota', 6: 'America/Costa_Rica', 7: 'America/Phoenix', 8: 'Pacific/Pitcairn', 10: 'Pacific/Honolulu', 11: 'Pacific/Pago_Pago',
    12: 'Etc/GMT+12', 13: 'Pacific/Fiji', 14: 'Pacific/Guadalcanal', 15: 'Asia/Tokyo', 16: 'Asia/Singapore', 17: 'Asia/Jakarta', 18: 'Asia/Dhaka', 19: 'Asia/Karachi', 20: 'Asia/Dubai', 21: 'Asia/Riyadh', 22: 'Africa/Johannesburg', 23: 'Africa/Lagos'};
const pad = (n) => String(n).padStart(2, '0');

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('i1222.js edits the install\'s configuration: run it on a dataset fleet');
    const N = app.name;
    const {JobsPage, FailedJobsPage} = require('../../../pages/AdminPages.js');
    const cp = app.contextPath;
    const log = (...a) => console.log(`[${RUN} ${N}]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 2500)); };

    const file = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
    const before = fs.readFileSync(file, 'utf8');
    const line = (re) => (before.match(re) || [])[0];
    fact('config', {file: path.basename(file), time_zone: line(/^time_zone\s*=.*$/m), timezone: line(/^timezone\s*=.*$/m) || '(no such key)',
        task_runner: line(/^task_runner\s*=.*$/m), interval: line(/^task_runner_interval\s*=.*$/m), after: line(/^delete_failed_jobs_after\s*=.*$/m),
        comment: flat((before.match(/((?:^;.*\n)+)time_zone\s*=/m) || [])[1])});
    const restore = () => fs.writeFileSync(file, before);
    const setConfig = ({zone, timezone, runner, jobRunner, process: proc}) => {
        let t = before;
        if (zone || timezone) t = t.replace(/^time_zone\s*=.*$/m, `time_zone = "${zone || 'UTC'}"${timezone ? `\ntimezone = "${timezone}"` : ''}`);
        if (runner) t = t.replace(/^task_runner\s*=.*$/m, `task_runner = ${runner}`);
        if (jobRunner) t = t.replace(/^job_runner\s*=.*$/m, `job_runner = ${jobRunner}`);
        if (proc) t = t.replace(/^process_jobs_at_task_scheduler\s*=.*$/m, `process_jobs_at_task_scheduler = ${proc}`);
        fs.writeFileSync(file, t);
    };
    const filesDir = (before.match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
    const logDir = path.join(filesDir, 'scheduledTaskLogs');
    const logs = () => (fs.existsSync(logDir) ? fs.readdirSync(logDir) : []);
    // new logs since `had`: the task and the UTC second its file was written
    const since = (had) => logs().filter((f) => !had.has(f)).map((f) => ({task: f.replace(/-[0-9a-f]{10,}.*$/i, ''), at: fs.statSync(path.join(logDir, f)).mtime.toISOString().slice(11, 19)})).sort((a, b) => a.at.localeCompare(b.at));
    const scheduler = () => {
        const r = spawnSync('php', ['lib/pkp/tools/scheduler.php', 'list'], {cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: file, COLUMNS: '200'}, encoding: 'utf8', timeout: 120_000});
        return {at: new Date().toISOString().slice(11, 19), daily: String(r.stdout).replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter((l) => /^\s*0 0 \*/.test(l)).map((l) => flat(l.replace(/\.{3,}/, ' '), 160))};
    };
    /** The schedule's midnight in the next whole minute at least 80 s away, as an offset. */
    const nearMidnight = () => {
        const at = new Date(Date.now() + 80_000);
        at.setUTCSeconds(0, 0); at.setUTCMinutes(at.getUTCMinutes() + 1);
        const mins = at.getUTCHours() * 60 + at.getUTCMinutes();
        const off = mins <= 720 ? `-${pad(Math.floor(mins / 60))}:${pad(mins % 60)}` : `+${pad(Math.floor((1440 - mins) / 60))}:${pad((1440 - mins) % 60)}`;
        return {at, off};
    };
    const until = async (t) => { const ms = t - Date.now(); if (ms > 0) await sleep(ms); };

    const {page, close} = await launch(app);
    let n = 0;
    const snap = async (name) => {
        const label = `u61i1222-${String(++n).padStart(3, '0')}-${name}`;
        const s = await screen(page).catch((e) => ({error: flat(e.message, 200)}));
        record(label, s); await shot(page, label).catch(() => {});
        return {label: `${label}-${RUN}-${N}`, main: s.text && s.text.main};
    };
    const visit = async () => { const r = await page.goto(app.url(`/index.php/${cp}/en/about`)); await sleep(500); return {at: new Date().toISOString().slice(11, 19), status: r && r.status()}; };
    const away = () => page.goto('about:blank');

    /** Three failed jobs, dated in the install's zone (the app stores the date in its own zone's clock). */
    const AGES = {d181: '181 days', d180h3: '180 days 3 hours', d179: '179 days'};
    const seedJobs = async (zone) => {
        const ids = {};
        for (const [k, age] of Object.entries(AGES)) {
            const j = await app.api.createJob({state: 'failed'});
            ids[k] = Number(j.id);
            sql(app, `update failed_jobs set failed_at = date_trunc('second', (now() at time zone '${zone}') - interval '${age}') where id = ${ids[k]}`);
        }
        return {ids, dates: sql(app, `select id||' '||failed_at from failed_jobs where id in (${Object.values(ids).join(',')}) order by id`).split('\n')};
    };
    const failedPage = async (ids, label) => {
        const p = new FailedJobsPage(page);
        await page.goto(app.url('/index.php/index/en/admin/failedJobs')); await idle(page); await sleep(1500);
        const o = {snap: (await snap(label)).label, listed: {}};
        for (const [k, id] of Object.entries(ids)) o.listed[k] = await p.row(id).count().catch(() => null);
        o.stored = sql(app, `select id from failed_jobs where id in (${Object.values(ids).join(',')}) order by id`).split('\n').filter(Boolean).length;
        return o;
    };
    const part = async (name, fn) => {
        try { fact(name, await fn()); } catch (e) { facts.failed[name] = flat(e.stack || e.message, 800); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, facts.failed[name]); } finally { restore(); }
    };

    try {
        await signIn(page, 'admin', {contextPath: cp}); await idle(page);

        const next = new Date(); next.setUTCMinutes(0, 0, 0); next.setUTCHours(next.getUTCHours() + 1);
        // the lock is held while the zone part waits, so it is left out of a run started more than 25 minutes to the hour
        const zoneNow = PARTS.includes('zone') && next.getTime() - Date.now() < 25 * 60_000;
        const early = ZONES[zoneNow ? next.getUTCHours() : new Date().getUTCHours()];

        if (PARTS.includes('zone') && !zoneNow) fact('zoneSkipped', new Date().toISOString());
        if (zoneNow) await part('zone', async () => {
            const o = {zone: early, midnightUtc: next.toISOString()};
            if (!early) throw new Error(`no zone for the hour ${next.getUTCHours()}`);
            setConfig({zone: early});
            await page.goto(app.url('/index.php/index/en/admin/systemInfo')); await idle(page);
            o.systemInfo = (await page.locator('tr').filter({hasText: /zone/i}).allInnerTexts()).map((x) => flat(x, 120));
            o.systemInfoSnap = (await snap('zone-system-info')).label;
            o.nextDue = scheduler();
            const jobs = await seedJobs(early); o.jobs = jobs.dates;
            o.before = await failedPage(jobs.ids, 'zone-failed-before');
            await away();
            if (next.getTime() - Date.now() < 75_000) throw new Error('less than 75 s of quiet before the hour');
            const had = new Set(logs());
            await until(next.getTime() + 3000);
            o.clock = new Intl.DateTimeFormat('en-GB', {timeZone: early, dateStyle: 'short', timeStyle: 'medium'}).format(new Date());
            o.visits = [await visit()]; await away();
            for (const k of [1, 2]) { await until(next.getTime() + k * 65_000 + 3000); o.visits.push(await visit()); await away(); }
            await sleep(10_000);
            o.ran = since(had);
            o.after = await failedPage(jobs.ids, 'zone-failed-after');
            o.nextDueAfter = scheduler();
            return o;
        });

        if (PARTS.includes('miss')) await part('miss', async () => {
            const o = {};
            await away(); await sleep(62_000);
            const m = nearMidnight(); setConfig({zone: early, timezone: m.off});
            o.midnightUtc = m.at.toISOString(); o.timezone = m.off; o.nextDue = scheduler();
            const had = new Set(logs());
            await until(m.at.getTime() + 65_000);
            o.visits = [await visit()]; await away();
            await until(m.at.getTime() + 130_000); o.visits.push(await visit()); await away();
            await sleep(10_000);
            o.ran = since(had);
            return o;
        });

        if (PARTS.includes('hit')) for (const [name, zone] of [['hit-early', early], ['hit-late', 'Pacific/Kiritimati']]) await part(name, async () => {
            const o = {zone};
            setConfig({zone});
            const jobs = await seedJobs(zone); o.jobs = jobs.dates;
            o.before = await failedPage(jobs.ids, `${name}-failed-before`);
            await away();
            const m = nearMidnight(); setConfig({zone, timezone: m.off});
            o.midnightUtc = m.at.toISOString(); o.timezone = m.off; o.nextDue = scheduler();
            const had = new Set(logs());
            await until(m.at.getTime() + 3000);
            o.siteClock = new Intl.DateTimeFormat('en-GB', {timeZone: zone, dateStyle: 'short', timeStyle: 'medium'}).format(new Date());
            o.visits = [await visit()]; await away();
            await sleep(15_000);
            o.ran = since(had);
            o.after = await failedPage(jobs.ids, `${name}-failed-after`);
            return o;
        });

        if (PARTS.includes('interval')) await part('interval', async () => {
            const o = {visits: []};
            await away(); await sleep(62_000);
            const had = new Set(logs());
            const t0 = Date.now();
            for (let i = 0; i < 14; i++) { await until(t0 + i * 10_000); o.visits.push((await visit()).at); }
            await sleep(5000);
            o.ran = since(had);
            return o;
        });
        if (PARTS.includes('off')) await part('off', async () => {
            const o = {visits: []};
            setConfig({runner: 'Off'});
            await page.goto(app.url('/index.php/index/en/admin/systemInfo')); await idle(page);
            o.systemInfo = (await page.locator('tr').filter({hasText: /task_runner/}).allInnerTexts()).map((x) => flat(x, 120));
            await sleep(3000);
            const had = new Set(logs());
            const t0 = Date.now();
            for (let i = 0; i < 4; i++) { await until(t0 + i * 25_000); o.visits.push((await visit()).at); }
            await sleep(5000);
            o.ran = since(had);
            return o;
        });
        if (PARTS.includes('jobs')) for (const proc of ['Off', 'On']) await part(`jobs-${proc}`, async () => {
            const o = {visits: []};
            setConfig({jobRunner: 'Off', process: proc});
            const j = await app.api.createJob({state: 'queued'});
            sql(app, `update jobs set queue = '${line(/^default_queue\s*=.*$/m) ? line(/^default_queue\s*=.*$/m).replace(/^.*=\s*"?([^"]+?)"?\s*$/, '$1') : 'queue'}' where id = ${Number(j.id)}`);
            const p = new JobsPage(page);
            const look = async (label) => {
                await page.goto(app.url('/index.php/index/en/admin/jobs')); await idle(page); await sleep(1500);
                return {snap: (await snap(label)).label, listed: await p.row(j.id).count(), stored: sql(app, `select queue||' attempts '||attempts from jobs where id = ${Number(j.id)}`)};
            };
            o.before = await look(`jobs-${proc}-before`);
            const had = new Set(logs());
            const t0 = Date.now();
            for (let i = 0; i < 4; i++) { await until(t0 + i * 25_000); o.visits.push((await visit()).at); }
            await sleep(8000);
            o.ran = since(had);
            o.after = await look(`jobs-${proc}-after`);
            o.failed = sql(app, `select count(*) from failed_jobs where payload like '%${j.uuid}%'`);
            sql(app, `delete from jobs where id = ${Number(j.id)}`);
            return o;
        });
        if (RUN === 'r1') note(`Routine tasks (${N}): a dataset fleet's config has the runner on; every run leaves files_dir/scheduledTaskLogs/<Task>-<id>-<date>.log, so a run is read from new files there; [general] timezone (undocumented) as an offset moves the schedule's midnight to a chosen minute; keep 60 s without a request before it (checks/U61/I1222/i1222.js).`);
    } finally {
        restore();
        fact('end', {failed: facts.failed, configRestored: fs.readFileSync(file, 'utf8') === before});
        await close();
    }
});
