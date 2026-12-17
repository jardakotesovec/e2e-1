// PR review check — pkp/pkp-lib#14044 "[Author Response] Delete modal wording and table fixes",
// ui-library#1100 (main) / #1101 (ore): "View Response" pressed the moment it shows on the editor's
// "Author Response" table. Scratch journal, one round with a submitted response; 5 plain loads, then
// 2 with the participants fetch held 3 s. A failed press logs "TypeError: Cannot read properties of
// null (reading 'authors')" in the probe's crashes and opens no view.
// 2026-12-17, OJS main: head 8db26ebe 5/5 failed; base fcbbc4f834 2/5 failed; head + fix.diff 0/7.
// 2026-12-17, round 2 head 5e824cb3 (fix.diff in the PR): 0/7 failed, 7/7 opened.
// Run: S4TAG=<label> PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/ui-library-1100/early-view.js
const {forEachApp, launch, signIn, record, idle, tag, sql, apiAs} = require('../../../probe');
forEachApp(async (app) => {
    const {AuthorResponseTable, AuthorResponseWindow} = require('../../../../../apps/ojs/playwright/pages/AuthorResponsePages');
    const {WorkflowPage} = require('../../../pages/WorkflowPage');
    const t = tag('s4' + (process.env.S4TAG || ''));
    const mgr = `${t}mgr`, rv = `${t}rv`, au1 = `${t}au1`;
    await app.api.createContext({tag: t, review: {defaultReviewPublicVisibility: true}, users: [
        {username: mgr, roles: ['manager'], givenName: 'Max', familyName: 'Manager'},
        {username: rv, roles: ['externalReviewer'], givenName: 'Rae', familyName: 'Viewer'},
        {username: au1, roles: ['author'], givenName: 'Ada', familyName: 'One', email: `${au1}@mail.test`},
    ]});
    const r0 = await app.api.createSubmission({tag: `${t}d`, context: t, submitter: au1, title: `S4 ${t}`,
        decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: rv, status: 'completed', confirmed: true}]}]});
    const S = {id: r0.submissionId, round: r0.reviewRounds[0].id};
    S.pub = Number(sql(app, `select current_publication_id from submissions where submission_id = ${S.id}`));
    S.authorIds = sql(app, `select author_id from authors where publication_id = ${S.pub} order by seq, author_id`).split('\n').filter(Boolean).map(Number);
    const out = {tag: t, S, tries: []};
    const {page, close} = await launch(app);
    const table = new AuthorResponseTable(page); const wf = new WorkflowPage(page, t); const view = new AuthorResponseWindow(page, {editor: true});
    try {
        await signIn(page, mgr, {contextPath: t}); await wf.gotoEditorial(S.id); await idle(page);
        out.request = (await apiAs(page, 'POST', `reviews/${S.id}/${S.round}/authorResponse/requestResponse`, {subject: 'R', body: '<p>Please respond.</p>', locale: 'en', cc: [], bcc: [], attachments: []})).status();
        await signIn(page, au1, {contextPath: t});
        await page.goto(app.url(`/index.php/${t}/en/dashboard/mySubmissions?workflowSubmissionId=${S.id}`)); await idle(page);
        out.respond = (await apiAs(page, 'POST', `reviews/${S.id}/${S.round}/authorResponse/`, {authorResponse: {en: '<p>Answer</p>'}, associatedAuthorIds: [S.authorIds[0]]})).status();
        await signIn(page, mgr, {contextPath: t});
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        for (let i = 0; i < 7; i++) {
            const hold = i >= 5;
            if (hold) await page.route('**/api/v1/submissions/*/participants/3*', async (route) => { await new Promise((r) => setTimeout(r, 3000)); await route.continue(); });
            await page.goto(app.url(`/index.php/${t}/en/user/profile`)); await idle(page);
            errors.length = 0;
            await page.goto(app.url(`/index.php/${t}/en/dashboard/editorial?workflowSubmissionId=${S.id}&workflowMenuKey=workflow_3_${S.round}`));
            const btn = table.viewResponseButton('Ada One');
            await btn.waitFor({timeout: 30000});
            await btn.click();
            await page.waitForTimeout(4000);
            out.tries.push({i, hold, opened: await view.modal().count(), errors: [...errors]});
            console.log(`[s4] ${JSON.stringify(out.tries.at(-1))}`);
            await page.keyboard.press('Escape').catch(() => {});
            if (hold) await page.unrouteAll({behavior: 'ignoreErrors'});
        }
    } catch (e) { out.error = e.message.slice(0, 600); console.log('[s4] ERROR', out.error); }
    finally { record('s4' + (process.env.S4TAG || ''), out); await close(); }
});
