// Issue report docs/issues/pkp-lib-14036-press-server-automatic-doi-deposit-never-runs.md
// (pkp/pkp-lib#14036): a press or preprint server offers "Enable automatic depositing",
// and no daily task deposits its DOIs. Takes the report's Steps through the screens on a
// dataset fleet freshly reset to PKP's default test dataset; OJS, which runs the task, is the control.
//   1-2  OMP: `admin` uploads the stand-in agency plugin beside this script (OMP ships no agency
//        plugin); OJS, OPS: the shipped Crossref plugin. `dbarnes` ticks the plugin's box
//   3-4  "Setup": prefix 10.1234; "Registration": the agency, "Enable automatic depositing", "Save"
//   5    DOIs page: "Assign DOIs" on one published work
//   6    the daily tasks run: one page is opened in the schedule's 00:00 minute (lib.js midnightSoon
//        moves that minute; task_runner and job_runner are On in the dataset's config)
//   7    the DOIs page after it; the server's task list and `scheduler.php test --name=…`
//   8    the way round: "Deposit All"
// NEIGHBOUR=1, a mode of its own: the same with the box left unticked; the daily run must
// deposit nothing, with the fix and without.
// The installs reach no agency ([proxy] at a dead port), so a Crossref deposit ends unsent.
// OMP's run puts a plugin folder into the checkout and removes it at the end: exclusive lock.
//   npm run fleet-prep -- --feature issues-lr1222b --dataset 2 --reset
//   bin/app-lock.sh exclusive ojs,omp,ops -- env PROBE_FEATURE=issues-lr1222b PROBE_AGENT=lr1222b node bin/probe.js all shared/playwright/checks/issues/automatic-doi-deposit-never-runs/walk.js
// On 3.5: PKP_E2E_LINE=stable-3_5_0 in front of both, feature issues-lr1222b-3_5, PROBE_RUN=r35, and
// the probe servers restarted with a zone whose midnight is near (here 03:30 UTC), named in WALK_ZONE:
//   echo 'date.timezone = America/St_Johns' > <dir>/zone.ini
//   npm run probe-servers -- --stop --dataset 2
//   PHP_INI_SCAN_DIR=:<dir> npm run probe-servers -- --start --dataset 2   (plain again at the end)
const {forEachApp, launch, signIn, screen, shot, record, idle, outFile, serverLog} = require('../../../probe');
const {PLUGIN, sleep, flat, packStandIn, removeStandIn, scheduler, scheduledTasks, taskLogs, midnightSoon, depositAll} = require('./lib');

