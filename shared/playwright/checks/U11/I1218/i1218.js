// U11 claim check, chunk I1218 (incidentals row, 2026-12-09): the OMP upgrade
// from 3.4 turns spotlights into highlights in
// `classes/migration/upgrade/v3_5_0/I9262_Highlights.php::up()`, whose book
// (type 3) and series (type 4) branches read as swapped. Spec:
// docs/specs/U11-highlights.md Rule 1, Rule 5, fn-a (no entry covers the
// upgrade). OMP only: OJS and OPS 3.4 have no spotlights.
//
// Precondition: OMP dataset fleet 4 loaded from PKP's stable-3_4_0 dataset and
// NOT upgraded (its `spotlights` tables still there, empty). Re-prepare it
// before EACH run (the script refuses a fleet that is already upgraded):
//
//   PKP_E2E_DATASET_BRANCH=stable-3_4_0 PKP_E2E_DATASET_NO_UPGRADE=1 \
//     npm run fleet-prep -- --feature U11-cci1218 --dataset 4 --reset --apps omp --notes U11
//   PROBE_RUN=r1 PROBE_FEATURE=U11-cci1218 PROBE_AGENT=cci1218 PROBE_NOTES_FEATURE=U11 \
//     bin/app-lock.sh shared omp -- node bin/probe.js omp shared/playwright/checks/U11/I1218/i1218.js
//   (then the fleet-prep again and PROBE_RUN=r2)
//
// On stable-3_5_0: `PKP_E2E_LINE=stable-3_5_0` in front of the fleet-prep,
// feature `U11-cci1218-3_5` in both commands, PROBE_RUN=s1 / s2.
//
// What it does: writes four spotlights into the 3.4 schema as 3.4's
// SpotlightDAO::insertObject() + updateLocaleFields() store them (type 3 =
// SPOTLIGHT_TYPE_BOOK, assoc_id a submission id; type 4 =
// SPOTLIGHT_TYPE_SERIES, assoc_id a series id), with ids chosen so that the
// non-matching ends (book 14: no series 14; series 2: submission 2 is not
// published) and the matching end (book 5 / series 5: both exist) are both
// on the table. Then `runUpgrade(datasetFleet('omp', n))`, the log kept as
// outFile('upgrade.log'); the highlights rows; Settings › Website › Setup ›
// Highlights as `rvaca` (press manager) and `admin`, each migrated row's
// "Edit Highlight" panel (read, closed unsaved; once left by navigating
// away with a title changed, then re-read after a reload); the home page's
// carousel signed out, and each slide's button followed.
//
// PART=rules (the spec lines the row bears on, Rule 1 Scope and Rule 5
// Adding, on the campaign fleet of `main`, all three apps):
//   PROBE_RUN=r1 PART=rules PROBE_FEATURE=U11 PROBE_AGENT=cci1218 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U11/I1218/i1218.js
//   (ojs, omp, ops; then PROBE_RUN=r2). Two scratch contexts A and B with a
//   manager each: A's empty tab, "Add Highlight" pressed, two adds (the row
//   and the signed-out slide right after each "Save"), B's tab and home (none
//   of A's), B's add, A's and B's lists and homes again; `admin` on Site
//   Settings › Highlights (none of A's / B's), one site highlight added (the
//   site list, the site home, A's home), then deleted; A topped up to 99
//   through the highlights API (scratch seeding), the 100th and the 101st
//   added through the panel (the rows right after each "Save", then after a
//   reload) and A's home.
// No other script or file is needed; every output is named by outFile()/record().
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, sql, outFile, serverLog, tag, apiAs} =
    require('../../../probe');
const {datasetFleet, runUpgrade} = require('../../../dataset');

