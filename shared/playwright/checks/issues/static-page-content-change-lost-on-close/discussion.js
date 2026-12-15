// Issue report docs/issues/U09-A19-static-page-content-change-lost-on-close.md (U09 A19):
// the discussion windows, walked through the screens on PKP's default test dataset (a dataset
// fleet, harness.md "Dataset fleets") as `dbarnes`. On stable-3_5_0 they are legacy forms
// ("Add discussion" and a discussion's "Add Message"); on main the Vue "Tasks & Discussions"
// window, the control. OJS submission 3 and OMP submission 7 at Copyediting, OPS submission 1
// at Production (lib.js DISCUSSION). The kit builds nothing. Fact keys follow the report's steps:
//   47.    `dbarnes` opens the workflow at the stage
//   48–50. 3.5: "Add discussion", text in "Message" only, the window's "Close"
//   51.    "Add discussion" again, text in "Message" only, a press on the shaded page beside it
//   52.    "Add discussion" again: what "Message" holds, what "Discussions" lists
//   c.     the control: "Subject" typed instead, then "Close" (the question; "Cancel" keeps it)
//   53.    a discussion saved: the participant ticked, "Subject", "Message", "OK"
//   54–56. the discussion opened, "Add Message", text typed, the window's "Close"
//   57.    the discussion opened again: the messages listed
//   main:  m47–m50 the stage's "Tasks & Discussions" › "Add", text in the message only, "Close":
//          whether the window asks before it closes
// Each question met is answered "Cancel" first (what stays is read), then "OK".
//
// `neighbour` as the script's argument (3.5, a fresh reset; what the fix must leave alone):
//   n1  an untouched "Add discussion", its "Close"      n2  the same, a press beside it
//   n3  a saved discussion opened, "Add Message" untouched, "Close"
//   n4  a saved discussion opened and closed untouched (no reply form)
//
// Reset first:  npm run fleet-prep -- --feature <feature> --dataset <n> --reset
// Run (main):   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/static-page-content-change-lost-on-close/discussion.js
// Run (3.5):    PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 PROBE_FEATURE=<feature>-3_5 PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/issues/static-page-content-change-lost-on-close/discussion.js [neighbour]
// Facts: .reports/<feature>/<id>/discussion-facts[-<run>]-<app>.json (discussion-neighbour…)
const {forEachApp, launch, signIn, screen, shot, record, idle} = require('../../../probe');
const L = require('./lib');

const {T, sleep, flat} = L;
const NEIGHBOUR = process.argv[2] === 'neighbour';
const TEXT = 'u09ir1 a long message typed and not saved';
const SUBJECT = 'u09ir1 discussion';
const FIRST = 'u09ir1 first message';
const REPLY = 'u09ir1 reply typed and not saved';

