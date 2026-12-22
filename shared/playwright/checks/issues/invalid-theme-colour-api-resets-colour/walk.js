// Issue report docs/issues/pkp-lib-14089-invalid-theme-colour-api-resets-colour.md (pkp/pkp-lib#14089): a theme
// save through the REST API with a colour that is no colour is not refused.
//
// On a dataset fleet freshly reset to PKP's default test dataset:
//   steps (default)
//     S0  `api_key_secret` set in the fleet's config; rvaca: Profile > "API Key" > "Create API Key".
//     S1  rvaca: Settings > Website > "Appearance" > "Theme": "#2A6F97" in the "Colour" box, "Save".
//     S2  a visitor (a browser of its own): the home page's header.
//     S3  PUT {contextPath}/api/v1/contexts/{id}/theme with {"themePluginPath":"default","baseColour":"red"}.
//     S4  the visitor's home page; rvaca's "Theme" tab.
//     S5  S1 again, the same request with "#12", the visitor's home page.
//     S6  S1 again, the same request with ["#2A6F97"], the visitor's home page.
//     S7  reach: admin's key, PUT index/api/v1/site/theme with "#2A6F97", then with "red".
//   store (before a neighbour run, with the fix out): "#12" stored through the same request.
//   neighbour (after `store`; what the fix must leave alone):
//     N1  "Theme" tab with "#12" stored: "Save" pressed untouched.
//     N2  the "Colour" box: "#1B5E20", "Save"; the visitor's header.
//     N3  the request with "#2A6F97", "#fff", "", null, no colour at all, and the GET's own answer sent back.
//   switch (OJS `main` alone, the one with a second theme):
//     N4  "Eidos" enabled and chosen on screen, then the request with "default" and "red": the answer and the
//         theme the journal has afterwards.
// The kit builds nothing.
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run:          PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <app|all> shared/playwright/checks/issues/invalid-theme-colour-api-resets-colour/walk.js [steps|store|neighbour|switch]
// Fix trial:    store (fix out), then with fix.diff applied: neighbour (PROBE_RUN=nb-in), reset, steps (PROBE_RUN=fix), switch;
//               reverted: reset, store, neighbour (PROBE_RUN=nb-out), switch.
const {forEachApp, launch, signIn, record, serverLog, screen, shot, sql} = require('../../../probe');
const K = require('./lib.js');

const mode = process.argv[2] || 'steps';
const CHOSEN = '#2A6F97';

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const facts = {app: app.name, line: app.line || 'main', mode, run: process.env.PROBE_RUN || null};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${K.flat(JSON.stringify(v), 1500)}`);
    };
    const part = async (key, fn) => {
        try {
            await fn();
        } catch (e) {
            fact(`${key} error`, K.flat(e.message, 500));
        }
    };
    const {table, id, settings} = app.contextTables;
    const cid = Number(sql(app, `select ${id} from ${table} where path = '${app.contextPath}'`));
    const themeUrl = app.url(`/index.php/${app.contextPath}/api/v1/contexts/${cid}/theme`);
    const siteUrl = app.url('/index.php/index/api/v1/site/theme');
    const log = serverLog(app);
    const {page, close} = await launch(app);
    let token = null;
    /** One theme save through the API: what is sent, the answer, what is stored, the log. */
    const send = (key, data, {url = themeUrl, contextId = cid, key: k = token} = {}) => {
        const from = log.mark();
        const r = K.curl('PUT', url, k, data);
        fact(key, {sent: data, status: r.status, answer: r.json || r.text, stored: K.storedColour(app, contextId), log: log.since(from).slice(0, 5)});
        return r;
    };
    const body = (colour) => ({themePluginPath: 'default', baseColour: colour});
    try {
        fact('S0 api_key_secret', K.setApiKeySecret(app));
        await signIn(page, 'rvaca', {contextPath: app.contextPath});
        token = await K.createApiKey(page, app);
        if (!token) throw new Error('no API key');

        if (mode === 'steps') {
            await part('S1', async () => fact('S1 colour box, Save', await K.saveColour(page, app, CHOSEN)));
            await part('S2', async () => fact('S2 visitor', await K.visitor(app)));
            send('S3 PUT red', body('red'));
            await part('S4', async () => {
                fact('S4 visitor', await K.visitor(app));
                fact('S4 Theme tab', await K.readTheme(page, app));
                record(`s4-theme${run}`, await screen(page));
                await shot(page, `s4-theme${run}`);
            });
            await part('S5', async () => {
                fact('S5 colour box, Save', await K.saveColour(page, app, CHOSEN));
                send('S5 PUT #12', body('#12'));
                fact('S5 visitor', await K.visitor(app));
                fact('S5 Theme tab', await K.readTheme(page, app));
            });
            await part('S6', async () => {
                fact('S6 colour box, Save', await K.saveColour(page, app, CHOSEN));
                send('S6 PUT list', body([CHOSEN]));
                fact('S6 visitor', await K.visitor(app));
            });
            await part('S7', async () => {
                await signIn(page, 'admin', {contextPath: app.contextPath});
                const key = await K.createApiKey(page, app);
                send('S7 site PUT #2A6F97', body(CHOSEN), {url: siteUrl, contextId: null, key});
                send('S7 site PUT red', body('red'), {url: siteUrl, contextId: null, key});
            });
        } else if (mode === 'switch') {
            await part('N4', async () => {
                const {PluginsTab} = require('../../../pages/CustomContentPages.js');
                const plugins = new PluginsTab(page, app.contextPath);
                await plugins.goto();
                fact('N4 enable Eidos', await plugins.enable('eidostheme'));
                const form = await K.openTheme(page, app);
                await form.themeSelect.selectOption('eidos');
                const save = page.locator('form').filter({has: page.locator('select[name="themePluginPath"]')}).getByRole('button', {name: 'Save', exact: true});
                const [saved] = await Promise.all([
                    page.waitForResponse((r) => /\/contexts\/\d+\/theme/.test(r.url()) && r.request().method() !== 'GET'),
                    save.click(),
                ]);
                fact('N4 Eidos saved', saved.status());
                const theme = () => sql(app, `select setting_value from ${settings} where ${id} = ${cid} and setting_name = 'themePluginPath'`);
                fact('N4 theme before', theme());
                send('N4 PUT default + red', body('red'));
                fact('N4 theme after', theme());
            });
        } else if (mode === 'store') {
            send('store PUT #12', body('#12'));
        } else {
            await part('N1', async () => {
                fact('N1 stored before', K.storedColour(app, cid));
                const form = await K.openTheme(page, app);
                fact('N1 colour box', await form.colourBox.inputValue());
                fact('N1 Save untouched', {...(await K.pressSave(page, form)), stored: K.storedColour(app, cid)});
                await shot(page, `n1-theme${run}`);
            });
            await part('N2', async () => {
                fact('N2 colour box, Save', {...(await K.saveColour(page, app, '#1B5E20')), stored: K.storedColour(app, cid)});
                fact('N2 visitor', await K.visitor(app));
            });
            await part('N3', async () => {
                for (const c of [CHOSEN, '#fff', '', null]) send(`N3 PUT ${JSON.stringify(c)}`, body(c));
                const back = K.curl('GET', themeUrl, token);
                fact('N3 GET', {status: back.status, answer: back.json || back.text});
                if (back.status === 200) send('N3 PUT the GET answer', back.json);
                send('N3 PUT #2A6F97 again', body(CHOSEN));
                send('N3 PUT no colour', {themePluginPath: 'default', typography: 'lato'});
            });
        }
    } finally {
        record(`facts-${mode}${run}`, facts);
        await close();
    }
});
