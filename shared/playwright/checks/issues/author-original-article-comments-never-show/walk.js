// Issue report U76 A65 (docs/issues/U76-A65-author-original-article-comments-never-show.md):
// with public comments on, the page of an article published as an "Author's Original" fails in the
// browser as it loads, and its comments and the form to add one never show.
// Runs on a dataset fleet (PKP's default test dataset, OJS); reset the fleet before each run.
//
// MODE=walk (default) — the report's Steps, as dbarnes:
//   Settings › Website › Content › Comments: "Enable Public Comments", "Save"; submission 5 "Genetic
//   transformation of forest trees" › Title & Abstract › "Publish": "Author's Original", "Don't
//   Assign To An Issue", "Confirm", "Publish". Read along the way: article 5's page under the Default
//   Theme (still signed in). Then Plugins › tick "Eidos"; Appearance › Theme › "Eidos", "Save";
//   sign out; article 5's page. Control: article 17 (Version of Record) on the same install.
// MODE=neighbour — what the fix must leave alone, nothing published: comments on, Eidos chosen
//   (as the steps do it); signed out, article 17 (Version of Record 1.0) under Eidos: its tabs, the
//   "Comments" panel, the "Metrics" panel, the sign-in target; the same page under the Default
//   Theme. Walked with the fix in and with it out (PROBE_RUN=nb-in / nb-out) and compared.
// On stable-3_5_0 the same steps record what the line offers (no "Comments" tab under Content, no
// "Eidos", no "Publication Stage" list) and publish nothing there.
//
//   npm run fleet-prep -- --feature issues-ir1214f --dataset 4 --reset
//   PROBE_FEATURE=issues-ir1214f PROBE_AGENT=ir1214f node bin/probe.js ojs shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js
//   MODE=neighbour PROBE_RUN=nb-out …   (under the fix: PROBE_RUN=fix, and MODE=neighbour PROBE_RUN=nb-in)
//   PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-ir1214f-3_5 … node bin/probe.js ojs …
// No assertions: the script records (facts-<run>-<app>.json, screens, shots), the reader judges.
const {forEachApp, launch, signIn, signOut, screen, shot, record, idle} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'walk';
const RUN = process.env.PROBE_RUN || 'main';
const AO_SUB = 5; // "Genetic transformation of forest trees", Production in the dataset
const VOR_SUB = 17; // "Antimicrobial, heavy metal resistance …", published Version of Record 1.0

forEachApp(async (app) => {
    const line = app.line || 'main';
    const T0 = Date.now();
    const say = (...a) => console.log(`[ir1214f ${MODE} ${RUN} ${app.name} ${line} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
    const facts = {mode: MODE, run: RUN, line, app: app.name, dataset: app.dataset};
    const keep = (k, v) => { facts[k] = v; record(`facts-${MODE}-${RUN}`, facts); };
    const {page, close} = await launch(app);
    const step = async (name, fn) => {
        say(name);
        try {
            const v = await fn();
            keep(name, v);
            await shot(page, `${MODE}-${RUN}-${name}`).catch(() => {});
            return v;
        } catch (e) {
            keep(name, {error: L.flat(e.message, 500), screen: await screen(page).catch(() => null)});
            await shot(page, `${MODE}-${RUN}-${name}-error`).catch(() => {});
            return null;
        }
    };
    try {
        if (MODE === 'walk') {
            await step('1-sign-in', async () => { await signIn(page, 'dbarnes', {contextPath: app.contextPath}); return {url: L.rel(page.url())}; });
            await step('2-enable-comments', () => L.enableComments(page, app));
            await step('3-open-publication', async () => {
                await L.openWorkflow(page, app, AO_SUB);
                const opened = await L.openEntry(page, 'Title & Abstract');
                return {opened, screen: await screen(page)};
            });
            await step('4-publish-ao', async () => ({publish: await L.publishOJS(page, app, 'AO'), screen: await screen(page)}));
            await step('4a-read-default-theme', () => L.readArticle(page, app, AO_SUB));
            await step('5-tick-eidos', () => L.tickEidos(page, app));
            await step('6-choose-eidos', () => L.setTheme(page, app, 'Eidos'));
            await step('7-sign-out-open-article', async () => { await signOut(page); return L.readArticle(page, app, AO_SUB); });
            await step('control-vor-article', () => L.readArticle(page, app, VOR_SUB));
        } else if (MODE === 'neighbour') {
            await step('n1-sign-in', async () => { await signIn(page, 'dbarnes', {contextPath: app.contextPath}); return {url: L.rel(page.url())}; });
            await step('n2-enable-comments', () => L.enableComments(page, app));
            await step('n3-default-theme-vor', () => L.readArticle(page, app, VOR_SUB));
            await step('n4-tick-eidos', () => L.tickEidos(page, app));
            await step('n5-choose-eidos', () => L.setTheme(page, app, 'Eidos'));
            await step('n6-eidos-vor', async () => {
                await signOut(page);
                const o = await L.readArticle(page, app, VOR_SUB);
                const metrics = page.locator('.article-tabs-list-triggers').getByRole('tab', {name: /^\s*Metrics\b/});
                if (await metrics.count()) {
                    await metrics.first().click();
                    await idle(page).catch(() => {});
                    await L.sleep(1500);
                    o.metricsPanel = L.flat(await page.locator('.article-tab-metrics').first().innerText({timeout: 5000}).catch(() => null), 400);
                    o.metricsChart = await page.locator('.article-tab-metrics canvas, .article-tab-metrics svg, .article-tab-metrics table').count();
                }
                const signInBtn = page.getByRole('link', {name: /Sign in to leave a comment/}).first();
                o.signInHref = L.rel(await signInBtn.getAttribute('href', {timeout: 2000}).catch(() => null));
                return o;
            });
        }
    } finally {
        say('done');
        await close();
    }
});
