// Issue report docs/issues/U21-A31-wizard-list-heading-skips-level.md (U21 A31): in the submission
// wizard, the heading of the legacy list a step holds (a preprint server's "Files" on "Upload
// Files", a press's "Chapters" on "Details") is level 4, straight under the step section's level-2
// heading. Walked through the screens on PKP's default test dataset (a dataset fleet, harness.md
// "Dataset fleets"), context `publicknowledge`; the kit builds nothing. The heading list is read
// from Chromium's accessibility tree, what a screen reader's heading list offers.
//
//   OPS  1. sign in as ccorino  2. "Make a Submission"  3. title "u21hk1221a heading levels",
//        the boxes, "Begin Submission"  4. "Upload Files": the heading list
//        (3.5: the wizard opens on "Details"; "Continue" reaches "Upload Files")
//   OMP  1. sign in as aclark  2.-3. the same, "Monograph"  4. "Continue"  5. "Details": the heading list
//        (3.5: the wizard opens on "Details", step 4 left out)
//   OJS  the control: aclark's twin ccorino, "Upload Files" and "Details" read the same way
//        (no legacy list on either step)
//
// MODE=nb runs the neighbour alone (with the fix in and out), signed in as dbarnes:
//   OMP  the editor's workflow of book 4, "Chapters": the same chapters list outside the wizard
//   OMP, OPS  Settings › Workflow › Submission › "Components": another legacy list
//
// Reset first:  npm run fleet-prep -- --feature issues-hk1221a --dataset 3 --reset
// Run (main):   PROBE_FEATURE=issues-hk1221a PROBE_AGENT=hk1221a node bin/probe.js all shared/playwright/checks/issues/wizard-grid-heading-skips-level/walk.js
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature issues-hk1221a-3_5 --dataset 3 --reset
//               PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=issues-hk1221a-3_5 PROBE_AGENT=hk1221a node bin/probe.js all shared/playwright/checks/issues/wizard-grid-heading-skips-level/walk.js
// Facts: .reports/<feature>/hk1221a/a31-facts[-<run>]-<app>.json
const {forEachApp, launch, screen, shot, record} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'walk';
const AUTHOR = {ojs: 'ccorino', omp: 'aclark', ops: 'ccorino'};

forEachApp(async (app) => {
    const fact = (k, v) => { record('a31-facts', {[k]: v}, {merge: true}); console.log('[a31]', app.name, k, JSON.stringify(v).slice(0, 900)); };
    const step = async (k, fn) => {
        try { return await fn(); } catch (e) {
            fact(`${k}-FAILED`, String(e.stack || e).split('\n').slice(0, 5).join(' | '));
            return null;
        }
    };
    const {page} = await launch(app);
    const read = async (name) => {
        const ax = await L.axHeadings(page);
        const dom = await L.domHeadings(page);
        fact(name, {url: page.url().replace(app.baseURL, ''), headings: ax, skips: L.skips(ax), markup: dom});
        record(`a31-${name}`, await screen(page));
        await shot(page, `a31-${name}`).catch(() => {});
    };

    if (MODE === 'walk') {
        const started = await step('start', () => L.startSubmission(page, app, AUTHOR[app.name], 'u21hk1221a heading levels'));   // 1-3
        fact('submission', started);
        if (!started) return;
        // the wizard's own order: main opens on "Upload Files", 3.5 on "Details"
        const order = /Details\s*$/.test(started.openedOn) ? ['Details', 'Upload Files'] : ['Upload Files', 'Details'];
        for (const label of order) {
            if (app.name === 'ops' && label === 'Details') continue;
            if (app.name === 'omp' && label === 'Upload Files') continue;
            const key = label === 'Details' ? 'details' : 'upload-files';
            await step(key, async () => {                                                                                           // OPS 4, OMP 4-5, OJS control
                await L.continueTo(page, label);
                if (app.name !== 'ojs') await L.gridLoaded(page);
                await read(key);
            });
        }
    }

    if (MODE === 'nb') {
        await step('signin', async () => { const {signIn} = require('../../../probe'); await signIn(page, 'dbarnes', {contextPath: app.contextPath}); });
        if (app.name === 'omp') await step('nb-workflow-chapters', async () => { await L.openChapters(page, app, 4); await read('nb-workflow-chapters'); });
        if (app.name !== 'ojs') await step('nb-components', async () => { await L.openComponents(page, app); await read('nb-components'); });
    }
});
