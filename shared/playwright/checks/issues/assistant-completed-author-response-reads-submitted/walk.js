// Kept walk for docs/issues/pkp-lib-14098-assistant-completed-author-response-reads-submitted.md
// (pkp/pkp-lib#14098; spec U30, register A17). On PKP's default test dataset (a dataset fleet), OJS,
// submission 13 (author lkumiega, Review Round 1, three complete reviews, revisions requested). The kit
// builds nothing. A press's workflow has no "Author Response" table (spec U30, OMP1) and a preprint
// server has no review stage, so both are skipped.
//
// MODE=walk (default), the report's Steps:
//   1 admin gives svogt "Funding coordinator" (the dataset has none); 2 lkumiega submits the response;
//   3 dbarnes assigns svogt to the review stage; 4 dbarnes modifies the response; 5 dbarnes marks it
//   complete, and the editor's own view and table are read (the control); 6 svogt reads the "Author
//   Response" table; 7 svogt opens "View Response".
// MODE=prep, for the neighbour check, after a walk: dbarnes accepts the submission and assigns mfritz
//   as Copyeditor on Copyediting.
// MODE=nb, read-only, after prep, with a fix in and out: svogt's row menu, table button and view; the
//   author's card, view and data; whether mfritz, whose role has no review stage, is told of the completion.
// On a stable line the script records that the round has no card and no table.
//
//   npm run fleet-prep -- --feature <feature> --dataset <n> --reset        (PKP_E2E_LINE=stable-3_5_0 for 3.5)
//   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/assistant-completed-author-response-reads-submitted/walk.js
// Facts: .reports/<feature>/<id>/facts-<mode>[-<run>]-ojs.json
const {forEachApp, launch, signIn, screen, shot, record, note} = require('../../../probe');
const H = require('./lib.js');

const MODE = process.env.MODE || 'walk';
const ROUND = {entry: 'Review Round 1'};

forEachApp(async (app) => {
    if (app.name !== 'ojs') {
        note(`${app.name}: no "Author Response" table, nothing to walk`);
        return;
    }
    const c = H.CASE;
    const ctx = {contextPath: app.contextPath};
    const o = {line: app.line || 'main', mode: MODE, steps: {}};
    const {page, close} = await launch(app);
    const step = async (key, fn) => {
        try {
            o.steps[key] = await fn();
        } catch (e) {
            o.steps[key] = {error: H.flat(e.message, 400)};
            await shot(page, `${MODE}-${key}-error`).catch(() => {});
        }
        console.log(`[${MODE}] ${key}: ${JSON.stringify(o.steps[key])}`);
        return o.steps[key];
    };
    /** A user's own browser, so each one's traffic is read apart. */
    const as = async (username, fn) => {
        const b = await launch(app);
        try {
            const data = H.listen(b.page, c.id);
            await signIn(b.page, username, ctx);
            return await fn(b.page, data);
        } finally {
            await b.close();
        }
    };
    /** What the assistant reads: the table, the row's menu, the view. */
    const assistantReads = (key) => as(c.assistant.username, async (p, data) => {
        await H.openWorkflow(p, app, c.id, ROUND);
        const table = await H.readTable(p);
        const statusBox = await H.statusBox(p);
        record(`${MODE}-${key}-table`, await screen(p));
        await shot(p, `${MODE}-${key}-table`);
        const menu = await H.rowMenu(p, c.author.name);
        const win = await H.openView(p, c.author.name);
        const view = win ? await H.readView(win) : null;
        if (win) await shot(p, `${MODE}-${key}-view`);
        return {table, statusBox, menu, view, sent: data()};
    });
    try {
        if (MODE === 'walk') {
            await step('s1Role', async () => {
                await signIn(page, 'admin');
                return H.giveRoleAsAdmin(page, app, c.assistant);
            });
            await step('s2Respond', async () => {
                await signIn(page, c.author.username, ctx);
                await H.openWorkflow(page, app, c.id, {dashboard: 'mySubmissions', ...ROUND});
                const before = await H.readCard(page);
                const statusBox = await H.statusBox(page);
                const submitted = await H.submitResponse(page, c.text);
                return {statusBox, before, submitted, after: await H.readCard(page)};
            });
            await step('s3Assign', async () => {
                await signIn(page, c.editor.username, ctx);
                await H.openWorkflow(page, app, c.id, ROUND);
                return H.assignAs(page, app, c.assistant);
            });
            await step('s3AssistantBefore', async () => assistantReads('s3'));
            await step('s4Modify', async () => {
                await H.openWorkflow(page, app, c.id, ROUND);
                const table = await H.readTable(page);
                const win = await H.openView(page, c.author.name);
                if (!win) return {table, view: null};
                const form = await win.openModify();
                await form.typeBody(c.added);
                return {table, save: await form.saveChanges()};
            });
            await step('s5Complete', async () => {
                const win = new (H.ARP().AuthorResponseWindow)(page, {editor: true});
                if (!(await win.modal().count())) return {view: null, table: await H.readTable(page)};
                const status = await win.markAsComplete();
                await H.sleep(1500);
                const view = await H.readView(win);
                await shot(page, 'walk-s5-view');
                await win.cancel();
                await H.openWorkflow(page, app, c.id, ROUND);
                const table = await H.readTable(page);
                record('walk-s5-table', await screen(page));
                await shot(page, 'walk-s5-table');
                return {status, view, table};
            });
            await step('s6s7Assistant', async () => assistantReads('s6'));
        } else if (MODE === 'prep') {
            await step('accept', async () => {
                const {walkDecisionWizard} = require('../../../../../apps/omp/playwright/pages/ReviewStagePages.js');   // the decision page is the same on a journal
                await signIn(page, c.editor.username, ctx);
                const modal = await H.openWorkflow(page, app, c.id, ROUND);
                await modal.getByRole('button', {name: 'Accept Submission', exact: true}).click();
                await page.getByRole('heading', {level: 1}).filter({hasText: /Accept/}).first().waitFor({timeout: H.T});
                await walkDecisionWizard(page);
                return {accepted: true};
            });
            await step('assignCopyeditor', async () => {
                await H.openWorkflow(page, app, c.id);
                return H.assignAs(page, app, c.copyeditor);
            });
        } else {
            await step('assistant', async () => assistantReads('assistant'));
            await step('author', async () => as(c.author.username, async (p, data) => {
                await H.openWorkflow(p, app, c.id, {dashboard: 'mySubmissions', ...ROUND});
                const card = await H.readCard(p);
                const statusBox = await H.statusBox(p);
                let view = null;
                if (card && card.view) {
                    const {AuthorResponseCard, AuthorResponseWindow} = H.ARP();
                    await new AuthorResponseCard(p).viewButton().click();
                    view = await H.readView(new AuthorResponseWindow(p));
                }
                return {card, statusBox, view, sent: data()};
            }));
            await step('copyeditor', async () => as(c.copyeditor.username, async (p, data) => {
                const modal = await H.openWorkflow(p, app, c.id);
                return {opened: H.flat(await modal.innerText(), 300), table: await H.readTable(p), sent: data()};
            }));
        }
    } finally {
        record(`facts-${MODE}`, o);
        await close();
    }
});
