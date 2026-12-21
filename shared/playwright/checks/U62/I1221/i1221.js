// U62 claim check, chunk I1221 (housekeeping 2026-12-21): two incidental rows of docs/tracking/incidentals.md.
//   Row 1 (A18, Rule 21's last paragraph, f-a18): the plugins an install upgraded to `main` keeps as installed and on
//         though `main` ships no folder for them, and what the server log gets for them.
//   Row 2 (Rule 20, Rule 18, Rule 21, A5): a plugin upgrade whose step throws a PHP Error, not an Exception, because
//         the installed release's install-migration class is already in memory on the upgrade request; what
//         "Upload A New Plugin" then does; the Plugin Gallery's "Upgrade" the same. Package: pkg.js beside this.
//
// Parts (PART=, one per run):
//   a18      dataset fleet only, read-only: the `versions` rows `current=1` whose plugins/<category>/<product> folder
//            the checkout does not ship, their `plugin_settings` (`enabled`); then, each page with the server-log
//            lines it wrote (the "Instantiation of the plugin X has failed" lines counted per plugin): signed out the
//            site index and the context's home twice; `admin` Settings › Website › "Plugins" (is any such plugin
//            listed) and Administration › "View System Information" (is it named); then 62 s idle
//            (task_runner_interval 60) and the home page once more, then one more page right after.
//   upgrade  campaign fleet, `main`: as `admin` in a scratch context, for four products: A, D and E ticked in the
//            scratch context before the upgrade (E's package also ships an index.php), B left unticked. "Upload A
//            New Plugin" 1.0.0.0, (tick), the row's "Upgrade" with 1.0.1.0 and "Save" (the save's status and body,
//            the window, the notices, the dialogs, the run record's crashes, the folder, the `versions` rows, the
//            markers, the tables, the server log); a reload of the scratch list, the site's list and
//            publicknowledge's (read only); four pages signed out (the scratch context's home twice,
//            publicknowledge's home, the site index), each with the log lines naming the plugin; then "Upload A New
//            Plugin" with 1.0.1.0 (A, B, E) or with the replaced 1.0.0.0 (D) (the same reads; the row's box, ticked
//            when it shows unticked); its "Delete". Then the control C: 1.0.0.0 uploaded, "Delete" › "OK", 1.0.1.0
//            uploaded (what a clean install runs). Every product's folder, rows and tables are removed in `finally`.
//            Saves wait 3.5 s after a request that read the plugin's files (opcache revalidate_freq 2 s).
//   gallery  dataset fleet on PKP's `main` dataset (no upgrade), the fleet's [proxy] blanked for the part and put
//            back: the 1.0.1.0 packages copied into <app root>/public-ds<n>/u62i1221/, which the campaign probe
//            server of the app serves (the dataset fleet's own php -S answers one request at a time and cannot
//            download from itself); a gallery XML naming them staged in the fleet's cache (../I07B/gallery-cache.php,
//            forgotten in `finally`). As `admin` in a scratch context: G (ticked) and H (unticked) 1.0.0.0 by "Upload
//            A New Plugin"; "Plugin Gallery" › each one's details › "Upgrade" › "OK" (the request's status, the
//            notices, the folder, `versions`, the markers); then for G the gallery's "Upgrade" pressed again.
//
// Runs (each part twice: PROBE_RUN r1, r2 on the campaign fleet; the dataset ones named for the dataset loaded):
//   upgrade (plugins/ is the checkout's, shared by every fleet of the app: the app's lock exclusive):
//     bin/app-lock.sh exclusive ojs -- env PART=upgrade PROBE_FEATURE=U62 PROBE_AGENT=ccI1221 PROBE_NOTES_FEATURE=U62 \
//       PROBE_RUN=r1 node bin/probe.js ojs shared/playwright/checks/U62/I1221/i1221.js       (then omp, ops; then r2)
//   gallery (U62-ds = dataset fleet 2 on PKP's main dataset: `npm run reset:<app> -- --dataset 2` first if another
//   dataset was loaded; the part edits config.test.ds2.inc.php's [proxy] and puts it back):
//     bin/app-lock.sh exclusive ojs -- env PART=gallery PROBE_FEATURE=U62-ds PROBE_AGENT=ccI1221 PROBE_RUN=g1 \
//       node bin/probe.js ojs shared/playwright/checks/U62/I1221/i1221.js                    (then omp, ops; g2)
//   a18 (U62-ds reloaded from an older dataset, which the reset upgrades to main):
//     PKP_E2E_DATASET_BRANCH=stable-3_4_0 npm run reset:ojs -- --dataset 2                    (omp, ops alike)
//     bin/app-lock.sh shared ojs -- env PART=a18 PROBE_FEATURE=U62-ds PROBE_AGENT=ccI1221 PROBE_RUN=u34r1 \
//       node bin/probe.js ojs shared/playwright/checks/U62/I1221/i1221.js                    (u34r2; omp, ops)
//     and the same with stable-3_5_0 (PROBE_RUN u35r1, u35r2). Reload the main dataset afterwards
//     (`npm run reset:<app> -- --dataset 2`). Row 1's counterReport side is also read by the U64 kept script
//     shared/playwright/checks/U64/I1/i1.js on the same fleet (PROBE_FEATURE=U62-ds PROBE_AGENT=ccI1221, its header).
// Other files: pkg.js (the package), ../I07B/gallery-cache.php, ../K1/grid.js. Outputs: .reports/<PROBE_FEATURE>/ccI1221/
// (facts `i1221-<part>-<run>-<app>.json`, screens `<part>-NN-*-<run>-<app>.json/.png`, markers through
// outFile('markers-<part>.jsonl')). No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, serverLog, outDir, outFile} = require('../../../probe');
const G = require('../K1/grid');
const PK = require('./pkg');

