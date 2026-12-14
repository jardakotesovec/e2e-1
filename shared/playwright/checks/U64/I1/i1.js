// U64 claim check I1 (housekeeping 2026-12-14): the incidentals row of 2026-12-08, "an OJS install
// upgraded from the 3.5 dataset to main logs `Failed opening required …/plugins/reports/counterReport/
// index.php` (PluginRegistry.php:227) on page loads". Bears on Rule 25 / 25a ("COUNTER Reports"
// {OJS}), Actors row 5, OJS1, OJS6, fn-p and scenario 12. One script; what it drives depends on the
// fleet the run names:
//
//   dataset fleet (fleet.json says dataset; U64-ds = dataset fleet 2, the upgraded install):
//     OJS  facts: `versions` rows naming counter*, `plugin_settings` of counterreportplugin, every
//          current plugin row whose plugins/<category>/<product> folder main does not ship; what
//          main and stable-3_5_0 ship (plugins/reports/*, version.xml's <application>, 3.5's
//          PluginRegistry file_exists guard).
//          log walk: signed out home › "Archives" › an article; rvaca's dashboard, Statistics ›
//          "Reports", its "COUNTER Reports" link; dbarnes and dbuskins the same; ccorino typing the
//          plugin address. After each page, the fleet server's log lines written meanwhile (the
//          counterReport failure, any other "Instantiation of the plugin" failure, warnings, 5xx).
//          Then 62 s idle (task_runner_interval 60) and one more page, with its log lines.
//          cron route: `php lib/pkp/tools/scheduler.php list` with the fleet's config (stderr).
//          Rule 25a: a signed-out reader opens "The Signalling Theory Dividends" PDF, the visit is
//          handed to the loader as yesterday (issues/download-issues-stops-at-30/lib.js nextDay()),
//          dbarnes › "COUNTER Reports": each year link of "Journal Report 1:" / "Article Report 1:"
//          downloaded and read; the JR1 address typed with 2023; the next editorial page's notice.
//     OMP, OPS (read-only control): the same facts, the signed-out home and rvaca's dashboard and
//          Statistics › "Reports", 62 s idle, one more page; their logs.
//   campaign fleet (U64: the fresh main install, the control):
//     OJS  facts as above; a scratch journal (tag u64i1d14) whose PDF was downloaded on 2024-05-10
//          and 2025-05-10 (usage[] seed, scenario 12's Given); its manager › Statistics › "Reports" ›
//          "COUNTER Reports": every year link pressed and the file read; the JR1 address typed with
//          2023, then the next editorial page; the editor, section editor and guest editor open the
//          page from "Reports"; the reader types both addresses. The probe server's log lines for
//          the scratch journal's requests (task_runner is Off on the campaign config).
//
// Run (two runs each, PROBE_RUN r1 / r2; outputs in .reports/<PROBE_FEATURE>/ccI1/):
//   PROBE_FEATURE=U64-ds PROBE_AGENT=ccI1 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U64/I1/i1.js
//   PROBE_FEATURE=U64-ds PROBE_AGENT=ccI1 PROBE_RUN=r1 bin/app-lock.sh shared omp -- node bin/probe.js omp shared/playwright/checks/U64/I1/i1.js   (ops alike)
//   PROBE_FEATURE=U64 PROBE_AGENT=ccI1 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U64/I1/i1.js
// The dataset fleet must be the upgraded one: `npm run fleet-prep -- --feature U64-ds --dataset 2 --notes U64`
// (the reset log names the upgrade). Facts: facts-<run>-<app>.json; snapshots <step>-<run>-<app>.json.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, signOut, screen, shot, record, idle, sql, serverLog, tag, loc, note, outFile} = require('../../../probe');

const T = 30_000;
const RUN = process.env.PROBE_RUN || 'r0';
const REPO = path.join(__dirname, '../../../../..');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
const LOG_MATCH = /counterReport|Instantiation of the plugin|PHP (Warning|Fatal|Parse|Error)|Failed opening|task runner failed|\[5\d\d\]/i;

let facts = {};
const fact = (k, v) => {
    facts[k] = v;
    console.log(`[fact] ${k}: ${JSON.stringify(v).slice(0, 700)}`);
};
async function step(name, fn) {
    try {
        return await fn();
    } catch (e) {
        fact(`${name} threw`, flat(e.stack || e.message, 800));
        return null;
    }
}
async function snap(page, name) {
    const s = await screen(page);
    record(name, s);
    await shot(page, name).catch(() => {});
    return s;
}