const T = 30_000;
const NEIGHBOUR = !!process.env.NEIGHBOUR;
const TASK = 'PKP\\task\\DepositDois';
const CROSSREF = {plugin: 'crossrefplugin', agency: 'Crossref', fields: {depositorName: 'Public Knowledge Project', depositorEmail: 'dbarnes@mailinator.com'}};
const APPS = {
    ojs: {...CROSSREF, id: 17},
    omp: {plugin: 'standinagencyplugin', agency: 'Stand-in agency', fields: {}, id: 14},
    ops: {...CROSSREF, id: 2},
};

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {expect} = require('@playwright/test');
    const {DoiSettings, DoisPage} = require('../../../pages/DoisPages.js');
    const {WebsitePluginsPage} = require('../../../pages/PluginsPages');
    const {plugin, agency, fields, id} = APPS[app.name];
    const ctx = app.contextPath;
    const pre = NEIGHBOUR ? 'nb' : 'walk';
    const facts = {app: app.name, line: app.line || 'main', neighbour: NEIGHBOUR, run: process.env.PROBE_RUN || null};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${flat(JSON.stringify(v), 1800)}`);
    };
    const slog = serverLog(app);
    const from = slog.mark();
    const {page, close} = await launch(app);
    let midnight = null;
    try {
        const settings = new DoiSettings(page, ctx);
        const dois = new DoisPage(page, ctx);
        const readRow = async (name) => {
            await dois.goto();
            await dois.row(id).waitFor({timeout: T});
            const out = {badge: flat(await dois.rowBadge(dois.row(id)).innerText().catch(() => null))};
            await dois.expand(dois.row(id), id).catch((e) => { out.expand = flat(e.message, 150); });
            out.row = flat(await dois.row(id).innerText().catch(() => null), 500);
            record(`${pre}-${name}`, await screen(page));
            await shot(page, `${pre}-${name}`);
            return out;
        };

        // 1
        if (app.name === 'omp') {
            await signIn(page, 'admin', {contextPath: ctx});
            const site = new WebsitePluginsPage(page, ctx);
            await site.goto();
            const res = await site.list.upload(packStandIn(outFile('package')));
            fact('1 upload the stand-in agency', {status: res.status(), body: flat(await res.text().catch(() => null), 200)});
        }
        // 2
        await signIn(page, 'dbarnes', {contextPath: ctx});
        await settings.gotoPlugins(plugin);
        if (!(await settings.pluginBox(plugin).isChecked())) await settings.setPluginEnabled(plugin, true);
        fact('2 plugin on', await settings.pluginBox(plugin).isChecked());
        // 3
        await settings.goto('Setup');
        await settings.prefixBox().fill('10.1234');
        fact('3 setup save', (await settings.save(settings.setup)).status());
        // 4
        await settings.goto('Registration');
        await settings.chooseAgency(agency);
        for (const [name, value] of Object.entries(fields)) {
            await expect(settings.field(name)).toBeVisible({timeout: T});
            await settings.field(name).fill(value);
        }
        const box = settings.automaticDepositBox();
        const offered = await box.isVisible().catch(() => false);
        if (offered && !NEIGHBOUR) await box.check();
        record(`${pre}-4-registration`, await screen(page));
        await shot(page, `${pre}-4-registration`);
        const saved = await settings.save(settings.registration);
        await settings.goto('Registration');
        fact('4 registration', {offered, group: flat(await box.locator('xpath=ancestor::fieldset[1]').innerText().catch(() => null)),
            save: saved.status(), agency: (await settings.agencyState()).value, tickedAfterReload: offered ? await box.isChecked() : null});
        // 5
        await dois.goto();
        await dois.row(id).waitFor({timeout: T});
        fact('5 assign', (await dois.runBulk('Assign DOIs', [id])).status());
        fact('5 row before the daily run', await readRow('5-before'));
        // 6
        const logs = new Set(taskLogs(app));
        midnight = midnightSoon(app);
        fact('6 midnight', {at: midnight.at.toISOString(), zone: midnight.zone});
        await page.goto('about:blank');
        await sleep(midnight.at.getTime() + 3000 - Date.now());
        await page.goto(app.url(`/index.php/${ctx}/about`));
        await sleep(12_000);
        midnight.restore();
        midnight = null;
        for (let i = 0; i < 3; i++) {
            await page.goto(app.url(`/index.php/${ctx}/about`));
            await sleep(6000);
        }
        fact('6 tasks that ran (their logs)', taskLogs(app).filter((f) => !logs.has(f)));
        // 7
        await signIn(page, 'dbarnes', {contextPath: ctx});
        fact('7 row after the daily run', await readRow('7-after'));
        const list = scheduledTasks(app);
        fact('7 scheduler list', {...list, depositDois: list.tasks.filter((t) => t === TASK).length});
        if (!NEIGHBOUR) {
            const t = scheduler(app, ['test', `--name=${TASK}`]);
            fact('7 scheduler test', {code: t.code, out: flat(t.out, 400), err: flat(t.err, 300)});
            // 8
            await dois.goto();
            await dois.row(id).waitFor({timeout: T});
            fact('8 deposit all', await depositAll(page, dois).catch((e) => ({error: flat(e.message, 200)})));
            await sleep(3000);
            await page.goto(app.url(`/index.php/${ctx}/about`));
            await sleep(6000);
            fact('8 row after Deposit All', await readRow('8-deposit-all'));
        }
    } finally {
        if (midnight) midnight.restore();
        if (app.name === 'omp') fact(`${PLUGIN} removed`, removeStandIn(app));
        fact('server log', slog.since(from).map((l) => flat(l, 300)).slice(0, 12));
        record(`${pre}-facts`, facts);
        await idle(page).catch(() => {});
        await close();
    }
});
