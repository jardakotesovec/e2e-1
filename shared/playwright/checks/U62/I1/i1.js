// U62 claim check, chunk I1 (housekeeping 2026-12-14): two incidental rows of docs/tracking/incidentals.md, on main.
//   PART=delete   Rule 21 ("Delete"): in a scratch context `admin` uploads three scratch packages of our own, a theme
//                 that ships its own locale/en/locale.po (theme.js beside this), the same theme with no locale folder
//                 (the control), and a generic plugin whose install migration makes a table (I05B/pkg.js); reads the
//                 arrow's links on the new rows and on the rows nobody can switch off (and the manager's arrow as a
//                 control); then "Delete" › "Cancel", "Delete" › "OK" with the folders read-only (the refusal), and
//                 "Delete" › "OK" on each, the server log read per request (the delete's own, the reload after it,
//                 a public page), every list (the scratch context's, publicknowledge's, the site's), the folder, the
//                 `versions` row and the plugin's table; then the locale theme uploaded again and deleted again.
//   PART=gallery  Rules 22–25 and the details window: first the gallery as the test install shows it (no list staged:
//                 Settings › Website, Site Settings, Settings Wizard), then a gallery list staged in the app's own
//                 cache (I07B/gallery-cache.php) with a plugin whose name, summary, maintainer and instructions hold
//                 "&", three entries naming installed plugins (same, newer and older version than installed), one
//                 incompatible entry and one block plugin; the list, the search, each details window (its title as
//                 the dialog's name and heading) as `admin`, the scratch context's Journal Manager and Editor
//                 (OJS, OMP); a Section Editor as the control; the filter typed and left unsaved; then a list whose
//                 one release has no notes (A19). The staged list is forgotten in `finally`.
//
// Runs (each part twice, PROBE_RUN r1 then r2; each changes the checkout's plugins/ folder or cache, so it takes the
// app's lock exclusive, harness.md "The plugin sandbox" › staging the gallery):
//   bin/app-lock.sh exclusive ojs -- env PART=delete PROBE_FEATURE=U62 PROBE_NOTES_FEATURE=U62 PROBE_AGENT=ccI1 \
//     PROBE_RUN=r1 node bin/probe.js ojs shared/playwright/checks/U62/I1/i1.js        (then omp, ops; PART=gallery the same)
//   PART=delete also runs on a dataset fleet (task_runner On, the shipped default; the campaign fleets run it Off), which
//   the server-log side of Rule 21 needs: there it uses the dataset's own context and manager MGR (default rvaca) and
//   waits WAIT seconds (default 65 there, 0 on the campaign fleet) with the "Delete" window open before "OK", so the web
//   task runner (task_runner_interval 60 s) runs on the delete's own request:
//     npm run fleet-prep -- --feature U62-ccI1 --dataset 9 --reset --notes U62 --apps ojs,omp,ops   (a free number)
//     bin/app-lock.sh exclusive ojs -- env PART=delete PROBE_FEATURE=U62-ccI1 PROBE_NOTES_FEATURE=U62 PROBE_AGENT=ccI1 \
//       PROBE_RUN=r1 node bin/probe.js ojs shared/playwright/checks/U62/I1/i1.js          (then omp, ops; r2)
//   A18 (Rule 21's last paragraph) is read by ../I07B/i07b.js PART=acron, as its header says, on that dataset fleet
//   reloaded with PKP_E2E_DATASET_BRANCH=stable-3_4_0 (the reset upgrades it).
// Other files: theme.js (the theme package), ../I05B/pkg.js (the generic package), ../I07B/gallery-cache.php (the
// gallery XML in the app's cache: put, forget, get), ../K1/grid.js (the legacy grids as data). Outputs:
// .reports/U62/ccI1/ (facts in `i1-<part>-facts-<run>-<app>.json`). No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');
const {forEachApp, launch, signIn, signOut, screen, shot, record, note, idle, sql, serverLog, outDir, outFile, loc, tag} = require('../../../probe');
const G = require('../K1/grid');
const TH = require('./theme');
const PKG = require('../I05B/pkg');

const {T, sleep, flat, rel} = G;
const RUN = process.env.PROBE_RUN || 'r0';
const PART = process.env.PART || 'delete';
const log = (...a) => console.log('[i1]', new Date().toISOString().slice(11, 19), ...a);
const GALLERY = /plugin-gallery-grid\//;
const NOISE = /plugins\/themes\/eidos|eidos\/index\.php/;
// The dead-proxy gallery fetch every Settings › Website load writes (A1, known): kept out of the delete part's reads.
const GALLERY_NOISE = /pkp\.sfu\.ca|DOMDocument::loadXML|PluginGalleryDAO|PluginGalleryGridHandler|^#\d+ |^Stack trace|thrown in .*PluginGalleryDAO/;

