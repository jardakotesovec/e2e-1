// U60 claim check, chunk I07C (housekeeping 2026-12-07): the incidentals row "Administration › Settings, any
// save on a site with no redirect journal set" (SiteDAO's "redirectContextId" warning, register A3, Side effects)
// and Smarty's unregistered-static deprecation from lib/pkp/templates/admin/settings.tpl on each compile.
// Spec: docs/specs/U60-site-settings.md lines 371–376 (Side effects) and 916–932 (A3); footnotes m, f-a3.
// Drives PKP's dataset (dataset fleet 2, `.reports/U60/fleet.json`; 3.5: `.reports/U60-3_5/fleet.json`), as `admin`.
//
//   PART=tasks    the first page request on the fleet (signed out, the journal's home): the scheduled tasks the
//                 request starts and the PHP lines they log; the last-run store (3.5) before and after.
//                 BACKDATE=1 first moves today's entries of the store back a day, so the daily tasks are due again
//                 (a second run on a fleet that already ran them today). Run it FIRST after a fleet reset.
//   PART=site     as `admin`: Administration › "Delete Template Cache" (the same text on 3.5) answered OK,
//                 Site Settings opened (the compile) and reloaded (no compile), the server log read per request;
//                 "Save" on every tab the one-journal dataset shows; then a scratch journal (`_test` API), the cache
//                 cleared again and every tab saved (Settings with a Site Name typed, which the dataset lacks); an
//                 unsaved Security change left for a top tab and for the Administration page; "Journal redirect" set
//                 to publicknowledge and Security / Bulk Emails / Setup saved; the redirect blank again. OJS on
//                 `main`: "Eidos" ticked on the site's Plugins tab, Theme changed to it and back, Eidos unticked.
//                 THEME_ONLY=1 runs that last step alone (on a fleet that already holds the scratch journal).
//   PART=display  `display_errors = On` in the fleet's config (set and put back by the run line below): a Security
//                 change saved, read on the page and after a reload, then put back the same way.
//
// Runs (each part twice: PROBE_RUN r1/r2 on main, s1/s2 on stable-3_5_0; the fleet reset before each run's
// PART=tasks, so the site parts start from PKP's dataset with one journal):
//   npm run reset:<app> -- --dataset 2                       (each app; PKP_E2E_LINE=stable-3_5_0 in front for 3.5)
//   bin/app-lock.sh shared ojs,omp,ops -- env PART=tasks PROBE_FEATURE=U60 PROBE_NOTES_FEATURE=U60 \
//     PROBE_AGENT=ccI07C PROBE_RUN=r1 node bin/probe.js all shared/playwright/checks/U60/I07C/i07c.js
//   "Delete Template Cache" empties the checkout's shared cache/t_compile, so PART=site takes the app exclusive:
//   bin/app-lock.sh exclusive ojs -- env PART=site PROBE_FEATURE=U60 PROBE_NOTES_FEATURE=U60 PROBE_AGENT=ccI07C \
//     PROBE_RUN=r1 node bin/probe.js ojs shared/playwright/checks/U60/I07C/i07c.js          (then omp, ops)
//   PART=display edits the fleet's own config (gitignored, rewritten by every reset) and puts it back:
//   bin/app-lock.sh exclusive ojs -- bash -c 'c=checkouts/ojs/config.test.ds2.inc.php; cp $c /tmp/i07c.cfg; \
//     trap "cp /tmp/i07c.cfg $c" EXIT; sed -i "s/^display_errors = Off/display_errors = On/" $c; \
//     PART=display PROBE_FEATURE=U60 PROBE_NOTES_FEATURE=U60 PROBE_AGENT=ccI07C PROBE_RUN=r1 \
//     node bin/probe.js ojs shared/playwright/checks/U60/I07C/i07c.js'                      (then omp, ops)
//   stable-3_5_0: PKP_E2E_LINE=stable-3_5_0 in front of the lock and the reset, PROBE_FEATURE=U60-3_5, PROBE_RUN=s1.
// Facts: i07c-<part>-facts[-<run>]-<app>.json in .reports/<PROBE_FEATURE>/ccI07C/. No assertions: the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, note, idle, sql, serverLog, loc, tag} = require('../../../probe');
const G = require('../../U62/K1/grid');

const {T, sleep, flat, rel} = G;
const PART = process.env.PART || 'site';
const log = (...a) => console.log('[i07c]', new Date().toISOString().slice(11, 19), ...a);
const CTX = {ojs: ['journals', 'journal_id'], omp: ['presses', 'press_id'], ops: ['servers', 'server_id']};
const PHP = /PHP (Warning|Deprecated|Notice|Fatal error|Parse error)/;
const REQ = /\[\d{3}\]: (GET|POST|PUT|DELETE|PATCH) /;

