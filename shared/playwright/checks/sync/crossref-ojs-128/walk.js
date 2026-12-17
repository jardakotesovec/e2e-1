// Issue report docs/issues/2026-12-17-crossref-ojs-128.md (U45 A33; pkp/pkp-lib#13912, crossref-ojs#128 and
// crossref-ops#85): the report's Steps to reproduce, walked through the screens on PKP's default test dataset
// (a dataset fleet, harness.md "Dataset fleets"), context `publicknowledge`, as the dataset's own `dbarnes`.
// OJS (submission 1) and OPS (preprint 2); OMP has no Crossref plugin. The kit builds nothing, and the
// install's config is left as the reset writes it (the plugin does not validate the file, so crossref.org
// need not be reached). The regression reader's drive.php (stored values, not the
// screens) stays in .reports/sync/rr13912m/; this is the walk the report rests on.
//
//   1. sign in as dbarnes
//   2-4. Settings › Website › Plugins: "Crossref Manager Plugin" ticked; DOIs › "Setup": prefix 10.1234, "Save";
//        "Registration": Crossref, depositor name and email, "Save"
//   OPS 5. preprint 2: "Unpost", confirmed (OJS 5: submission 1 opens on its unpublished version 1.1)
//   6-10. Publication › "Title & Abstract": OJS "Prefix" ("The") emptied; "Title" selected whole, "Formatting" › "Italic"; "Abstract" cleared,
//        typed with the toolbar: "Italic" a, "Bold" b, "Italic" c (one word "abc"); "Save"
//   11. "Publish" / "Post", confirmed
//   12. DOIs: tick the work, "Assign DOIs"
//   13-14. tick it again, "Export DOIs": the downloaded file's <titles> and <jats:abstract>
//
// Argument `neighbour` (runs alone; steps 1-4, then 12-14 on a work whose title and abstract it leaves as loaded:
// OJS submission 17, OPS preprint 2 on a freshly reset dataset): the file is kept, to compare with the fix in and out (comparable(): batch id,
// timestamp and DOIs blanked).
//
// Reset first:  npm run fleet-prep -- --feature issues-ir1217a --dataset 3 --reset --apps ojs,ops
// Run (main):   bin/app-lock.sh shared ojs,ops -- env PROBE_FEATURE=issues-ir1217a PROBE_AGENT=ir1217a \
//                 node bin/probe.js all shared/playwright/checks/sync/crossref-ojs-128/walk.js [neighbour]
// The fix:      node bin/try-fix.js apply shared/playwright/checks/sync/crossref-ojs-128/fix.diff <ojs|ops>
//               (PROBE_RUN=fix for the steps, nb-in for the neighbour; nb-out with the fix reverted)
// Facts: .reports/<feature>/ir1217a/a33-<mode>-facts[-<run>]-<app>.json, files a33-<mode>-step13-export-<n>[-<run>]-<app>.xml
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, outFile} = require('../../../probe');
const L = require('./lib');

const NEIGHBOUR = process.argv.includes('neighbour');
const WORK = {ojs: 1, ops: 2};
const NB_WORK = {ojs: 17, ops: 2};

forEachApp(async (app) => {
    if (!['ojs', 'ops'].includes(app.name)) {
        console.log(`[ir1217a] ${app.name}: no Crossref plugin; skipped`);
        return;
    }
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset n --reset)');
    const mode = NEIGHBOUR ? 'neighbour' : 'steps';
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const nm = (s) => `a33-${mode}-${s}${run}`;
    const facts = {app: app.name, line: app.line || 'main', dataset: app.dataset, mode, run: process.env.PROBE_RUN || null, steps: {}};
    const {page, close} = await launch(app);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    const step = async (k, fn) => {
        try {
            const v = await fn();
            facts.steps[k] = v;
            console.log(`[ir1217a] ${app.name} ${k}: ${L.flat(JSON.stringify(v), 1500)}`);
            return v;
        } catch (e) {
            facts.steps[`ERROR ${k}`] = L.flat(String(e && e.stack ? e.stack : e), 1200);
            console.log(`[ir1217a] ${app.name} ERROR ${k}: ${L.flat(String(e), 400)}`);
            await shot(page, nm(`err-${k.replace(/\W+/g, '-')}`)).catch(() => {});
            return null;
        }
    };
    try {
        await step('1 sign in', async () => {
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            return {url: L.rel(page.url())};
        });
        await step('2-4 crossref setup', async () => L.setupCrossref(page, app));
        const id = NEIGHBOUR ? NB_WORK[app.name] : WORK[app.name];
        if (!NEIGHBOUR) {
            if (app.name === 'ops') {
                await step('5 unpost', async () => {
                    const frame = L.workflowFrame(page, app);
                    await frame.gotoEditorial(id);
                    await page.waitForTimeout(1000);
                    const r = await L.unpostShown(page);
                    record(nm('step5-unposted'), await screen(page));
                    return r;
                });
            }
            await step('6-10 title and abstract formatted', async () => {
                const r = await L.formatTitleAndAbstract(page, app, id, {clearPrefix: app.name === 'ojs'});
                record(nm('step10-saved'), await screen(page));
                await shot(page, nm('step10-saved'), {viewport: true});
                return r;
            });
            await step('11 publish', async () => {
                const r = await L.publishShownVersion(page);
                record(nm('step11-published'), await screen(page));
                return r;
            });
        }
        await step('12 assign DOIs', async () => L.assignDois(page, app, id));
        const ex = await step('13 export DOIs', async () => {
            // outFile() adds the run itself, so the label leaves it out
            const r = await L.exportDois(page, app, id, `a33-${mode}-step13-export`, outFile);
            record(nm('step13-dois-page'), await screen(page));
            return {...r, files: r.files.map(({xml, ...f}) => f)};
        });
        await step('14 the file', async () => {
            if (!ex || !ex.files.length) return {file: null};
            const xml = fs.readFileSync(path.join(L.REPO, ex.files[0].saved), 'utf8');
            return {titles: L.titlesOf(xml), abstracts: L.abstractsOf(xml), comparable: NEIGHBOUR ? L.comparable(xml) : undefined};
        });
        await signOut(page).catch(() => {});
    } finally {
        record(nm('facts'), facts);
        await close();
    }
});
