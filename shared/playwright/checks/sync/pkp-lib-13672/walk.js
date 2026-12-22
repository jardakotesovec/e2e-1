// Kept walk of issue report docs/issues/2026-12-01-pkp-lib-13672.md (U45 OJS14): a journal whose stored "Items with
// DOIs" setting still holds the removed "authorResponse" kind cannot save the DOIs "Setup" tab. PKP's default test
// dataset (docs/process/dataset.md), as `dbarnes`; OJS only (no other app had the kind).
// It changes the dataset: reset the fleet before each run. stored-kind.js and way-round.js beside it are the sync's own
// checks; this one takes the report's Steps and what the report says around them.
//
// WALK=steps (default)  the report's Steps, then a reload of the tab.
// WALK=round     the way round, all on screen: "Crossref Manager Plugin" enabled, "Crossref" chosen on "Registration",
//                then the "Setup" tab opened again and saved.
// WALK=order     the same with the kind stored before "Peer Review" and the page reloaded between the two saves, the
//                order that unticks every kind (U45 A19); then the kinds ticked again and saved.
// WALK=live      that order again, without a reload: "Crossref" saved, the "Setup" side tab pressed, "Save"; then
//                "None" saved, a reload and "Setup" saved.
// WALK=livedc    a journal that has DataCite already, no reload: "None" saved, the "Setup" side tab pressed, "Save";
//                then a reload, "DataCite" saved again and "Setup" saved.
// WALK=datacite  a journal that has DataCite already: "Registration" saved unchanged, "Setup" saved; then "None" saved
//                and "DataCite" saved again, "Setup" saved.
// WALK=nb        the neighbour, what a fix must leave alone: a journal without the kind saves its ticked kinds in the
//                stored order, saves none ticked, and the settings request with the kind added is still refused.
// WALK=nbagency  the neighbour on a DataCite journal: its own kinds saved unchanged; then a kind DataCite does not
//                register, stored through the settings API (which takes it), and "Setup" saved.
// WALK=refused   the settings request with the kind added, alone (3.5, which never had the kind).
// The kind is written by SQL, the value the settings API stored before pkp/ojs#6013 (it is refused since).
// The script records and never asserts.
//
//   npm run fleet-prep -- --feature <feature> --apps ojs --dataset <n> --reset
//   PROBE_FEATURE=<feature> PROBE_AGENT=walk node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13672/walk.js
//   ore: PKP_E2E_LINE=ore in front of both, with a fleet of its own feature; 3.5: PKP_E2E_LINE=stable-3_5_0, WALK=refused.
const {forEachApp, launch, signIn, record, screen, shot, sql, serverLog, idle} = require('../../../probe');
const K = require('./lib.js');

const WALK = process.env.WALK || 'steps';
const STALE = '["publication","peerReview","authorResponse"]';