forEachApp(async (app) => {
    const factName = `i07c-${PART}-facts`;
    const fact = (k, v) => { record(factName, {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 900)); };
    const slog = serverLog(app, {match: /./});
    /** The fleet's log since a mark: the PHP lines (kept whole), the request lines (compact), with their order. */
    const logSince = (from) => {
        const lines = slog.since(from);
        const php = lines.filter((l) => PHP.test(l)).map((l) => flat(l, 420));
        const reqs = lines.filter((l) => REQ.test(l) && !/\.(js|css|png|svg|woff2?|ttf|ico|gif|jpg)(\?|\s|$)/.test(l)).map((l) => flat(l, 200));
        // Each PHP line paired with the next request line after it (php -S serves one request at a time).
        const paired = [];
        lines.forEach((l, i) => { if (PHP.test(l)) { const nxt = lines.slice(i + 1).find((x) => REQ.test(x)); paired.push(`${flat(l.replace(/^\[[^\]]+\] /, ''), 240)}  =>  ${nxt ? flat(nxt.replace(/^\[[^\]]+\] 127\.0\.0\.1:\d+ /, ''), 120) : '(no request after)'}`); } });
        return {
            redirectWarnings: php.filter((l) => /redirectContextId/.test(l)).length,
            deprecations: php.filter((l) => /Deprecated/.test(l)),
            otherPhp: php.filter((l) => !/redirectContextId|Deprecated/.test(l)),
            redirectLine: php.find((l) => /redirectContextId/.test(l)) || null,
            paired: paired.slice(0, 40),
            requests: reqs.slice(0, 40),
        };
    };
    const q = (s) => sql(app, s).split('\n').filter(Boolean);
    const siteRow = () => ({redirect: q('select coalesce(redirect_context_id::text, \'null\') from site')[0], title: q("select locale||'='||setting_value from site_settings where setting_name='title'"), theme: q("select setting_value from site_settings where setting_name='themePluginPath'")[0], minPw: q('select min_password_length from site')[0]});
    const compiled = () => { const d = path.join(path.resolve(app.root), 'cache', 't_compile'); return fs.existsSync(d) ? fs.readdirSync(d) : []; };
    const settingsCompiled = () => compiled().filter((f) => /(adminsettings|\.file\.settings)\.tpl\.php$/.test(f));

    if (PART === 'tasks') return partTasks();

    const {page, close} = await launch(app);
    const DIALOGS = [];
    let ANSWER = 'accept';
    page.on('dialog', async (d) => { DIALOGS.push({type: d.type(), message: flat(d.message(), 200), url: rel(page.url())}); await (ANSWER === 'accept' || d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
    const snap = async (name, extra = {}) => { const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message, 300)})); record(name, {...s, ...extra}); await shot(page, name).catch(() => {}); return s; };
    const go = async (u) => { let st = null; try { const r = await page.goto(app.url(u)); st = r && r.status(); } catch (e) { st = flat(e.message, 100); } await idle(page).catch(() => {}); return st; };
    const SITE = '/index.php/index/en/admin/settings';
    const tabsState = () => page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].filter((t) => t.offsetParent !== null).map((t) => `${t.id || ''}:${t.innerText.replace(/\s+/g, ' ').trim()}`)).catch(() => []);
    const openTab = async (sub, top = 'setup') => {
        await go(SITE);
        await page.locator(`#${top}-button`).first().click().catch(() => {});
        if (top === 'appearance') {
            await page.locator('#appearance').getByRole('tab', {name: sub === 'theme' ? 'Theme' : 'Setup', exact: true}).first().click();
            await idle(page); await sleep(500);
            return sub === 'theme'
                ? page.locator('#appearance').locator('[role="tabpanel"]').filter({has: page.locator('[id^="theme-"]')}).first()
                : page.locator('form').filter({has: page.locator('[id^="siteAppearance-"]')}).first();
        }
        if (!(await page.locator(`#${sub}-button`).count())) throw new Error(`tab ${sub} absent`);
        await page.locator(`#${sub}-button`).first().click();
        const panel = page.locator(`[role="tabpanel"]#${sub}`).first();
        await panel.getByRole('button', {name: 'Save', exact: true}).first().waitFor({timeout: T});
        await idle(page); await sleep(300);
        return panel;
    };
    /** Press the panel's own "Save" once; the answer, the page's status line and notices, the log lines. */
    const save = async (label, panel, shotName) => {
        const from = slog.mark();
        const resp = page.waitForResponse((r) => /\/api\/v1\/site/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        const btn = panel.getByRole('button', {name: 'Save', exact: true}).last();
        await btn.click();
        const r = await resp;
        const body = r ? await r.text().catch(() => null) : null;
        const saved = await page.locator('[role="status"]').filter({hasText: /Saved/}).first().waitFor({timeout: 8000}).then(() => true).catch(() => false);
        await idle(page).catch(() => {}); await sleep(1200);
        const s = shotName ? await snap(shotName) : await screen(page).catch(() => ({}));
        const out = {
            label,
            request: r ? `${r.request().method()}${r.request().headers()['x-http-method-override'] ? ' (' + r.request().headers()['x-http-method-override'] + ')' : ''} ${rel(r.url())}` : null,
            status: r ? r.status() : null,
            posted: r ? flat(r.request().postData(), 300) : null,
            bodyStart: flat(body, 300),
            saved,
            notices: s.notices || [],
            log: logSince(from),
        };
        log(app.name, label, out.status, 'saved', saved, 'redirectWarnings', out.log.redirectWarnings, 'deprecations', out.log.deprecations.length);
        return out;
    };
    const clearCache = async (name) => {
        await go('/index.php/index/en/admin');
        const btn = page.getByRole('button', {name: /^(Delete|Clear) Template Cache$/});
        await loc(page, 'Administration: "Delete Template Cache" (main and 3.5)', btn);
        const o = {label: flat(await btn.first().innerText().catch(() => null), 60), compiledBefore: compiled().length, settingsCompiledBefore: settingsCompiled()};
        const d0 = DIALOGS.length;
        const from = slog.mark();
        ANSWER = 'accept';
        await btn.first().click();
        await page.waitForLoadState('load').catch(() => {}); await idle(page).catch(() => {}); await sleep(1000);
        o.dialogs = DIALOGS.slice(d0);
        o.url = rel(page.url());
        o.compiledAfter = compiled().length;
        o.settingsCompiledAfter = settingsCompiled();
        o.log = logSince(from);
        await snap(name, o);
        return o;
    };
    /** Open Site Settings by its address: the log lines of that request (the compile, when the cache is empty). */
    const openSettings = async (name) => {
        const from = slog.mark();
        const o = {status: await go(SITE)};
        await sleep(800);
        o.tabs = await tabsState();
        o.settingsCompiled = settingsCompiled();
        o.log = logSince(from);
        const s = await snap(name, o);
        o.notices = s.notices || [];
        return o;
    };

    try {
        await signIn(page, 'admin');
        await idle(page).catch(() => {});
        if (PART === 'display') await partDisplay();
        else await partSite();
    } finally {
        fact('dialogs', DIALOGS);
        await close();
    }

    // ---- PART=tasks --------------------------------------------------------------------------------------------
    async function partTasks() {
        const store = () => q("select setting_value from site_settings where setting_name='taskRunnerLastRunSummary'")[0] || null;
        const o = {line: app.line || 'main', storeBefore: store(), backdated: false};
        if (process.env.BACKDATE === '1' && o.storeBefore) {
            const today = Math.floor(Date.now() / 86400000) * 86400;
            const recs = JSON.parse(o.storeBefore).map((r) => (r.lastRun >= today ? {...r, lastRun: today - 86400} : r));
            sql(app, `update site_settings set setting_value = $j$${JSON.stringify(recs)}$j$ where setting_name = 'taskRunnerLastRunSummary'`);
            o.backdated = recs.filter((r) => r.lastRun === today - 86400).map((r) => r.taskName);
            log(app.name, 'backdated', o.backdated.length, 'entries; waiting out the 60 s runner interval');
            await sleep(62_000);
        }
        const v = await launch(app);
        try {
            const from = slog.mark();
            o.homeStatus = await v.page.goto(app.url(`/index.php/${app.contextPath}`)).then((r) => r && r.status()).catch((e) => flat(e.message, 100));
            await idle(v.page).catch(() => {});
            await sleep(8000);
            o.first = logSince(from);
            const s = await screen(v.page).catch(() => ({}));
            record('i07c-tasks-home', s);
            await shot(v.page, 'i07c-tasks-home').catch(() => {});
            const from2 = slog.mark();
            await v.page.goto(app.url(`/index.php/${app.contextPath}/about`)).catch(() => {});
            await idle(v.page).catch(() => {}); await sleep(3000);
            o.second = logSince(from2);
        } finally {
            await v.close();
        }
        o.storeAfter = store();
        fact('tasks', o);
    }

    // ---- PART=site ---------------------------------------------------------------------------------------------
    async function partSite() {
        const [table, idCol] = CTX[app.name];
        fact('start', {contexts: q(`select ${idCol}||'|'||path||'|enabled='||enabled from ${table} order by ${idCol}`), site: siteRow(), compiled: compiled().length});
        if (process.env.THEME_ONLY !== '1') await stepsOneToFour(table, idCol);
        await themeChange();
        fact('end', {site: siteRow(), compiled: compiled().length});
        await signOut(page).catch(() => {});
    }

    async function stepsOneToFour(table, idCol) {
        // 1. One-journal site: the cache cleared, the page compiled, reloaded, every shown tab saved unchanged.
        fact('one-clear', await clearCache('i07c-01-admin-cleared'));
        fact('one-open', await openSettings('i07c-02-settings-compiled'));
        fact('one-reload', await openSettings('i07c-03-settings-reloaded'));
        const one = {};
        for (const sub of ['security', 'bulkEmails', 'statistics']) {
            try { one[sub] = await save(`${sub} unchanged (one journal)`, await openTab(sub), `i07c-04-${sub}-saved-one`); } catch (e) { one[sub] = {error: flat(e.message, 200)}; }
        }
        one.settingsTab = await page.locator('#settings-button').count();
        one.infoTab = await page.locator('#info-button').count();
        fact('one-saves', one);

        // 2. A second journal: the cache cleared again, every tab saved unchanged.
        const J = tag('u60i07c');
        await app.api.createContext({tag: J, context: {name: `U60 I07C ${J}`, acronym: 'I07C'}});
        const Jid = q(`select ${idCol} from ${table} where path = '${J}'`)[0];
        const pkId = q(`select ${idCol} from ${table} where path = '${app.contextPath}'`)[0];
        fact('scratch', {J, Jid, pkId, contexts: q(`select count(*) from ${table}`)[0]});
        fact('two-clear', await clearCache('i07c-05-admin-cleared-two'));
        fact('two-open', await openSettings('i07c-06-settings-compiled-two'));
        const two = {};
        // "Settings": the dataset has no Site Name, which the tab refuses without (A1); one is typed.
        try {
            const p = await openTab('settings');
            two.settingsRefusedFirst = await save('settings unchanged (no Site Name)', p, 'i07c-07-settings-no-name');
            two.fieldErrors = await p.locator('.pkpFieldError').allInnerTexts().catch(() => []);
            await p.locator('#siteConfig-title-control-en').fill(`U60 I07C Site ${app.name.toUpperCase()}`);
            two.settings = await save('settings, Site Name typed, redirect blank', p, 'i07c-08-settings-saved');
        } catch (e) { two.settingsError = flat(e.message, 200); }
        for (const sub of ['security', 'info', 'bulkEmails', 'statistics']) {
            try { two[sub] = await save(`${sub} unchanged`, await openTab(sub), `i07c-09-${sub}-saved`); } catch (e) { two[sub] = {error: flat(e.message, 200)}; }
        }
        try { two.appearanceSetup = await save('appearance setup unchanged', await openTab('setup', 'appearance'), 'i07c-10-appearance-setup-saved'); } catch (e) { two.appearanceSetup = {error: flat(e.message, 200)}; }
        try {
            const p = await openTab('theme', 'appearance');
            two.themeOptions = await p.locator('select').first().evaluate((s) => [...s.options].map((o) => `${o.value}:${o.textContent.trim()}`)).catch(() => null);
            two.themeKept = await save('theme unchanged', p, 'i07c-11-theme-saved');
        } catch (e) { two.themeKept = {error: flat(e.message, 200)}; }
        two.site = siteRow();
        fact('two-saves', two);

        // 3. Leaving an unsaved change: Security's minimum length typed, then a top tab, then the Administration page.
        const lv = {};
        try {
            // "Security" is its own side tab on main; on 3.5 the field sits on "Settings".
            const p = await openTab('security').catch(() => openTab('settings'));
            const box = p.locator('input[name="minPasswordLength"]').first();
            await loc(page, '"Minimum password length (characters)" (Security on main, Settings on 3.5)', box);
            lv.before = await box.inputValue();
            await box.fill(String(Number(lv.before) + 3)); await box.blur();
            const d0 = DIALOGS.length;
            await page.locator('#appearance-button').first().click(); await sleep(1500);
            lv.afterTopTab = {dialogs: DIALOGS.slice(d0), tabs: await tabsState()};
            await snap('i07c-12-left-for-appearance');
            const d1 = DIALOGS.length;
            await go('/index.php/index/en/admin'); await sleep(800);
            lv.afterLeaving = {dialogs: DIALOGS.slice(d1), url: rel(page.url())};
            lv.stored = siteRow().minPw;
        } catch (e) { lv.error = flat(e.message, 200); }
        fact('leave', lv);

        // 4. A "Journal redirect" set: the saves with it; then blank again.
        const rd = {};
        try {
            let p = await openTab('settings');
            const sel = p.locator('#siteConfig-redirectContextId-control');
            await loc(page, 'Settings: "Journal redirect" select', sel);
            await sel.selectOption({value: String(pkId)});
            rd.set = await save('settings, redirect = publicknowledge', p, 'i07c-13-redirect-set');
            rd.siteAfterSet = siteRow();
            rd.security = await save('security unchanged, redirect set', await openTab('security'));
            rd.bulkEmails = await save('bulk emails unchanged, redirect set', await openTab('bulkEmails'));
            rd.appearanceSetup = await save('appearance setup unchanged, redirect set', await openTab('setup', 'appearance'));
        } catch (e) { rd.error = flat(e.message, 200); } finally {
            try {
                const p = await openTab('settings');
                await p.locator('#siteConfig-redirectContextId-control').selectOption({index: 0});
                rd.blank = await save('settings, redirect blank again', p, 'i07c-14-redirect-blank');
            } catch (e) { rd.blankError = flat(e.message, 200); }
            rd.siteEnd = siteRow();
        }
        fact('redirect', rd);
    }

    async function themeChange() {
        // 5. OJS on main: the theme changed (Eidos ticked on the site's Plugins tab), then back.
        if (app.name === 'ojs' && fs.existsSync(path.join(path.resolve(app.root), 'plugins/themes/eidos'))) {
            const th = {};
            try {
                await go(SITE);
                await page.locator('#plugins-button').first().click(); await idle(page).catch(() => {});
                await page.locator(G.GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
                await sleep(500);
                th.tick = await G.pressBox(page, 'eidostheme');
                let p = await openTab('theme', 'appearance');
                const sel = p.locator('select').first();
                th.options = await sel.evaluate((s) => [...s.options].map((o) => `${o.value}:${o.textContent.trim()}`));
                await sel.selectOption({value: 'eidos'}); await idle(page).catch(() => {}); await sleep(800);
                th.toEidos = await save('theme changed to Eidos', p, 'i07c-15-theme-eidos');
                th.siteEidos = siteRow();
                p = await openTab('theme', 'appearance');
                await p.locator('select').first().selectOption({value: 'default'}); await idle(page).catch(() => {}); await sleep(800);
                th.toDefault = await save('theme back to Default', p, 'i07c-16-theme-default');
                th.siteDefault = siteRow();
                await go(SITE);
                await page.locator('#plugins-button').first().click(); await idle(page).catch(() => {});
                await page.locator(G.GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
                await sleep(500);
                th.untick = await G.pressBox(page, 'eidostheme');
            } catch (e) { th.error = flat(e.message, 300); }
            fact('theme-change', th);
        }
    }

    // ---- PART=display ------------------------------------------------------------------------------------------
    async function partDisplay() {
        const cfg = fs.readFileSync(path.resolve(app.configFile), 'utf8');
        const o = {displayErrors: (cfg.match(/^display_errors\s*=\s*(\S+)/m) || [])[1], site: siteRow()};
        const p = await openTab('security');
        const box = p.locator('input[name="minPasswordLength"]').first();
        o.before = await box.inputValue();
        await box.fill(String(Number(o.before) + 1));
        o.changed = await save('security +1, display_errors On', p, 'i07c-20-display-saved');
        o.changed.statusLine = flat(await page.locator('.pkpFormPage__status, [role="status"]').allInnerTexts().catch(() => []).then((a) => a.join(' | ')), 200);
        o.storedAfterSave = siteRow().minPw;
        await page.reload(); await idle(page).catch(() => {});
        const p2 = await openTab('security');
        o.afterReload = await p2.locator('input[name="minPasswordLength"]').first().inputValue();
        await snap('i07c-21-display-reloaded', {afterReload: o.afterReload});
        await p2.locator('input[name="minPasswordLength"]').first().fill(o.before);
        o.back = await save('security back, display_errors On', p2, 'i07c-22-display-back');
        o.storedEnd = siteRow().minPw;
        fact('display', o);
        if (o.changed.log.redirectWarnings && !o.changed.saved) note(`I07C: with display_errors = On a Site Settings "Security" save answers ${o.changed.status} with the warning printed before the JSON; the page shows ${JSON.stringify(o.changed.notices.slice(0, 1))} (${app.name}, ${app.line || 'main'}).`);
    }
});
