// pkp/pkp-lib#10486: after a submission is declined, its author can still change it.
// Issue report: docs/issues/pkp-lib-10486-author-edits-declined-submission.md.
//
// Starts from PKP's default test dataset, freshly loaded:
//   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js <ops|ojs|omp> shared/playwright/checks/issues/author-edits-declined-submission/walk.js
// MODE=steps (default) takes the report's steps. MODE=nb, on a fresh dataset of its own, walks what a
// fix must leave alone: the author of a submission still in the workflow, the editor of the declined
// one, the author again after "Revert Decline"; on OPS also the author of a posted preprint.
// MODE=way (OPS) unticks "Permissions" on the author's assignment, as the manager (a moderator's "OK"
// there saves nothing, spec U35 A1), and reads the author's pages.
const {forEachApp, launch, signIn, signOut, record, shot, screen} = require('../../../probe');
const L = require('./lib');

const MODE = process.env.MODE || 'steps';
const CASES = {
    ops: {id: 4, author: 'ddiouf', name: 'Diaga Diouf', editor: 'dbuskins', queued: [1, 'ccorino'], posted: [2, 'ckwantes'], revertKey: 'workflow_5'},
    ojs: {id: 18, author: 'vwilliamson', editor: 'dbuskins', permit: true, queued: [4, 'cmontgomerie'], revertKey: 'workflow_1'},
    // no submission of the press is declined in the dataset
    omp: {id: 3, author: 'bbarnetson', editor: 'dbarnes', permit: true, decline: true, queued: [10, 'jbrower'], revertKey: 'workflow_1'},
};

forEachApp(async (app) => {
    const c = CASES[app.name];
    const out = {mode: MODE, line: app.line || 'main', steps: {}};
    const {page, close} = await launch(app);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    const step = async (name, fn) => {
        try {
            out.steps[name] = await fn();
        } catch (e) {
            out.steps[name] = {error: L.flat(e.message, 400)};
            await shot(page, `${MODE}-fail-${name}`).catch(() => {});
        }
        record(MODE, out);
    };
    const as = async (user) => {
        await signOut(page).catch(() => {});
        await signIn(page, user, {contextPath: app.contextPath});
    };
    try {
        if (c.permit) {
            await step('permit', async () => { await as('rvaca'); return L.permitAuthors(page, app); });
        }
        if (c.decline) {
            await step('decline', async () => { await as('dbarnes'); return L.decide(page, app, c.id, 'Decline Submission'); });
        }
        out.before = L.stored(app, c.id);

        if (MODE === 'steps') {
            let frame;
            await step('open', async () => {
                await as(c.author);
                frame = await L.openSubmission(page, app, c.id, {author: true});
                const s = await screen(page);
                await shot(page, 'steps-open');
                return {text: L.flat(s.text.dialog, 700)};
            });
            await step('tour', () => L.tour(page, app, frame));
            await step('title', () => L.changeTitle(page, app, frame, ' ulc1'));
            await step('contributor', () => L.deleteContributor(page, app, frame));
            await shot(page, 'steps-contributors');
            if (app.name !== 'omp') await step('galley', () => L.deleteGalley(page, app, frame));
            await shot(page, 'steps-galleys');
            out.after = L.stored(app, c.id);
            await step('editor', async () => { await as(c.editor); return L.editorReads(page, app, c.id); });
            await shot(page, 'steps-editor');
        }

        if (MODE === 'nb') {
            await step('queuedAuthor', async () => {
                await as(c.queued[1]);
                const frame = await L.openSubmission(page, app, c.queued[0], {author: true});
                return {tour: await L.tour(page, app, frame), title: await L.changeTitle(page, app, frame, ' ulc1')};
            });
            if (c.posted) {
                await step('postedAuthor', async () => {
                    await as(c.posted[1]);
                    return L.tour(page, app, await L.openSubmission(page, app, c.posted[0], {author: true}));
                });
            }
            await step('editorOfDeclined', async () => {
                await as(c.editor);
                const frame = await L.openSubmission(page, app, c.id);
                return {tour: await L.tour(page, app, frame), title: await L.changeTitle(page, app, frame, ' ulc1ed')};
            });
            await step('revert', () => L.decide(page, app, c.id, 'Revert Decline', {menuKey: c.revertKey}));
            await step('authorAfterRevert', async () => {
                await as(c.author);
                const frame = await L.openSubmission(page, app, c.id, {author: true});
                return {tour: await L.tour(page, app, frame), title: await L.changeTitle(page, app, frame, ' ulc1rev')};
            });
            out.after = L.stored(app, c.id);
        }

        if (MODE === 'way' && app.name === 'ops') {
            await step('revoke', async () => { await as('rvaca'); return L.revokePermission(page, app, c.id, c.name, 'Author'); });
            await step('author', async () => {
                await as(c.author);
                return L.tour(page, app, await L.openSubmission(page, app, c.id, {author: true}));
            });
            out.after = L.stored(app, c.id);
        }
        record(MODE, out);
    } finally {
        await close();
    }
});