const PART = process.env.PART || 'upgrade';
const T = 20_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAG = 'u11i1218';
const log = (...a) => console.log('[i1218]', ...a);
const flat = (s, n = 300) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// 3.4 constants (classes/spotlight/Spotlight.php on stable-3_4_0).
const BOOK = 3;
const SERIES = 4;
const SPOTLIGHTS = [
    {id: 21, type: BOOK, assoc: 14, intended: 'book 14 (From Bricks to Brains, published)', en: `${TAG} Book 14 spotlight`, fr: `${TAG} Livre 14`},
    {id: 22, type: SERIES, assoc: 2, intended: 'series 2 (Political Economy, path pe)', en: `${TAG} Series 2 spotlight`, fr: `${TAG} Collection 2`},
    {id: 23, type: BOOK, assoc: 5, intended: 'book 5 (Bomb Canada, published)', en: `${TAG} Book 5 spotlight`, fr: `${TAG} Livre 5`},
    {id: 24, type: SERIES, assoc: 5, intended: 'series 5 (Psychology, path psy)', en: `${TAG} Series 5 spotlight`, fr: `${TAG} Collection 5`},
];

const dialog = (page) => page.locator('[role="dialog"]:visible').last();

async function snap(page, name, extra = {}) {
    const s = await screen(page);
    record(name, {...s, ...extra});
    await shot(page, name).catch(() => {});
    return s;
}

function rows(app, q) {
    const out = sql(app, q);
    return out ? out.split('\n') : [];
}

function precondition(app) {
    const version = rows(app, "select major||'.'||minor||'.'||revision||'.'||build from versions where current = 1 and product_type = 'core'");
    const hasSpotlights = rows(app, "select 1 from information_schema.tables where table_schema = 'public' and table_name = 'spotlights'").length > 0;
    const count = hasSpotlights ? rows(app, 'select count(*) from spotlights')[0] : null;
    return {version, hasSpotlights, spotlightCount: count};
}

function seedSpotlights(app) {
    const st = [];
    for (const s of SPOTLIGHTS) {
        st.push(`insert into spotlights (spotlight_id, assoc_type, assoc_id, press_id) values (${s.id}, ${s.type}, ${s.assoc}, 1)`);
        for (const [locale, name, value] of [
            ['en', 'title', s.en], ['fr_CA', 'title', s.fr],
            ['en', 'description', `<p>${s.en}: intended ${s.intended}.</p>`],
        ]) {
            st.push(`insert into spotlight_settings (spotlight_id, locale, setting_name, setting_value, setting_type) values (${s.id}, '${locale}', '${name}', '${value.replace(/'/g, "''")}', 'string')`);
        }
    }
    sql(app, st.join('; '));
    return {
        spotlights: rows(app, 'select spotlight_id, assoc_type, assoc_id, press_id from spotlights order by 1'),
        settings: rows(app, 'select spotlight_id, locale, setting_name, setting_value from spotlight_settings order by 1, 3, 2'),
        // What each assoc id names in the tables the two branches read.
        series: rows(app, "select s.series_id, s.path, (select setting_value from series_settings x where x.series_id = s.series_id and x.setting_name = 'title' and x.locale = 'en') from series s where s.series_id in (2, 5, 14) order by 1"),
        submissions: rows(app, 'select submission_id, status, current_publication_id from submissions where submission_id in (2, 5, 14) order by 1'),
    };
}

function afterUpgrade(app) {
    const hasSpotlights = rows(app, "select 1 from information_schema.tables where table_schema = 'public' and table_name = 'spotlights'").length > 0;
    return {
        version: rows(app, "select major||'.'||minor||'.'||revision||'.'||build from versions where current = 1 and product_type = 'core'"),
        spotlightsTableLeft: hasSpotlights,
        highlights: rows(app, 'select highlight_id, context_id, sequence, url from highlights order by sequence, highlight_id'),
        highlightSettings: rows(app, 'select highlight_id, locale, setting_name, setting_value from highlight_settings order by 1, 3, 2'),
        displayInSpotlight: rows(app, "select count(*) from press_settings where setting_name = 'displayInSpotlight'"),
    };
}

