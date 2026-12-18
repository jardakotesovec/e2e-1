// UI dependency update of 2026-12-18 (tinymce 7.9.3 -> 8.12.0 in ui-library and in pkp-lib's Composer copy,
// mathjax 4.1.1 -> 4.1.3): the screens the release notes point at that no suite test looks at.
//
//   STATE=main   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/dep-update-2026-12-18/editors.js
//   STATE=update PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/dep-update-2026-12-18/editors.js
//
// Run once on main and once with the update applied (bin/try-fix.js, DEP-UPDATE.md step 5).
// 1. The legacy (jQuery) editor, in Settings › Website › Plugins › Custom Block Manager › "Add Block":
//    TinyMCE's version, where its skin and plugins load from, the bar's buttons, "Fullscreen" on and off,
//    the image window's tabs and Source box. Screenshots of each.
// 2. A Vue rich-text field (Settings › Journal › Masthead): the version, the bar's buttons, a screenshot.
// 3. Publication › "Body Text": MathJax's version, and the size of a set of TeX equations using the size
//    macros 4.1.2 changed (\tiny … \Huge), rendered by the tex2svgPromise the editor uses.
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');
const {PluginsTab} = require('../../../pages/CustomContentPages');
const {WorkflowPage} = require('../../../pages/WorkflowPage');
const {BodyTextPage} = require('../../../pages/JatsBodyTextPages');

const STATE = process.env.STATE || 'unknown';
const TEX = [
    'x+y',
    '\\tiny x',
    '\\Tiny x',
    '\\scriptsize x',
    '\\small x',
    '\\normalsize x',
    '\\large x',
    '\\Large x',
    '\\LARGE x',
    '\\huge x',
    '\\Huge x',
    '\\frac{a}{b}+\\sqrt{c}',
];

async function tinyFacts(page, container) {
    return page.evaluate((sel) => {
        const t = window.tinymce;
        const c = document.querySelector(sel);
        const res = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /tinymce/i.test(n));
        return {
            version: t ? `${t.majorVersion}.${t.minorVersion}` : null,
            baseURL: t?.baseURL,
            resources: [...new Set(res.map((n) => n.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '')))],
            buttons: c ? [...c.querySelectorAll('.tox-toolbar button, .tox-toolbar__primary button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()) : null,
            notices: [...document.querySelectorAll('.tox-notification')].map((n) => n.textContent.trim()),
        };
    }, container);
}

forEachApp(async (app) => {
    const T = tag('dep1218');
    const mgr = `${T}mgr`;
    const au = `${T}au`;
    await app.api.createContext({
        tag: T,
        plugins: {customblockmanagerplugin: {enabled: true}},
        users: [
            {username: mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager', email: `${mgr}@mail.test`},
            {username: au, roles: ['author'], givenName: 'Ada', familyName: 'Author', email: `${au}@mail.test`},
        ],
    });
    const facts = {state: STATE};
    const consoleErrors = [];
    const {page, close} = await launch(app);
    page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') consoleErrors.push(`${m.type()}: ${m.text().slice(0, 200)}`);
    });
    page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${String(e.message).slice(0, 200)}`));
    try {
        await signIn(page, mgr, {contextPath: T});

        // 1. The legacy editor.
        const plugins = new PluginsTab(page, T);
        await plugins.goto();
        const manager = await plugins.openBlockManager();
        const win = await manager.addBlock();
        const box = win.content('en');
        const id = await box.ready();
        const sel = `[id="${id}"] ~ .tox-tinymce`;
        facts.legacy = await tinyFacts(page, sel);
        await shot(page, `${STATE}-legacy-editor`);
        await box.type('Probe text for the legacy editor.');
        const fs = (await box.container()).getByRole('button', {name: 'Fullscreen', exact: true});
        facts.legacy.fullscreenButton = await fs.count();
        if (facts.legacy.fullscreenButton) {
            await fs.click();
            await page.waitForTimeout(500);
            facts.legacy.fullscreenOn = await page.evaluate(() => !!document.querySelector('.tox-fullscreen, .tox.tox-fullscreen'));
            await shot(page, `${STATE}-legacy-fullscreen`);
            await page.locator('.tox-fullscreen').getByRole('button', {name: 'Fullscreen', exact: true}).click();
            await page.waitForTimeout(500);
            facts.legacy.fullscreenOff = await page.evaluate(() => !document.querySelector('.tox-fullscreen'));
        }
        const img = await box.openImageWindow();
        facts.legacy.imageTabs = await img.tabNames();
        facts.legacy.sourceBox = await img.root.locator('input[type="url"], input[inputmode="url"]').first().evaluate((i) => ({type: i.type, inputmode: i.getAttribute('inputmode')}));
        await shot(page, `${STATE}-legacy-image-window`);
        await img.cancel();
        facts.legacy.html = await box.html();
        await win.cancelLink.click().catch(() => {});

        // 2. A Vue rich-text field.
        await page.goto(`/index.php/${T}/en/management/settings/context`);
        await idle(page);
        await page.waitForFunction(() => window.tinymce && window.tinymce.get().some((e) => e.initialized), null, {timeout: 30_000});
        facts.vue = await tinyFacts(page, '.tox-tinymce');
        await shot(page, `${STATE}-vue-field`);

        // 3. Body Text and MathJax.
        const submission = await app.api.createSubmission({
            tag: `${T}s`,
            context: T,
            submitter: au,
            title: `Body text ${T}`,
            files: [{file: 'article.docx'}],
            decisions: ['sendExternalReview', 'accept', 'sendToProduction'],
        });
        const frame = new WorkflowPage(page, T);
        const body = new BodyTextPage(page, frame);
        await frame.gotoEditorial(submission.submissionId);
        await body.openFromMenu();
        await page.waitForFunction(() => window.MathJax && window.MathJax.tex2svgPromise, null, {timeout: 60_000});
        facts.mathjax = await page.evaluate(async (tex) => {
            const out = {version: window.MathJax.version, equations: []};
            for (const t of tex) {
                const node = await window.MathJax.tex2svgPromise(t, {display: false});
                const svg = node.querySelector('svg');
                out.equations.push({tex: t, width: svg?.getAttribute('width'), height: svg?.getAttribute('height'), error: !!node.querySelector('[data-mjx-error]')});
            }
            return out;
        }, TEX);
        await shot(page, `${STATE}-body-text`);
    } catch (e) {
        facts.error = String(e.stack || e).slice(0, 800);
        await shot(page, `${STATE}-error`).catch(() => {});
    } finally {
        facts.console = consoleErrors.slice(0, 40);
        record(`${STATE}-${app.name}`, facts);
        await close();
    }
});
