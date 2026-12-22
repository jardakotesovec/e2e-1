// Issue report docs/issues/U45-A32-custom-doi-pattern-saves-any-character.md (U45 A32): the report's Steps to
// reproduce, walked through the screens on PKP's default test dataset (a dataset fleet, harness.md "Dataset
// fleets") as the dataset's `dbarnes`, on `publicknowledge`, with the dataset's own works. The kit builds nothing.
//
// Default mode, the Steps:
//   2-3  Settings › Distribution › "DOIs" › "Setup": the galley kind ticked, prefix 10.1234, "Custom pattern",
//        a pattern with spaces in "Submissions" and one with "&" in the galley box, "Save"; the page reloaded
//   4    "DOIs": "Assign DOIs" on one published work, its row
//   5    the work's public page
//   6    "DOIs": "Edit", a DOI with spaces typed in the work's box, "Save"
//   7-9  OJS: "Pages" with an en dash on submission 15, "%j.%p" in "Submissions", "Assign DOIs"
// WALK=boxes      every kind ticked and "&" in every pattern box, "Save" (issues, chapters, files included)
// WALK=neighbour  what the fix must leave alone: every allowed character in the pattern, a filled "Pages" with a
//                 hyphen (OJS), a DOI typed by hand, "&" in the box of an unticked kind, and "Default" saved after it
// WALK=leftover   every kind ticked and a pattern whose "%x" (Publisher ID) no dataset work fills: with the fix in,
//                 the window names each refused item (issue #213's case, which the fix also stops)
// WALK=export     (OJS) Crossref chosen as the agency, the Steps' DOIs in the file "Export DOIs" gives
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<agent> node bin/probe.js all shared/playwright/checks/issues/custom-doi-pattern-saves-any-character/walk.js
// Run (3.5):    the same with PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 in front, on that line's fleet
const {forEachApp, launch, signIn, screen, shot, record} = require('../../../probe');
const L = require('./lib.js');

const mode = process.env.WALK || 'walk';
const SUB = 'Submissions';
const APPS = {
    ojs: {
        id: 17, reader: '/article/view/17', kind: 'Article galleys, such as a published PDF', rep: 'Article Galleys',
        patterns: ['%j no. %a', '%j&%a.g%g'], typed: 'jpkjpk no. 99', good: ['%j-v_1;(%a)/x.Y', '%j.%a.g%g'], nb: 1,
        kinds: ['Articles', 'Issues', 'Article galleys, such as a published PDF'], boxes: [SUB, 'Article Galleys', 'Issues'],
    },
    omp: {
        id: 14, reader: '/catalog/book/14', kind: 'Publication Formats', rep: 'Publication Formats',
        patterns: ['%p no. %m', '%p&%m.f%f'], typed: 'jpk no. 99', good: ['%p-v_1;(%m)/x.Y', '%p.%m.f%f'], nb: 5,
        kinds: ['Monographs', 'Chapters', 'Publication Formats', 'Files'], boxes: [SUB, 'Chapters', 'Publication Formats', 'Files'],
    },
    ops: {
        id: 2, reader: '/preprint/view/2', kind: 'Preprint galleys, such as a published PDF', rep: 'Preprint Galleys',
        patterns: ['%j no. %a', '%j&%a.g%g'], typed: 'jpkpkp no. 99', good: ['%j-v_1;(%a)/x.Y', '%j.%a.g%g'], nb: 5,
        kinds: ['Preprints', 'Preprint galleys, such as a published PDF'], boxes: [SUB, 'Preprint Galleys'],
    },
};

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet');
    if (mode === 'export' && app.name !== 'ojs') return;
    const a = APPS[app.name];
    const {recordNotices} = require('../../../pages/DoisPages.js');
    const facts = {app: app.name, line: app.line || 'main', mode, run: process.env.PROBE_RUN || null};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${mode} ${k}: ${JSON.stringify(v)}`);
    };
    const {page, close} = await launch(app);
    const snap = (s) => async () => {
        record(`${mode}-${s}`, await screen(page));
        await shot(page, `${mode}-${s}`).catch(() => {});
    };
    const bad = {format: 'Custom pattern', kinds: {[a.kind]: true}, patterns: {[SUB]: a.patterns[0], [a.rep]: a.patterns[1]}};
    try {
        await recordNotices(page);
        await signIn(page, 'dbarnes');
        if (mode === 'walk' || mode === 'export') {
            const setup = await L.saveSetup(page, app, bad, snap('2-setup'));
            fact('2-3 setup', setup);
            fact('3 stored', L.storedPatterns(app));
            if (setup.status === 200) {
                fact('4 assign', await L.assign(page, app, a.id, snap('4-dois')));
                if (mode === 'export') {
                    fact('crossref', await L.chooseCrossref(page, app));
                    fact('export', await L.exportedDois(page, app, a.id));
                    return;
                }
                fact('5 reader', await L.readerDois(page, `/index.php/${app.contextPath}${a.reader}`));
                await snap('5-reader')();
                fact('6 typed', await L.typeDoi(page, app, a.id, `${L.PREFIX}/${a.typed}`, snap('6-typed')));
            }
            if (app.name === 'ojs') {
                fact('7 pages', await L.setPages(page, app, 15, '12–34'));
                fact('8 setup', await L.saveSetup(page, app, {...bad, patterns: {[SUB]: '%j.%p', [a.rep]: '%j.%a.g%g'}}));
                fact('9 assign', await L.assign(page, app, 15, snap('9-dois')));
            }
        } else if (mode === 'boxes') {
            fact('boxes', await L.saveSetup(page, app, {
                format: 'Custom pattern',
                kinds: Object.fromEntries(a.kinds.map((k) => [k, true])),
                patterns: Object.fromEntries(a.boxes.map((b) => [b, '%x&y'])),
            }, snap('setup')));
            fact('stored', L.storedPatterns(app));
        } else if (mode === 'leftover') {
            fact('setup', await L.saveSetup(page, app, {
                format: 'Custom pattern',
                kinds: Object.fromEntries(a.kinds.map((k) => [k, true])),
                patterns: Object.fromEntries(a.boxes.map((b) => [b, 'k.%x'])),
            }));
            fact('assign', await L.assign(page, app, a.id, snap('dois')));
            if (app.name === 'ojs') fact('issue', await L.assignIssue(page, app, 1));
        } else if (mode === 'neighbour') {
            if (app.name === 'ojs') fact('pages', await L.setPages(page, app, 15, '12-34'));
            fact('good setup', await L.saveSetup(page, app, {...bad, patterns: {[SUB]: a.good[0], [a.rep]: a.good[1]}}));
            fact('good assign', await L.assign(page, app, a.nb));
            fact('typed good', await L.typeDoi(page, app, a.nb, `${L.PREFIX}/u45g-typed`));
            fact('typed bad', await L.typeDoi(page, app, a.nb, `${L.PREFIX}/${a.typed}`));
            if (app.name === 'ojs') {
                fact('pages setup', await L.saveSetup(page, app, {...bad, patterns: {[SUB]: '%j.%p'}}));
                fact('pages assign', await L.assign(page, app, 15));
            }
            fact('unticked kind', await L.saveSetup(page, app, {...bad, kinds: {[a.kind]: false}, patterns: {[a.rep]: '%x&y'}}));
            fact('default after it', await L.saveSetup(page, app, {format: 'Default'}));
            fact('default assign', await L.assign(page, app, a.id));
        }
    } finally {
        record(`${mode}-facts`, facts);
        await close();
    }
});