/** The Highlights list panel's header buttons and rows. */
async function panelState(page) {
    return page.locator('.highlightsListPanel').first().evaluate((root) => {
        const btn = (b) => ({name: (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim(), disabled: b.disabled});
        return {
            title: root.querySelector('.pkpHeader__title')?.innerText.trim() ?? null,
            headerButtons: [...root.querySelectorAll('.pkpHeader__actions button')].map(btn),
            empty: root.querySelector('.listPanel__empty')?.innerText.trim() ?? null,
            rows: [...root.querySelectorAll('.listPanel__item')].map((li) => ({
                title: li.querySelector('.listPanel__itemTitle')?.innerText.trim(),
                text: li.innerText.replace(/\s+/g, ' ').trim(),
                buttons: [...li.querySelectorAll('button')].map(btn),
            })),
        };
    }).catch((e) => ({error: String(e.message || e)}));
}

/** The open panel's fields: label, value (input) or text (rich-text box). */
async function formState(page) {
    const d = dialog(page);
    if ((await d.count()) === 0) return {open: false};
    return d.evaluate((root) => ({
        open: true,
        heading: root.querySelector('h1, h2, h3, .pkpSideModal__header, [class*="title"]')?.innerText.trim() ?? null,
        inputs: [...root.querySelectorAll('input:not([type=hidden]), textarea')].map((el) => ({
            name: el.name || el.id, type: el.type, value: el.value,
            label: (el.id && root.querySelector(`label[for="${el.id}"]`)?.innerText.trim()) || null,
        })),
        editors: [...root.querySelectorAll('iframe')].map((el) => ({
            id: el.id || null, text: el.contentDocument?.body?.innerText.trim() ?? null,
        })),
        images: [...root.querySelectorAll('img')].map((i) => i.getAttribute('src')),
        buttons: [...root.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim()).filter(Boolean),
    }));
}

async function openHighlightsTab(page, app) {
    await page.goto(app.url(`/index.php/${app.contextPath}/management/settings/website`));
    await idle(page);
    const setupTab = page.locator('#setup-button');
    await setupTab.waitFor({timeout: T});
    if ((await setupTab.getAttribute('aria-selected')) !== 'true') await setupTab.click();
    await idle(page);
    const sidePanel = page.locator('#setup');
    const sideTabs = (await sidePanel.locator('[role="tablist"]').first().getByRole('tab').allInnerTexts()).map((t) => t.trim());
    const tab = sidePanel.getByRole('tab', {name: 'Highlights', exact: true});
    const present = (await tab.count()) > 0;
    if (present) {
        await tab.click();
        await idle(page);
        await page.locator('.highlightsListPanel').waitFor({timeout: T}).catch(() => {});
        await idle(page);
    }
    return {sideTabs, highlightsTabPresent: present};
}

/** Read the Highlights tab as `user`; for the manager also each row's Edit panel. */
async function readTab(app, page, user, {panels}) {
    await signIn(page, user, {contextPath: app.contextPath});
    const out = {user};
    try {
        out.tab = await openHighlightsTab(page, app);
        await snap(page, `tab-${user}`);
        out.panel = await panelState(page);
        await loc(page, 'Highlights list rows', page.locator('.highlightsListPanel .listPanel__item'));
        if (!panels) return out;
        out.edits = [];
        const n = await page.locator('.highlightsListPanel .listPanel__item').count();
        for (let i = 0; i < n; i++) {
            const row = page.locator('.highlightsListPanel .listPanel__item').nth(i);
            const title = flat(await row.locator('.listPanel__itemTitle').innerText().catch(() => ''));
            await row.getByRole('button', {name: 'Edit', exact: true}).click();
            await dialog(page).waitFor({timeout: T});
            await idle(page);
            await snap(page, `edit-${user}-${i + 1}`);
            const form = await formState(page);
            // The second form language's boxes (the dataset's press is en + fr_CA).
            const fr = dialog(page).getByRole('button', {name: 'French', exact: true});
            let formFr = null;
            if ((await fr.count()) > 0) {
                await fr.first().click();
                await idle(page);
                await snap(page, `edit-${user}-${i + 1}-fr`);
                formFr = await formState(page);
            }
            out.edits.push({row: i + 1, title, form, formFr});
            await dialog(page).getByRole('button', {name: 'Close', exact: true}).click();
            await idle(page);
        }
        // Sweep: leave the tab once with something changed and unsaved (row 1's title).
        if (n > 0) {
            const row = page.locator('.highlightsListPanel .listPanel__item').first();
            await row.getByRole('button', {name: 'Edit', exact: true}).click();
            await dialog(page).waitFor({timeout: T});
            await idle(page);
            // "Title" is a one-line TinyMCE box in an iframe, the first of the panel.
            const titleBox = dialog(page).frameLocator('iframe').first().locator('body');
            await titleBox.click();
            await page.keyboard.press('End');
            await page.keyboard.type(' UNSAVED');
            await idle(page);
            const dialogs = [];
            const onDialog = async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); };
            page.on('dialog', onDialog);
            await page.goto(app.url(`/index.php/${app.contextPath}`));
            await idle(page);
            page.off('dialog', onDialog);
            out.leaveUnsaved = {dialogs, landed: page.url()};
            await openHighlightsTab(page, app);
            await snap(page, `tab-${user}-after-leave`);
            out.panelAfterLeave = await panelState(page);
        }
    } finally {
        await signOut(page).catch(() => {});
    }
    return out;
}

