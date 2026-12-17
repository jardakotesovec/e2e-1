// PR review walk — pkp/pkp-lib#14059 + pkp/ojs#6292 (issue pkp/pkp-lib#13526, "minor improvements PRs"),
// taslangraham, head 2ad71107c7 (base 98a63c7a36; round 2 644c7c4fd4, run `head2`). The PR moves the author-response "View changes" window
// from SubmissionReviewEventLogGridHandler::viewReviewChange (which looked the entry up by logEntryId) to a
// new SubmissionEventLogGridHandler::viewGenericSubmissionChange.
//
// Steps (OJS; a scratch journal "<t>", its manager, an author who submits, one completed review):
//   request  the manager sends the author-response request
//   submit   the author submits "Alpha" (submitted line)
//   edit     the manager saves "Bravo" (modified line)
//   windowsA every "View changes" link of the History grid, opened by the URL the grid gives it
//   confirm  the manager marks the response confirmed (a newer line with no generic data)
//   windowsB the same links again
//   screen   the submitted line's "View changes" opened through Activity Log › History
//
//   PROBE_FEATURE=pr14059 PROBE_AGENT=<head|base> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-14059/walk.js
// Reads fixed when: windowsA and windowsB both show "Alpha" for the submitted line and "Bravo" for the modified one.
const {forEachApp, launch, signIn, signOut, idle, record, shot, apiAs, sql, tag} = require('../../../probe');

const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