forEachApp(async (app) => {
    if (app.name !== 'ojs') { console.log(`[walk] ${app.name}: never had the kind; skipped`); return; }
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {DoiSettings} = require('../../../pages/DoisPages.js');
    const facts = {line: app.line || 'main', walk: WALK};
    const fact = (k, v) => { facts[k] = v; console.log(`[fact] ${k}: ${K.flat(JSON.stringify(v), 1500)}`); };
    const id = K.journal(app).id;
    const stored = () => K.journal(app).enabledDoiTypes;
    const store = (value) => { sql(app, `update journal_settings set setting_value = '${value}' where journal_id = ${id} and setting_name = 'enabledDoiTypes'`); return stored(); };

    const {page, close} = await launch(app);
    const errors = [];
    page.on('pageerror', (e) => errors.push(K.flat(e.message, 200)));
    let last = null;
    page.on('request', (r) => { if (/\/api\/v1\/contexts\/\d+(\/registrationAgency)?$/.test(r.url()) && r.method() !== 'GET') last = {url: r.url(), body: r.postData()}; });
    const log = serverLog(app);
    const from = log.mark();
    const settings = new DoiSettings(page, app.contextPath);
    const shown = (panel) => panel.locator('.pkpFieldError, .pkpFormPage__status, .pkpFormErrors, [role="status"], [role="alert"]').allInnerTexts()
        .then((l) => [...new Set(l.map((s) => K.flat(s, 250)).filter(Boolean))]).catch(() => []);
    /** "Save" on a side tab: what was sent, the answer, the screen's words and the setting after it. */
    const save = async (key, panel) => {
        last = null;
        const response = await settings.pressSave(panel);
        await idle(page);
        await page.waitForTimeout(700);
        const body = K.flat(last?.body, 4000) || '';
        const out = {
            sentKinds: [...decodeURIComponent(body).matchAll(/enabledDoiTypes(?:\[\])?=([A-Za-z]*)/g)].map((m) => m[1]),
            status: response.status(),
            answer: response.status() === 200 ? undefined : K.flat(await response.text().catch(() => null), 300),
            shown: await shown(panel),
            stored: stored(),
        };
        if (panel === settings.setup) out.kinds = (await settings.kinds()).filter((k) => k.checked).map((k) => k.label);
        await shot(page, `${WALK}-${key.split(' ')[0]}`, {viewport: true});
        record(`${WALK}-screen-${key.split(' ')[0]}`, await screen(page));
        fact(key, out);
        return out;
    };
    /** Where the refusal's reason is: the list only a screen reader reads (its size), and the group's own error line. */
    const reason = async (key) => {
        const jump = settings.setup.getByRole('button', {name: 'Jump to next error', exact: true});
        const out = {
            listClass: await settings.setup.locator('.pkpFormErrors ul').evaluateAll((l) => l.map((e) => `${e.className} ${e.offsetWidth}x${e.offsetHeight}`)),
            groupErrors: await settings.kindsGroup().locator('.pkpFieldError').allInnerTexts(),
        };
        if (await jump.count()) {
            await jump.click();
            await page.waitForTimeout(700);
            out.focused = await page.evaluate(() => (document.activeElement?.closest('label') || document.activeElement)?.textContent?.trim().slice(0, 60));
        }
        await shot(page, `${WALK}-reason`, {viewport: true});
        fact(key, out);
    };
    const ticked = async () => (await settings.kinds().catch(() => [])).filter((k) => k.checked).map((k) => k.label);
    const openSetup = async (key) => {
        await settings.goto('Setup');
        await idle(page);
        fact(key, {ticked: await ticked(), prefix: await settings.prefixBox().inputValue()});
    };
    /** The "Setup" side tab on the open page, no reload. */
    const sideSetup = async (key) => {
        await settings.openSideTab('Setup');
        fact(key, {ticked: await ticked(), prefix: await settings.prefixBox().inputValue()});
    };
    const plugin = async (pluginId) => {
        await settings.gotoPlugins(pluginId);
        if (!(await settings.pluginBox(pluginId).isChecked())) await settings.setPluginEnabled(pluginId, true);
    };
    const agency = async (key, label) => {
        await settings.goto('Registration');
        if (label) await settings.chooseAgency(label);
        if (label === 'Crossref') {
            await settings.field('depositorName').fill('Public Knowledge Project');
            await settings.field('depositorEmail').fill('dbarnes@mailinator.com');
        }
        return save(key, settings.registration);
    };
    /** What "Save" sends on this tab, sent again with `kinds` (the settings API's own check). */
    const send = async (key, kinds) => {
        const url = new URL(`/index.php/${app.contextPath}/api/v1/contexts/${id}`, app.baseURL).href;
        const answer = await settings.sendSettings(url, {enabledDoiTypes: kinds});
        fact(key, {status: answer.status, body: K.flat(JSON.stringify(answer.status === 200 ? answer.body?.enabledDoiTypes : answer.body), 300), stored: stored()});
    };

    try {
        fact('0 dataset', {stored: stored()});
        await signIn(page, 'dbarnes', {contextPath: app.contextPath});

        if (WALK === 'steps') {
            fact('0 kind stored', store(STALE));
            await openSetup('1 Setup opened');
            await settings.prefixBox().fill('10.1234');
            await save('2 DOI Prefix typed', settings.setup);
            await reason('2 what the eye sees');
            await settings.kindBox('Peer Review').uncheck();
            await save('3 Peer Review unticked', settings.setup);
            await settings.kindBox('Peer Review').check();
            await save('4 Peer Review ticked', settings.setup);
            await openSetup('5 reloaded');
        } else if (WALK === 'round' || WALK === 'order') {
            fact('0 kind stored', store(WALK === 'order' ? '["publication","authorResponse","peerReview"]' : STALE));
            await plugin('crossrefplugin');
            await agency('1 Registration Crossref', 'Crossref');
            await openSetup('2 Setup opened again');
            await settings.prefixBox().fill('10.1234');
            await save('3 Setup saved', settings.setup);
            await openSetup('4 reloaded');
            if (WALK === 'order') {
                for (const label of ['Articles', 'Peer Review']) await settings.kindBox(label).check().catch((e) => fact(`5 tick ${label}`, K.flat(e.message, 200)));
                fact('5 ticked again', await ticked());
                await save('5 kinds ticked again', settings.setup);
                await openSetup('6 reloaded');
            }
        } else if (WALK === 'live') {
            fact('0 kind stored', store('["publication","authorResponse","peerReview"]'));
            await plugin('crossrefplugin');
            await agency('1 Registration Crossref', 'Crossref');
            await sideSetup('2 Setup side tab pressed');
            await settings.prefixBox().fill('10.1234');
            await save('3 Setup saved', settings.setup);
            await openSetup('4 reloaded');
            await agency('5 Registration None', 'None');
            await openSetup('6 reloaded');
            await save('7 Setup saved', settings.setup);
        } else if (WALK === 'livedc') {
            await plugin('dataciteplugin');
            await agency('0 Registration DataCite', 'DataCite');
            fact('0 kind stored', store('["authorResponse","publication","issue"]'));
            await agency('1 Registration None', 'None');
            await sideSetup('2 Setup side tab pressed');
            await settings.prefixBox().fill('10.1234');
            await save('3 Setup saved', settings.setup);
            await openSetup('4 reloaded');
            await agency('5 Registration DataCite again', 'DataCite');
            await openSetup('6 reloaded');
            await save('7 Setup saved', settings.setup);
        } else if (WALK === 'nbagency') {
            await plugin('dataciteplugin');
            await agency('0 Registration DataCite', 'DataCite');
            fact('0 kinds stored', store('["issue","publication"]'));
            await openSetup('1 Setup opened');
            await settings.prefixBox().fill('10.1234');
            await save('1 saved unchanged', settings.setup);
            await send('2 peerReview sent to the settings API', ['publication', 'peerReview']);
            await openSetup('3 Setup opened again');
            await save('3 Setup saved', settings.setup);
        } else if (WALK === 'datacite') {
            await plugin('dataciteplugin');
            await agency('0 Registration DataCite', 'DataCite');
            fact('0 kind stored', store('["publication","authorResponse"]'));
            await agency('1 Registration saved unchanged', null);
            await openSetup('2 Setup opened');
            await settings.prefixBox().fill('10.1234');
            await save('2 Setup saved', settings.setup);
            await agency('3 Registration None', 'None');
            await agency('4 Registration DataCite again', 'DataCite');
            await openSetup('5 Setup opened again');
            await settings.prefixBox().fill('10.1234');
            await save('5 Setup saved', settings.setup);
        } else if (WALK === 'nb') {
            fact('0 kinds stored', store('["peerReview","publication"]'));
            await openSetup('1 Setup opened');
            await settings.prefixBox().fill('10.1234');
            await save('1 saved unchanged', settings.setup);
            await settings.kindBox('Issues').check();
            await save('2 Issues ticked', settings.setup);
            await send('3 the kind sent to the settings API', ['publication', 'authorResponse']);
            for (const label of ['Articles', 'Peer Review', 'Issues']) await settings.kindBox(label).uncheck();
            await save('4 none ticked', settings.setup);
            await openSetup('5 reloaded');
        } else if (WALK === 'refused') {
            await openSetup('1 Setup opened');
            fact('1 kinds offered', (await settings.kinds()).map((k) => k.label));
            await send('2 the kind sent to the settings API', ['publication', 'authorResponse']);
            await settings.prefixBox().fill('10.1234');
            await save('3 Setup saved', settings.setup);
        }
    } catch (e) {
        fact('stopped', K.flat(e.message, 500));
        await shot(page, `${WALK}-stopped`).catch(() => {});
    } finally {
        fact('errors', {page: errors, server: log.since(from).slice(0, 5)});
        record(`walk-${WALK}`, facts);
        await close();
    }
});