/** The home page's carousel signed out, and where each slide's button leads. */
async function readHome(app, page) {
    await page.goto(app.url(`/index.php/${app.contextPath}`));
    await idle(page);
    await snap(page, 'home-signed-out');
    const slides = await page.locator('.highlights .swiper-slide:not(.swiper-slide-duplicate)').evaluateAll((els) => els.map((el) => ({
        title: el.querySelector('h3, h2, .swiper-slide-title, [class*="title"]')?.innerText.trim() ?? null,
        text: el.innerText.replace(/\s+/g, ' ').trim(),
        img: el.querySelector('img')?.getAttribute('src') ?? null,
        button: (() => { const a = el.querySelector('a'); return a ? {text: a.innerText.trim(), href: a.getAttribute('href')} : null; })(),
    })));
    await loc(page, 'home carousel slides', page.locator('.highlights .swiper-slide:not(.swiper-slide-duplicate)'));
    const follow = [];
    for (const s of slides) {
        if (!s.button || !s.button.href) continue;
        const resp = await page.goto(s.button.href).catch((e) => ({error: flat(e.message)}));
        await idle(page).catch(() => {});
        const status = resp && typeof resp.status === 'function' ? resp.status() : resp;
        const h1 = await page.locator('h1').first().innerText().catch(() => null);
        follow.push({slide: s.title, href: s.button.href, status, landed: page.url(), h1: flat(h1, 160)});
    }
    if (follow.length) {
        await page.goto(follow[0].href);
        await idle(page);
        await snap(page, 'slide1-target');
    }
    return {slides, follow};
}

