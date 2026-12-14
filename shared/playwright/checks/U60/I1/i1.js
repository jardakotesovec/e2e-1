// U60 claim check, chunk I1 (housekeeping 2026-12-14): the incidentals row of 2026-12-09 on Administration ›
// "Delete Template Cache" (the spec's footnote f-a13 names it "Clear Template Cache" on 3.5), and the lines it
// bears on: Side effects (spec lines 380–385, the first Site Settings opening after the templates are emptied) and
// register A13 (line 1086). Drives PKP's dataset as `admin` (`admin`/`admin`); a read-only control as `rvaca`
// (the dataset's journal manager) who types the Administration address. No scratch context: the action is the
// site's own and the dataset fleet is disposable (re-loaded by fleet-prep).
//
// Per app: Administration read (button texts, the "Delete Cache" panel); Site Settings opened once (so its
// template is compiled); "Delete Template Cache" pressed and the confirm answered Cancel (nothing may happen);
// pressed again and answered OK (the outcome on the page, after a reload, in `cache/t_compile` and in the fleet's
// server log); Site Settings opened (the compile: its PHP Deprecated lines) and reloaded (none); the panel's
// other button, "Delete Data Caches", pressed once and Site Settings opened after it; then `rvaca` at the address.
//
// "Delete Template Cache" empties the checkout's shared `cache/t_compile` (every fleet of the checkout), so the
// run takes the app exclusive. Fleets: main `.reports/U60-ds6/fleet.json`, stable-3_5_0
// `.reports/U60-ds6-3_5/fleet.json` (npm run fleet-prep -- --feature U60-ds6 --dataset 6 --notes U60 --reset; the
// same with PKP_E2E_LINE=stable-3_5_0 and --feature U60-ds6-3_5). Each app, each run (r1, r2 on main; s1, s2 on 3.5):
//   bin/app-lock.sh exclusive ojs -- env PROBE_FEATURE=U60-ds6 PROBE_NOTES_FEATURE=U60 PROBE_AGENT=ccI1 \
//     PROBE_RUN=r1 node bin/probe.js ojs shared/playwright/checks/U60/I1/i1.js                 (then omp, ops; r2)
//   PKP_E2E_LINE=stable-3_5_0 bin/app-lock.sh exclusive ojs -- env PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=U60-ds6-3_5 \
//     PROBE_NOTES_FEATURE=U60 PROBE_AGENT=ccI1 PROBE_RUN=s1 node bin/probe.js ojs shared/playwright/checks/U60/I1/i1.js
// No PART: one phase. Facts: i1-facts-<run>-<app>.json in .reports/<PROBE_FEATURE>/ccI1/. No assertions.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, note, idle, serverLog, loc} = require('../../../probe');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 300) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[i1]', new Date().toISOString().slice(11, 19), ...a);
const PHP = /PHP (Warning|Deprecated|Notice|Fatal error|Parse error)/;
const REQ = /\[\d{3}\]: (GET|POST|PUT|DELETE|PATCH) /;
const ADMIN = '/index.php/index/en/admin';
const SITE = '/index.php/index/en/admin/settings';

