// U57 claim check, chunk I1221 (incidentals row 2026-12-16): one browser that read a two-language journal in
// French and then a one-language (English) journal — does the server log an InvalidArgumentException for the
// French locale on the second journal's requests, and does the reader see anything (page language, a notice,
// a status other than 200)? docs/specs/U57-languages-and-locales.md Rule 18 (line 385: "A remembered language
// the journal does not offer counts as no choice"), Rule 20 ("with one there is no such heading"), Rule 21
// (an OAI request, a web feed and the sitemap follow the language they are read in).
//
//   One process per app, each run self-contained (its own scratch contexts), twice:
//   PROBE_RUN=r1 PROBE_NOTES_FEATURE=U57 PROBE_FEATURE=U57 PROBE_AGENT=ccI1221 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U57/I1221/i1221.js
//   (the same with omp and ops; PROBE_RUN=r2 for the second run). PART=admin in front runs only Rule 20 on
//   Administration as `admin` (admin-<run>-<app>.json), twice too; PART=block runs only Rule 19's sidebar
//   "Language" block on two scratch journals of its own (block-<run>-<app>.json), twice too. No state file:
//   everything is seeded, driven and read in one process. Output: .reports/U57/ccI1221/ (facts-<run>-<app>.json
//   holds every visit with its status, its page language and the locale exceptions the server log put on it).
//
// Scratch contexts (tag u57i1221…): A one interface language (English, primary), B English and French (Canada),
// C one interface language French (Canada), primary fr_CA. One manager M of all three. Each has one published
// item (OJS in a published issue) so the OAI lists and the feeds have a record.
// Visitors (each a fresh signed-out browser, en-US):
//   V1 "fr then one-language en": B /fr_CA/ home, B /fr_CA/oai?verb=Identify, then A oai ListSets, A home, A
//      about, A sitemap, A atom feed, A /en/about (forwards, Rule 17d), A home again, A oai ListRecords.
//   V2 control: A oai ListSets and A home only.
//   V3 "fr, then en last on B": B /fr_CA/, B /en/, then A oai ListSets and A home (the incidental's third run).
//   V4 other end: B /en/ (en remembered), then C (French-only) home, C oai ListSets, C about.
//      Then B's bare address (which language is remembered after A's /en/ address?).
//   V5 B /fr_CA/ then the site's own home /index (both languages), C home, A home, B's bare address.
// Signed in (M): signs in on B (B /en/login), B Dashboard; Rule 20a on B's Settings › Website ("Change Language"
//   › français with no tab pressed, after "Setup", after "Languages", and over an unsaved Theme radio); B Dashboard,
//   "Change Language" › français, then A's Dashboard,
//   A's initials menu, A's Profile, A's Settings › Website, B's and C's Dashboards, B's Users & Roles and the item's
//   workflow in French and English (Rule 21a raw keys), sign out and in again through A's own Login link.
// Reader (R, of B): signs in on B's login page; where they land; Profile's initials menu and its "français".
// Every visit records rawKeys() (##key## on screen) beside its screen().
// Server log: the probe server (one request at a time) writes the PHP error_log text before each request's
// status line, so every line between two status lines belongs to the second request.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, switchLanguage, screen, shot, record, loc, note, idle, tag, outFile, serverLog, rawKeys} = require('../../../probe');

const T = 30_000;
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[i1221]', ...a);

