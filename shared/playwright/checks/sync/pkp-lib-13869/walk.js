// PR review walk — pkp/pkp-lib#13869 (issue pkp/pkp-lib#13526, "[Author Response] Event logs"),
// draft by taslangraham, head ed42b0b68b (round 2: 31402fa6a3, run `head2`). The six author-response events are written and read back
// as the editors' "History" (Activity Log) shows them, with the "View changes" window of the
// submitted and modified lines.
//
// Steps (OJS and OMP; a scratch context "<t>" with English and French forms, its manager, an
// author who submits, a second contributor without an account, one completed review):
//   request   the manager sends the author-response request (POST .../authorResponse/requestResponse)
//   submit    the author submits a bilingual response naming themself (POST .../authorResponse)
//   editFr    the manager saves the response with only the French text changed (PUT)
//   editEn    the manager saves it with the English text changed and the second contributor ticked too
//   unchanged the manager saves it again with nothing changed
//   confirm   confirmed, confirmed again (a no-op), reverted (PUT .../confirmation)
//   delete    deleted, then deleted again (the second answers 404)
//   history   the History grid's rows (fetch-grid) and every "View changes" window (view-review-change),
//             plus the event_log rows and settings as stored; one window opened through the screens.
//
//   PROBE_FEATURE=pr13869 PROBE_AGENT=<head|base> node bin/probe.js ojs,omp \
//     shared/playwright/checks/sync/pkp-lib-13869/walk.js
// Facts: walk-<app>.json beside the run. Fix tried: fix.diff applied to lib/pkp at the head (run `fix`).
// Reads fixed when: no "modified" line for the unchanged save, and the French-only edit's window shows the French.
const {forEachApp, launch, signIn, signOut, idle, record, shot, apiAs, sql, tag} = require('../../../probe');

const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

