// PR review of pkp/pkp-lib#13000 (pkp-lib#14017 and the app PRs, stable-3_5_0), round 1, item 1:
// a usage stats job that failed and is retried after the new monthly deletion
// (DeleteCompiledDailyMetrics, on the 1st for the month before last) leaves the month's COUNTER
// monthly figures with the retried day only. "Only track monthly statistics" (the default);
// a scratch context with one published work; two days of the month before last month are stood
// in by November with the jobs the monthly task dispatches (dispatch-delete.php):
//   1. 3 November's log (3 views): its chain fails at CompileCounterSubmissionDailyMetrics
//      (a trigger refuses that log file's rows, then is dropped);
//   2. 4 November's log (2 views): its chain compiles November from 4 November;
//   3. DeleteCompiledDailyMetrics::forMonth('202611'): the daily sums equal the monthly ones
//      (both lack 3 November), so November's daily rows are deleted;
//   4. admin, Administration › View Failed Jobs › "Try Again"; the queue runs.
// Expected: COUNTER monthly November 5 (both days; metrics_submission counts 3 + 2).
// At the PR head: 3. The base has no step 3 (daily rows of an older month are only deleted
// by a reprocess), so its retry compiles November from both days.
// The fix tried (fix.diff, keep the month's daily rows while a log file of the month is in
// usageStats/dispatch) leaves step 3 deleting nothing and step 4 giving 5.
// MODE=control (after its own reset): no failure in step 1, so nothing waits for a retry; step 3
// must still delete November's daily rows (0 left) and the month keep 5.
// Reset the campaign fleet first; the site's counterR5StartDate is set to 2026-01-01 for the run
// (the fleet was installed today) and put back.
// Run: PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=sync-3_5 PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-13000/retry-after-delete.js
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, screen, record, sql, tag, serverLog} = require('../../../probe');