forEachApp(async (app) => {
    const root = path.resolve(app.root);
    const factName = `i1-${PART}-facts`;
    const fact = (k, v) => { record(factName, {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 1200)); };
    const slog = serverLog(app);
    /** Every line the server log gained since `from` that is not another agent's request or the eidos warning. */
    const raw = (from, keep = /error|exception|fatal|warning|failed to handle|\[5\d\d\]|locale|Cannot read|Stack trace|^#\d/i) => {
        if (!fs.existsSync(slog.file)) return [];
        return fs.readFileSync(slog.file).subarray(from).toString('utf8').split('\n')
            .filter((l) => l && keep.test(l) && !NOISE.test(l) && !(PART === 'delete' && GALLERY_NOISE.test(l))).map((l) => flat(l, 600)).slice(0, 40);
    };
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push(`${d.type()}: ${flat(d.message(), 200)}`); await d.accept().catch(() => {}); });
    const gal = [];
    page.on('response', (r) => { if (GALLERY.test(r.url())) gal.push(r.text().then((t) => ({status: r.status(), url: rel(r.url()).replace(/\?.*$/, ''), body: flat(t, 200)})).catch(() => ({status: r.status(), url: rel(r.url())}))); });
    const go = async (u) => { let st = null; try { const r = await page.goto(app.url(u)); st = r && r.status(); } catch (e) { st = flat(e.message, 100); } await idle(page).catch(() => {}); return st; };
    const snap = async (name, extra = {}) => { const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message, 300)})); record(name, {...s, ...extra}); await shot(page, name).catch(() => {}); return s; };
    const as = async (user, ctx = app.contextPath) => { await signIn(page, user, {contextPath: ctx}); await idle(page).catch(() => {}); };
    const out = async () => { await signOut(page).catch(() => {}); };
    const q = (s) => sql(app, s).split('\n').filter(Boolean);

    try {
        if (PART === 'gallery') await partGallery();
        else await partDelete();
    } finally {
        fact('dialogs', dialogs);
        fact('galleryResponses', (await Promise.all(gal)).map((r) => `${r.status} ${r.url}`));
        await close();
    }

    // ---- PART=delete ----------------------------------------------------------------------------------------------
    async function partDelete() {
        // On a dataset fleet (task_runner On, as config.TEMPLATE.inc.php ships it) the dataset's own context and its
        // manager MGR (default rvaca); on the campaign fleet (task_runner Off) a scratch context with its manager.
        let ctx; let mgr;
        if (app.dataset) { ctx = app.contextPath; mgr = process.env.MGR || 'rvaca'; } else {
            const t = tag('u62i1d14');
            const c = await app.api.createContext({tag: t, context: {name: `U62 I1 ${t}`, acronym: 'I1D'}, users: [{username: `${t}mgr`, roles: ['manager']}]});
            ctx = c.urlPath || c.path || t;
            mgr = `${t}mgr`;
        }
        // Seconds waited with the "Delete" window open before "OK", so that the web task runner (task_runner_interval
        // 60 s) is due on the delete's own request: WAIT (default 65 on a dataset fleet, 0 on the campaign fleet).
        const WAIT = Number(process.env.WAIT || (app.dataset ? 65 : 0));
        const runner = () => (() => { try { return fs.readFileSync(path.resolve(app.configFile), 'utf8').match(/^task_runner\s*=\s*(\S+)/m)[1]; } catch (e) { return null; } })();
        const stamp = `${RUN.replace(/[^a-z0-9]/g, '')}${Date.now().toString(36).slice(-4)}`;
        const L = {...TH.themeNames(`u62i1loc${stamp}`), kind: 'theme', displayName: `U62 I1 ${RUN} Locale Theme`};
        const N = {...TH.themeNames(`u62i1bare${stamp}`), kind: 'theme', displayName: `U62 I1 ${RUN} Bare Theme`};
        const Gp = {...PKG.names(`u62i1gen${stamp}`), kind: 'generic', displayName: `U62 I1 ${RUN} Table Plugin`};
        const pkgDir = path.join(outDir(), `pkg-${RUN}-${app.name}`);
        fs.mkdirSync(pkgDir, {recursive: true});
        L.file = TH.buildTheme(pkgDir, {product: L.product, displayName: L.displayName, withLocale: true});
        N.file = TH.buildTheme(pkgDir, {product: N.product, displayName: N.displayName, withLocale: false});
        Gp.file = PKG.build(pkgDir, {product: Gp.product, kind: 'generic', fail: false, displayName: Gp.displayName, markerFile: outFile('markers.jsonl')});
        const dirOf = (p) => path.join(root, 'plugins', p.kind === 'theme' ? 'themes' : 'generic', p.product);
        const db = (p) => ({
            version: q(`SELECT product_type||' '||major||'.'||minor||'.'||revision||'.'||build||' current='||current FROM versions WHERE product='${p.product}'`),
            folder: fs.existsSync(dirOf(p)),
            ...(p.table ? {table: sql(app, `SELECT coalesce(to_regclass('${p.table}')::text,'')`)} : {}),
        });
        fact('seed', {ctx, mgr, dataset: app.dataset || null, taskRunner: runner(), wait: WAIT, L: L.product, N: N.product, G: Gp.product, lib: execFileSync('git', ['-C', path.join(root, 'lib/pkp'), 'rev-parse', '--short=10', 'HEAD'], {encoding: 'utf8'}).trim(), app: execFileSync('git', ['-C', root, 'rev-parse', '--short=10', 'HEAD'], {encoding: 'utf8'}).trim()});

        const upload = async (p) => {
            const from = slog.mark();
            await G.openWebsitePlugins(page, app, ctx);
            const link = page.locator(G.GRID).first().locator('a[id*="-upload-button"]').first();
            await link.click();
            const dlg = page.locator('[role="dialog"]:visible').filter({has: page.locator('input[type=file]')}).last();
            await dlg.waitFor({timeout: T});
            await dlg.locator('input[type=file]').first().setInputFiles(p.file);
            const tf = dlg.locator('input[name=temporaryFileId]');
            const end = Date.now() + 20000;
            while (Date.now() < end && !(await tf.inputValue().catch(() => ''))) await sleep(200);
            await dlg.locator('button[type=submit], button.submitFormButton').first().click();
            const o = {toast: await G.readToast(page, 10000)};
            await idle(page).catch(() => {}); await sleep(800);
            o.log = raw(from);
            o.db = db(p);
            return o;
        };
        /** The row's arrow › "Delete" › answer: the window, the notice, the traffic, the log of that request. */
        const del = async (p, answer, name, {wait = 0} = {}) => {
            const o = {};
            const row = G.rowLoc(page, p.id);
            o.listed = await row.count() > 0;
            if (!o.listed) return o;
            await row.locator('a.show_extras').first().click(); await sleep(400);
            const link = row.locator('xpath=following-sibling::tr[1]').locator('a[id*="-delete-button"]').first();
            await loc(page, 'Installed Plugins: a row\'s "Delete" (control row)', link);
            o.link = flat(await link.innerText().catch(() => null), 40);
            const traffic = [];
            const onResp = (r) => { if (/\$\$\$call\$\$\$/.test(r.url()) && !/fetchNotification|notification\/fetch/.test(r.url())) traffic.push(`${r.request().method()} ${rel(r.url()).replace(/\?.*$/, '')} ${r.status()}`); };
            page.on('response', onResp);
            await link.click();
            const w = page.locator('[role="dialog"]:visible').last();
            await w.waitFor({timeout: T}).catch(() => {});
            o.window = {text: flat(await w.innerText().catch(() => ''), 300), buttons: (await w.locator('button').allInnerTexts().catch(() => [])).map((b) => flat(b, 30)).filter(Boolean)};
            await snap(`${name}-window`, {window: o.window});
            if (wait) {
                const during = [];
                const onReq = (r) => during.push(`${r.method()} ${rel(r.url()).replace(/\?.*$/, '')}`);
                page.on('request', onReq);
                await sleep(wait * 1000);
                page.off('request', onReq);
                o.waited = wait; o.requestsWhileWaiting = during;
            }
            const from = slog.mark();
            o.pressedAt = new Date().toISOString();
            await w.getByRole('button', {name: answer, exact: true}).click();
            o.toast = await G.readToast(page, answer === 'OK' ? 8000 : 2000);
            await idle(page).catch(() => {}); await sleep(1200);
            page.off('response', onResp);
            o.traffic = traffic;
            o.log = raw(from);
            o.listedAfter = await G.rowLoc(page, p.id).count() > 0;
            o.db = db(p);
            await snap(name, o);
            // The next request: the list again.
            const from2 = slog.mark();
            await G.openWebsitePlugins(page, app, ctx);
            o.listedAfterReload = await G.rowLoc(page, p.id).count() > 0;
            o.logReload = raw(from2);
            await snap(`${name}-reload`, {listedAfterReload: o.listedAfterReload, logReload: o.logReload});
            return o;
        };
        const lists = async (p, name) => {
            const o = {};
            await G.openWebsitePlugins(page, app, app.contextPath);
            o.publicknowledge = await G.rowLoc(page, p.id).count() > 0;
            await go('/index.php/index/admin/settings');
            const spt = page.locator('#plugins-button').first();
            if (await spt.count()) {
                await spt.click(); await idle(page).catch(() => {});
                await page.locator(G.GRID).first().locator('tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
                await sleep(400);
                o.site = await G.rowLoc(page, p.id).count() > 0;
                o.siteRows = (await G.readGrid(page)).found;
            } else o.site = 'no Plugins tab';
            await snap(name, o);
            return o;
        };
        const publicPage = async () => {
            const from = slog.mark();
            const st = await go(`/index.php/${ctx}`);
            return {status: st, log: raw(from)};
        };
        try {
            await as('admin', ctx);
            for (const p of [L, N, Gp]) fact(`upload-${p.product}`, await upload(p));
            await G.openWebsitePlugins(page, app, ctx);
            const grid = await G.readGrid(page);
            await snap('i1-del-0-list-admin', {brief: G.brief(grid)});
            fact('rows', {L: G.findRow(grid, L.id), N: G.findRow(grid, N.id), G: G.findRow(grid, Gp.id)});
            // The arrow's links as offered to admin: the new rows, the theme in use, the rows nobody can switch off.
            const locked = [];
            for (const c2 of grid.cats || []) for (const r of c2.rows) if (r.disabled && locked.length < 40) locked.push(r.id);
            const arrows = {};
            for (const id of [L.id, N.id, Gp.id, 'defaultthemeplugin', 'tinymceplugin', 'usageeventplugin', ...locked.filter((id) => /metadata|oai|dc|marc|native|report|counter/i.test(id)).slice(0, 4)]) arrows[id] = await G.rowLinks(page, id);
            fact('admin-arrows', arrows);
            await snap('i1-del-0-arrows-admin');
            await out();
            // The manager's arrow on the same rows (control).
            await as(mgr, ctx);
            await G.openWebsitePlugins(page, app, ctx);
            fact('manager-arrows', {L: await G.rowLinks(page, L.id), defaultTheme: await G.rowLinks(page, 'defaultthemeplugin')});
            await snap('i1-del-0-arrows-manager');
            await out();
            await as('admin', ctx);
            await G.openWebsitePlugins(page, app, ctx);
            // 1. "Cancel" on the locale theme.
            fact('L-cancel', await del(L, 'Cancel', 'i1-del-1-L-cancel'));
            // 2. "OK" on the locale theme (disabled, never ticked): the incidental row's step.
            const dL = await del(L, 'OK', 'i1-del-2-L-ok', {wait: WAIT});
            fact('L-ok', dL);
            fact('L-ok-public', await publicPage());
            fact('L-ok-lists', await lists(L, 'i1-del-2-L-lists'));
            // 3. The control theme: first refused (folders read-only for one "OK"), then deleted.
            await G.openWebsitePlugins(page, app, ctx);
            const dirs = (dir) => [dir, ...fs.readdirSync(dir, {withFileTypes: true}).filter((e) => e.isDirectory()).flatMap((e) => dirs(path.join(dir, e.name)))];
            const lockedDirs = fs.existsSync(dirOf(N)) ? dirs(dirOf(N)) : [];
            let refused;
            try {
                for (const d of lockedDirs) fs.chmodSync(d, 0o555);
                refused = await del(N, 'OK', 'i1-del-3-N-refused');
            } finally { for (const d of lockedDirs) if (fs.existsSync(d)) fs.chmodSync(d, 0o755); }
            fact('N-refused', refused);
            await G.openWebsitePlugins(page, app, ctx);
            fact('N-ok', await del(N, 'OK', 'i1-del-3-N-ok', {wait: WAIT}));
            fact('N-ok-public', await publicPage());
            // 4. The generic plugin with a table.
            await G.openWebsitePlugins(page, app, ctx);
            fact('G-ok', await del(Gp, 'OK', 'i1-del-4-G-ok'));
            fact('G-ok-lists', await lists(Gp, 'i1-del-4-G-lists'));
            // 5. The locale theme uploaded again (same product) and deleted again.
            fact('L2-upload', await upload(L));
            await G.openWebsitePlugins(page, app, ctx);
            fact('L2-ok', await del(L, 'OK', 'i1-del-5-L2-ok', {wait: WAIT}));
            fact('L2-ok-public', await publicPage());
            // 6. Once more, uploaded again and deleted with no wait (the runner not due: it ran on the request before).
            fact('L3-upload', await upload(L));
            await G.openWebsitePlugins(page, app, ctx);
            fact('L3-ok-nowait', await del(L, 'OK', 'i1-del-6-L3-ok-nowait'));
            fact('L3-ok-public', await publicPage());
            await out();
        } finally {
            const left = {};
            for (const p of [L, N, Gp]) {
                if (fs.existsSync(dirOf(p))) { fs.rmSync(dirOf(p), {recursive: true, force: true}); left[p.product] = 'folder removed by script'; }
                sql(app, `DELETE FROM versions WHERE product='${p.product}'`);
                sql(app, `DELETE FROM plugin_settings WHERE plugin_name='${p.id}'`);
            }
            sql(app, `DROP TABLE IF EXISTS ${Gp.table}`);
            fact('cleanup', left);
        }
    }

    // ---- PART=gallery ---------------------------------------------------------------------------------------------
    async function partGallery() {
        const helper = path.join(__dirname, '../I07B/gallery-cache.php');
        const env = {...process.env, PKP_CONFIG_FILE: path.resolve(app.configFile)};
        const php = (...args) => JSON.parse(execFileSync('php', [helper, ...args], {cwd: root, env, encoding: 'utf8'}).trim().split('\n').pop());
        const before = php('get');
        fact('cache-before', before);
        const t = tag('u62i1d14');
        const users = [{username: `${t}mgr`, roles: ['manager']}, {username: `${t}se`, roles: ['sectionEditor']}];
        if (app.name !== 'ops') users.push({username: `${t}ed`, roles: ['editor']});
        const c = await app.api.createContext({tag: t, context: {name: `U62 I1 G ${t}`, acronym: 'I1G'}, users});
        const ctx = c.urlPath || c.path || t;
        const [ctable, cid] = {ojs: ['journals', 'journal_id'], omp: ['presses', 'press_id'], ops: ['servers', 'server_id']}[app.name];
        const ctxId = Number(sql(app, `SELECT ${cid} FROM ${ctable} WHERE path='${ctx}'`));
        const inst = (prod) => (q(`SELECT major||'.'||minor||'.'||revision||'.'||build FROM versions WHERE product_type='plugins.generic' AND product='${prod}' AND current=1`)[0] || null);
        const installed = {webFeed: inst('webFeed'), googleAnalytics: inst('googleAnalytics'), customBlockManager: inst('customBlockManager')};
        fact('seed', {ctx, ctxId, installed});
        const amp = 'U62 I1 Tools & Tricks Plugin';
        const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const entry = ({category = 'generic', product, name, summary, description, maint, releases, installation, certs = []}) => `	<plugin category="${category}" product="${product}">
		<name locale="en">${x(name)}</name>
		<homepage>https://example.org/${product}</homepage>
		<summary locale="en">${x(summary)}</summary>
		<description locale="en">${x(description)}</description>
${installation ? `		<installation locale="en">${x(installation)}</installation>\n` : ''}		<maintainer><name>${x(maint.name)}</name><institution>${x(maint.institution)}</institution><email>${x(maint.email)}</email></maintainer>
${releases.map((r) => `		<release date="${r.date || '2026-12-14'}" version="${r.version}" md5="00000000000000000000000000000000">
			<package>http://127.0.0.1:9/${product}-${r.version}.tar.gz</package>
			<compatibility application="${before.app}"><version>${r.compatible || before.version}</version></compatibility>
${certs.map((cc) => `			<certification type="${cc}"/>\n`).join('')}${r.notes === null ? '' : `			<description locale="en">${x(r.notes || `U62 I1 release ${r.version} notes`)}</description>\n`}		</release>`).join('\n')}
	</plugin>`;
        const bump = (v, d) => { const p = (v || '1.0.0.0').split('.').map(Number); p[0] = Math.max(0, p[0] + d); return p.join('.'); };
        const M = {name: 'U62 I1 Maintainer', institution: 'pkp-e2e', email: 'u62i1@mail.test'};
        const entries = (nodesc) => [
            entry({product: 'u62i1amp', name: amp, summary: 'Tips & tricks for the U62 I1 check', description: 'A gallery entry whose texts hold an ampersand: A & B.', installation: 'Unpack & enable.', maint: {name: 'Ana & Bo', institution: 'Harbour Institute', email: 'u62i1amp@mail.test'}, certs: ['official', 'reviewed', 'partner'], releases: [{version: '1.0.0.0', notes: 'First release & notes'}]}),
            entry({product: 'webFeed', name: 'U62 I1 Same Version Entry', summary: 'Names the installed Web Feed at its version', description: 'Same version.', maint: M, releases: [{version: installed.webFeed || '1.0.0.0'}]}),
            entry({product: 'googleAnalytics', name: 'U62 I1 Newer Release Entry', summary: 'Names the installed Google Analytics, newer', description: 'Newer in the gallery.', maint: M, releases: [{version: bump(installed.googleAnalytics, 1)}]}),
            entry({product: 'customBlockManager', name: 'U62 I1 Older Release Entry', summary: 'Names the installed Custom Block Manager, older', description: 'Older in the gallery.', maint: M, releases: [{version: '0.0.0.1', notes: nodesc ? null : undefined}]}),
            entry({product: 'u62i1old', name: 'U62 I1 Incompatible Entry', summary: 'Only for 3.1.0.0', description: 'Incompatible.', maint: M, releases: [{version: '1.0.0.0', compatible: '3.1.0.0'}]}),
            entry({category: 'blocks', product: 'u62i1blk', name: 'U62 I1 Lantern Block', summary: 'A block plugin entry', description: 'Block.', maint: M, releases: [{version: '1.0.0.0'}]}),
        ].join('\n');
        const xml = (nodesc) => `<?xml version="1.0"?>\n<plugins xmlns="http://pkp.sfu.ca">\n${entries(nodesc)}\n</plugins>\n`;
        const files = {good: outFile('gallery-good.xml'), bad: outFile('gallery-nodesc.xml')};
        fs.writeFileSync(files.good, xml(false));
        fs.writeFileSync(files.bad, xml(true));

        const listRead = () => page.locator('.pkp_controllers_grid[id^="component-grid-plugins-plugingallerygrid-"]:visible').first().evaluate((g) => {
            const txt = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : null);
            const vis = (el) => !!(el && el.offsetParent !== null);
            const form = g.querySelector('form');
            return {
                title: txt(g.querySelector('.header h4')),
                headerLinks: [...g.querySelectorAll('.header .actions a')].filter(vis).map(txt),
                cols: [...g.querySelectorAll('thead th')].filter(vis).map(txt),
                filterVisible: form ? vis(form) : null,
                filter: form ? {select: [...form.querySelectorAll('select option')].map((o) => `${o.text.trim()}${o.selected ? '*' : ''}`), text: (form.querySelector('input[name=pluginText]') || {}).value} : null,
                rows: [...g.querySelectorAll('tbody:not(.empty) > tr.gridRow')].filter(vis).map((tr) => ({cells: [...tr.querySelectorAll('td')].map(txt), linkHtml: (tr.querySelector('td a') || {}).innerHTML})),
                empty: vis(g.querySelector('tbody.empty')) ? txt(g.querySelector('tbody.empty')) : null,
            };
        }).catch((e) => ({error: flat(e.message, 200)}));
        /** Open a context's (or the site's, ctx 'index') "Plugins" › "Plugin Gallery". */
        const galleryTab = async (name, where) => {
            const g0 = gal.length;
            const from = slog.mark();
            const o = {};
            o.status = await go(where === 'index' ? '/index.php/index/admin/settings' : where === 'wizard' ? `/index.php/index/admin/wizard/${ctxId}` : `/index.php/${where}/management/settings/website`);
            o.denied = G.DENIED.test(await page.locator('body').innerText().catch(() => ''));
            const pt = page.getByRole('tab', {name: 'Plugins', exact: true}).first();
            o.pluginsTab = await pt.count() > 0;
            if (o.pluginsTab) {
                await pt.click(); await idle(page).catch(() => {});
                const gt = page.getByRole('tab', {name: 'Plugin Gallery', exact: true}).first();
                await loc(page, 'Plugins: the "Plugin Gallery" inner tab', gt);
                await gt.click().catch((e) => { o.tabError = flat(e.message, 120); });
                await idle(page).catch(() => {}); await sleep(1500);
                o.panel = flat(await page.locator('[role="tabpanel"]:visible').filter({hasText: /Loading|Plugin Gallery/}).last().innerText().catch(() => null), 500);
                o.spinner = await page.locator('[role="tabpanel"]:visible .pkp_spinner:visible').count().catch(() => null);
                o.list = await listRead();
            }
            await sleep(300);
            o.galleryResponses = (await Promise.all(gal.slice(g0))).map((r) => `${r.status} ${r.url}`);
            o.log = raw(from);
            o.toasts = await G.readToast(page, 1200);
            await snap(name, o);
            return o;
        };
        /** Press a gallery name; read the details window: its accessible name, heading, text, links; close it. */
        const details = async (name, plugin) => {
            const o = {};
            const link = page.locator('.pkp_controllers_grid[id^="component-grid-plugins-plugingallerygrid-"]:visible tr.gridRow:visible td a').filter({hasText: plugin}).first();
            o.link = await link.count();
            if (!o.link) return o;
            const g0 = gal.length;
            await link.click();
            const dlg = page.locator('[role="dialog"]:visible').last();
            await dlg.waitFor({timeout: T}).catch(() => {});
            await page.locator('[role="dialog"]:visible .pkp_plugin_details').last().waitFor({timeout: T}).catch(() => {});
            await idle(page).catch(() => {}); await sleep(500);
            o.window = await dlg.evaluate((d) => {
                const lab = d.getAttribute('aria-labelledby');
                const labEl = lab ? document.getElementById(lab) : null;
                const h = d.querySelector('h1, h2, .pkp_modal_title, .header h2');
                const det = d.querySelector('.pkp_plugin_details');
                return {
                    ariaLabel: d.getAttribute('aria-label'), labelledByText: labEl ? labEl.innerText : null, labelledByHtml: labEl ? labEl.innerHTML.trim().slice(0, 300) : null,
                    headingTag: h ? h.tagName : null, headingText: h ? h.innerText : null, headingHtml: h ? h.innerHTML.trim().slice(0, 300) : null,
                    status: det ? (det.querySelector('.status') || {}).innerText : null,
                    button: det ? [...det.querySelectorAll('.action_button a, .action_button button')].map((b) => b.innerText.trim()) : null,
                    certs: det ? [...det.querySelectorAll('.certifications li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()) : null,
                    installed: det ? ((det.querySelector('.release_installed') || {}).innerText || null) : null,
                    release: det ? ((det.querySelector('.release') || {}).innerText || null) : null,
                    notes: det ? ((det.querySelector('.release_description') || {}).innerText || null) : null,
                    maintainer: det ? ((det.querySelector('.maintainer .author') || {}).innerText || '').trim() : null,
                    mail: det ? ((det.querySelector('.maintainer a') || {}).href || null) : null,
                    institution: det ? ((det.querySelector('.maintainer .institution') || {}).innerText || '').trim() : null,
                    homepage: det ? [...det.querySelectorAll('.url a')].map((a) => `${a.innerText} target=${a.target}`) : null,
                    description: det ? ((det.querySelector(':scope > .description') || {}).innerText || '').trim() : null,
                    installation: det ? ((det.querySelector(':scope > .installation') || {}).innerText || '').trim() || null : null,
                    controls: [...d.querySelectorAll('button, a')].filter((b) => b.offsetParent !== null).map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean),
                };
            }).catch((e) => ({error: flat(e.message, 200)}));
            o.roleName = await page.getByRole('dialog', {name: plugin, exact: true}).count();
            o.galleryResponses = (await Promise.all(gal.slice(g0))).map((r) => `${r.status} ${r.url}`);
            await snap(name, o);
            const closeBtn = dlg.getByRole('button', {name: 'Close', exact: true}).first();
            await loc(page, 'Gallery details: the window\'s "Close"', closeBtn);
            await closeBtn.click().catch(() => {});
            await sleep(800);
            o.closed = !(await page.locator('[role="dialog"]:visible .pkp_plugin_details').count());
            return o;
        };
        try {
            // 1. Nothing staged (Rule 23): Settings › Website as admin and the manager, Site Settings, the Settings Wizard.
            await as('admin', ctx);
            fact('unstaged-admin-website', await galleryTab('i1-gal-0-unstaged-admin-website', ctx));
            await sleep(10000);
            fact('unstaged-admin-website-10s', {panel: flat(await page.locator('[role="tabpanel"]:visible').filter({hasText: /Loading|Plugin Gallery/}).last().innerText().catch(() => null), 200), spinner: await page.locator('[role="tabpanel"]:visible .pkp_spinner:visible').count().catch(() => null)});
            await page.getByRole('tab', {name: 'Installed Plugins', exact: true}).first().click().catch(() => {});
            await idle(page).catch(() => {});
            fact('unstaged-installed', G.brief(await G.readGrid(page)).length);
            fact('unstaged-admin-site', await galleryTab('i1-gal-0-unstaged-admin-site', 'index'));
            fact('unstaged-admin-wizard', await galleryTab('i1-gal-0-unstaged-admin-wizard', 'wizard'));
            await out();
            await as(`${t}mgr`, ctx);
            fact('unstaged-manager-website', await galleryTab('i1-gal-0-unstaged-manager-website', ctx));
            await out();
            // 2. The staged list.
            fact('put-good', php('put', files.good));
            await as('admin', ctx);
            const ga = await galleryTab('i1-gal-1-admin-list', ctx);
            fact('admin-list', ga);
            await loc(page, 'Plugin Gallery: a name link', page.locator('.pkp_controllers_grid[id^="component-grid-plugins-plugingallerygrid-"]:visible tr.gridRow:visible td a').first());
            const names = (ga.list && ga.list.rows || []).map((r) => r.cells[0]);
            const ampName = names.find((n) => /Tools/.test(n || '')) || amp;
            fact('amp-name-as-listed', {listed: ampName, linkHtml: ((ga.list.rows || []).find((r) => /Tools/.test(r.cells[0] || '')) || {}).linkHtml});
            const adminDetails = {};
            for (const n of names) adminDetails[n] = await details(`i1-gal-1-admin-details-${names.indexOf(n)}`, n);
            fact('admin-details', adminDetails);
            // Search (Rule 24): the filter, a category, a text matching only the maintainer's institution, in another case.
            const grid = page.locator('.pkp_controllers_grid[id^="component-grid-plugins-plugingallerygrid-"]:visible').first();
            const searchLink = grid.locator('.header .actions a').filter({hasText: 'Search'}).first();
            const search = async (label, {category, text}) => {
                const o = {before: await listRead()};
                if (!o.before.filterVisible) { await searchLink.click(); await sleep(400); }
                o.shown = (await listRead()).filterVisible;
                const form = grid.locator('form').first();
                if (category) await form.locator('select[name="category"]').selectOption({label: category});
                if (text !== undefined) await form.locator('input[name="pluginText"]').fill(text);
                const fetched = page.waitForResponse((r) => /plugin-gallery-grid\/fetch-grid/.test(r.url()), {timeout: T}).catch(() => null);
                await form.getByRole('button', {name: 'Search', exact: true}).click();
                const r = await fetched; o.fetch = r && r.status();
                await idle(page).catch(() => {}); await sleep(600);
                o.after = await listRead();
                await snap(`i1-gal-2-search-${label}`, o);
                return o;
            };
            fact('search-category', await search('category', {category: 'Block Plugins', text: ''}));
            fact('search-text', await search('text', {category: 'All Categories', text: 'harbour'}));
            fact('search-upper', await search('upper', {text: 'TRICKS'}));
            fact('search-clear', await search('clear', {text: ''}));
            // The filter typed, not searched, then the inner tab switched and the page left: what asks.
            {
                const o = {};
                if (!(await listRead()).filterVisible) { await searchLink.click(); await sleep(400); }
                await grid.locator('form input[name="pluginText"]').first().fill('unsaved text');
                const d0 = dialogs.length;
                await page.getByRole('tab', {name: 'Installed Plugins', exact: true}).first().click().catch(() => {}); await sleep(500);
                await page.getByRole('tab', {name: 'Plugin Gallery', exact: true}).first().click().catch(() => {}); await sleep(500);
                o.textAfterTabSwitch = (await listRead()).filter;
                o.dialogsOnTab = dialogs.slice(d0);
                const d1 = dialogs.length;
                o.leave = await go(`/index.php/${ctx}/management/settings/context`);
                o.dialogsOnLeave = dialogs.slice(d1);
                o.url = rel(page.url());
                await snap('i1-gal-2-left-unsaved', o);
                fact('left-unsaved', o);
            }
            await out();
            // The manager and the editor: the list, the "&" plugin's window, the upgradable and not-installed windows.
            const roleRead = async (user, label) => {
                await as(user, ctx);
                const o = {list: await galleryTab(`i1-gal-3-${label}-list`, ctx)};
                const rn = (o.list.list && o.list.list.rows || []).map((r) => r.cells[0]);
                o.details = {};
                for (const n of rn.filter((n2) => /Tools|Newer|Same|Older/.test(n2 || ''))) o.details[n] = await details(`i1-gal-3-${label}-details-${rn.indexOf(n)}`, n);
                await out();
                return o;
            };
            fact('manager', await roleRead(`${t}mgr`, 'manager'));
            if (app.name !== 'ops') fact('editor', await roleRead(`${t}ed`, 'editor'));
            // The Section Editor (control): Settings › Website.
            await as(`${t}se`, ctx);
            fact('sectioneditor', await galleryTab('i1-gal-3-sectioneditor', ctx));
            await out();
            // The site's gallery as admin (the staged list).
            await as('admin', ctx);
            const gs = await galleryTab('i1-gal-4-admin-site', 'index');
            fact('admin-site', gs);
            const sn = (gs.list && gs.list.rows || []).map((r) => r.cells[0]).find((n) => /Tools/.test(n || ''));
            if (sn) fact('admin-site-amp', await details('i1-gal-4-admin-site-details', sn));
            // 3. A19: the same list with one release's notes left out.
            fact('put-nodesc', php('put', files.bad));
            fact('nodesc-admin-website', await galleryTab('i1-gal-5-nodesc-admin-website', ctx));
            fact('nodesc-admin-site', await galleryTab('i1-gal-5-nodesc-admin-site', 'index'));
            await out();
            await as(`${t}mgr`, ctx);
            fact('nodesc-manager-website', await galleryTab('i1-gal-5-nodesc-manager-website', ctx));
            await out();
        } finally {
            fact('forget', php('forget'));
        }
    }
});
