// PR review check — pkp/pkp-lib#14044 round 2, item 2: the "…" › "Delete" dialog on a completed
// response, read on a submission in review that was never published (its article page answers 404).
// Two scratch journals: reviews publicly visible ("pub") and not ("priv"). Reads the dialog's title
// and body, then cancels. Round 1 (head 8db26ebe): "pub" read "Delete this public response?" /
// "…remove it from the article page…" on the unpublished submission.
// 2026-12-17, OJS main, round 2 heads (ui-library 5e824cb3, pkp-lib d6125afd65): "pub" read "Delete this
// public response?" / "This will delete the response, and it will not appear on the article page. …",
// "priv" "Delete this response?" / "This will delete the response and clear the request. …", both with
// "Delete response" and "Cancel"; no page error.
// Run: S5TAG=<label> PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/ui-library-1100/delete-wording.js
const {forEachApp, launch, signIn, record, idle, tag, sql, apiAs} = require('../../../probe');
forEachApp(async (app) => {
    const {AuthorResponseTable, AuthorResponseWindow} = require('../../../../../apps/ojs/playwright/pages/AuthorResponsePages');
    const out = {cases: []};
    for (const kind of ['pub', 'priv']) {
        const t = tag('s5' + kind + (process.env.S5TAG || ''));
        const mgr = `${t}mgr`, rv = `${t}rv`, au1 = `${t}au1`;
        const c = {kind, tag: t};
        out.cases.push(c);
        await app.api.createContext({tag: t, review: {defaultReviewPublicVisibility: kind === 'pub'}, users: [
            {username: mgr, roles: ['manager'], givenName: 'Max', familyName: 'Manager'},
            {username: rv, roles: ['externalReviewer'], givenName: 'Rae', familyName: 'Viewer'},
            {username: au1, roles: ['author'], givenName: 'Ada', familyName: 'One', email: `${au1}@mail.test`},
        ]});
        const r0 = await app.api.createSubmission({tag: `${t}d`, context: t, submitter: au1, title: `S5 ${t}`,
            decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: rv, status: 'completed', confirmed: true}]}]});
        const S = {id: r0.submissionId, round: r0.reviewRounds[0].id};
        S.pub = Number(sql(app, `select current_publication_id from submissions where submission_id = ${S.id}`));
        S.authorIds = sql(app, `select author_id from authors where publication_id = ${S.pub} order by seq, author_id`).split('\n').filter(Boolean).map(Number);
        c.pubStatus = sql(app, `select status from publications where publication_id = ${S.pub}`);
        const {page, close} = await launch(app);
        const table = new AuthorResponseTable(page); const view = new AuthorResponseWindow(page, {editor: true});
        const errors = []; page.on('pageerror', (e) => errors.push(e.message));
        try {
            await signIn(page, mgr, {contextPath: t});
            await page.goto(app.url(`/index.php/${t}/en/dashboard/editorial?workflowSubmissionId=${S.id}`)); await idle(page);
            c.request = (await apiAs(page, 'POST', `reviews/${S.id}/${S.round}/authorResponse/requestResponse`, {subject: 'R', body: '<p>Please respond.</p>', locale: 'en', cc: [], bcc: [], attachments: []})).status();
            await signIn(page, au1, {contextPath: t});
            await page.goto(app.url(`/index.php/${t}/en/dashboard/mySubmissions?workflowSubmissionId=${S.id}`)); await idle(page);
            c.respond = (await apiAs(page, 'POST', `reviews/${S.id}/${S.round}/authorResponse/`, {authorResponse: {en: '<p>Answer</p>'}, associatedAuthorIds: [S.authorIds[0]]})).status();
            await signIn(page, mgr, {contextPath: t});
            await page.goto(app.url(`/index.php/${t}/en/dashboard/editorial?workflowSubmissionId=${S.id}&workflowMenuKey=workflow_3_${S.round}`)); await idle(page);
            const btn = table.viewResponseButton('Ada One');
            await btn.waitFor({timeout: 30000}); await idle(page);
            await btn.click(); await view.expectOpen();
            c.complete = await view.markAsComplete();
            await view.close().catch(() => page.keyboard.press('Escape'));
            await idle(page);
            c.dateConfirmed = sql(app, `select date_confirmed from review_round_author_responses where review_round_id = ${S.round}`);
            c.articlePage = (await page.request.get(app.url(`/index.php/${t}/article/view/${S.id}`))).status();
            await table.openRowMenu('Ada One');
            await table.menuItem('Delete').click();
            const dialog = page.getByRole('dialog').last();
            await dialog.waitFor({timeout: 30000});
            c.title = (await dialog.getByRole('heading').first().innerText().catch(() => '')).trim();
            c.body = (await dialog.innerText()).replace(/\s+/g, ' ').trim();
            c.buttons = await dialog.getByRole('button').allInnerTexts();
            await page.screenshot({path: `.reports/sync/pr14044r2/delete-${kind}.png`}).catch(() => {});
            await dialog.getByRole('button', {name: 'Cancel', exact: true}).click();
        } catch (e) { c.error = e.message.slice(0, 600); }
        finally { c.errors = errors; console.log(`[s5] ${JSON.stringify(c)}`); await close(); }
    }
    record('s5' + (process.env.S5TAG || ''), out);
});
