// Issue report docs/issues/pkp-lib-14083-upgrade-page-guide-link-404.md (pkp/pkp-lib#14083): the "Upgrade Guide"
// link on the browser upgrade page opens a "Not Found" page.
//
// On a dataset fleet freshly reset to PKP's default test dataset:
//   steps (default)
//     S1  `installed = Off` in the fleet's config (config.inc.php on a team install).
//     S2  the site's address: the install page.
//     S3  "click here" in the notice at the top: the upgrade page.
//     S4  "README" in the first paragraph, then back.
//     S5  "the Upgrade Guide".
//     R   reach: the upgrade page in other languages, each chosen in the install form's "Language" list, and what
//         its README and guide links open.
//   neighbour (read-only): the text and every link of the install and upgrade pages, in English and German,
//               and on OJS in Canadian French, whose upgrade text the fix also gives its lost link text back.
// `installed = On` is put back at the end. The kit builds nothing. docs.pkp.sfu.ca turns automated browsers away, so
// the browser's request to it is answered here with a blank page and its address is asked once with curl, which the
// site answers (the machine needs the internet).
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run:          PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <app|all> shared/playwright/checks/issues/upgrade-page-guide-link-404/walk.js [steps|neighbour]
// Fix trial:    with fix-<app>.diff applied: steps (PROBE_RUN=fix), neighbour (PROBE_RUN=nb-in); reverted: neighbour (PROBE_RUN=nb-out).
const path = require('path');
const fs = require('fs');
const {execFileSync} = require('child_process');
const {forEachApp, launch, record, serverLog, screen, shot, idle} = require('../../../probe');

const mode = process.argv[2] || 'steps';
const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
// One language that copied the English address, one whose text still names docs/UPGRADE.md.
const REACH = {ojs: ['de', 'fr_CA', 'fr'], omp: ['da', 'fr'], ops: ['de', 'cs']};

const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

function setInstalled(app, value) {
    const file = path.resolve(__dirname, '../../../../..', app.configFile);
    const after = fs.readFileSync(file, 'utf8').replace(/^installed\s*=.*$/m, `installed = ${value}`);
    fs.writeFileSync(file, after);
    return (after.match(/^installed\s*=.*$/m) || [])[0];
}

const upgradeLink = (page) => page.locator('a[href*="install/upgrade"]').first();
const guideLink = (page) => page.locator('a[href*="upgrade-guide"], a[href*="UPGRADE"]').first();

const DOCS = 'https://docs.pkp.sfu.ca/';
const asked = {};
/** What docs.pkp.sfu.ca answers at an address, redirects followed; each address is asked once per run. */
function ask(url) {
    if (!asked[url]) {
        const out = execFileSync('curl', ['-sL', '--max-time', '60', '-w', '\n%{http_code} %{url_effective}', url], {encoding: 'utf8'});
        const i = out.lastIndexOf('\n');
        const [status, end] = out.slice(i + 1).split(' ');
        asked[url] = {status: Number(status), end, title: flat((out.match(/<title>([^<]*)/i) || [])[1])};
    }
    return asked[url];
}

/** Press a link and say what the page it opens is. */
async function follow(page, link) {
    if (!(await link.count())) return 'no such link on the page';
    const text = flat(await link.innerText());
    const href = await link.getAttribute('href');
    const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().isNavigationRequest() && !(r.status() >= 300 && r.status() < 400)),
        link.click(),
    ]);
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    if (page.url().startsWith(DOCS)) return {text, href, url: page.url(), answer: ask(page.url())};
    return {text, href, status: response.status(), url: page.url(), title: await page.title(), body: flat(await page.locator('body').innerText().catch(() => null), 200)};
}

const links = (page) => page.locator('a[href]').evaluateAll((as) => as.map((a) => `${a.innerText.replace(/\s+/g, ' ').trim()} -> ${a.getAttribute('href')}`));

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const facts = {app: app.name, line: app.line || 'main', mode, run: process.env.PROBE_RUN || null};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${flat(JSON.stringify(v), 1500)}`);
    };
    const part = async (key, fn) => {
        try {
            await fn();
        } catch (e) {
            fact(`${key} error`, flat(e.message, 500));
        }
    };
    const log = serverLog(app);
    const from = log.mark();
    const {page, close} = await launch(app);
    await page.route(`${DOCS}**`, (route) => route.fulfill({status: 200, contentType: 'text/html', body: '<title>stub</title>'}));
    /** The install page, its language chosen in the "Language" list, then the notice's link to the upgrade page. */
    const openUpgrade = async (locale) => {
        await page.goto(app.url('/'));
        await idle(page);
        if (locale) {
            await Promise.all([page.waitForURL(/install/, {waitUntil: 'load'}), page.locator('#installLanguage').selectOption(locale)]);
            await page.waitForFunction((l) => document.documentElement.lang.toLowerCase().startsWith(l), locale.slice(0, 2), {timeout: 20_000});
            await idle(page);
        }
        const install = {url: page.url(), h1: flat(await page.locator('h1').first().innerText()), lang: await page.locator('html').getAttribute('lang')};
        return install;
    };
    try {
        fact('S1 config', setInstalled(app, 'Off'));
        if (mode === 'steps') {
            await part('S2', async () => {
                fact('S2 install page', await openUpgrade());
                fact('S2 notice', flat(await upgradeLink(page).locator('xpath=..').innerText()));
                record(`s2-install${run}`, await screen(page));
            });
            await part('S3', async () => {
                fact('S3 click here', await follow(page, upgradeLink(page)));
                await idle(page);
                record(`s3-upgrade${run}`, await screen(page));
                await shot(page, `s3-upgrade${run}`);
            });
            await part('S4', async () => {
                fact('S4 README', await follow(page, page.locator('a[href*="README"]').first()));
                await page.goBack();
                await idle(page);
            });
            await part('S5', async () => {
                fact('S5 Upgrade Guide', await follow(page, guideLink(page)));
            });
            for (const locale of REACH[app.name]) {
                await part(`R ${locale}`, async () => {
                    const install = await openUpgrade(locale);
                    await upgradeLink(page).click();
                    await page.waitForURL(/install\/upgrade/);
                    await idle(page);
                    const h1 = flat(await page.locator('h1').first().innerText());
                    const readme = await follow(page, page.locator('a[href*="README"]').first());
                    await page.goBack();
                    await idle(page);
                    fact(`R ${locale}`, {install, h1, readme, guide: await follow(page, guideLink(page))});
                });
            }
        } else {
            for (const locale of app.name === 'ojs' ? [null, 'de', 'fr_CA'] : [null, 'de']) {
                await part(`N ${locale || 'en'}`, async () => {
                    const install = await openUpgrade(locale);
                    const installPage = {...install, links: await links(page), text: flat(await page.locator('main, .app__page').first().innerText(), 20_000)};
                    await upgradeLink(page).click();
                    await page.waitForURL(/install\/upgrade/);
                    await idle(page);
                    fact(`N ${locale || 'en'}`, {installPage, upgradePage: {links: await links(page), text: flat(await page.locator('main, .app__page').first().innerText(), 20_000)}});
                });
            }
        }
        fact('server log', log.since(from).slice(0, 10));
    } finally {
        fact('config put back', setInstalled(app, 'On'));
        record(`facts-${mode}${run}`, facts);
        await close();
    }
});