const REPO = path.join(__dirname, '../../../../..');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const fact = (k, v) => console.log(`[fact] ${k}: ${JSON.stringify(v).slice(0, 3000)}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MODE = process.env.MODE || 'walk';

forEachApp(async (app) => {
    const cfg = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
    const filesDir = fs.readFileSync(cfg, 'utf8').match(/^files_dir\s*=\s*"?([^"\n]+)"?\s*$/m)[1].trim();
    const usDir = path.join(filesDir, 'usageStats');
    const env = {...process.env, PKP_CONFIG_FILE: cfg};
    const php = (args, timeout = 180_000) => {
        try {
            return flat(execFileSync('php', args, {cwd: app.root, env, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe']}));
        } catch (e) {
            return flat(`FAILED ${e.message} ${e.stdout || ''} ${e.stderr || ''}`, 900);
        }
    };
    const runJobs = async () => {
        const runs = [];
        for (let i = 0; i < 40 && Number(sql(app, 'select count(*) from jobs')) > 0; i++) {
            runs.push(php(['lib/pkp/tools/jobs.php', 'run']).slice(0, 160));
            if (Number(sql(app, 'select count(*) from jobs')) > 0) await sleep(6000);
        }
        return {runs: runs.length, left: sql(app, "select substr(payload, position('displayName' in payload)+14, 60) from jobs"),
            failed: sql(app, "select id, substr(payload, position('displayName' in payload)+14, 70) from failed_jobs")};
    };
    const loader = () => php(['lib/pkp/tools/scheduler.php', 'test', '--name=APP\\tasks\\UsageStatsLoader']);
    const dirs = () => Object.fromEntries(['stage', 'processing', 'dispatch', 'archive', 'reject'].map((x) => [x, fs.existsSync(path.join(usDir, x)) ? fs.readdirSync(path.join(usDir, x)) : null]));
    const facts = {mode: MODE};
    const slog = serverLog(app);
    const sFrom = slog.mark();
    const trig = 'pr13000_refuse_1103';
    let rows = null;
    let r5Set = false;
    try {
        // Preconditions: no usage stats job queued, keepDailyUsageStats off, no November rows.
        facts.pre = {
            keepDaily: sql(app, "select setting_value from site_settings where setting_name = 'keepDailyUsageStats'"),
            statsJobs: sql(app, "select count(*) from jobs where payload like '%statistics%'"),
            novDaily: sql(app, "select count(*) from metrics_counter_submission_daily where date >= '2026-11-01' and date < '2026-12-01'"),
            novMonthly: sql(app, 'select count(*) from metrics_counter_submission_monthly where month = 202611'),
            dirs: dirs(),
        };
        fact('pre', facts.pre);
        if (facts.pre.statsJobs !== '0' || facts.pre.keepDaily === '1') throw new Error('precondition failed');

        // Scratch journal with one published article.
        const t = tag('pr13k');
        const ctx = await app.api.createContext({tag: t, users: [{username: `${t}mg`, roles: ['manager']}, {username: `${t}au`, roles: ['author']}], ...(app.name === 'ojs' ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {})});
        const cpath = ctx.path || t;
        const sub = await app.api.createSubmission({tag: `${t}s`, context: cpath, submitter: `${t}au`, title: `pr13000 S1 ${t}`, published: true,
            ...(app.name !== 'ops' ? {decisions: ['skipExternalReview', 'sendToProduction']} : {}), ...(app.name === 'ojs' ? {issue: {volume: 1, number: 1, year: 2026}} : {})});
        const {table, id} = app.contextTables;
        const contextId = Number(sql(app, `select ${id} from ${table} where path = '${cpath}'`));
        const submissionId = sub.submissionId;
        const version = sql(app, "select major||'.'||minor||'.'||revision||'.'||build from versions where current = 1 and product_type = 'core'");
        facts.seed = {cpath, contextId, submissionId};
        fact('seed', facts.seed);
        // OMP counts a book's views in metric_book_* columns
        const INV = app.name === 'omp' ? 'metric_book_investigations' : 'metric_investigations';
        rows = () => ({
            counterDaily: sql(app, `select date, ${INV}, ${INV}_unique from metrics_counter_submission_daily where submission_id = ${submissionId} order by date`),
            counterMonthly: sql(app, `select month, ${INV}, ${INV}_unique from metrics_counter_submission_monthly where submission_id = ${submissionId} order by month`),
            allNovDaily: sql(app, `select count(*), coalesce(sum(${INV}),0) from metrics_counter_submission_daily where date >= '2026-11-01' and date < '2026-12-01'`),
            allNovMonthly: sql(app, `select count(*), coalesce(sum(${INV}),0) from metrics_counter_submission_monthly where month = 202611`),
            metricsSubmission: sql(app, `select date, count(*), sum(metric) from metrics_submission where submission_id = ${submissionId} group by date order by date`),
        });

        const stage = path.join(usDir, 'stage');
        fs.mkdirSync(stage, {recursive: true});
        const writeLog = (day, ips) => {
            const name = `usage_events_${day.replace(/-/g, '')}.log`;
            const lines = ips.map((ip, i) => JSON.stringify({
                time: `${day} 0${i + 1}:15:00`, ip: ip.repeat(64), userAgent: UA,
                canonicalUrl: app.url(`/index.php/${cpath}/${{ojs: 'article/view', omp: 'catalog/book', ops: 'preprint/view'}[app.name]}/${submissionId}`),
                assocType: 1048585, contextId, submissionId, representationId: null, submissionFileId: null, fileType: null,
                country: null, region: null, city: null, institutionIds: [], version,
                ...{ojs: {issueId: null, issueGalleyId: null}, omp: {chapterId: null, seriesId: null}, ops: {}}[app.name],
            }));
            fs.writeFileSync(path.join(stage, name), lines.join('\n') + '\n');
            return {name, lines: lines.length};
        };

        // The fleet was installed today: the COUNTER R5 start date (Statistics settings, site-wide) goes back
        // to 1 January so that November's log files are not "old log file format"; put back in finally.
        facts.r5 = await app.api.setSite({counterR5StartDate: '2026-01-01'});
        r5Set = true;

        // Step 1: the chain of 3 November fails at CompileCounterSubmissionDailyMetrics.
        if (MODE !== 'control') sql(app, `create or replace function ${trig}() returns trigger language plpgsql as $$ begin if NEW.load_id = 'usage_events_20261103.log' then raise exception 'pr13000: refused for the probe'; end if; return NEW; end $$`);
        if (MODE !== 'control') sql(app, `create trigger ${trig} before insert on metrics_counter_submission_daily for each row execute function ${trig}()`);
        facts.log1 = writeLog('2026-11-03', ['a', 'b', 'c']);
        facts.loader1 = loader();
        facts.jobs1 = await runJobs();
        facts.after1 = rows();
        facts.dirs1 = dirs();
        fact('step1 3 Nov', {log: facts.log1, loader: facts.loader1, jobs: facts.jobs1, rows: facts.after1, dirs: facts.dirs1});
        sql(app, `drop trigger if exists ${trig} on metrics_counter_submission_daily`);
        sql(app, `drop function if exists ${trig}()`);

        // Step 2: the next night's chain, 4 November.
        facts.log2 = writeLog('2026-11-04', ['d', 'e']);
        facts.loader2 = loader();
        facts.jobs2 = await runJobs();
        facts.after2 = rows();
        fact('step2 4 Nov', {log: facts.log2, loader: facts.loader2, jobs: facts.jobs2, rows: facts.after2, dirs: dirs()});

        // Step 3: the monthly task's jobs for November (as dispatched on 1 January).
        facts.dispatch3 = php([path.join(__dirname, 'dispatch-delete.php'), app.root, '202611']);
        facts.jobs3 = await runJobs();
        facts.after3 = rows();
        fact('step3 monthly deletion', {dispatch: facts.dispatch3, jobs: facts.jobs3, rows: facts.after3});

        // Step 4: admin, Administration › View Failed Jobs › "Try Again" on the failed job; the queue.
        {
            const {FailedJobsPage, AdministrationPage} = require('../../../pages/AdminPages.js');
            const {page, close} = await launch(app);
            try {
                await signIn(page, 'admin');
                const admin = new AdministrationPage(page);
                await admin.goto();
                const failed = new FailedJobsPage(page);
                await failed.openFromAdministration();
                const all = await failed.allRows();
                facts.failedRows = all.map((r) => ({id: r.id, name: flat(r.displayName, 90)}));
                const row = all.find((r) => /CompileCounterSubmissionDailyMetrics/.test(JSON.stringify(r)));
                if (row) facts.tryAgain = await failed.pressAction(row.id, 'Try Again');
                record('s1-failed-jobs', await screen(page));
            } finally {
                await close();
            }
        }
        fact('step4 try again', {rows: facts.failedRows, tryAgain: facts.tryAgain});
        facts.jobs4 = await runJobs();
        facts.after4 = rows();
        fact('step4 after the retry', {jobs: facts.jobs4, rows: facts.after4, dirs: dirs()});

        // What a SUSHI client receives for November: PR_P1 / TR for the scratch journal.
        {
            const {page, close} = await launch(app);
            try {
                const r = await page.request.get(app.url(`/index.php/${cpath}/api/v1/stats/sushi/reports/pr?customer_id=0&begin_date=2026-11&end_date=2026-11`));
                const body = await r.text();
                facts.sushi = {status: r.status(), body: flat(body, 1500)};
            } finally {
                await close();
            }
        }
        fact('sushi TR November', facts.sushi);
        facts.serverErrors = slog.since(sFrom).slice(0, 20);
        fact('server errors', facts.serverErrors);
    } finally {
        if (r5Set) facts.r5back = await app.api.setSite({counterR5StartDate: null}).catch((e) => flat(e.message, 300));
        for (const f of ['usage_events_20261103.log', 'usage_events_20261104.log']) fs.rmSync(path.join(usDir, 'stage', f), {force: true});
        sql(app, `drop trigger if exists ${trig} on metrics_counter_submission_daily`);
        sql(app, `drop function if exists ${trig}()`);
        record('s1', facts);
    }
});
