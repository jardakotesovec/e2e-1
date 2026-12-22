// Issue report docs/issues/U57-A19-remembered-language-logs-error-every-request.md (U57 A19): the report's Steps to
// reproduce, walked through the screens on PKP's default test dataset (a dataset fleet, harness.md "Dataset
// fleets"). The kit builds nothing. The mode is the script's argument:
//   steps      (default) the Steps: the English-only journal made on screen, the visitor, the signed-in user, the
//              address that stops it, and the control (a fresh browser)
//   offlang    one journal alone: a visitor has read it in French, the manager unticks French's "UI", the visitor
//              comes back
//   neighbour  the fix's: the language choices the fix must leave alone, and the one it changes (Spanish, installed
//              on the site only, remembered by a French browser that opens the two-language journal)
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/remembered-language-logs-error-every-request/walk.js [mode]
// Run (3.5):    the same with PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 in front, on that line's dataset fleet
// Facts: .reports/<feature>/<id>/a19-<mode>[-<run>]-<app>.json
const {forEachApp, launch, signIn, switchLanguage, shot, record} = require('../../../probe');
const L = require('./lib');

const MODE = process.argv.slice(2).find((a) => ['steps', 'offlang', 'neighbour'].includes(a)) || process.env.WALK || 'steps';
const PK = '/index.php/publicknowledge';
const ONE = '/index.php/u57j';

forEachApp(async (app) => {
    const facts = {};
    const fact = (k, v) => {
        facts[k] = v;
        record(`a19-${MODE}`, facts);
        const {list, firstText, ...short} = v || {};
        console.log('[a19]', app.name, MODE, k, JSON.stringify(v && v.list ? short : v).slice(0, 700));
    };
    const browser = async (accept) => {
        const b = await launch(app);
        b.page.setDefaultTimeout(L.T);
        if (accept) await b.page.context().setExtraHTTPHeaders({'Accept-Language': accept});
        return b;
    };
    const createOne = async () => {
        const {page, close} = await browser();
        await signIn(page, 'admin');
        const noun = L.WORDS[app.name].noun;
        fact('created', {status: await L.createOneLanguageContext(page, app, {name: `u57j ${noun}`, initials: 'U57J', path: 'u57j', email: 'u57j@mailinator.com'})});
        await close();
    };

    if (MODE === 'steps') {
        await createOne();
        // The visitor.
        const v = await browser();
        const open = (key, path) => L.watched(v.page, app, key, () => v.page.goto(path)).then((r) => fact(key, r));
        await open('1-french-home', `${PK}/fr_CA`);
        await open('2-one-language-home', ONE);
        await shot(v.page, '2-one-language-home');
        fact('3-about', await L.watched(v.page, app, '3-about', async () => {
            const link = v.page.getByRole('link', {name: /^About the /}).first();
            if (await link.isVisible().catch(() => false)) await Promise.all([v.page.waitForURL(/\/about$/), link.click()]);
            else return v.page.goto(`${ONE}/about`);
        }));
        await open('4-oai', `${ONE}/oai?verb=Identify`);
        fact('remembered-after-4', await L.remembered(v.page));
        await open('6-address-with-language', `${ONE}/en/about`);
        await open('7-about-again', `${ONE}/about`);
        await open('8-first-journal-bare', PK);
        await v.close();
        // Signed in.
        const s = await browser();
        await signIn(s.page, 'admin');
        await s.page.goto(`${PK}/en/dashboard/editorial`);
        await L.watched(s.page, app, '9-choose-french', () => switchLanguage(s.page, 'fr_CA')).then((r) => fact('9-choose-french', r));
        await L.watched(s.page, app, '10-dashboard', () => s.page.goto(`${ONE}/dashboard/editorial`)).then((r) => fact('10-dashboard', r));
        await L.watched(s.page, app, '11-settings', () => s.page.goto(`${ONE}/management/settings/context`)).then((r) => fact('11-settings', r));
        await s.close();
        // Control: a fresh browser.
        const c = await browser();
        await L.watched(c.page, app, 'control-fresh', () => c.page.goto(ONE)).then((r) => fact('control-fresh', r));
        await c.close();
    }

    if (MODE === 'offlang') {
        const {JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
        const v = await browser();
        await L.watched(v.page, app, 'o1-french-home', () => v.page.goto(`${PK}/fr_CA`)).then((r) => fact('o1-french-home', r));
        const m = await browser();
        await signIn(m.page, 'rvaca');
        const tab = new JournalLanguagesTab(m.page, 'publicknowledge', {locale: 'en'});
        await tab.goto();
        const p = await tab.pressWebsite('fr_CA', 'uiLocale');
        fact('o2-french-ui-off', {status: p.response.status(), alerts: p.alerts});
        await m.close();
        await L.watched(v.page, app, 'o3-back', () => v.page.goto(PK)).then((r) => fact('o3-back', r));
        await L.watched(v.page, app, 'o4-about', () => v.page.goto(`${PK}/about`)).then((r) => fact('o4-about', r));
        await v.close();
    }

    if (MODE === 'neighbour') {
        await createOne();
        const run = async (key, accept, steps) => {
            const b = await browser(accept);
            for (const [name, path] of steps) {
                const r = await L.watched(b.page, app, `${key}-${name}`, () => b.page.goto(path));
                fact(`${key}-${name}`, {url: r.url, lang: r.lang, status: r.status, localeErrors: r.localeErrors, remembered: await L.remembered(b.page), error: r.error});
            }
            await b.close();
        };
        // The choice stays for the journal that offers it, across a visit to the one that does not.
        await run('n1', null, [['french', `${PK}/fr_CA`], ['one', ONE], ['back', PK], ['one-fr-address', `${ONE}/fr_CA/about`], ['english', `${PK}/en`], ['bare', PK]]);
        // No choice yet: the browser's language, or the journal's one language.
        await run('n2', 'fr-CA,fr;q=0.9', [['bare', PK]]);
        await run('n3', 'fr-CA,fr;q=0.9', [['one', ONE]]);
        await run('n4', 'ja', [['bare', PK], ['de-address', `${PK}/de/about`]]);
        // Spanish on the site alone, remembered, then the two-language journal.
        const {SiteLanguagesList} = require('../../../pages/LanguagesPages.js');
        const a = await browser();
        await signIn(a.page, 'admin');
        const site = new SiteLanguagesList(a.page);
        const saved = await site.install(['es']);
        await site.reload();
        if (!(await site.enableBox('es').isChecked())) {
            await site.press('es', 'enable', {endpoint: /admin-language-grid\//});
            await site.reload();
        }
        fact('spanish', {status: saved.status(), enabled: await site.enableBox('es').isChecked()});
        await a.close();
        await run('n5', 'fr-CA,fr;q=0.9', [['site-spanish', '/index.php/index/es'], ['bare', PK], ['one', ONE]]);
        await run('n6', 'en-US,en;q=0.9', [['site-spanish', '/index.php/index/es'], ['bare', PK]]);
    }
});