const PART = process.env.PART || 'upgrade';
const RUN = process.env.PROBE_RUN || 'r0';
const T = 30_000;
const REPO = path.join(__dirname, '../../../../..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => String(u || '').replace(/^https?:\/\/[^/]+/, '');
const log = (...a) => console.log('[i1221]', new Date().toISOString().slice(11, 19), ...a);
const prod = (p) => `u62i1221${p}${RUN}`.toLowerCase().replace(/[^a-z0-9]/g, '');

const readMarkers = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {raw: l}; } }) : []);
const brief = (m) => m.map((x) => [x.what, x.class && x.class.replace(/^U62i1221\w+?(Plugin|Migration|UpgradeMigration)$/, '$1'), x.classV, x.migrationCopy !== undefined ? `copy=${x.migrationCopy}` : '', x.installMigrationCopy ? `installCopy=${x.installMigrationCopy}` : '', x.result !== undefined ? `result=${x.result}` : '', x.via ? `via=${x.via.replace(/PluginRegistry::/g, 'PR::').slice(0, 220)}` : '', x.error ? `error=${flat(x.error, 160)}` : '', x.type ? `${x.type}: ${flat(x.message, 160)}` : '', rel(x.uri).replace(/\?.*$/, '').replace(/^.*\/\$\$\$call\$\$\$\//, '')].filter(Boolean).join(' '));

forEachApp(async (app) => {
    const root = path.resolve(app.root);
    const facts = {};
    const factName = `i1221-${PART}`;
    const fact = (k, v) => { facts[k] = v; record(factName, {[k]: v}, {merge: true}); log(app.name, PART, k, JSON.stringify(v).slice(0, 900)); };
    const q = (s) => sql(app, s).split('\n').filter(Boolean);
    const versions = (p) => q(`SELECT product||' '||major||'.'||minor||'.'||revision||'.'||build||' current='||current FROM versions WHERE product='${p}' ORDER BY date_installed, major, minor, revision, build`);
    const hasTable = (t) => sql(app, `SELECT to_regclass('public.${t}') IS NOT NULL`) === 't';
    const folderRelease = (p) => {
        const f = path.join(root, 'plugins/generic', p, 'version.xml');
        if (!fs.existsSync(path.join(root, 'plugins/generic', p))) return null;
        if (!fs.existsSync(f)) return 'folder without version.xml';
        const m = fs.readFileSync(f, 'utf8').match(/<release>([^<]+)<\/release>/);
        return m ? m[1] : '?';
    };
    const enabledRows = (p) => q(`SELECT coalesce(context_id::text,'site')||' '||setting_value FROM plugin_settings WHERE plugin_name='${PK.names(p).id}' AND setting_name='enabled' ORDER BY 1`);
    const scrub = (products) => {
        for (const p of products) {
            fs.rmSync(path.join(root, 'plugins/generic', p), {recursive: true, force: true});
            sql(app, `DELETE FROM versions WHERE product='${p}'`);
            sql(app, `DELETE FROM plugin_settings WHERE plugin_name='${PK.names(p).id}'`);
            sql(app, `DROP TABLE IF EXISTS ${p}_t`);
            sql(app, `DROP TABLE IF EXISTS ${p}_n`);
        }
    };

    // ================================================================== a18
    async function partA18() {
        if (!app.dataset) throw new Error('PART=a18 drives a dataset fleet (see the header)');
        const stale = [];
        for (const r of q("SELECT product_type||'|'||product||'|'||major||'.'||minor||'.'||revision||'.'||build FROM versions WHERE current=1 AND product_type LIKE 'plugins.%' ORDER BY 1")) {
            const [type, product, v] = r.split('|');
            const cat = type.replace(/^plugins\./, '');
            if (!fs.existsSync(path.join(root, 'plugins', cat, product)) && !fs.existsSync(path.join(root, 'lib/pkp/plugins', cat, product))) {
                stale.push({type, product, version: v, settings: q(`SELECT coalesce(context_id::text,'site')||'|'||setting_name||'|'||left(setting_value,40) FROM plugin_settings WHERE lower(plugin_name)=lower('${product}plugin') ORDER BY 1`)});
            }
        }
        fact('db', {
            core: q("SELECT major||'.'||minor||'.'||revision||'.'||build||' current='||current FROM versions WHERE product_type='core' ORDER BY date_installed"),
            staleCurrentPlugins: stale,
            renamedCounter: q("SELECT product||' '||major||'.'||minor||'.'||revision||'.'||build||' current='||current FROM versions WHERE product ILIKE 'counter%'"),
            taskRunner: (fs.readFileSync(path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile), 'utf8').match(/^\s*task_runner\s*=.*$/m) || [null])[0],
        });
        const slog = serverLog(app, {match: /Instantiation of the plugin|Failed (opening|to open)|PHP (Warning|Fatal|Error)|\[5\d\d\]|failed to handle the hook/i});
        const per = (lines) => {
            const by = {};
            for (const l of lines) { const m = l.match(/Instantiation of the plugin (\S+) has failed/); if (m) by[m[1]] = (by[m[1]] || 0) + 1; }
            return {instantiationFailed: by, requireWarnings: lines.filter((l) => /require\(.*index\.php\): Failed to open stream/.test(l)).length, fiveXX: lines.filter((l) => /\[5\d\d\]/.test(l)).length, total: lines.length, sample: lines.slice(0, 4).map((l) => flat(l, 300))};
        };
        const {page, close} = await launch(app);
        const visitor = await launch(app);
        let n = 0;
        const pages = [];
        const visit = async (p, label, url, after) => {
            const from = slog.mark();
            let status = null;
            try { const r = await p.goto(app.url(url)); status = r && r.status(); } catch (e) { status = flat(e.message, 100); }
            await idle(p).catch(() => {});
            const extra = after ? await after(p) : {};
            await sleep(400);
            const nm = `a18-${String(++n).padStart(2, '0')}-${label}`;
            const s = await screen(p).catch((e) => ({screenError: flat(e.message, 200)}));
            record(nm, {...s, status, ...extra});
            await shot(p, nm).catch(() => {});
            const o = {label, status, url: rel(p.url()), at: new Date().toISOString(), ...extra, log: per(slog.since(from))};
            pages.push(o);
            log(app.name, label, status, JSON.stringify(o.log.instantiationFailed));
            return o;
        };
        try {
            await visit(visitor.page, 'index-out', '/index.php/index');
            await visit(visitor.page, 'home-out', `/index.php/${app.contextPath}`);
            await visit(visitor.page, 'home-out-2', `/index.php/${app.contextPath}`);
            await signIn(page, 'admin');
            await visit(page, 'plugins-admin', `/index.php/${app.contextPath}/management/settings/website`, async (p) => {
                await p.locator('#plugins-button').first().click().catch(() => {});
                await idle(p).catch(() => {});
                const grid = await G.readGrid(p);
                const names = (grid.cats || []).flatMap((c) => c.rows.map((r) => `${r.id}`));
                return {listedIds: names.length, idMatchesStale /* a row id <product>plugin; `main`'s renamed "counter" plugin keeps the id counterreportplugin */: stale.filter((s) => names.some((id) => id.toLowerCase() === `${s.product}plugin`.toLowerCase())).map((s) => s.product), gridText: flat(await p.locator(G.GRID).first().innerText().catch(() => ''), 50)};
            });
            await visit(page, 'sysinfo-admin', '/index.php/index/admin/systemInfo', async (p) => {
                const body = await p.locator('body').innerText().catch(() => '');
                return {staleNamed: stale.filter((s) => new RegExp(s.product, 'i').test(body)).map((s) => s.product)};
            });
            log(app.name, 'idle 62 s (task_runner_interval 60)');
            await sleep(62_000);
            await visit(visitor.page, 'home-out-after-idle', `/index.php/${app.contextPath}`);
            await visit(visitor.page, 'about-out-right-after', `/index.php/${app.contextPath}/about`);
            fact('pages', pages);
            const all = fs.readFileSync(slog.file, 'utf8');
            fact('logFile', {file: path.relative(REPO, slog.file), staleNamedLines: Object.fromEntries(stale.map((s) => [s.product, (all.match(new RegExp(`plugin \\S+/${s.product} has failed`, 'g')) || []).length]))});
            await signOut(page).catch(() => {});
        } finally {
            await visitor.close().catch(() => {});
            await close().catch(() => {});
        }
    }

    // ================================================================== shared drive helpers
    async function drive(part, fn) {
        const t = tag('u62i1221');
        const ctx = await app.api.createContext({tag: t, context: {name: `U62 I1221 ${part} ${t}`, acronym: 'I1221'}});
        const contextPath = ctx.urlPath || ctx.path || ctx.contextPath || t;
        fact('context', {tag: t, contextPath});
        const P = require('../../../pages/PluginsPages.js');
        const {page, close} = await launch(app);
        const dialogs = [];
        page.on('dialog', async (d) => {
            dialogs.push({type: d.type(), message: flat(d.message(), 300), at: new Date().toISOString()});
            if (d.type() === 'beforeunload') await d.accept().catch(() => {}); else await d.dismiss().catch(() => {});
        });
        const responses = [];
        page.on('response', (r) => {
            if (/save-upload-plugin|upgrade-plugin|install-plugin|delete-plugin|\/enable\b|\/enable\?/.test(r.url())) {
                responses.push(r.text().then((b) => ({status: r.status(), url: rel(r.url()).replace(/\?.*$/, '').replace(/^.*\/\$\$\$call\$\$\$\//, ''), length: b.length, body: flat(b, 300)})).catch(() => ({status: r.status(), url: rel(r.url())})));
            }
        });
        let n = 0;
        const snap = async (name, extra = {}) => {
            const s = await screen(page).catch((e) => ({screenError: flat(e.message, 300)}));
            const nm = `${part}-${String(++n).padStart(2, '0')}-${name}`;
            record(nm, {...s, ...extra});
            await shot(page, nm).catch(() => {});
            return s;
        };
        const freshNotices = async (ms = 10_000) => {
            const sel = '.app__notifications .pkpNotification:not([data-seen])';
            const end = Date.now() + ms;
            while (Date.now() < end && !(await page.locator(sel).count())) await sleep(150);
            await sleep(300);
            return page.locator(sel).evaluateAll((els) => els.map((e) => ({text: e.innerText.replace(/\s+/g, ' ').replace(/\s*×?\s*Close\s*$/, '').trim(), cls: String(e.className)}))).catch(() => []);
        };
        const srv = serverLog(app, {match: /Call to undefined|Uncaught|PHP (Warning|Fatal|Error)|\[5\d\d\]|Instantiation of the plugin|failed to handle the hook|Error:/i});
        const from = srv.mark();
        try {
            await signIn(page, 'admin');
            const website = new P.WebsitePluginsPage(page, contextPath);
            await fn({P, page, website, list: website.list, snap, freshNotices, contextPath, srv, dialogs, responses});
            await signOut(page).catch(() => {});
        } catch (e) {
            fact('error', flat(e.stack, 1500));
            await snap('err').catch(() => {});
        } finally {
            fact('dialogs', dialogs);
            fact('responses', await Promise.all(responses));
            fact('serverLog', srv.since(from).map((l) => flat(l, 500)).slice(0, 60));
            await close().catch(() => {});
        }
    }
    const rowFacts = async (list, id) => {
        const row = list.row(id);
        if (!(await row.count())) return {present: false};
        return {present: true, ticked: await list.box(id).isChecked().catch(() => null), text: flat(await row.innerText().catch(() => null), 200)};
    };
    /** "Save" in an upload or upgrade window: the answer, the notices, whether the window stayed. */
    const saveWin = async (P, page, win, freshNotices) => {
        await P.markNotices?.(page).catch?.(() => {});
        const resp = await win.save().catch((e) => ({error: flat(e.message, 200)}));
        const out = resp.error ? resp : {status: resp.status(), length: (await resp.text().catch(() => '')).length, answer: flat(await resp.text().catch(() => null), 300)};
        out.notices = await freshNotices(10_000);
        await win.dialog.waitFor({state: 'detached', timeout: 10_000}).catch(() => {});
        out.windowStillOpen = (await win.dialog.count()) > 0;
        if (out.windowStillOpen) {
            out.windowText = flat(await win.dialog.innerText().catch(() => null), 300);
            out.saveButtonDisabled = await win.saveButton.isDisabled().catch(() => null);
            out.spinner = await win.dialog.locator('.pkp_spinner:visible, .pkpSpinner:visible').count().catch(() => null);
        }
        return out;
    };
    const closeWin = async (P, page, win) => {
        if (await win.dialog.count()) {
            await win.closeButton.click().catch(() => {});
            await win.dialog.waitFor({state: 'detached', timeout: 10_000}).catch(() => {});
        }
        await page.waitForTimeout(600);
    };
    const upload = async (P, page, list, file, freshNotices) => {
        await P.markNotices(page);
        const win = await list.openUpload();
        await win.chooseFile(file);
        const out = await saveWin(P, page, win, freshNotices);
        await closeWin(P, page, win);
        await idle(page).catch(() => {});
        return out;
    };

    // ================================================================== upgrade (Installed Plugins)
    async function partUpgrade() {
        const A = prod('a');
        const B = prod('b');
        const C = prod('c');
        const D = prod('d');
        const E = prod('e');
        const markers = outFile('markers-upgrade.jsonl');
        fs.rmSync(markers, {force: true});
        const dir = path.join(outDir(), `pkg-upgrade-${RUN}-${app.name}`);
        fs.mkdirSync(dir, {recursive: true});
        const pk = {};
        for (const [k, p] of [['A', A], ['B', B], ['C', C], ['D', D], ['E', E]]) {
            const nameShown = `U62 I1221 ${k} Plugin`;
            const index = k === 'E';
            pk[k] = {product: p, id: PK.names(p).id, name: nameShown,
                v100: PK.build(dir, {product: p, version: '1.0.0.0', displayName: nameShown, markerFile: markers, index}).file,
                v101: PK.build(dir, {product: p, version: '1.0.1.0', displayName: nameShown, markerFile: markers, index}).file};
        }
        scrub([A, B, C, D, E]);
        const reads = (p) => ({versions: versions(p), folder: folderRelease(p), tables: {t: hasTable(`${p}_t`), n: hasTable(`${p}_n`)}, enabled: enabledRows(p)});
        try {
            await drive('upgrade', async ({P, page, website, list, snap, freshNotices, contextPath, srv}) => {
                const site = new P.SitePluginsPage(page);
                const pkl = new P.WebsitePluginsPage(page, app.contextPath);
                await website.goto();
                await snap('plugins');
                for (const k of ['A', 'B', 'D', 'E']) {
                    const x = pk[k];
                    let m0 = readMarkers(markers).length;
                    const up100 = await upload(P, page, list, x.v100, freshNotices);
                    fact(`${k}.upload100`, {...up100, row: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0))});
                    if (k !== 'B') {
                        await P.markNotices(page);
                        const r = await list.tick(x.id).then((resp) => ({status: resp.status()})).catch((e) => ({error: flat(e.message, 200)}));
                        fact(`${k}.tick`, {...r, notices: await freshNotices(5000), row: await rowFacts(list, x.id), enabled: enabledRows(x.product)});
                    }
                    await snap(`${k}-installed`);
                    // The row's "Upgrade" with 1.0.1.0, "Save"
                    m0 = readMarkers(markers).length;
                    const l0 = srv.mark();
                    await P.markNotices(page);
                    const win = await list.openUpgrade(x.id);
                    await win.chooseFile(x.v101);
                    await snap(`${k}-upgrade-window-file-chosen`);
                    const sv = await saveWin(P, page, win, freshNotices);
                    await snap(`${k}-after-upgrade-save`, {save: sv});
                    fact(`${k}.upgrade101`, {...sv, rowAtOnce: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0)), serverLog: srv.since(l0).map((l) => flat(l, 600)).slice(0, 20)});
                    await closeWin(P, page, win);
                    await snap(`${k}-after-upgrade-window-closed`);
                    // Reloads: the scratch list, the site's, publicknowledge's
                    await website.reload();
                    fact(`${k}.afterReload.scratch`, await rowFacts(list, x.id));
                    await snap(`${k}-scratch-reload`);
                    await site.goto();
                    fact(`${k}.afterReload.site`, await rowFacts(site.list, x.id));
                    await snap(`${k}-site-list`);
                    await pkl.goto();
                    fact(`${k}.afterReload.publicknowledge`, await rowFacts(pkl.list, x.id));
                    // After the failure, before any upload: pages signed out, each with the log lines naming the plugin
                    const vis = await launch(app);
                    const after = {};
                    for (const [lbl, u] of [['scratchHome', `/index.php/${contextPath}`], ['scratchHome2', `/index.php/${contextPath}`], ['publicknowledgeHome', `/index.php/${app.contextPath}`], ['siteIndex', '/index.php/index']]) {
                        const lm = srv.mark();
                        const r = await vis.page.goto(app.url(u)).catch(() => null);
                        await idle(vis.page).catch(() => {});
                        const lines = srv.since(lm);
                        after[lbl] = {status: r && r.status(), namingPlugin: lines.filter((l) => l.includes(x.product)).length, sample: lines.filter((l) => l.includes(x.product)).slice(0, 2).map((l) => flat(l, 300))};
                    }
                    await vis.close().catch(() => {});
                    fact(`${k}.pagesAfterFailure`, after);
                    // "Upload A New Plugin" after the failure: 1.0.1.0 (A, B), the replaced 1.0.0.0 (D, A5's way back)
                    await website.goto();
                    await page.waitForTimeout(3500);
                    m0 = readMarkers(markers).length;
                    const l1 = srv.mark();
                    const up101 = await upload(P, page, list, k === 'D' ? x.v100 : x.v101, freshNotices);
                    fact(`${k}.uploadAfterFailure`, {...up101, rowAtOnce: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0)), serverLog: srv.since(l1).map((l) => flat(l, 600)).slice(0, 20)});
                    await snap(`${k}-after-upload-101`);
                    await website.reload();
                    const rr = await rowFacts(list, x.id);
                    fact(`${k}.uploadAfterFailure.reload`, rr);
                    await snap(`${k}-after-upload-101-reload`);
                    // The box: tick it when it shows unticked (what "enabling it" does now)
                    if (rr.present && rr.ticked === false) {
                        m0 = readMarkers(markers).length;
                        await P.markNotices(page);
                        const r = await list.tick(x.id).then((resp) => ({status: resp.status()})).catch((e) => ({error: flat(e.message, 200)}));
                        fact(`${k}.tickAfter`, {...r, notices: await freshNotices(5000), row: await rowFacts(list, x.id), enabled: enabledRows(x.product), markers: brief(readMarkers(markers).slice(m0))});
                        await website.reload();
                        fact(`${k}.tickAfter.reload`, await rowFacts(list, x.id));
                        await snap(`${k}-after-tick-reload`);
                    }
                    // A row's "Upgrade" with 1.0.1.0 now is refused as the same version; not pressed. Delete it.
                    if ((await rowFacts(list, x.id)).present) {
                        await P.markNotices(page);
                        await list.openDelete(x.id);
                        const d = await list.confirmDelete().then((r) => ({status: r.status()})).catch((e) => ({error: flat(e.message, 200)}));
                        fact(`${k}.delete`, {...d, notices: await freshNotices(5000), row: await rowFacts(list, x.id), ...reads(x.product)});
                        await page.waitForTimeout(600);
                    }
                }
                // The control C: "Delete" first, then "Upload A New Plugin" with 1.0.1.0
                const x = pk.C;
                let m0 = readMarkers(markers).length;
                const c100 = await upload(P, page, list, x.v100, freshNotices);
                fact('C.upload100', {...c100, row: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0))});
                await P.markNotices(page);
                await list.openDelete(x.id);
                await snap('C-delete-window');
                const d = await list.confirmDelete().then((r) => ({status: r.status()})).catch((e) => ({error: flat(e.message, 200)}));
                fact('C.delete', {...d, notices: await freshNotices(5000), row: await rowFacts(list, x.id), ...reads(x.product)});
                // past opcache's revalidate_freq (2 s on the VM): a file replaced sooner is served from the old copy
                await page.waitForTimeout(3500);
                m0 = readMarkers(markers).length;
                const c101 = await upload(P, page, list, x.v101, freshNotices);
                fact('C.upload101AfterDelete', {...c101, row: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0))});
                await website.reload();
                fact('C.reload', await rowFacts(list, x.id));
                await snap('C-after-upload-101-reload');
            });
            fact('markersAll', brief(readMarkers(markers)));
        } finally {
            fact('leftBefore', Object.fromEntries([A, B, C, D, E].map((p) => [p, reads(p)])));
            scrub([A, B, C, D, E]);
            fact('gitStatusPlugins', execFileSync('git', ['-C', root, 'status', '--short', '--', 'plugins'], {encoding: 'utf8'}).trim());
        }
    }

    // ================================================================== gallery (dataset fleet, main dataset)
    async function partGallery() {
        if (!app.dataset) throw new Error('PART=gallery drives a dataset fleet (see the header)');
        const cfgFile = path.isAbsolute(app.configFile) ? app.configFile : path.join(REPO, app.configFile);
        const cfg0 = fs.readFileSync(cfgFile, 'utf8');
        const helper = path.join(__dirname, '../I07B/gallery-cache.php');
        const env = {...process.env, PKP_CONFIG_FILE: cfgFile};
        const php = (...args) => JSON.parse(execFileSync('php', [helper, ...args], {cwd: root, env, encoding: 'utf8'}).trim().split('\n').pop());
        const campaign = JSON.parse(fs.readFileSync(path.join(REPO, '.reports/U62/fleet.json'), 'utf8')).apps[app.name].probeURL;
        const pubDir = path.join(root, `public-ds${app.dataset}`, 'u62i1221');
        const Gp = prod('g');
        const Hp = prod('h');
        const markers = outFile('markers-gallery.jsonl');
        fs.rmSync(markers, {force: true});
        const dir = path.join(outDir(), `pkg-gallery-${RUN}-${app.name}`);
        fs.mkdirSync(dir, {recursive: true});
        const pk = {};
        fs.mkdirSync(pubDir, {recursive: true});
        for (const [k, p] of [['G', Gp], ['H', Hp]]) {
            const nameShown = `U62 I1221 ${k} Plugin`;
            const v101 = PK.build(dir, {product: p, version: '1.0.1.0', displayName: nameShown, markerFile: markers});
            fs.copyFileSync(v101.file, path.join(pubDir, path.basename(v101.file)));
            pk[k] = {product: p, id: PK.names(p).id, name: nameShown, v100: PK.build(dir, {product: p, version: '1.0.0.0', displayName: nameShown, markerFile: markers}).file, v101, url: `${campaign}/public-ds${app.dataset}/u62i1221/${path.basename(v101.file)}`};
        }
        scrub([Gp, Hp]);
        const reads = (p) => ({versions: versions(p), folder: folderRelease(p), tables: {t: hasTable(`${p}_t`), n: hasTable(`${p}_n`)}, enabled: enabledRows(p)});
        try {
            // [proxy] blanked for this part (the dataset config is the harness's, rewritten at each reset)
            fs.writeFileSync(cfgFile, cfg0.replace(/^(\s*https?_proxy\s*=\s*).*$/gm, '$1""'));
            fact('proxyLines', (fs.readFileSync(cfgFile, 'utf8').match(/^\s*https?_proxy\s*=.*$/gm) || []));
            const before = php('get');
            fact('cache-before', before);
            const xml = `<?xml version="1.0"?>
<plugins xmlns="http://pkp.sfu.ca">
${['G', 'H'].map((k) => `	<plugin category="generic" product="${pk[k].product}">
		<name locale="en">${pk[k].name}</name>
		<homepage>https://example.org/${pk[k].product}</homepage>
		<summary locale="en">U62 I1221 gallery entry ${k}</summary>
		<description locale="en">U62 I1221 gallery entry ${k}, description</description>
		<maintainer><name>U62 I1221</name><institution>pkp-e2e</institution><email>u62i1221@mail.test</email></maintainer>
		<release date="2026-12-21" version="1.0.1.0" md5="${pk[k].v101.md5}">
			<package>${pk[k].url}</package>
			<compatibility application="${before.app}"><version>${before.version}</version></compatibility>
			<description locale="en">U62 I1221 release 1.0.1.0</description>
		</release>
	</plugin>`).join('\n')}
</plugins>
`;
            const xf = outFile('gallery.xml');
            fs.writeFileSync(xf, xml);
            fact('put', php('put', xf));
            fact('packageServed', await fetch(pk.G.url).then((r) => r.status).catch((e) => flat(e.message, 100)));
            await drive('gallery', async ({P, page, website, list, snap, freshNotices, srv}) => {
                await website.goto();
                await snap('plugins');
                for (const k of ['G', 'H']) {
                    const x = pk[k];
                    const m0 = readMarkers(markers).length;
                    const up = await upload(P, page, list, x.v100, freshNotices);
                    fact(`${k}.upload100`, {...up, row: await rowFacts(list, x.id), ...reads(x.product), markers: brief(readMarkers(markers).slice(m0))});
                    if (k === 'G') {
                        await P.markNotices(page);
                        const r = await list.tick(x.id).then((resp) => ({status: resp.status()})).catch((e) => ({error: flat(e.message, 200)}));
                        fact('G.tick', {...r, row: await rowFacts(list, x.id), enabled: enabledRows(x.product)});
                    }
                }
                const galleryUpgrade = async (k, label) => {
                    const x = pk[k];
                    await website.goto();
                    const gl = await website.openGallery();
                    const o = {status: flat(await gl.rowStatus(x.name).innerText().catch(() => null), 120)};
                    await snap(`${label}-gallery`);
                    const win = await gl.openDetails(x.name);
                    o.detailsStatus = flat(await win.statusBlock.innerText().catch(() => null), 300);
                    o.upgradeButton = await win.upgradeButton.count();
                    await snap(`${label}-details`);
                    await loc(page, 'Gallery details: the "Upgrade" button', win.upgradeButton);
                    if (!o.upgradeButton) return o;
                    const m0 = readMarkers(markers).length;
                    const l0 = srv.mark();
                    await P.markNotices(page);
                    await win.upgradeButton.click();
                    const confirm = page.getByRole('dialog').filter({hasText: 'Are you sure you wish to upgrade this plugin?'});
                    await confirm.waitFor({timeout: T});
                    o.confirmText = flat(await confirm.innerText().catch(() => null), 200);
                    await snap(`${label}-confirm`);
                    // past opcache's revalidate_freq (2 s on the VM) since any earlier request read the plugin's files
                    await page.waitForTimeout(4000);
                    const respP = page.waitForResponse((r) => /plugin-gallery-grid\/upgrade-plugin/.test(r.url()), {timeout: 120_000});
                    await confirm.getByRole('button', {name: 'OK', exact: true}).click();
                    const resp = await respP.catch((e) => null);
                    o.request = resp ? {status: resp.status(), length: (await resp.text().catch(() => '')).length, body: flat(await resp.text().catch(() => null), 200)} : 'no response';
                    await page.waitForLoadState('load').catch(() => {});
                    await idle(page).catch(() => {});
                    o.notices = await freshNotices(8000);
                    o.urlAfter = rel(page.url());
                    o.confirmStillOpen = await confirm.count();
                    await snap(`${label}-after`, {o});
                    Object.assign(o, reads(x.product), {markers: brief(readMarkers(markers).slice(m0)), serverLog: srv.since(l0).map((l) => flat(l, 600)).slice(0, 20)});
                    await website.goto();
                    o.rowAfterReload = await rowFacts(list, x.id);
                    await snap(`${label}-installed-after`);
                    return o;
                };
                fact('G.galleryUpgrade1', await galleryUpgrade('G', 'G1'));
                fact('G.galleryUpgrade2', await galleryUpgrade('G', 'G2'));
                fact('H.galleryUpgrade1', await galleryUpgrade('H', 'H1'));
            });
            fact('markersAll', brief(readMarkers(markers)));
        } finally {
            fs.writeFileSync(cfgFile, cfg0);
            try { fact('forget', php('forget')); } catch (e) { fact('forget', flat(e.message, 200)); }
            fact('leftBefore', Object.fromEntries([Gp, Hp].map((p) => [p, reads(p)])));
            scrub([Gp, Hp]);
            fs.rmSync(pubDir, {recursive: true, force: true});
            fact('gitStatusPlugins', execFileSync('git', ['-C', root, 'status', '--short', '--', 'plugins'], {encoding: 'utf8'}).trim());
        }
    }

    if (PART === 'a18') return partA18();
    if (PART === 'upgrade') return partUpgrade();
    if (PART === 'gallery') return partGallery();
    throw new Error(`unknown PART ${PART}`);
});