// ------------------------------------------------------------------ the server log
// One page = one mark before it, the lines after it once the request (and its shutdown work,
// where the task runner runs) is done: php -S answers one request at a time.
function logReader(app) {
    const log = serverLog(app, {match: LOG_MATCH});
    return {
        file: rel(log.file),
        mark: () => log.mark(),
        read(from) {
            const lines = log.since(from);
            const count = (re) => lines.filter((l) => re.test(l)).length;
            const failed = [...new Set(lines.map((l) => (l.match(/Instantiation of the plugin (\S+) has failed/) || [])[1]).filter(Boolean))];
            return {
                counterReportLines: count(/counterReport/),
                counterReportWarning: count(/PHP Warning:\s+require\(.*counterReport\/index\.php\)/),
                instantiationFailed: failed,
                fiveXX: lines.filter((l) => /\[5\d\d\]/.test(l)).map((l) => flat(l, 200)),
                sample: lines.slice(0, 6).map((l) => flat(l, 260)),
                total: lines.length,
            };
        },
    };
}
async function visit(page, log, label, go) {
    const from = log.mark();
    const out = {label};
    await step(`visit ${label}`, async () => {
        const r = await go();
        await idle(page).catch(() => {});
        out.status = r && r.status ? r.status() : null;
        out.url = rel(page.url());
        const s = await snap(page, `${label}`);
        out.h1 = flat(await page.locator('h1').first().innerText().catch(() => null), 100);
        out.notices = s.notices || [];
    });
    await pause(1500);
    out.log = log.read(from);
    out.at = new Date().toISOString();
    return out;
}

// ------------------------------------------------------------------ install facts (read-only)
function installFacts(app) {
    const f = {};
    f.versionsCounter = sql(app, "select product_type, product, major||'.'||minor||'.'||revision||'.'||build, current, lazy_load, sitewide, coalesce(product_class_name,''), date_installed from versions where product ilike '%counter%' order by date_installed");
    f.versionsCore = sql(app, "select major||'.'||minor||'.'||revision||'.'||build, current, date_installed from versions where product_type = 'core' order by date_installed");
    f.pluginSettingsCounter = sql(app, "select plugin_name, context_id, setting_name, setting_value from plugin_settings where plugin_name ilike '%counter%' order by 1,2,3");
    const rows = sql(app, "select product_type, product, lazy_load, sitewide, coalesce(product_class_name,'') from versions where current = 1 and product_type like 'plugins.%' order by 1,2").split('\n').filter(Boolean);
    const folder = (t, p) => ['plugins', 'lib/pkp/plugins'].some((base) => fs.existsSync(path.resolve(REPO, app.root, base, t.replace(/^plugins\./, ''), p)));
    f.currentRowsWithoutFolder = rows.map((r) => r.split('|')).filter(([t, p]) => !folder(t, p))
        .map(([t, p, lazy, site, cls]) => ({type: t, product: p, lazyLoad: lazy, sitewide: site, className: cls}));
    const shipped = (root) => {
        const dir = path.resolve(REPO, root, 'plugins', 'reports');
        if (!fs.existsSync(dir)) return null;
        return fs.readdirSync(dir).map((d) => {
            const v = path.join(dir, d, 'version.xml');
            return {dir: d, application: fs.existsSync(v) ? (fs.readFileSync(v, 'utf8').match(/<application>([^<]+)<\/application>/) || [])[1] : null};
        });
    };
    f.shipsMainReports = shipped(`checkouts/${app.name}`);
    f.ships35Reports = shipped(`checkouts/stable-3_5_0/${app.name}`);
    const reg35 = path.join(REPO, 'checkouts/stable-3_5_0', app.name, 'lib/pkp/classes/plugins/PluginRegistry.php');
    const regMain = path.join(REPO, 'checkouts', app.name, 'lib/pkp/classes/plugins/PluginRegistry.php');
    const guard = (file) => (fs.existsSync(file) ? {fileExistsGuard: /if \(file_exists\(\$pluginWrapper\)\)/.test(fs.readFileSync(file, 'utf8')), unconditionalRequire: /\$plugin = require\(\$pluginIndexPath\)/.test(fs.readFileSync(file, 'utf8'))} : null);
    f.registry = {main: guard(regMain), stable35: guard(reg35)};
    return f;
}

function cronRoute(app) {
    const config = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
    try {
        const out = execFileSync('/bin/bash', ['-c', 'php lib/pkp/tools/scheduler.php list 2>&1'], {cwd: path.resolve(REPO, app.root), env: {...process.env, PKP_CONFIG_FILE: config}, encoding: 'utf8', timeout: 120_000});
        return {counterReportLines: out.split('\n').filter((l) => /counterReport/.test(l)).length,
            instantiationFailed: [...new Set([...out.matchAll(/Instantiation of the plugin (\S+) has failed/g)].map((m) => m[1]))],
            head: flat(out, 600)};
    } catch (e) {
        return {error: flat(`${e.message} ${e.stdout || ''}`, 600)};
    }
}

