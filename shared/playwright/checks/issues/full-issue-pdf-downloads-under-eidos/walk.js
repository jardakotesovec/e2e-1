// Issue report docs/issues/U76-A22-full-issue-pdf-downloads-under-eidos.md (U76 A22): under the
// Eidos theme, a full-issue PDF galley downloads instead of opening in the PDF viewer. Takes the
// report's Steps through the screens on PKP's default test dataset (a dataset fleet, harness.md
// "Dataset fleets"). The kit builds nothing; OJS only (issue galleys and Eidos are a journal's).
//   steps 1–3  as `rvaca`: Plugins › "Theme Plugins" › tick "Eidos"; Appearance › "Theme" ›
//              "Eidos", "Save"
//   step 4     Issues › "Back Issues" › "Vol. 1 No. 2 (2014)" › "Edit" › "Issue Galleys" ›
//              "Create Issue Galley": "PDF", u76ir1214c-issue.pdf
//   steps 5–7  signed out: the home page › "Current" › the issue's "PDF" button
//   control    `rvaca` chooses "Default Theme"; signed out, the same press
//   `neighbour` as the script's argument, on a fresh reset (the fix's reach; read with the fix in
//   and out): steps 1–3, then signed out, submission 17's page › "Download" (its one PDF galley):
//   the article's viewer page under Eidos.
// A line without Eidos (3.5 and older) records the "Theme Plugins" rows and stops.
//
// Reset first:  npm run fleet-prep -- --feature issues-ir1214c --dataset 1 --reset
// Run (main):   PROBE_FEATURE=issues-ir1214c PROBE_AGENT=ir1214c node bin/probe.js ojs shared/playwright/checks/issues/full-issue-pdf-downloads-under-eidos/walk.js [neighbour]
// Facts: .reports/<feature>/<agent>/a22-facts[-<run>]-ojs.json (a22-nb-facts for the neighbour)
const {forEachApp, launch, signIn, signOut, screen, shot, record, idle, tag} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv[2] === 'neighbour';
const ISSUE = 'Vol. 1 No. 2 (2014)';
const ARTICLE = 17;

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    if (app.name !== 'ojs') {
        console.log(`[a22] ${app.name}: no issue galleys and no Eidos theme; skipped`);
        return;
    }
    const ctx = app.contextPath;
    const name = NEIGHBOUR ? 'a22-nb-facts' : 'a22-facts';
    const fact = (k, v) => { record(name, {[k]: v}, {merge: true}); console.log('[a22]', k, JSON.stringify(v).slice(0, 3000)); };
    const snap = async (page, key) => {
        record(`${name}-${key}`, await screen(page).catch((e) => ({url: page.url(), screenError: L.flat(e.message, 300)})));
        await shot(page, `${name}-${key}`).catch(() => {});
    };
    const step = async (key, fn) => {
        try {
            const v = await fn();
            fact(key, v);
            return v;
        } catch (e) {
            fact(key, {error: L.flat(e.message, 600)});
            return null;
        }
    };
    fact('run', {line: app.line || 'main', mode: NEIGHBOUR ? 'neighbour' : 'steps', at: new Date().toISOString()});
    const t = tag('u76ir1214c');

    // Steps 1–4 (steps 1–3 alone for the neighbour).
    {
        const {page, close} = await launch(app);
        try {
            await signIn(page, 'rvaca', {contextPath: ctx});
            const tick = await step('2 rvaca ticks Eidos', () => L.tickEidos(page, app));
            await snap(page, 'plugins');
            if (!tick || !tick.listed) {
                fact('stop', 'no "Eidos" row under "Theme Plugins" on this line: the steps cannot be taken');
                return;
            }
            await step('3 rvaca chooses Eidos, Save', () => L.setTheme(page, app, 'Eidos'));
            await snap(page, 'theme-eidos');
            if (!NEIGHBOUR) {
                await step('4 rvaca adds the issue galley "PDF"', () => L.createIssueGalley(page, app, ISSUE, {label: 'PDF', file: L.PDF(`${t}-issue.pdf`)}));
                await snap(page, 'issue-galleys');
            }
            await signOut(page);
        } finally {
            await close();
        }
    }

    /** Signed out: the home page › "Current" › the issue's "PDF"; reads what opens. */
    async function reader(key) {
        const {page, close} = await launch(app);
        try {
            await page.goto(app.url(`/index.php/${ctx}`));
            await idle(page);
            const current = page.getByRole('link', {name: 'Current', exact: true}).first();
            const viaMenu = (await current.count()) > 0 && (await current.isVisible().catch(() => false));
            if (viaMenu) await current.click();
            else await page.goto(app.url(`/index.php/${ctx}/issue/current`));
            await page.waitForLoadState('load').catch(() => {});
            await idle(page);
            await snap(page, `${key}-issue-page`);
            const out = {viaMenu, issuePage: {url: L.rel(page.url()), title: await page.title()}};
            const link = page.locator('a.issue-galley, .galleys a.obj_galley_link').filter({hasText: /(^|\s)PDF(\s|$)/}).first();
            out.press = await L.pressAndRead(page, app, link);
            if (out.press.listed && !out.press.download && !out.press.stayed) out.viewer = await L.readViewer(page);
            await snap(page, `${key}-after-press`);
            fact(key, out);
        } finally {
            await close();
        }
    }

    if (!NEIGHBOUR) {
        // Steps 5–7.
        await reader('7 visitor presses PDF (Eidos)');
        // Control: the Default Theme, the same press.
        {
            const {page, close} = await launch(app);
            try {
                await signIn(page, 'rvaca', {contextPath: ctx});
                await step('control rvaca chooses Default Theme, Save', () => L.setTheme(page, app, 'Default Theme'));
                await signOut(page);
            } finally {
                await close();
            }
        }
        await reader('control visitor presses PDF (Default Theme)');
        return;
    }

    // Neighbour: submission 17's page › "Download" under Eidos.
    {
        const {page, close} = await launch(app);
        try {
            await page.goto(app.url(`/index.php/${ctx}/article/view/${ARTICLE}`));
            await idle(page);
            await snap(page, 'article-page');
            const out = {articlePage: {url: L.rel(page.url()), title: await page.title()}};
            const link = page.locator('a.article-download-button').first();
            out.press = await L.pressAndRead(page, app, link);
            if (out.press.listed && !out.press.download && !out.press.stayed) out.viewer = await L.readViewer(page);
            await snap(page, 'article-viewer');
            fact('N visitor presses Download on submission 17 (Eidos)', out);
        } finally {
            await close();
        }
    }
});