forEachApp(async (app) => {
    const w = L.DISCUSSION[app.name];
    const is35 = app.line === 'stable-3_5_0';
    const factsName = NEIGHBOUR ? 'discussion-neighbour' : 'discussion-facts';
    const fact = (k, v) => { record(factsName, {[k]: v}, {merge: true}); console.log('[discussion]', app.name, k, JSON.stringify(v).slice(0, 600)); };
    const snap = async (name) => { record(name, await screen(page)); await shot(page, name).catch(() => {}); };
    const {page} = await launch(app);
    const errs = L.scriptErrors(page);
    await signIn(page, 'dbarnes', {contextPath: app.contextPath});                    // 47

    if (!is35) {
        // main: the Vue window (the control).
        const {TasksDiscussionsPanel, ItemWindow} = require('../../../pages/TasksDiscussionsPages.js');
        const panel = new TasksDiscussionsPanel(page, app.contextPath, {title: `${w.stage} Tasks & Discussions`});
        await panel.gotoEditorial(w.id, w.menuKey);
        const add = await panel.openAdd();                                               // m48
        await add.typeMessage(TEXT);                                                     // m49
        fact('m49-typed', {message: await add.messageText(), name: await add.nameField().inputValue()});
        await snap('a19d-m49-typed');
        const browser = [];
        page.on('dialog', async (d) => { browser.push({type: d.type(), message: d.message()}); await d.dismiss(); });
        await add.root.getByRole('button', {name: 'Close', exact: true}).first().click();  // m50
        await sleep(1500);
        const warning = page.getByRole('dialog', {name: 'Warning', exact: true}).last();
        const asked = await warning.isVisible().catch(() => false);
        const out = {asked, browser, windowOpen: await add.root.isVisible().catch(() => false)};
        if (asked) {
            out.text = flat(await warning.innerText(), 300);
            out.buttons = (await warning.getByRole('button').allInnerTexts()).map((t) => flat(t)).filter(Boolean);
            await snap('a19d-m50-asked');
            const keep = warning.getByRole('button', {name: /^(Cancel|No)$/}).first();
            if (await keep.count()) {
                await keep.click();
                await sleep(800);
                out.afterKeep = {windowOpen: await add.root.isVisible().catch(() => false), message: await add.messageText().catch(() => null)};
            }
        }
        fact('m50-close', out);
        fact('scriptErrors-all', errs);
        return;
    }

    /** Close a window by `how` ('close' or 'beside'); a question is answered "Cancel", the text read, then "OK". */
    async function leave(key, win, form, how, read) {
        const act = (opts) => (how === 'beside' ? L.pressBeside(page, form, opts) : L.closeWindow(page, win.close, form, opts));
        const c = await act({answer: 'cancel'});
        fact(key, c);
        if (!c.closed) {
            fact(`${key}-kept`, read ? await read() : true);
            fact(`${key}-ok`, await act({}));
        }
        await sleep(600);
    }

    await L.openWorkflow35(page, app, w);
    fact('47-rows', await L.discussionRows(page));

    if (NEIGHBOUR) {
        let win = await L.openAddDiscussion35(page);                                       // n1
        await leave('n1-untouched-close', win, win.form, 'close');
        win = await L.openAddDiscussion35(page);                                           // n2
        await leave('n2-untouched-beside', win, win.form, 'beside');
        win = await L.openAddDiscussion35(page);                                           // a saved discussion
        await win.form.locator('label', {hasText: w.otherName}).locator('input[type="checkbox"]').first().check();
        await win.form.locator('input[name="subject"]').fill(SUBJECT);
        await L.typeInEditor(page, win.id, FIRST);
        const resp = page.waitForResponse((r) => /update-?query/i.test(r.url()), {timeout: 30_000}).catch(() => null);
        await win.form.getByRole('button', {name: /^(Save|OK)$/}).last().click();
        const r = await resp;
        await sleep(1500);
        await idle(page);
        fact('n-saved', {status: r ? r.status() : null, rows: await L.discussionRows(page)});
        let d = await L.openDiscussion35(page, SUBJECT);                                    // n3
        await d.dialog.getByText(/Add Message/i).first().click();
        const note = d.dialog.locator('form#noteForm').last();
        await note.waitFor({timeout: 30_000});
        await L.messageEditor(page, note);
        await leave('n3-reply-untouched-close', d, note, 'close');
        d = await L.openDiscussion35(page, SUBJECT);                                        // n4
        const discussionForm = d.dialog.locator('form').first();
        fact('n4-forms', await d.dialog.locator('form').evaluateAll((fs) => fs.map((f) => f.id || f.className)));
        await leave('n4-discussion-untouched-close', d, (await discussionForm.count()) ? discussionForm : d.dialog, 'close');
        fact('scriptErrors-all', errs);
        return;
    }

    // 48–50: "Add discussion", "Message" only, "Close"
    let win = await L.openAddDiscussion35(page);
    fact('48-window', {
        heading: flat(await win.dialog.getByRole('heading').first().innerText().catch(() => null)),
        participants: await win.form.locator('label').filter({has: page.locator('input[type="checkbox"]')}).evaluateAll((ls) => ls.map((l) => `${l.querySelector('input').checked ? '[x]' : '[ ]'} ${l.innerText.replace(/\s+/g, ' ').trim()}`)),
        fields: await win.form.locator('label, legend').allInnerTexts().then((a) => a.map((t) => flat(t, 60)).filter(Boolean).slice(0, 12)),
    });
    await L.typeInEditor(page, win.id, TEXT);                                              // 49
    fact('49-typed', {message: await L.editorText(page, win.form.locator('textarea[name="comment"]')), subject: await win.form.locator('input[name="subject"]').inputValue()});
    await snap('a19d-49-typed');
    await leave('50-close', win, win.form, 'close', () => L.editorText(page, win.form.locator('textarea[name="comment"]')));
    fact('50-rows', await L.discussionRows(page));

    win = await L.openAddDiscussion35(page);                                               // 51
    await L.typeInEditor(page, win.id, TEXT);
    await leave('51-beside', win, win.form, 'beside', () => L.editorText(page, win.form.locator('textarea[name="comment"]')));

    win = await L.openAddDiscussion35(page);                                               // 52
    fact('52-reopened', {message: await L.editorText(page, win.form.locator('textarea[name="comment"]')), rows: await L.discussionRows(page)});
    await snap('a19d-52-reopened');

    // c: "Subject" typed instead, then "Close"
    await win.form.locator('input[name="subject"]').click();
    await page.keyboard.type('u09ir1');
    await win.dialog.getByRole('heading').first().click().catch(() => {});
    await leave('c-subject-close', win, win.form, 'close', () => win.form.locator('input[name="subject"]').inputValue());

    // 53: a discussion saved
    win = await L.openAddDiscussion35(page);
    await win.form.locator('label', {hasText: w.otherName}).locator('input[type="checkbox"]').first().check();
    await win.form.locator('input[name="subject"]').fill(SUBJECT);
    await L.typeInEditor(page, win.id, FIRST);
    const resp = page.waitForResponse((r) => /update-?query/i.test(r.url()), {timeout: 30_000}).catch(() => null);
    await win.form.getByRole('button', {name: /^(Save|OK)$/}).last().click();
    const r = await resp;
    await sleep(1500);
    await idle(page);
    fact('53-saved', {status: r ? r.status() : null, rows: await L.discussionRows(page)});

    // 54–56: the discussion, "Add Message", text, "Close"
    let d = await L.openDiscussion35(page, SUBJECT);
    if (!d) { fact('54-no-row', await L.discussionRows(page)); return; }
    fact('54-notes', await L.discussionNotes(d.dialog));
    const addMessage = d.dialog.getByText(/Add Message/i).first();
    fact('54-add-message', flat(await addMessage.innerText().catch(() => null)));
    await addMessage.click();
    const note = d.dialog.locator('form#noteForm').last();
    await note.waitFor({timeout: 30_000});
    const noteId = await L.messageEditor(page, note);
    fact('55-forms-in-window', await d.dialog.locator('form').evaluateAll((fs) => fs.map((f) => f.id || f.className)));
    await L.typeInEditor(page, noteId, REPLY);
    fact('55-typed', await L.editorText(page, note.locator('textarea[name="comment"]')));
    await snap('a19d-55-typed');
    await leave('56-close', d, note, 'close', () => L.editorText(page, note.locator('textarea[name="comment"]')));

    // 57: the discussion again
    d = await L.openDiscussion35(page, SUBJECT);
    fact('57-notes', d ? await L.discussionNotes(d.dialog) : null);
    fact('57-reply-form-open', d ? await d.dialog.locator('form#noteForm').isVisible().catch(() => false) : null);
    await snap('a19d-57-reopened');
    fact('scriptErrors-all', errs);
});