// ------------------------------------------------------------------ the COUNTER Reports page
async function readCounterPage(page) {
    return page.evaluate(() => {
        const t = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
        const panel = document.querySelector('.app__contentPanel') || document.querySelector('main') || document.body;
        return {url: location.pathname + location.search, h1: t(document.querySelector('main h1')), intro: t(panel.querySelector('p')), release: t(panel.querySelector('h2')),
            items: [...panel.querySelectorAll('li')].map((li) => ({text: t(li), links: [...li.querySelectorAll('a')].map((a) => ({text: t(a), href: a.getAttribute('href')}))})),
            otherLinks: [...panel.querySelectorAll('a')].filter((a) => !a.closest('li')).map((a) => ({text: t(a), href: a.getAttribute('href'), target: a.getAttribute('target')}))};
    });
}
function readXml(name, text) {
    const tagOpen = (text.match(/<Report\b[^>]*>/) || [null])[0];
    const attrs = {};
    for (const m of (tagOpen || '').matchAll(/([\w:]+)="([^"]*)"/g)) attrs[m[1]] = m[2];
    return {name, bytes: text.length, attrs, periods: [...text.matchAll(/<Begin>([^<]*)<\/Begin>\s*<End>([^<]*)<\/End>/g)].map((m) => `${m[1]}..${m[2]}`).slice(0, 6),
        counts: [...text.matchAll(/<MetricType>([^<]*)<\/MetricType>\s*<Count>([^<]*)<\/Count>/g)].map((m) => `${m[1]}=${m[2]}`).slice(0, 12)};
}
async function counterPage(page, app, ctx, who, log, {download = false, typedYear = null} = {}) {
    const out = {who};
    out.reports = await visit(page, log, `reports-${who}`, () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports`)));
    const link = page.locator('main').getByRole('link', {name: 'COUNTER Reports', exact: true});
    out.linkCount = await link.count();
    out.reportsListed = (await page.locator('main a').allInnerTexts().catch(() => [])).map((s) => flat(s, 60)).filter(Boolean);
    // OJS1: the side menu's "Counter R5" beside the Release 4 page.
    out.sideMenuCounterR5 = await page.getByRole('link', {name: 'Counter R5', exact: true}).count();
    if (who.startsWith('mgr') || who === 'rvaca') await loc(page, 'Statistics › Reports: the "COUNTER Reports" link', link);
    if (!out.linkCount) return out;
    const from = log.mark();
    await link.first().click();
    await page.waitForLoadState('domcontentloaded');
    await idle(page).catch(() => {});
    await snap(page, `counter-${who}`);
    out.page = await readCounterPage(page);
    await pause(1500);
    out.pageLog = log.read(from);
    if (download) {
        out.files = [];
        for (const item of out.page.items) {
            for (const l of item.links) {
                out.files.push(await step(`year link ${item.text} ${l.text}`, async () => {
                    const dl = page.waitForEvent('download', {timeout: T});
                    await page.locator('.app__contentPanel li', {hasText: item.text.split(':')[0]}).getByRole('link', {name: l.text, exact: true}).click();
                    const d = await dl;
                    const name = d.suggestedFilename();
                    const p = outFile(`dl-${name}`);
                    await d.saveAs(p);
                    return {line: item.text.split(':')[0], year: l.text, clock: new Date().toISOString(), ...readXml(name, fs.readFileSync(p, 'utf8'))};
                }));
            }
        }
    }
    if (typedYear) {
        const jr1 = (out.page.items.find((i) => /^Journal Report 1/.test(i.text)) || {links: []}).links[0];
        const href = jr1 ? jr1.href.replace(/year=\d{4}/, `year=${typedYear}`)
            : app.url(`/index.php/${ctx}/en/stats/reports/report?pluginName=CounterReportPlugin&type=fetch&release=4.1&report=JR1&year=${typedYear}`);
        out.typed = await step('typed year', async () => {
            const dl = page.waitForEvent('download', {timeout: 6000}).catch(() => null);
            const r = await visit(page, log, `typed-${typedYear}-${who}`, () => page.goto(href));
            r.address = rel(href);
            r.download = (await dl) ? 'a file arrived' : null;
            r.pageAfter = await readCounterPage(page).catch(() => null);
            return r;
        });
        out.nextEditorialPage = await visit(page, log, `after-typed-${who}`, () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports`)));
        await pause(500);
        out.nextEditorialPage.noticeText = (await page.locator('.pkp_notification, .app__notifications, [role="alert"]').allInnerTexts().catch(() => [])).map((s) => flat(s, 200)).filter(Boolean);
    }
    return out;
}