/** The requests the probe server answered since `from`, each with the locale exceptions logged on it. */
function requestsSince(file, from) {
    if (!fs.existsSync(file)) return [];
    const lines = fs.readFileSync(file).subarray(from).toString('utf8').split('\n');
    const out = [];
    let pending = [];
    const status = /\s127\.0\.0\.1:\d+ \[(\d{3})\]: (\w+) (\S+)/;
    for (const line of lines) {
        const m = line.match(status);
        if (m) {
            const exc = pending.filter((l) => /Invalid\/unsupported locale/.test(l));
            out.push({status: Number(m[1]), method: m[2], path: m[3],
                localeExceptions: exc.map((l) => (l.match(/locale "([^"]*)"/) || [])[1]),
                trace: exc.length ? pending.filter((l) => /^#\d+ /.test(l.trim())).slice(0, 8).map((l) => flat(l, 200)) : [],
                otherErrors: pending.filter((l) => /error|exception|fatal|warning/i.test(l) && !/Invalid\/unsupported locale/.test(l) && !/^#\d+ /.test(l.trim())).map((l) => flat(l, 300))});
            pending = [];
        } else if (!/ Accepted$| Closing$/.test(line) && line.trim()) {
            pending.push(line);
        }
    }
    return out;
}

/** PART=admin: Rule 20 on Administration as the Site Administrator (`admin`); no scratch data. */
async function adminPart(app) {
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    const A = {};
    const items = async () => {
        const btn = page.locator('[data-cy="app-user-nav"] button').first();
        await btn.click();
        const nav = page.locator('[data-cy="app-user-nav"] nav').first();
        await nav.waitFor({state: 'visible', timeout: 10_000}).catch(() => {});
        const list = (await nav.innerText().catch(() => '')).split('\n').map((x) => x.trim()).filter(Boolean);
        await btn.click();
        await page.waitForTimeout(300);
        return list;
    };
    try {
        await signIn(page, 'admin');
        await page.goto('/index.php/index/en/admin');
        await idle(page);
        record('a-01-admin-en', await screen(page));
        A.enUrl = page.url().replace(app.baseURL, '');
        A.enMenu = await items();
        await loc(page, 'Administration: initials menu button', page.locator('[data-cy="app-user-nav"] button'));
        await switchLanguage(page, 'fr_CA');
        record('a-02-admin-fr', await screen(page));
        A.frUrl = page.url().replace(app.baseURL, '');
        A.frHeading = await page.getByRole('heading', {level: 1}).first().innerText().catch(() => null);
        A.frMenu = await items();
        await switchLanguage(page, 'en');
        A.backUrl = page.url().replace(app.baseURL, '');
    } catch (e) {
        A.error = flat(e.stack, 600);
    } finally { await close(); }
    fs.writeFileSync(outFile('admin.json'), JSON.stringify(A, null, 2));
    log(app.name, 'ADMIN', JSON.stringify(A));
}

/** PART=block: Rule 19's sidebar "Language" block on a two-language (D) and a one-language (E) scratch journal. */
async function blockPart(app) {
    const t = tag('u57i1221k');
    const D = `${t}d`, E = `${t}e`;
    const plugins = {languagetoggleblockplugin: {enabled: true}};
    await app.api.createContext({tag: D, context: {name: {en: `Block two ${D}`, fr_CA: `Bloc deux ${D}`}, supportedLocales: ['en', 'fr_CA']}, sidebar: ['languagetoggleblockplugin'], plugins});
    await app.api.createContext({tag: E, context: {name: {en: `Block one ${E}`}}, sidebar: ['languagetoggleblockplugin'], plugins});
    const K = {D, E, pages: {}};
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    const block = async (key, path) => {
        const resp = await page.goto(path);
        await idle(page).catch(() => {});
        record(key, await screen(page));
        const b = page.locator('.block_language');
        const n = await b.count();
        K.pages[key] = {path, status: resp ? resp.status() : null, url: page.url().replace(app.baseURL, ''), blocks: n,
            heading: n ? await b.first().locator('.title').first().innerText().catch(() => null) : null,
            items: n ? await b.first().locator('li').evaluateAll((els) => els.map((e) => `${e.innerText.trim()}${e.classList.contains('current') ? ' [current]' : ''}`)) : []};
        log(`[${app.name} ${key}]`, JSON.stringify(K.pages[key]));
    };
    try {
        const listPage = app.name === 'ojs' ? '/issue/archive' : app.name === 'omp' ? '/catalog' : '/preprints';
        await block('k-01-d-home', `/index.php/${D}/en`);
        await loc(page, 'sidebar Language block', page.locator('.block_language'));
        await block('k-02-d-about', `/index.php/${D}/en/about`);
        await block('k-03-d-search', `/index.php/${D}/en/search`);
        await block('k-04-d-login', `/index.php/${D}/en/login`);
        await block('k-05-d-register', `/index.php/${D}/en/user/register`);
        await block('k-06-d-list', `/index.php/${D}/en${listPage}`);
        await block('k-07-e-home', `/index.php/${E}`);
        await block('k-08-e-about', `/index.php/${E}/about`);
        // press "français" in D's block on About
        await block('k-09-d-about-again', `/index.php/${D}/en/about`);
        const link = page.locator('.block_language').getByRole('link', {name: 'français'});
        await Promise.all([page.waitForLoadState('load'), link.click()]);
        await idle(page).catch(() => {});
        await block('k-10-after-francais', page.url().replace(app.baseURL, ''));
        await block('k-11-d-bare-after', `/index.php/${D}`);
        await shot(page, 'k-11-d-bare-after');
        await block('k-12-e-home-after', `/index.php/${E}`);
    } catch (e) {
        K.error = flat(e.stack, 600);
    } finally { await close(); }
    fs.writeFileSync(outFile('block.json'), JSON.stringify(K, null, 2));
}

forEachApp(async (app) => {
    if (process.env.PART === 'admin') return adminPart(app);
    if (process.env.PART === 'block') return blockPart(app);
    const isOJS = app.name === 'ojs';
    const t = tag('u57i1221');
    const A = `${t}a`, B = `${t}b`, C = `${t}c`, M = `${t}m`, R = `${t}r`;
    const F = {app: app.name, A, B, C, M, visits: {}, signedIn: {}, crashes: []};
    const srv = serverLog(app);
    const issue = {volume: 1, number: 1, year: 2026};

    // ---- seed
    const users = [{username: M, roles: ['manager']}];
    await app.api.createContext({tag: A, users, issues: isOJS ? [{...issue, published: true}] : undefined,
        context: {name: {en: `One English ${A}`}}});
    await app.api.createContext({tag: B, users: [...users, {username: R, roles: ['reader']}], issues: isOJS ? [{...issue, published: true}] : undefined,
        context: {name: {en: `Two languages ${B}`, fr_CA: `Deux langues ${B}`}, supportedLocales: ['en', 'fr_CA']}});
    await app.api.createContext({tag: C, users, issues: isOJS ? [{...issue, published: true}] : undefined,
        context: {name: {fr_CA: `Seulement français ${C}`}, primaryLocale: 'fr_CA', supportedLocales: ['fr_CA']}});
    const subs = {};
    for (const ctx of [A, B, C]) {
        subs[ctx] = (await app.api.createSubmission({tag: `${ctx}s`, context: ctx, submitter: M, title: `Item ${ctx}`, published: true, ...(isOJS ? {issue} : {})})).submissionId;
    }
    F.subs = subs;
    log(app.name, 'seeded', A, B, C);

    const p = (ctx, rest = '') => `/index.php/${ctx}${rest}`;
    const ours = (path) => [A, B, C].some((c) => path.includes(`/${c}`)) || path.startsWith('/index.php/index');

    /** One visit: goto, screen(), the raw status, the page language and the server log lines of its requests. */
    async function visit(page, key, path, {raw = false} = {}) {
        const from = srv.mark();
        const resp = await page.goto(path).catch((e) => ({err: flat(e.message, 200)}));
        await idle(page).catch(() => {});
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), screenError: flat(e.message, 300)}; }
        const lang = await page.locator('html').getAttribute('lang').catch(() => null);
        const keys = await rawKeys(page).catch(() => null);
        let rawStatus = null, rawHead = null;
        if (raw) {
            const r = await page.request.get(page.url()).catch(() => null);
            rawStatus = r ? r.status() : null;
            rawHead = r ? flat(await r.text(), 900) : null;
        }
        await page.waitForTimeout(300);
        const reqs = requestsSince(srv.file, from).filter((r) => ours(r.path));
        const v = {path, finalUrl: page.url().replace(app.baseURL, ''), status: resp && typeof resp.status === 'function' ? resp.status() : resp && resp.err,
            lang, keys, title: await page.title().catch(() => null), notices: s.notices || [], rawStatus, rawHead,
            requests: reqs.map((r) => `${r.status} ${r.method} ${r.path}${r.localeExceptions.length ? ` EXC[${r.localeExceptions.join(',')}]` : ''}`),
            localeExceptions: reqs.reduce((n, r) => n + r.localeExceptions.length, 0),
            exceptionLocales: [...new Set(reqs.flatMap((r) => r.localeExceptions))],
            trace: (reqs.find((r) => r.trace.length) || {}).trace || [],
            otherErrors: reqs.flatMap((r) => r.otherErrors),
            server5xx: reqs.filter((r) => r.status >= 500).map((r) => `${r.status} ${r.path}`),
            text: flat(s.text && (s.text.main || s.text.header), 500)};
        if (v.server5xx.length) F.crashes.push({key, server5xx: v.server5xx});
        record(`${key}`, {...v, screen: s});
        F.visits[key] = v;
        log(`[${app.name} ${key}] ${v.status} raw=${v.rawStatus} lang=${v.lang} exc=${v.localeExceptions}${v.exceptionLocales.length ? ` (${v.exceptionLocales})` : ''} url=${v.finalUrl} notices=${v.notices.length} | ${flat(v.text, 160)}`);
        return v;
    }

    const feed = isOJS ? '/gateway/plugin/WebFeedGatewayPlugin/atom' : '/gateway/plugin/WebFeedGatewayPlugin/atom';

    // ---- V1: French on B, then the one-language English journal A
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        try {
            await visit(page, 'v1-01-b-fr-home', p(B, '/fr_CA'));
            await shot(page, 'v1-01-b-fr-home');
            await visit(page, 'v1-02-b-fr-oai', p(B, '/fr_CA/oai?verb=Identify'), {raw: true});
            await visit(page, 'v1-03-a-oai-listsets', p(A, '/oai?verb=ListSets'), {raw: true});
            await visit(page, 'v1-04-a-home', p(A));
            await shot(page, 'v1-04-a-home');
            await loc(page, 'A home: the html lang attribute', page.locator('html[lang]'));
            await visit(page, 'v1-05-a-about', p(A, '/about'));
            await visit(page, 'v1-06-a-sitemap', p(A, '/sitemap'), {raw: true});
            await visit(page, 'v1-07-a-feed', p(A, feed), {raw: true});
            await visit(page, 'v1-08-a-en-about', p(A, '/en/about'));
            await visit(page, 'v1-09-a-home-again', p(A));
            await visit(page, 'v1-10-a-oai-listrecords', p(A, '/oai?verb=ListRecords&metadataPrefix=oai_dc'), {raw: true});
            // after A's /en/ address: which language does B's bare address open in now?
            await visit(page, 'v1-11-b-bare', p(B));
            const cookies = (await page.context().cookies()).map((c) => `${c.name}=${c.name === 'currentLocale' ? c.value : '…'}`);
            F.v1cookies = cookies;
        } finally { await close(); }
    }
    // ---- V2: control, A alone
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        try {
            await visit(page, 'v2-01-a-oai-listsets', p(A, '/oai?verb=ListSets'), {raw: true});
            await visit(page, 'v2-02-a-home', p(A));
        } finally { await close(); }
    }
    // ---- V3: French on B, then English on B last, then A
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        try {
            await visit(page, 'v3-01-b-fr-home', p(B, '/fr_CA'));
            await visit(page, 'v3-02-b-en-home', p(B, '/en'));
            await visit(page, 'v3-03-a-oai-listsets', p(A, '/oai?verb=ListSets'), {raw: true});
            await visit(page, 'v3-04-a-home', p(A));
        } finally { await close(); }
    }
    // ---- V4: English remembered (B /en/), then the French-only journal C
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        try {
            await visit(page, 'v4-01-b-en-home', p(B, '/en'));
            await visit(page, 'v4-02-c-home', p(C));
            await shot(page, 'v4-02-c-home');
            await visit(page, 'v4-03-c-oai-listsets', p(C, '/oai?verb=ListSets'), {raw: true});
            await visit(page, 'v4-04-c-about', p(C, '/about'));
        } finally { await close(); }
    }
    // ---- V5: French on B, then the site's own home and C
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        try {
            await visit(page, 'v5-01-b-fr-about', p(B, '/fr_CA/about'));
            await visit(page, 'v5-02-site-home', '/index.php/index');
            await visit(page, 'v5-03-c-home', p(C));
            await visit(page, 'v5-04-a-home', p(A));
            // control for v1-11: no /en/ address opened on A, so B's bare address should keep French
            await visit(page, 'v5-05-b-bare', p(B));
        } finally { await close(); }
    }

    // ---- Signed in: M chooses French on B, then opens A
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        const menu = async (key) => {
            const btn = page.locator('[data-cy="app-user-nav"] button').first();
            if (!(await btn.isVisible().catch(() => false))) return {key, menu: null};
            await btn.click();
            await page.locator('[data-cy="app-user-nav"] nav').first().waitFor({state: 'visible', timeout: 10_000}).catch(() => {});
            const items = (await page.locator('[data-cy="app-user-nav"] nav').first().innerText().catch(() => '')).split('\n').map((x) => x.trim()).filter(Boolean);
            record(`${key}-menu`, await screen(page));
            await page.keyboard.press('Escape');
            if (await page.locator('[data-cy="app-user-nav"] nav').first().isVisible().catch(() => false)) await btn.click();
            await page.waitForTimeout(300);
            return {key, items};
        };
        try {
            await signIn(page, M, {contextPath: B});
            F.signedIn.landed = page.url().replace(app.baseURL, '');
            await visit(page, 's-01-b-dashboard-en', p(B, '/en/dashboard/editorial'));
            F.signedIn.bMenuEn = await menu('s-01-b');
            // Rule 20a on B's Settings › Website: the choice made with no tab pressed, after "Setup", after "Languages",
            // and once with an unsaved change on Appearance › Theme.
            const tabs = async () => page.evaluate(() => [...document.querySelectorAll('[role="tab"][aria-selected="true"]')]
                .filter((e) => e.offsetParent !== null).map((e) => `${e.id}:${e.innerText.trim()}`));
            const website = p(B, '/en/management/settings/website');
            const rule20a = {};
            const choose = async (key) => {
                const before = page.url().replace(app.baseURL, '');
                await switchLanguage(page, 'fr_CA');
                await page.waitForTimeout(1500);
                record(`${key}`, await screen(page));
                rule20a[key] = {before, after: page.url().replace(app.baseURL, ''), selected: await tabs()};
                log(`[${app.name} ${key}]`, JSON.stringify(rule20a[key]));
                await switchLanguage(page, 'en');
            };
            await page.goto(website); await idle(page);
            record('w-00-website-en', await screen(page));
            rule20a.loaded = {url: page.url().replace(app.baseURL, ''), selected: await tabs()};
            await choose('w-01-nofragment');
            await page.goto(website); await idle(page);
            await page.locator('#setup-button').first().click();
            await page.waitForURL(/#setup$/, {timeout: 10_000}).catch(() => {});
            await choose('w-02-after-setup');
            await page.goto(website); await idle(page);
            await page.locator('#setup-button').first().click();
            await page.locator('#languages-button:visible').first().click();
            await page.waitForURL(/#languages$/, {timeout: 10_000}).catch(() => {});
            await choose('w-03-after-languages');
            // unsaved change: an unchecked typography radio on Appearance › Theme
            await page.goto(website); await idle(page);
            const radios = page.locator('input[type="radio"]:visible:not(:checked)');
            const radioCount = await radios.count();
            let picked = null;
            if (radioCount) {
                picked = await radios.first().getAttribute('value');
                await radios.first().check();
            }
            const dialogsSeen = [];
            const onDialog = async (d) => { dialogsSeen.push({type: d.type(), message: d.message()}); await d.accept().catch(() => {}); };
            page.on('dialog', onDialog);
            await choose('w-04-unsaved-radio');
            page.off('dialog', onDialog);
            rule20a.unsaved = {picked, dialogsSeen,
                checkedAfter: await page.locator(`input[type="radio"][value="${picked}"]`).first().isChecked().catch(() => null)};
            F.signedIn.rule20a = rule20a;
            await page.goto(p(B, '/en/dashboard/editorial')); await idle(page);
            const from = srv.mark();
            await switchLanguage(page, 'fr_CA');
            F.signedIn.switched = {url: page.url().replace(app.baseURL, ''), exc: requestsSince(srv.file, from).filter((r) => ours(r.path)).reduce((n, r) => n + r.localeExceptions.length, 0)};
            record('s-02-b-dashboard-fr', await screen(page));
            await visit(page, 's-03-a-dashboard', p(A, '/dashboard/editorial'));
            await shot(page, 's-03-a-dashboard');
            F.signedIn.aMenu = await menu('s-03-a');
            await loc(page, 'A dashboard: initials menu nav', page.locator('[data-cy="app-user-nav"] nav'));
            await visit(page, 's-04-a-profile', p(A, '/user/profile'));
            await visit(page, 's-05-a-settings-website', p(A, '/management/settings/website'));
            await visit(page, 's-06-b-dashboard-bare', p(B, '/dashboard/editorial'));
            await visit(page, 's-07-c-dashboard', p(C, '/dashboard/editorial'));
            // Rule 21a: raw keys on B's editorial screens in French
            await visit(page, 's-07b-b-fr-users', p(B, '/fr_CA/management/settings/access'));
            await visit(page, 's-07c-b-fr-workflow', p(B, `/fr_CA/dashboard/editorial?workflowSubmissionId=${subs[B]}`));
            await page.waitForTimeout(1500);
            F.signedIn.workflowKeys = await rawKeys(page).catch(() => null);
            record('s-07c-b-fr-workflow-settled', await screen(page));
            await visit(page, 's-07d-b-en-workflow', p(B, `/en/dashboard/editorial?workflowSubmissionId=${subs[B]}`));
            await page.waitForTimeout(1500);
            F.signedIn.workflowKeysEn = await rawKeys(page).catch(() => null);
            await page.goto(p(B, '/fr_CA/dashboard/editorial')); await idle(page);
            await signOut(page);
            // sign in again through A's own Login link (no /en/ address on a one-language journal)
            await visit(page, 's-08-a-home-signed-out', p(A));
            const loginLink = page.getByRole('link', {name: 'Login', exact: true}).first();
            if (await loginLink.isVisible().catch(() => false)) {
                await loginLink.click();
                await idle(page).catch(() => {});
                const {LoginPage} = require('../../../pages/LoginPage.js');
                await new LoginPage(page).signIn(M, `${M}${M}`).catch((e) => { F.signedIn.reSignInError = flat(e.message, 200); });
                await idle(page).catch(() => {});
            }
            await visit(page, 's-09-a-dashboard-after-resignin', p(A, '/dashboard/editorial'));
            await visit(page, 's-10-b-bare-after-resignin', p(B));
        } catch (e) {
            F.signedIn.error = flat(e.stack, 600);
            log('signed-in error', e.message);
        } finally { await close(); }
    }

    // ---- Rule 20, the Reader: signs in onto B's public home; Profile's initials menu
    {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        F.reader = {};
        try {
            await signIn(page, R, {contextPath: B});
            await idle(page).catch(() => {});
            F.reader.landed = page.url().replace(app.baseURL, '');
            record('r-01-landed', await screen(page));
            F.reader.userNavOnLanding = await page.locator('[data-cy="app-user-nav"]').count();
            await visit(page, 'r-02-b-profile', p(B, '/en/user/profile'));
            const btn = page.locator('[data-cy="app-user-nav"] button').first();
            if (await btn.isVisible().catch(() => false)) {
                await btn.click();
                await page.locator('[data-cy="app-user-nav"] nav').first().waitFor({state: 'visible', timeout: 10_000}).catch(() => {});
                F.reader.profileMenu = (await page.locator('[data-cy="app-user-nav"] nav').first().innerText().catch(() => '')).split('\n').map((x) => x.trim()).filter(Boolean);
                record('r-02-b-profile-menu', await screen(page));
                await btn.click();
                await page.waitForTimeout(300);
                await switchLanguage(page, 'fr_CA');
                F.reader.afterChoice = page.url().replace(app.baseURL, '');
                record('r-03-b-profile-fr', await screen(page));
            }
        } catch (e) {
            F.reader.error = flat(e.stack, 600);
            log('reader error', e.message);
        } finally { await close(); }
    }

    fs.writeFileSync(outFile('facts.json'), JSON.stringify(F, null, 2));
    const sum = Object.entries(F.visits).map(([k, v]) => `${k}: ${v.status} lang=${v.lang} exc=${v.localeExceptions}${v.exceptionLocales.length ? `(${v.exceptionLocales})` : ''}`);
    log(app.name, 'SUMMARY\n' + sum.join('\n'));
    if (process.env.PROBE_RUN === 'r1' && app.name === 'ojs') {
        note(`ccI1221: I1221 the probe server log (apps/<app>/playwright/.server-logs/server-<port>-probe.log) writes PHP error_log text BEFORE the request's "[status]: METHOD path" line and the server answers one request at a time, so attribute error lines to the next status line (shared/playwright/checks/U57/I1221/i1221.js requestsSince()).`);
    }
});
