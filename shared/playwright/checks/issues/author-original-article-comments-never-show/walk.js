// Issue report U76 A65 + U14 A26 (docs/issues/U76-A65-author-original-article-comments-never-show.md):
// with public comments on, the page of an article with an "Author's Original" version fails in the
// browser as it loads: under the Default Theme both comments blocks stay empty (an approved comment
// on an earlier "Version of Record" included), under Eidos the whole tab area.
// Runs on a dataset fleet (PKP's default test dataset, OJS); reset the fleet before each run.
//
// MODE=walk (default) — the report's Steps, as dbarnes unless signed out:
//   1-2 sign in, Content › Comments "Enable Public Comments", "Save"; 3 article 17 (Version of
//   Record 1.0): a comment typed, "Submit"; 4 Content › Comments, "Hidden/Needs Approval": "View
//   Comment" › "Approve Comment"; 5 submission 5 › Title & Abstract › "Publish": "Author's
//   Original", "Don't Assign To An Issue", "Confirm", "Publish"; 6 signed out, article 17 (control)
//   and article 5; 7 submission 17 › "Create New Version", its "Title & Abstract" › "Publish":
//   "Author's Original", "Confirm", "Publish"; 8 signed out, article 17; 9 Plugins › tick "Eidos",
//   Appearance › Theme › "Eidos", "Save"; 10 signed out, article 5, and article 1 as the control.
//   (The report numbers these 1-11: its steps 7-8 are record 7, 9 is 8, 10 is 9, 11 is 10.)
// MODE=neighbour — what the fix must leave alone, nothing published: comments on, article 17
//   (Version of Record 1.0) signed out under the Default Theme, then Eidos chosen and article 17
//   under Eidos: its tabs, the "Comments" and "Metrics" panels, the sign-in target. Walked with the
//   fix in and with it out (PROBE_RUN=nb-in / nb-out) and compared.
// MODE=extra — two side reads, walked once on main: submission 6 ("Investigating the Shared
//   Background Required for Argument: A Critique of Fogelin's Thesis …", Production) published as
//   Version of Record ("Don't Assign To An Issue") and submission 5 as "Author's Original", comments
//   on; signed out, article 5 in French (fr_CA) under the Default Theme; then Eidos chosen and,
//   signed out, article 6's sidebar "Cite" pressed (article 17's as the control) and article 5 in
//   French under Eidos.
// On stable-3_5_0 (no public comments, no Eidos, no "Publication Stage" list) the walk records
// what the line offers and creates nothing: step 2 finds no "Content" tab, step 5 an issue window
// and no stage list (it publishes nothing), step 9 no "Eidos"; no comment and no version.
//
//   npm run fleet-prep -- --feature <feature> --dataset <n> --reset
//   PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js ojs shared/playwright/checks/issues/author-original-article-comments-never-show/walk.js
//   MODE=neighbour PROBE_RUN=nb-out …   (under the fix: PROBE_RUN=fix, and MODE=neighbour PROBE_RUN=nb-in)
//   PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=<feature>-3_5 … node bin/probe.js ojs …
// No assertions: the script records (facts-<mode>-<run>-<app>.json, screens, shots), the reader judges.
const {forEachApp, launch, signIn, signOut, screen, shot, record, idle} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'walk';
const RUN = process.env.PROBE_RUN || 'main';
const AO_SUB = 5; // "Genetic transformation of forest trees", Production in the dataset
const VOR_SUB = 17; // "Antimicrobial, heavy metal resistance …", published Version of Record 1.0
const CITE_SUB = 6; // "Investigating the Shared Background … Fogelin's Thesis …", Production in the dataset
const CONTROL_SUB = 1; // "The Signalling Theory Dividends …", published Version of Record 1.0
const COMMENT = 'A comment on the Version of Record (u14ir1218d)';