// ------------------------------------------------------------------ dataset fleet
// The signed-out reader's file view on the dataset's article 1, whatever the journal's theme: its
// page's galley link ("PDF" on the default theme, "Download" on Eidos), then the file request.
async function readerPdf(page, app) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/article/view/1`));
    await idle(page).catch(() => {});
    const main = page.locator('main, article').first();
    const link = main.locator('a.obj_galley_link', {hasText: /^\s*PDF\s*$/}).or(main.getByRole('link', {name: 'Download', exact: true})).first();
    const label = flat(await link.innerText().catch(() => null), 40);
    const file = page.waitForResponse((r) => /\/article\/download\//.test(r.url()), {timeout: T}).catch(() => null);
    await link.click();
    const r = await file;
    await idle(page).catch(() => {});
    return {pressed: label, file: r ? {url: rel(r.url()), status: r.status(), type: r.headers()['content-type'] || null} : null, viewPage: rel(page.url())};
}

// Every counterReport failure written while the run lasted, each with the request line logged
// just before it (php -S writes a request's line when it answers, the task runner's lines after).
function timeline(app, from) {
    const lines = serverLog(app, {match: /\[\d{3}\]: (GET|POST|PUT|DELETE)|Instantiation of the plugin reports\/counterReport/}).since(from);
    const out = [];
    let lastRequest = null;
    for (const l of lines) {
        if (/Instantiation of the plugin reports\/counterReport/.test(l)) out.push({at: (l.match(/^\[([^\]]+)\]/) || [])[1], after: lastRequest});
        else lastRequest = flat(l, 200);
    }
    return {counterReportFailures: out.length, requests: lines.filter((l) => /\[\d{3}\]:/.test(l)).length, failures: out};
}

async function datasetDrive(app) {
    const ctx = app.contextPath;
    const log = logReader(app);
    const runStart = log.mark();
    fact('serverLog', log.file);
    fact('install', installFacts(app));
    const {page, close} = await launch(app);
    const pages = [];
    try {
        await signOut(page).catch(() => {});
        pages.push(await visit(page, log, 'home-signedout', () => page.goto(app.url(`/index.php/${ctx}/en`))));
        if (app.name === 'ojs') {
            pages.push(await visit(page, log, 'archive-signedout', () => page.goto(app.url(`/index.php/${ctx}/en/issue/archive`))));
            pages.push(await visit(page, log, 'article-signedout', () => page.goto(app.url(`/index.php/${ctx}/en/article/view/1`))));
        }
        await signIn(page, 'rvaca', {contextPath: ctx});
        pages.push(await visit(page, log, 'dashboard-rvaca', () => page.goto(app.url(`/index.php/${ctx}/en/dashboard/editorial`))));
        const rv = await counterPage(page, app, ctx, 'rvaca', log);
        pages.push(rv.reports);
        fact('rvaca reports/counter', {linkCount: rv.linkCount, listed: rv.reportsListed, page: rv.page || null, pageLog: rv.pageLog || null});
        if (app.name === 'ojs') {
            for (const u of ['dbarnes', 'dbuskins']) {
                await signIn(page, u, {contextPath: ctx});
                const r = await counterPage(page, app, ctx, u, log);
                pages.push(r.reports);
                fact(`${u} reports/counter`, {linkCount: r.linkCount, listed: r.reportsListed, page: r.page || null, pageLog: r.pageLog || null});
            }
            await signIn(page, 'ccorino', {contextPath: ctx});
            pages.push(await visit(page, log, 'typed-plugin-ccorino', () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports/report?pluginName=CounterReportPlugin`))));
        }
        fact('pages', pages);
        fact('pages counterReport total', pages.reduce((n, p) => n + ((p.log || {}).counterReportLines || 0), 0));
        // The task runner's interval (60 s): signed in first, idle past it, then one page as the
        // first request after the interval, and one right after it.
        await signIn(page, 'rvaca', {contextPath: ctx}).catch(() => {});
        await page.waitForTimeout(62_000);
        fact('after 62 s idle', await visit(page, log, 'dashboard-after-idle', () => page.goto(app.url(`/index.php/${ctx}/en/dashboard/editorial`))));
        fact('page right after', await visit(page, log, 'reports-right-after', () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports`))));
        fact('cron route (scheduler.php list)', cronRoute(app));
        if (app.name === 'ojs') {
            // Rule 25a on the upgraded install: one file view, the night, the year links.
            const {nextDay} = require('../../issues/download-issues-stops-at-30/lib');
            await signOut(page).catch(() => {});
            fact('reader pdf', await step('reader pdf', () => readerPdf(page, app)));
            fact('nextDay', await step('nextDay', () => nextDay(app)));
            fact('file metrics', sql(app, 'select extract(year from date), count(*), sum(metric) from metrics_submission where submission_file_id is not null group by 1 order by 1'));
            await signIn(page, 'dbarnes', {contextPath: ctx});
            const r = await counterPage(page, app, ctx, 'dbarnes-25a', log, {download: true, typedYear: 2023});
            fact('25a dbarnes', r);
        }
    } finally {
        await close();
        fact('run timeline', timeline(app, runStart));
    }
}

// ------------------------------------------------------------------ campaign fleet (fresh main install)
async function seed(app) {
    const S = tag('u64i1d14');
    const roles = [['mgr', 'manager'], ['ed', 'editor'], ['se', 'sectionEditor'], ['ge', 'guestEditor'], ['au', 'author'], ['rd', 'reader']];
    await app.api.createContext({tag: S, context: {name: {en: `I1 Journal ${S}`}},
        users: roles.map(([k, r]) => ({username: `${S}${k}`, givenName: k.toUpperCase(), familyName: 'Ione', roles: [r]})),
        issues: [{volume: 1, number: '1', year: 2024, published: true, datePublished: '2024-03-01'}]});
    const sub = await app.api.createSubmission({tag: `${S}a`, context: S, submitter: `${S}au`, published: true, datePublished: '2024-03-01', title: 'I1 Counted Work',
        galleys: [{label: 'PDF', file: 'article.pdf'}], issue: {volume: 1, number: '1', year: 2024},
        usage: [{date: '2024-05-10', fileViews: [1]}, {date: '2025-05-10', fileViews: [1]}]});
    const st = {S, users: Object.fromEntries(roles.map(([k]) => [k, `${S}${k}`])), submissionId: sub.submissionId};
    fs.writeFileSync(outFile('state.json'), JSON.stringify(st, null, 2));
    return st;
}

async function mainDrive(app) {
    const log = logReader(app);
    fact('serverLog', log.file);
    fact('install', installFacts(app));
    const st = await seed(app);
    fact('seed', st);
    const ctx = st.S;
    fact('file metrics', sql(app, `select extract(year from m.date), count(*), sum(m.metric) from metrics_submission m join journals j on j.journal_id = m.context_id where j.path = '${ctx}' and m.submission_file_id is not null group by 1 order by 1`));
    const {page, close} = await launch(app);
    try {
        await signIn(page, st.users.mgr, {contextPath: ctx});
        fact('mgr', await counterPage(page, app, ctx, 'mgr', log, {download: true, typedYear: 2023}));
        for (const k of ['ed', 'se', 'ge']) {
            await signIn(page, st.users[k], {contextPath: ctx});
            const r = await counterPage(page, app, ctx, k, log);
            fact(k, {linkCount: r.linkCount, listed: r.reportsListed, reportsUrl: r.reports.url, page: r.page || null});
        }
        await signIn(page, st.users.rd, {contextPath: ctx});
        fact('rd typed reports', await visit(page, log, 'typed-reports-rd', () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports`))));
        fact('rd typed plugin', await visit(page, log, 'typed-plugin-rd', () => page.goto(app.url(`/index.php/${ctx}/en/stats/reports/report?pluginName=CounterReportPlugin`))));
        const taskRunner = (fs.readFileSync(path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile), 'utf8').match(/^task_runner\s*=\s*(\S+)/m) || [])[1];
        fact('config task_runner', taskRunner || '(unset: On)');
    } finally {
        await close();
    }
}

forEachApp(async (app) => {
    facts = {run: RUN, app: app.name, line: app.line, dataset: app.dataset, startedAt: new Date().toISOString()};
    try {
        if (app.dataset) await datasetDrive(app);
        else if (app.name === 'ojs') await mainDrive(app);
        else fact('skipped', 'the campaign fleet drive is OJS only (the plugin is OJS-only); OMP/OPS run on the dataset fleet');
    } catch (e) {
        fact('threw', flat(e.stack || e.message, 1200));
    } finally {
        facts.endedAt = new Date().toISOString();
        record(`facts`, facts);
    }
});