forEachApp(async (app) => {
    const t = tag('r13869');
    const facts = {libPkp: require('child_process').execFileSync('git', ['-C', `${app.root}/lib/pkp`, 'rev-parse', '--short=10', 'HEAD'], {encoding: 'utf8'}).trim(), steps: {}};
    const step = (name, v) => { facts.steps[name] = v; console.log(`[${app.name}:${name}]`, JSON.stringify(v).slice(0, 1200)); };
    await app.api.createContext({
        tag: t,
        context: {name: `PR13869 ${t}`, primaryLocale: 'en', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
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
    // A second contributor with no account, as the response's "Authors" boxes list every contributor.
    sql(app, `insert into authors (email, include_in_browse, publication_id, seq, contributor_type) select 'bo${t}@mail.test', 1, ${pub}, 1, contributor_type from authors where author_id = ${ada}`);
    const bo = Number(sql(app, `select author_id from authors where publication_id = ${pub} and author_id <> ${ada} limit 1`));
    sql(app, `insert into author_settings (author_id, locale, setting_name, setting_value) values (${bo}, 'en', 'givenName', 'Bo'), (${bo}, 'en', 'familyName', 'Second')`);
    facts.seed = {sid, round, pub, ada, bo};

    const base = `/index.php/${t}`;
    const wf = app.url(`${base}/en/dashboard/editorial?workflowSubmissionId=${sid}`);
    const {page, close} = await launch(app);
    const call = async (m, p, body) => { const r = await apiAs(page, m, p, body); let b; try { b = await r.json(); } catch (e) { b = (await r.text()).slice(0, 300); } return {status: r.status(), body: b}; };
    const R = `reviews/${sid}/${round}/authorResponse`;
    try {
        await signIn(page, `${t}mg`, {contextPath: t});
        await page.goto(wf); await idle(page);
        step('request', await call('POST', `${R}/requestResponse`, {submissionId: sid, reviewRoundId: round, subject: 'Please respond', body: '<p>Please respond.</p>', locale: 'en'}));
        await signOut(page);

        await signIn(page, `${t}au`, {contextPath: t});
        await page.goto(app.url(`${base}/en/dashboard/mySubmissions?workflowSubmissionId=${sid}`)); await idle(page);
        const sub = await call('POST', R, {submissionId: sid, reviewRoundId: round, authorResponse: {en: '<p>We added a <strong>control group</strong>.</p>', fr_CA: '<p>Groupe témoin ajouté.</p>'}, associatedAuthorIds: [ada]});
        step('submit', {status: sub.status, id: sub.body && sub.body.id});
        const rid = sub.body && sub.body.id;
        await signOut(page);

        await signIn(page, `${t}mg`, {contextPath: t});
        await page.goto(wf); await idle(page);
        step('editFr', (await call('PUT', `${R}/${rid}`, {submissionId: sid, reviewRoundId: round, responseId: rid, authorResponse: {en: '<p>We added a <strong>control group</strong>.</p>', fr_CA: '<p>Nous avons ajouté un groupe témoin.</p>'}, associatedAuthorIds: [ada]})).status);
        step('editEn', (await call('PUT', `${R}/${rid}`, {submissionId: sid, reviewRoundId: round, responseId: rid, authorResponse: {en: '<p>We added a control group and a second cohort.</p>', fr_CA: '<p>Nous avons ajouté un groupe témoin.</p>'}, associatedAuthorIds: [ada, bo]})).status);
        step('saveUnchanged', (await call('PUT', `${R}/${rid}`, {submissionId: sid, reviewRoundId: round, responseId: rid, authorResponse: {en: '<p>We added a control group and a second cohort.</p>', fr_CA: '<p>Nous avons ajouté un groupe témoin.</p>'}, associatedAuthorIds: [ada, bo]})).status);
        step('confirm', (await call('PUT', `${R}/${rid}/confirmation`, {markAs: 'confirmed'})).status);
        step('confirmAgain', (await call('PUT', `${R}/${rid}/confirmation`, {markAs: 'confirmed'})).status);
        step('revert', (await call('PUT', `${R}/${rid}/confirmation`, {markAs: 'reverted'})).status);
        step('delete', (await call('DELETE', `${R}/${rid}`)).status);
        step('deleteAgain', await call('DELETE', `${R}/${rid}`));

        // As stored.
        const rows = sql(app, `select log_id, event_type, message, user_id from event_log where assoc_type = 1048585 and assoc_id = ${sid} and event_type >= 1073741862 and event_type <= 1073741867 order by log_id`).split('\n').filter(Boolean);
        const stored = [];
        for (const row of rows) {
            const [id, type, message, user] = row.split('|');
            const settings = sql(app, `select setting_name || '=' || coalesce(setting_value,'') from event_log_settings where log_id = ${id} order by setting_name`).split('\n');
            stored.push({id: Number(id), type: Number(type), message, user: Number(user), settings});
        }
        step('stored', stored);

        // The History grid as the manager reads it.
        const grid = await page.request.get(app.url(`${base}/$$$call$$$/grid/event-log/submission-event-log-grid/fetch-grid?submissionId=${sid}`));
        const gridJson = await grid.json().catch(() => ({}));
        const gridText = strip(gridJson.content);
        step('historyLines', gridText.match(/(An author response|The author response)[^.]*\./g));
        step('viewChangesLinks', (String(gridJson.content).match(/View changes/g) || []).length);

        const windows = {};
        for (const s of stored) {
            const r = await page.request.get(app.url(`${base}/$$$call$$$/grid/event-log/submission-review-event-log-grid/view-review-change?submissionId=${sid}&logEntryId=${s.id}`));
            const j = await r.json().catch(async () => ({raw: (await r.text()).slice(0, 300)}));
            windows[`${s.type}#${s.id}`] = {status: j.status, text: strip(j.content).slice(0, 600)};
        }
        step('viewChanges', windows);

        // The same through the screens: Activity Log › History › "View changes" on the newest modified line.
        await page.goto(wf); await idle(page);
        await page.getByRole('button', {name: 'Activity Log'}).click();
        const hist = page.locator('[id^="component-grid-eventlog-submissioneventloggrid"]').first();
        await hist.waitFor({timeout: 30_000});
        await shot(page, `history-${app.name}`);
        // Every modified line's window (lines logged in the same second are listed in no fixed order).
        const lines = hist.locator('tr.gridRow').filter({hasText: 'The author response was modified'});
        const n = await lines.count();
        const seen = [];
        for (let i = 0; i < n; i++) {
            const line = lines.nth(i);
            await line.locator('a.show_extras').click();
            await line.locator('xpath=following-sibling::tr[1]').getByText('View changes').click();
            const modal = page.getByRole('dialog').filter({hasText: 'Updated Value'}).last();
            await modal.waitFor({timeout: 30_000});
            await idle(page);
            const text = strip(await modal.innerHTML()).replace(/^.*View Review /, '');
            await shot(page, `view-changes-${i}-${app.name}`);
            seen.push(text.slice(0, 400));
            await modal.getByRole('button', {name: 'Close'}).last().click();
            await modal.waitFor({state: 'hidden', timeout: 15_000}).catch(() => {});
        }
        step('screenWindows', seen);
    } finally {
        await close();
    }
    record(`walk-${app.name}`, facts);
});
