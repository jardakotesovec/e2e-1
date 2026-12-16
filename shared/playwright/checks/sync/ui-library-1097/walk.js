// PR review of pkp/ui-library#1097 (main) and #1099 (ore), for pkp/pkp-lib#14039: a dialog's close
// function closes only that dialog. The two dialogs whose close path the PR moved from
// useModal().closeDialog() to the dialog's own onClose (WorkflowVersionDialogBody), walked through the
// screens on a dataset fleet as the dataset's dbarnes (the suite covers their confirm paths, not Cancel):
//   A. published work's workflow › "Create New Version": Cancel; then Esc; then the form's submit: the
//      window closes each time, and only the submit adds a version node
//   B. (OJS) Submission stage › Submission Files › a file's "Send to Text Editor": Cancel; then
//      "Create New Version" in its picker and Confirm: the window closes each time
// The DOI bulk actions (the PR's own case) are the issue walks under ../../issues/bulk-action-refusal-no-message
// and ../../issues/doi-export-invalid-xml-no-message.
//   PROBE_FEATURE=<dataset feature> PROBE_AGENT=pr PROBE_RUN=head node bin/probe.js all <this file>
// Facts: .reports/<feature>/pr/versions-facts[-<run>]-<app>.json
const {forEachApp, launch, signIn, record, shot, idle} = require('../../../probe');

const PUBLISHED = {ojs: 1, omp: 5, ops: 2};
const T = 15_000;

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js runs on a dataset fleet (fleet-prep --dataset)');
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    const {FileList} = require('../../../pages/SubmissionFilesPages.js');
    const run = process.env.PROBE_RUN ? `-${process.env.PROBE_RUN}` : '';
    const id = PUBLISHED[app.name];
    const facts = {app: app.name, line: app.line || 'main', submission: id};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${JSON.stringify(v).slice(0, 600)}`);
    };
    const {page, close} = await launch(app);
    // the workflow itself is a side modal with role=dialog: each window is read by its name
    let current = 'Create New Version';
    const dialogs = () => page.getByRole('dialog', {name: current, exact: true});
    const closedWithin = async (ms = T) => {
        try {
            await dialogs().first().waitFor({state: 'detached', timeout: ms});
            return true;
        } catch {
            return false;
        }
    };
    const buttons = async () => (await dialogs().last().getByRole('button').allInnerTexts()).map((s) => s.trim()).filter(Boolean);
    try {
        await signIn(page, 'dbarnes');
        const frame = new WorkflowPage(page, app.contextPath);
        await frame.gotoEditorial(id);
        const openCreate = async () => {
            const link = await frame.revealPublicationEntry('Create New Version').then(() => frame.createNewVersionLink().first());
            await link.click();
            await dialogs().last().waitFor({timeout: T});
            await idle(page);
            return {title: (await dialogs().last().innerText()).replace(/\s+/g, ' ').slice(0, 160), buttons: await buttons()};
        };
        const nodesBefore = await frame.versionNodes().count();

        const a1 = await openCreate();
        await dialogs().last().getByRole('button', {name: 'Cancel', exact: true}).click();
        a1.closed = await closedWithin();
        a1.nodesAfter = await frame.versionNodes().count();
        a1.workflowStillOpen = await frame.versionNodes().first().isVisible();
        fact('A1 Create New Version, Cancel', a1);

        const a2 = await openCreate();
        await page.keyboard.press('Escape');
        a2.closed = await closedWithin();
        a2.workflowStillOpen = await frame.versionNodes().first().isVisible();
        fact('A2 Create New Version, Escape', a2);
        if (!a2.workflowStillOpen) await frame.gotoEditorial(id);
        if (!a2.closed) await dialogs().last().getByRole('button', {name: 'Cancel', exact: true}).click();

        const a3 = await openCreate();
        const submit = a3.buttons.find((b) => !/^(Cancel|Close)$/.test(b));
        a3.pressed = submit;
        await dialogs().last().getByRole('button', {name: submit, exact: true}).click();
        a3.closed = await closedWithin(30_000);
        await idle(page);
        a3.nodesBefore = nodesBefore;
        a3.nodesAfter = await frame.versionNodes().count();
        a3.windowsNow = await dialogs().count();
        await shot(page, `versions-A3${run}`).catch(() => {});
        fact('A3 Create New Version, submit', a3);

        if (app.name === 'ojs') {
            await frame.selectStage('Submission');
            const files = new FileList(page, frame, 'Submission Files');
            const name = (await files.rows().first().innerText()).split('\n')[0].trim();
            current = 'Send File to Text Editor';
            const openSend = async () => {
                await files.choose(files.rows().first(), 'Send to Text Editor');
                await page.locator('select[name="sendToVersion"]').waitFor({timeout: 30_000});
                return {
                    file: name,
                    options: await page.locator('select[name="sendToVersion"] option').evaluateAll((os) => os.map((o) => `${o.value}:${o.textContent.trim()}`)),
                    buttons: await buttons(),
                };
            };
            const b1 = await openSend();
            await dialogs().last().getByRole('button', {name: 'Cancel', exact: true}).click();
            b1.closed = await closedWithin();
            b1.workflowStillOpen = await files.rows().first().isVisible();
            fact('B1 Send to Text Editor, Cancel', b1);

            const b2 = await openSend();
            await page.locator('select[name="sendToVersion"]').selectOption('create');
            await dialogs().last().getByRole('button', {name: 'Confirm', exact: true}).click();
            b2.closed = await closedWithin(30_000);
            await idle(page);
            b2.url = page.url().replace(/^https?:\/\/[^/]+/, '');
            b2.windowsNow = await dialogs().count();
            await shot(page, `versions-B2${run}`).catch(() => {});
            fact('B2 Send to Text Editor, Create New Version, Confirm', b2);
        }
    } catch (e) {
        fact('error', String(e && e.message).slice(0, 500));
        await shot(page, `versions-error${run}`).catch(() => {});
    } finally {
        record(`versions-facts${run}`, facts);
        await close();
    }
});