forEachApp(async (app) => {
    const fact = (k, v) => { record('i1-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${app.line || 'main'} ${k}]`, JSON.stringify(v).slice(0, 700)); };
    const slog = serverLog(app, {match: /./});
    const rel = (u) => { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } };
    const logSince = (from) => {
        const lines = slog.since(from);
        const php = lines.filter((l) => PHP.test(l));
        const dep = php.filter((l) => /Deprecated/.test(l));
        return {
            deprecations: dep.length,
            deprecatedStatics: dep.map((l) => (l.match(/static method "([^"]+)"/) || [])[1] || flat(l, 160)),
            firstDeprecation: dep[0] ? flat(dep[0].replace(/^\[[^\]]+\] /, ''), 420) : null,
            otherPhp: php.filter((l) => !/Deprecated/.test(l)).map((l) => flat(l, 300)),
            requests: lines.filter((l) => REQ.test(l) && !/\.(js|css|png|svg|woff2?|ttf|ico|gif|jpg)(\?|\s|$)/.test(l)).map((l) => flat(l.replace(/^\[[^\]]+\] 127\.0\.0\.1:\d+ /, ''), 160)).slice(0, 30),
        };
    };
    const compileDir = path.join(path.resolve(app.root), 'cache', 't_compile');
    const compiled = () => (fs.existsSync(compileDir) ? fs.readdirSync(compileDir) : []);
    const settingsCompiled = () => compiled().filter((f) => /(adminsettings|\.file\.settings)\.tpl\.php$/.test(f));
    const cssCount = () => fs.readdirSync(path.join(path.resolve(app.root), 'cache')).filter((f) => /\.css$/.test(f)).length;

    const {page, close} = await launch(app);
    const DIALOGS = [];
    let ANSWER = 'accept';
    page.on('dialog', async (d) => {
        DIALOGS.push({type: d.type(), message: d.message(), answered: d.type() === 'beforeunload' ? 'accept' : ANSWER, url: rel(page.url())});
        await (ANSWER === 'accept' || d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {});
    });
    const POSTS = [];
    page.on('request', (r) => { if (r.method() === 'POST' && /\/admin\//.test(r.url())) POSTS.push(`${r.method()} ${rel(r.url())}`); });
    const RESPONSES = [];
    page.on('response', (r) => { if (/\/admin(\/|$|\?)/.test(r.url()) && r.request().resourceType() === 'document') RESPONSES.push(`${r.status()} ${r.request().method()} ${rel(r.url())}`); });
    const snap = async (name, extra = {}) => {
        const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message)}));
        record(name, {...s, ...extra});
        await shot(page, name).catch(() => {});
        return s;
    };
    const go = async (u) => { let st = null; try { const r = await page.goto(app.url(u)); st = r && r.status(); } catch (e) { st = flat(e.message, 100); } await idle(page).catch(() => {}); return st; };
    /** What the Administration page offers: every button and link of main, the "Delete Cache" panel read whole. */
    const readAdmin = async () => page.evaluate(() => {
        const main = document.querySelector('main') || document.body;
        const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
        const buttons = [...main.querySelectorAll('button')].filter(vis).map((b) => ({
            innerText: b.innerText.trim(), textContent: b.textContent.trim(),
            onclick: b.getAttribute('onclick'), action: b.form ? new URL(b.form.action).pathname : null,
            textTransform: getComputedStyle(b).textTransform,
        }));
        const links = [...main.querySelectorAll('a')].filter(vis).map((a) => `${a.innerText.trim()} → ${new URL(a.href, location.href).pathname}`);
        const h = [...main.querySelectorAll('h2')].find((x) => /cache/i.test(x.textContent));
        let panel = h; while (panel && !panel.querySelector('button')) panel = panel.parentElement;
        return {buttons, links, cachePanel: panel ? panel.innerText.replace(/\s+/g, ' ').trim() : null, lang: document.documentElement.lang};
    }).catch((e) => ({error: String(e).slice(0, 200)}));
    /** Press one button of the panel by its exact name, the confirm answered `answer`; the outcome. */
    const press = async (name, answer, snapName) => {
        await go(ADMIN);
        const btn = page.getByRole('button', {name, exact: true});
        await loc(page, `Administration: "${name}"`, btn);
        const o = {pressed: name, answer, count: await btn.count(), compiledBefore: compiled().length, settingsCompiledBefore: settingsCompiled(), cssBefore: cssCount()};
        if (!o.count) { o.error = 'button absent'; await snap(snapName, o); return o; }
        const d0 = DIALOGS.length, p0 = POSTS.length, r0 = RESPONSES.length;
        const from = slog.mark();
        ANSWER = answer;
        const nav = page.waitForNavigation({timeout: 15000}).then(() => true).catch(() => false);
        await btn.click();
        o.navigated = await nav;
        await page.waitForLoadState('load').catch(() => {}); await idle(page).catch(() => {}); await sleep(1500);
        ANSWER = 'accept';
        o.dialogs = DIALOGS.slice(d0);
        o.posts = POSTS.slice(p0);
        o.documentResponses = RESPONSES.slice(r0);
        o.url = rel(page.url());
        o.compiledAfter = compiled().length;
        o.settingsCompiledAfter = settingsCompiled();
        o.cssAfter = cssCount();
        o.log = logSince(from);
        const s = await snap(snapName, o);
        o.notices = s.notices || [];
        o.heading = flat(await page.locator('main h1').first().innerText().catch(() => null), 80);
        // The page after a reload (a reload of a POST answer would re-post; this is a GET of the address now shown).
        const st = await go(o.url);
        const s2 = await snap(`${snapName}-reloaded`, {status: st, compiledNow: compiled().length});
        o.afterReload = {status: st, url: rel(page.url()), notices: s2.notices || [], compiled: compiled().length};
        return o;
    };
    const openSettings = async (name) => {
        const from = slog.mark();
        const o = {status: await go(SITE)};
        await sleep(800);
        o.tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].filter((t) => t.offsetParent !== null).map((t) => t.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
        o.settingsCompiled = settingsCompiled();
        o.log = logSince(from);
        const s = await snap(name, o);
        o.notices = s.notices || [];
        return o;
    };

    try {
        fact('start', {line: app.line || 'main', dataset: app.dataset, compileDir: path.relative(process.cwd(), compileDir), compiled: compiled().length});
        await signIn(page, 'admin');
        await idle(page).catch(() => {});

        // 1. Administration as the Site Administrator: what it offers.
        const st = await go(ADMIN);
        await snap('i1-01-admin', {status: st});
        fact('admin', {status: st, url: rel(page.url()), ...(await readAdmin())});

        // 2. Site Settings opened, so its compiled template exists before the clear.
        fact('warm', await openSettings('i1-02-settings-warm'));

        // 3. "Delete Template Cache", the confirm answered Cancel.
        fact('cancel', await press('Delete Template Cache', 'dismiss', 'i1-03-template-cancel'));
        // 4. The same, answered OK.
        fact('ok', await press('Delete Template Cache', 'accept', 'i1-04-template-ok'));
        // 5. Site Settings: the compile after the clear, then a reload.
        fact('open1', await openSettings('i1-05-settings-after-clear'));
        fact('open2', await openSettings('i1-06-settings-reopened'));

        // 6. The panel's other button, "Delete Data Caches", pressed once; Site Settings after it.
        fact('data', await press('Delete Data Caches', 'accept', 'i1-07-data-cleared'));
        fact('open3', await openSettings('i1-08-settings-after-data-clear'));

        await signOut(page).catch(() => {});

        // 7. Control: the dataset's journal manager types the Administration address.
        await signIn(page, 'rvaca', {contextPath: 'publicknowledge'});
        await idle(page).catch(() => {});
        const r = {status: await go(ADMIN)};
        r.url = rel(page.url());
        const s = await snap('i1-09-rvaca-admin', r);
        r.h1 = flat(await page.locator('h1').first().innerText().catch(() => null), 120);
        r.templateButton = await page.getByRole('button', {name: 'Delete Template Cache', exact: true}).count();
        r.mainText = flat(s.text && s.text.main, 300);
        fact('rvaca', r);
        await signOut(page).catch(() => {});
    } finally {
        fact('dialogs', DIALOGS);
        await close();
    }
    const f = JSON.parse(fs.readFileSync(require('../../../probe').outFile('i1-facts.json'), 'utf8'));
    if (f.ok && f.open1 && /^(r1|s1)$/.test(process.env.PROBE_RUN || '')) note(`I1 (${app.name}, ${app.line || 'main'}): Administration › "Delete Template Cache" (getByRole button, exact) posts ${JSON.stringify(f.ok.posts)} behind a browser confirm() (a page.on('dialog') listener answers it); answered OK the page lands on ${f.ok.url} with ${f.ok.notices.length} page notice(s); the next Site Settings opening logged ${f.open1.log.deprecations} PHP Deprecated lines.`);
});