forEachApp(async (app) => {
    const t = tag('r14059');
    const facts = {libPkp: require('child_process').execFileSync('git', ['-C', `${app.root}/lib/pkp`, 'rev-parse', '--short=10', 'HEAD'], {encoding: 'utf8'}).trim(), steps: {}};
    const step = (name, v) => { facts.steps[name] = v; console.log(`[${app.name}:${name}]`, JSON.stringify(v).slice(0, 1500)); };
    await app.api.createContext({
        tag: t,
        context: {name: `PR14059 ${t}`, primaryLocale: 'en', supportedLocales: ['en'], supportedFormLocales: ['en'], supportedSubmissionLocales: ['en']},
        users: [
            {username: `${t}mg`, givenName: 'Mona', familyName: 'Manager', email: `${t}mg@mail.test`, roles: ['manager']},
            {username: `${t}au`, givenName: 'Ada', familyName: 'Author', email: `${t}au@mail.test`, roles: ['author']},
            {username: `${t}rv`, givenName: 'Rex', familyName: 'Reviewer', email: `${t}rv@mail.test`, roles: ['externalReviewer']},
        ],
    });
    const S = await app.api.createSubmission({
        tag: `${t}s`, context: t, submitter: `${t}au`, title: `Log ${t}`, decisions: ['sendExternalReview'],
        reviewRounds: [{reviewers: [{username: `${t}rv`, status: 'completed', confirmed: true, ...(app.name === 'ojs' ? {recommendation: 'pendingRevisions'} : {}), comments: 'Please add a control group.'}]}],
    });
    const sid = S.submissionId;
    const round = S.reviewRounds[0].id;
    const pub = Number(sql(app, `select current_publication_id from submissions where submission_id = ${sid}`));
    const ada = Number(sql(app, `select author_id from authors where publication_id = ${pub} order by seq, author_id limit 1`));
    const base = `/index.php/${t}`;
    const wf = app.url(`${base}/en/dashboard/editorial?workflowSubmissionId=${sid}`);
    const {page, close} = await launch(app);
    const call = async (m, p, body) => { const r = await apiAs(page, m, p, body); let b; try { b = await r.json(); } catch (e) { b = (await r.text()).slice(0, 300); } return {status: r.status(), body: b}; };
    const R = `reviews/${sid}/${round}/authorResponse`;

    // Every "View changes" link of the History grid, opened by the URL the grid itself carries.
    const windows = async () => {
        const grid = await page.request.get(app.url(`${base}/$$$call$$$/grid/event-log/submission-event-log-grid/fetch-grid?submissionId=${sid}`));
        const content = String((await grid.json().catch(() => ({}))).content || '');
        const urls = [...new Set((content.replace(/\\\//g, '/').replace(/&amp;/g, '&').match(/https?:[^"' ]*view-(?:review|generic-submission)-change[^"' ]*/g) || []))];
        const out = [];
        for (const u of urls) {
            const id = Number((u.match(/logEntryId=(\d+)/) || [])[1]);
            const type = Number(sql(app, `select event_type from event_log where log_id = ${id}`));
            const r = await page.request.get(u);
            const j = await r.json().catch(async () => ({raw: (await r.text()).slice(0, 300)}));
            out.push({logEntryId: id, type, endpoint: (u.match(/view-[a-z-]+-change/) || [])[0], status: j.status, text: strip(j.content).slice(0, 300)});
        }
        return out;
    };
    const newest = () => sql(app, `select log_id || ':' || event_type from event_log where assoc_type = 1048585 and assoc_id = ${sid} order by date_logged desc, log_id desc limit 3`).split('\n');

    try {
        await signIn(page, `${t}mg`, {contextPath: t});
        await page.goto(wf); await idle(page);
        step('request', (await call('POST', `${R}/requestResponse`, {submissionId: sid, reviewRoundId: round, subject: 'Please respond', body: '<p>Please respond.</p>', locale: 'en'})).status);
        await signOut(page);

        await signIn(page, `${t}au`, {contextPath: t});
        await page.goto(app.url(`${base}/en/dashboard/mySubmissions?workflowSubmissionId=${sid}`)); await idle(page);
        const sub = await call('POST', R, {submissionId: sid, reviewRoundId: round, authorResponse: {en: '<p>Alpha response text.</p>'}, associatedAuthorIds: [ada]});
        step('submit', {status: sub.status, id: sub.body && sub.body.id});
        const rid = sub.body && sub.body.id;
        await signOut(page);

        await signIn(page, `${t}mg`, {contextPath: t});
        await page.goto(wf); await idle(page);
        // A second apart, so date_logged orders the lines.
        await page.waitForTimeout(1100);
        step('edit', (await call('PUT', `${R}/${rid}`, {submissionId: sid, reviewRoundId: round, responseId: rid, authorResponse: {en: '<p>Bravo response text.</p>'}, associatedAuthorIds: [ada]})).status);
        step('newestA', newest());
        step('windowsA', await windows());

        await page.waitForTimeout(1100);
        step('confirm', (await call('PUT', `${R}/${rid}/confirmation`, {markAs: 'confirmed'})).status);
        step('newestB', newest());
        step('windowsB', await windows());
        // An entry of another submission asked for under this one's id: refused.
        const foreign = Number(sql(app, `select log_id from event_log where assoc_type = 1048585 and assoc_id <> ${sid} order by log_id desc limit 1`));
        const fr = await page.request.get(app.url(`${base}/$$$call$$$/grid/event-log/submission-event-log-grid/view-generic-submission-change?submissionId=${sid}&logEntryId=${foreign}`));
        const fj = await fr.json().catch(async () => ({raw: (await fr.text()).slice(0, 200)}));
        step('foreign', {logEntryId: foreign, status: fj.status, text: strip(fj.content).slice(0, 200)});

        // Through the screens: Activity Log › History › the submitted line's "View changes".
        await page.goto(wf); await idle(page);
        await page.getByRole('button', {name: 'Activity Log'}).click();
        const hist = page.locator('[id^="component-grid-eventlog-submissioneventloggrid"]').first();
        await hist.waitFor({timeout: 30_000});
        const line = hist.locator('tr.gridRow').filter({hasText: /author response was submitted|An author response/i}).first();
        await line.locator('a.show_extras').click();
        await line.locator('xpath=following-sibling::tr[1]').getByText('View changes').click();
        await page.waitForTimeout(3000); await idle(page);
        const dlg = page.getByRole('dialog').last();
        await shot(page, `screen-submitted-${app.name}`);
        const alert = await page.locator('.pkp_modal_panel, [role="alertdialog"], .ui-dialog').last().innerText().catch(() => '');
        step('screen', {dialog: strip(await dlg.innerHTML().catch(() => '')).slice(0, 400), other: alert.slice(0, 300)});
    } finally {
        await close();
    }
    record(`walk-${app.name}`, facts);
});