forEachApp(async (app) => {
    if (PART === 'rules') return rulesPart(app);
    if (app.name !== 'omp') { log(`${app.name}: no spotlights before 3.5, nothing to drive`); return; }
    if (!app.dataset) throw new Error('run on a dataset fleet (PROBE_FEATURE=U11-cci1218)');
    const facts = {app: app.name, line: app.line || 'main', dataset: app.dataset, run: process.env.PROBE_RUN || null};
    const slog = serverLog(app);
    const from = slog.mark();
    const {page, close} = await launch(app);
    try {
        facts.before = precondition(app);
        log('before', JSON.stringify(facts.before));
        if (!facts.before.hasSpotlights || facts.before.spotlightCount !== '0') {
            throw new Error('precondition: the fleet must be the 3.4 dataset, not upgraded, with no spotlights (re-run the fleet-prep in the header)');
        }
        facts.seeded = seedSpotlights(app);
        log('seeded', JSON.stringify(facts.seeded.spotlights));

        const up = runUpgrade(datasetFleet('omp', app.dataset));
        const text = fs.readFileSync(up.log, 'utf8');
        fs.writeFileSync(outFile('upgrade.log'), text);
        const lines = text.split('\n');
        facts.upgrade = {
            exit: up.code,
            log: outFile('upgrade.log'),
            spotlightLines: lines.filter((l) => /spotlight/i.test(l)).map((l) => flat(l, 400)),
            highlightsStep: lines.filter((l) => /I9262/.test(l)).map((l) => flat(l, 200)),
            errors: lines.filter((l) => /PHP (Warning|Fatal error|Notice)|Uncaught|ERROR:/.test(l) && !/\[migration: |^\s*#\d+:/.test(l)).map((l) => flat(l, 300)).slice(0, 20),
            result: lines.filter((l) => /Successfully upgraded|Upgrade failed/i.test(l)).map((l) => flat(l, 200)),
        };
        log('upgrade', JSON.stringify(facts.upgrade, null, 1));
        facts.after = afterUpgrade(app);
        log('after', JSON.stringify(facts.after, null, 1));

        facts.home = await readHome(app, page);
        facts.admin = await readTab(app, page, 'admin', {panels: false});
        facts.manager = await readTab(app, page, 'rvaca', {panels: true});
        facts.afterLeaveDb = rows(app, "select highlight_id, setting_value from highlight_settings where setting_name = 'title' and locale = 'en' order by 1");
        facts.serverLog = slog.since(from).slice(0, 30);
        if (facts.upgrade.spotlightLines.length) {
            note(`I1218 (${facts.line}, ${facts.run}): OMP 3.4 dataset + 4 spotlights, upgrade exit ${up.code}; spotlight lines in the upgrade log: ${facts.upgrade.spotlightLines.length}; highlights after: ${facts.after.highlights.length}. Upgrade log via runUpgrade(datasetFleet('omp', n)) lands in .reports/datasets/upgrade-<line>-omp-ds<n>.log, copied to outFile('upgrade.log'). Highlights tab: #setup-button, then #setup tab "Highlights", rows .highlightsListPanel .listPanel__item.`);
        }
    } catch (e) {
        facts.error = flat(e.stack || e.message, 1200);
    } finally {
        record('facts', facts);
        console.log(JSON.stringify(facts, null, 1));
        await close();
    }
});

// ---------------------------------------------------------------------------
// PART=rules: Rule 1 (Scope) and Rule 5 (Adding) on the campaign fleet.

const ctxUrl = (app, p, rest = '') => app.url(`/index.php/${p}${rest}`);
const titles = (panel) => (panel && panel.rows ? panel.rows.map((r) => r.title) : []);

async function openTabAt(page, url) {
    await page.goto(url);
    await idle(page);
    const setupTab = page.locator('#setup-button').first(); // Site Settings carry two (U11 SW06)
    await setupTab.waitFor({timeout: T});
    if ((await setupTab.getAttribute('aria-selected')) !== 'true') await setupTab.click();
    await idle(page);
    await page.getByRole('tab', {name: 'Highlights', exact: true}).first().click();
    await idle(page);
    await page.locator('.highlightsListPanel').first().waitFor({timeout: T});
    await idle(page);
}
const openJournalTab = (page, app, P) => openTabAt(page, ctxUrl(app, P, '/management/settings/website'));
const openSiteTab = (page, app) => openTabAt(page, app.url('/index.php/index/admin/settings'));

function field(page, label, index = 0) {
    return dialog(page).locator('.pkpFormField').filter({has: page.locator('label.pkpFormFieldLabel'), hasText: new RegExp(`(^|\\s)${label}`)}).nth(index);
}
async function setRich(page, label, text) {
    const frame = field(page, label).locator('iframe').first();
    await frame.waitFor({timeout: T});
    await page.waitForFunction((el) => el.contentDocument && el.contentDocument.body && el.contentDocument.body.getAttribute('contenteditable') === 'true', await frame.elementHandle(), {timeout: T}).catch(() => {});
    const body = frame.contentFrame().locator('body');
    await body.click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Delete');
    await body.pressSequentially(text);
    await sleep(150);
}
const textBox = (page, label) => field(page, label).locator('input.pkpFormField__input').first();

/** Press "Add Highlight" (that button alone), fill the three required boxes, press "Save". */
async function addThroughPanel(page, name, {title, url, label}) {
    await page.locator('.highlightsListPanel').first().getByRole('button', {name: 'Add Highlight', exact: true}).click();
    await dialog(page).locator('.pkpFormPage__footer').waitFor({timeout: T});
    await idle(page);
    const opened = {heading: flat(await dialog(page).locator('h1').first().innerText().catch(() => null), 80)};
    if (name) await snap(page, `${name}-panel`);
    await setRich(page, 'Title', title);
    await textBox(page, 'URL').fill(url);
    await textBox(page, 'Button Label').fill(label);
    const lists = [];
    const onResp = async (r) => {
        if (/\/api\/v1\/highlights\?/.test(r.url()) && r.request().method() === 'GET') {
            lists.push(await r.json().then((b) => ({itemsMax: b.itemsMax, items: b.items.length})).catch(() => null));
        }
    };
    page.on('response', onResp);
    const resp = page.waitForResponse((r) => /\/api\/v1\/highlights(\?|$)/.test(r.url()) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await dialog(page).getByRole('button', {name: 'Save', exact: true}).click();
    const r = await resp;
    await page.locator('[role="dialog"]:visible').waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await idle(page);
    await sleep(500);
    await idle(page);
    page.off('response', onResp);
    const panelOpen = (await page.locator('[role="dialog"]:visible').count()) > 0;
    const panel = await panelState(page);
    if (name) await snap(page, `${name}-after-save`);
    return {opened, status: r ? r.status() : null, panelOpen, lists, rows: titles(panel).length, last: titles(panel).slice(-1)[0], listed: titles(panel).includes(title)};
}

/** A signed-out read of a home page in a browser of its own: the slides' titles in order. */
async function signedOutHome(app, url, name) {
    const {page, close} = await launch(app);
    try {
        await page.goto(url);
        await idle(page);
        await snap(page, name);
        return await page.evaluate(() => {
            const block = document.querySelector('.highlights');
            if (!block) return {present: false, slides: []};
            return {present: true, slides: [...block.querySelectorAll('li.swiper-slide:not(.swiper-slide-duplicate)')].map((li) => li.querySelector('.swiper-slide-title')?.innerText.trim())};
        });
    } finally {
        await close();
    }
}

async function rulesPart(app) {
    const facts = {app: app.name, part: 'rules', run: process.env.PROBE_RUN || null};
    const tA = tag(`${TAG}a`);
    const tB = tag(`${TAG}b`);
    const A = await app.api.createContext({tag: tA, users: [{username: `${tA}mgr`, roles: ['manager']}]});
    const B = await app.api.createContext({tag: tB, users: [{username: `${tB}mgr`, roles: ['manager']}]});
    const PA = A.path || tA;
    const PB = B.path || tB;
    facts.contexts = {A: PA, B: PB};
    note(`I1218 rules ${app.name}: scratch contexts ${PA}, ${PB} (manager <path>mgr); Highlights tab via #setup-button then tab "Highlights"; "Add Highlight" → dialog .pkpFormPage__footer; Title is a TinyMCE iframe in the .pkpFormField labelled "Title".`);
    const {page, close} = await launch(app);
    const siteTitle = `${TAG} site ${tA.slice(-4)}`;
    let siteAdded = false;
    try {
        // A: the empty tab, then two adds through the panel.
        await signIn(page, `${tA}mgr`, {contextPath: PA});
        await openJournalTab(page, app, PA);
        await snap(page, 'rules-A-tab-empty');
        facts.aEmpty = await panelState(page);
        await loc(page, 'Highlights tab: "Add Highlight"', page.locator('.highlightsListPanel').first().getByRole('button', {name: 'Add Highlight', exact: true}));
        facts.a1 = await addThroughPanel(page, 'rules-A-add1', {title: `${TAG} A one`, url: 'https://example.org/a1', label: 'Go A1'});
        facts.a1home = await signedOutHome(app, ctxUrl(app, PA), 'rules-A-home-1');
        facts.a2 = await addThroughPanel(page, 'rules-A-add2', {title: `${TAG} A two`, url: 'https://example.org/a2', label: 'Go A2'});
        facts.a2home = await signedOutHome(app, ctxUrl(app, PA), 'rules-A-home-2');
        await signOut(page);

        // B: none of A's; B's own add.
        await signIn(page, `${tB}mgr`, {contextPath: PB});
        await openJournalTab(page, app, PB);
        await snap(page, 'rules-B-tab-empty');
        facts.bEmpty = await panelState(page);
        facts.bHomeEmpty = await signedOutHome(app, ctxUrl(app, PB), 'rules-B-home-empty');
        facts.b1 = await addThroughPanel(page, null, {title: `${TAG} B one`, url: 'https://example.org/b1', label: 'Go B1'});
        await page.reload();
        await openJournalTab(page, app, PB);
        await snap(page, 'rules-B-tab-after-add');
        facts.bList = titles(await panelState(page));
        facts.bHome = await signedOutHome(app, ctxUrl(app, PB), 'rules-B-home');
        await signOut(page);
        facts.aHomeAfterB = await signedOutHome(app, ctxUrl(app, PA), 'rules-A-home-after-B');

        // The site: `admin` on Site Settings › Highlights; one site highlight, then deleted.
        await signIn(page, 'admin');
        await openSiteTab(page, app);
        await snap(page, 'rules-site-tab');
        facts.siteBefore = titles(await panelState(page));
        facts.siteHomeBefore = await signedOutHome(app, app.url('/index.php/index'), 'rules-site-home-before');
        facts.siteAdd = await addThroughPanel(page, 'rules-site-add', {title: siteTitle, url: 'https://example.org/site', label: 'Go site'});
        siteAdded = facts.siteAdd.status === 200;
        facts.siteHome = await signedOutHome(app, app.url('/index.php/index'), 'rules-site-home');
        facts.aHomeWithSite = await signedOutHome(app, ctxUrl(app, PA), 'rules-A-home-with-site');
        await signIn(page, `${tA}mgr`, {contextPath: PA});
        await openJournalTab(page, app, PA);
        facts.aListWithSite = titles(await panelState(page));
        await signOut(page);
        await signIn(page, 'admin');
        await openSiteTab(page, app);
        facts.siteDelete = await deleteRow(page, siteTitle);
        siteAdded = !facts.siteDelete.deleted;
        await signOut(page);

        // Rule 5's far end: A topped up to 99 through the API, the 100th and 101st through the panel.
        await signIn(page, `${tA}mgr`, {contextPath: PA});
        await openJournalTab(page, app, PA);
        const have = titles(await panelState(page)).length;
        const seeded = [];
        for (let i = have + 1; i <= 99; i++) {
            const r = await apiAs(page, 'POST', 'highlights', {title: {en: `${TAG} many ${String(i).padStart(3, '0')}`}, url: `https://example.org/m${i}`, urlText: {en: 'Go'}});
            seeded.push(r.status());
        }
        facts.seeded = {from: have + 1, to: 99, statuses: [...new Set(seeded)]};
        await page.reload();
        await openJournalTab(page, app, PA);
        facts.rows99 = titles(await panelState(page)).length;
        facts.add100 = await addThroughPanel(page, 'rules-A-add100', {title: `${TAG} hundredth`, url: 'https://example.org/h100', label: 'Go'});
        facts.add101 = await addThroughPanel(page, 'rules-A-add101', {title: `${TAG} hundred and first`, url: 'https://example.org/h101', label: 'Go'});
        await page.reload();
        await openJournalTab(page, app, PA);
        await snap(page, 'rules-A-tab-101-reloaded');
        const reloaded = titles(await panelState(page));
        facts.reload101 = {rows: reloaded.length, last: reloaded.slice(-1)[0], listed: reloaded.includes(`${TAG} hundred and first`)};
        const home = await signedOutHome(app, ctxUrl(app, PA), 'rules-A-home-101');
        facts.home101 = {present: home.present, slides: home.slides.length, last: home.slides.slice(-1)[0]};
        await signOut(page);
    } catch (e) {
        facts.error = flat(e.stack || e.message, 1200);
    } finally {
        if (siteAdded) {
            // Never leave a site highlight behind on the shared fleet.
            try {
                await signIn(page, 'admin');
                await openSiteTab(page, app);
                facts.siteCleanup = await deleteRow(page, siteTitle);
            } catch (e) {
                facts.siteCleanup = {error: flat(e.message)};
                note(`I1218 rules ${app.name}: WARNING the site highlight "${siteTitle}" may be left on Site Settings › Highlights`);
            }
        }
        record('rules', facts);
        console.log(JSON.stringify(facts, null, 1));
        await close();
    }
}

async function deleteRow(page, title) {
    const row = page.locator('.highlightsListPanel .listPanel__item').filter({hasText: title}).first();
    if (!(await row.count())) return {deleted: false, reason: 'no row'};
    await row.getByRole('button', {name: 'Delete', exact: true}).click();
    const del = page.waitForResponse((r) => /highlights\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
    await page.locator('[role="dialog"]:visible').last().getByRole('button', {name: 'Yes', exact: true}).click();
    const d = await del;
    await idle(page);
    return {deleted: !!d && d.status() === 200, status: d && d.status()};
}