forEachApp(async (app) => {
    const line = app.line || 'main';
    const T0 = Date.now();
    const say = (...a) => console.log(`[ir1218d ${MODE} ${RUN} ${app.name} ${line} +${Math.round((Date.now() - T0) / 1000)}s]`, ...a);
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
            const signInEd = async () => { await signIn(page, 'dbarnes', {contextPath: app.contextPath}); return {url: L.rel(page.url())}; };
            await step('1-sign-in', signInEd);
            const comments = await step('2-enable-comments', () => L.enableComments(page, app));
            const on = !!(comments && comments.offered);
            if (on) {
                await step('3-write-comment', () => L.writeComment(page, app, VOR_SUB, COMMENT));
                await step('4-approve-comment', () => L.approveComment(page, app, COMMENT));
            }
            await step('5-publish-ao', async () => {
                await L.openWorkflow(page, app, AO_SUB);
                const opened = await L.openEntry(page, 'Title & Abstract');
                return {opened, publish: await L.publishOJS(page, app, 'AO'), screen: await screen(page)};
            });
            await step('6-signed-out-article-17', async () => { await signOut(page); return L.readArticle(page, app, VOR_SUB); });
            await step('6-signed-out-article-5', () => L.readArticle(page, app, AO_SUB));
            if (on) {
                await step('7-sign-in', signInEd);
                await step('7-new-version-17', async () => {
                    await L.openWorkflow(page, app, VOR_SUB);
                    const created = await L.createVersion(page, app);
                    await L.openLatestTitleAbstract(page, app);
                    return {created, publish: await L.publishOJS(page, app, 'AO', {assign: true}), screen: await screen(page)};
                });
                await step('8-signed-out-article-17', async () => { await signOut(page); return L.readArticle(page, app, VOR_SUB); });
            }
            await step('9-sign-in', signInEd);
            await step('9-tick-eidos', () => L.tickEidos(page, app));
            await step('9-choose-eidos', () => L.setTheme(page, app, 'Eidos'));
            await step('10-signed-out-article-5', async () => { await signOut(page); return L.readArticle(page, app, AO_SUB); });
            await step('10-control-article-1', () => L.readArticle(page, app, CONTROL_SUB));
        } else if (MODE === 'extra') {
            const signInEd = async () => { await signIn(page, 'dbarnes', {contextPath: app.contextPath}); return {url: L.rel(page.url())}; };
            await step('x1-sign-in', signInEd);
            await step('x2-enable-comments', () => L.enableComments(page, app));
            await step('x3-publish-5-ao', async () => {
                await L.openWorkflow(page, app, AO_SUB);
                await L.openEntry(page, 'Title & Abstract');
                return {publish: await L.publishOJS(page, app, 'AO')};
            });
            await step('x4-publish-6-vor', async () => {
                await L.openWorkflow(page, app, CITE_SUB);
                await L.openEntry(page, 'Title & Abstract');
                return {publish: await L.publishOJS(page, app, 'VoR')};
            });
            await step('x5-fr-default-article-5', async () => { await signOut(page); return L.readArticle(page, app, AO_SUB, {locale: 'fr_CA'}); });
            await step('x6-sign-in', signInEd);
            await step('x6-tick-eidos', () => L.tickEidos(page, app));
            await step('x6-choose-eidos', () => L.setTheme(page, app, 'Eidos'));
            await step('x7-eidos-cite-article-6', async () => { await signOut(page); return L.readCite(page, app, CITE_SUB); });
            await step('x7-eidos-cite-control-17', () => L.readCite(page, app, VOR_SUB));
            await step('x8-fr-eidos-article-5', () => L.readArticle(page, app, AO_SUB, {locale: 'fr_CA'}));
        } else if (MODE === 'neighbour') {
            await step('n1-sign-in', async () => { await signIn(page, 'dbarnes', {contextPath: app.contextPath}); return {url: L.rel(page.url())}; });
            await step('n2-enable-comments', () => L.enableComments(page, app));
            await step('n3-default-theme-vor', async () => {
                await signOut(page);
                const o = await L.readArticle(page, app, VOR_SUB);
                await signIn(page, 'dbarnes', {contextPath: app.contextPath});
                return o;
            });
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
