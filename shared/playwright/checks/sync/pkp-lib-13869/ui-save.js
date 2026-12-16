// PR review round 2 — pkp/pkp-lib#13869 (issue pkp/pkp-lib#13526), head 31402fa6a3 (round 3: aea276a3da,
// on the screens of pkp/pkp-lib#13524, run `uisave3`): the unchanged "Save Changes" driven through the screens rather than the API. The response form sends every form
// language ('' for an empty one) and the rich-text box re-serialises the stored HTML, so an editor
// who opens "View" and presses "Save" may send a body that differs from the stored one in form only.
//
// Steps (OJS; a scratch journal "<t>" with English and French forms, its manager, an author who
// submits, one completed review):
//   request    the manager sends the request (API)
//   submit     the author submits through the card's window, English only (French left empty)
//   save1      the manager opens the row's "View" and presses "Save" without changing anything
//   save2      the same again (the stored shape is now the form's own)
//   bilingual  the author's response replaced by a bilingual one (API, as round 1's walk), then
//              "View" › "Save" unchanged through the screens
// After each: the PUT body the screen sent, the response as stored, and the count of "modified"
// events (1073741864).
//
//   PROBE_FEATURE=pr13869 PROBE_AGENT=<run> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13869/ui-save.js
// Reads fixed when: every save adds no "modified" event.
const {forEachApp, launch, signIn, signOut, idle, record, shot, apiAs, sql, tag} = require('../../../probe');
const {AuthorResponseTable, AuthorResponseCard, AuthorResponseWindow} = require('../../../../../apps/ojs/playwright/pages/AuthorResponsePages.js');

forEachApp(async (app) => {
    const t = tag('r13869u');
    const facts = {libPkp: require('child_process').execFileSync('git', ['-C', `${app.root}/lib/pkp`, 'rev-parse', '--short=10', 'HEAD'], {encoding: 'utf8'}).trim(), steps: {}};
    const step = (name, v) => { facts.steps[name] = v; console.log(`[${app.name}:${name}]`, JSON.stringify(v).slice(0, 1500)); };
    await app.api.createContext({
        tag: t,
        context: {name: `PR13869u ${t}`, primaryLocale: 'en', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
        users: [
            {username: `${t}mg`, givenName: 'Mona', familyName: 'Manager', email: `${t}mg@mail.test`, roles: ['manager']},
            {username: `${t}au`, givenName: 'Ada', familyName: 'Author', email: `${t}au@mail.test`, roles: ['author']},
            {username: `${t}rv`, givenName: 'Rex', familyName: 'Reviewer', email: `${t}rv@mail.test`, roles: ['externalReviewer']},
        ],
    });
    const S = await app.api.createSubmission({
        tag: `${t}s`, context: t, submitter: `${t}au`, title: `UiSave ${t}`, decisions: ['sendExternalReview'],
        reviewRounds: [{reviewers: [{username: `${t}rv`, status: 'completed', confirmed: true, recommendation: 'pendingRevisions', comments: 'Please add a control group.'}]}],
    });
    const sid = S.submissionId;
    const round = S.reviewRounds[0].id;
    const base = `/index.php/${t}`;
    const R = `reviews/${sid}/${round}/authorResponse`;
    const modified = () => Number(sql(app, `select count(*) from event_log where assoc_type = 1048585 and assoc_id = ${sid} and event_type = 1073741864`));
    const stored = () => sql(app, `select s.locale || '=' || coalesce(s.setting_value, '<null>') from review_round_author_response_settings s join review_round_author_responses r on r.response_id = s.response_id where r.review_round_id = ${round} and s.setting_name = 'authorResponse' order by s.locale`).split('\n').filter(Boolean);

    const {page, close} = await launch(app);
    const sent = [];
    page.on('request', (r) => { if (/authorResponse/.test(r.url()) && ['POST', 'PUT'].includes(r.method())) sent.push({method: r.method(), body: r.postData()}); });
    const wf = app.url(`${base}/en/dashboard/editorial?workflowSubmissionId=${sid}`);
    try {
        await signIn(page, `${t}mg`, {contextPath: t});
        await page.goto(wf); await idle(page);
        step('request', (await apiAs(page, 'POST', `${R}/requestResponse`, {submissionId: sid, reviewRoundId: round, subject: 'Please respond', body: '<p>Please respond.</p>', locale: 'en'})).status());
        await signOut(page);

        await signIn(page, `${t}au`, {contextPath: t});
        await page.goto(app.url(`${base}/en/dashboard/mySubmissions?workflowSubmissionId=${sid}`)); await idle(page);
        const card = new AuthorResponseCard(page);
        await card.expectVisible();
        await card.submitButton().click();
        const aw = new AuthorResponseWindow(page);
        await aw.expectOpen();
        await aw.typeBody('We added a control group.');
        await aw.authorCheckbox('Ada Author').check();
        await aw.submitButton().click();
        await aw.expectClosed(); await idle(page);
        step('submit', {sent: sent.splice(0), stored: stored(), modified: modified()});
        await signOut(page);

        await signIn(page, `${t}mg`, {contextPath: t});
        const saveUnchanged = async (name) => {
            await page.goto(wf); await idle(page);
            const table = new AuthorResponseTable(page);
            await table.expectVisible();
            // Since pkp/pkp-lib#13524's screens: "View Response" opens a read-only view; "Modify Response" ›
            // "Modify Author Response" opens the form, whose "Save Changes" sends the save.
            await table.viewResponseButton('Ada Author').click();
            const ew = new AuthorResponseWindow(page, {editor: true});
            await ew.expectOpen();
            const form = await ew.openModify();
            await idle(page);
            await shot(page, `${name}-${app.name}`);
            const enabled = await form.submitButton().isEnabled();
            if (enabled) {
                await form.submitButton().click();
                await form.expectClosed(); await idle(page);
            } else {
                await form.cancelButton().click();
            }
            step(name, {saveEnabled: enabled, sent: sent.splice(0), stored: stored(), modified: modified()});
        };
        await saveUnchanged('save1');
        await saveUnchanged('save2');

        const rid = Number(sql(app, `select response_id from review_round_author_responses where review_round_id = ${round}`));
        const ada = Number(sql(app, `select author_id from authors where publication_id = (select current_publication_id from submissions where submission_id = ${sid}) order by seq, author_id limit 1`));
        const before = modified();
        const put = await apiAs(page, 'PUT', `${R}/${rid}`, {submissionId: sid, reviewRoundId: round, responseId: rid, authorResponse: {en: '<p>We added a <strong>control group</strong>.</p>', fr_CA: '<p>Groupe témoin ajouté.</p>'}, associatedAuthorIds: [ada]});
        step('bilingualApi', {status: put.status(), modifiedAdded: modified() - before, stored: stored()});
        await saveUnchanged('bilingual');
    } finally {
        await close();
    }
    record(`ui-save-${app.name}`, facts);
});
