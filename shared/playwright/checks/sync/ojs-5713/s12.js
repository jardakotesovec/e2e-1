// PR review of pkp/ojs#5713 (pkp/pkp-lib#13093), docs/reports/pr-review/2026-12-15-ojs-5713.md.
// S1, item 1: in a scratch journal, D (one version plus a 1.1 draft) and D0 (one version) are
//   published into issue A from the Submission stage; A is unpublished (both return to the
//   Submission stage), both are declined there ("Decline Submission", the decisions endpoint the
//   button calls), and A is published again. Base 4ae0c7c6e3: D stays declined, D0 is published
//   (main's since ojs da7c68874e). Head 56a2b9ebd1: both published, the decline undone.
//   With fix-skip-declined.diff (bin/try-fix.js): both stay declined.
//   Head e9296d3d0a (round 2, the same skip as a filterByStatus): both stay declined, 404,
//   deleted in OAI; A's "Items" (Back Issues) reads 2. With fix-items-skip-declined.diff on top: 0.
// S2: a draft 1.1 assigned to future issue B unscheduled; B's "Items" (base 1, head 0) and preview.
// Reset first: npm run fleet-prep -- --feature sync --apps ojs --reset
// Run: PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/ojs-5713/s12.js
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const {forEachApp, launch, signIn, screen, shot, record, idle, sql, tag, apiAs, serverLog} = require(path.join(ROOT, 'shared/playwright/probe'));

const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const err = (e) => ({error: flat(e && e.message, 300)});

function stored(app, ids) {
    return sql(app, `select s.submission_id, s.status, s.stage_id, s.current_publication_id, p.publication_id, p.version_stage||' '||p.version_major||'.'||p.version_minor, p.status, p.issue_id `
        + `from submissions s join publications p on p.submission_id=s.submission_id where s.submission_id in (${ids.join(',')}) order by 1,5`)
        .split('\n').filter(Boolean)
        .map((r) => { const [sub, subStatus, stage, current, pub, version, status, issue] = r.split('|'); return {sub, subStatus, stage, current, pub, version, status, issue}; });
}

async function api(page, method, p, body) {
    const r = await apiAs(page, method, p, body);
    let j = null;
    try { j = await r.json(); } catch (e) { j = flat(await r.text().catch(() => ''), 300); }
    return {status: r.status(), body: j};
}

forEachApp(async (app) => {
    if (app.name !== 'ojs') return;
    const {IssuesAdmin} = require(path.join(ROOT, 'shared/playwright/pages/IssuesPages.js'));
    const slog = serverLog(app);
    const from = slog.mark();
    const t = tag('rr5713');
    const facts = {tag: t};
    const save = () => record('facts-s12', facts);
    const ctx = await app.api.createContext({
        tag: t,
        users: [{username: `${t}mgr`, roles: ['manager']}, {username: `${t}au`, roles: ['author']}],
        issues: [
            {volume: 1, number: 1, year: 2024, published: true},
            {volume: 1, number: 2, year: 2024, published: true},
            {volume: 2, number: 1, year: 2025},
        ],
    });
    const [A, C, B] = ctx.issues;
    facts.issues = ctx.issues.map((i) => ({id: i.id, volume: i.volume, number: i.number}));
    const nameA = 'Vol. 1 No. 1 (2024)', nameB = 'Vol. 2 No. 1 (2025)';
    const sub = (k, issue) => app.api.createSubmission({tag: `${t}${k}`, context: ctx.path, submitter: `${t}au`, title: `rr5713 ${k}`, submitted: true, published: true, issue: {volume: issue.volume, number: issue.number, year: issue.year}});
    const D = await sub('d', A), D0 = await sub('d0', A), E = await sub('e', C);
    facts.subs = {D: [D.submissionId, D.publicationId, D.stageId, D.status], D0: [D0.submissionId, D0.publicationId, D0.stageId, D0.status], E: [E.submissionId, E.publicationId, E.stageId, E.status]};
    const ids = [D.submissionId, D0.submissionId, E.submissionId];
    facts.storedSeeded = stored(app, ids);
    save();

    const {page, close} = await launch(app);
    const reader = await launch(app);
    try {
        await signIn(page, `${t}mgr`, {contextPath: ctx.path});
        const issues = new IssuesAdmin(page, ctx.path);
        await issues.goto('Back Issues');
        await idle(page);
        // New versions of D and E (draft 1.1)
        facts.versionD = await api(page, 'POST', `submissions/${D.submissionId}/publications/${D.publicationId}/version`, {versionIsMinor: true});
        facts.versionE = await api(page, 'POST', `submissions/${E.submissionId}/publications/${E.publicationId}/version`, {versionIsMinor: true});
        const draftE = facts.versionE.body && facts.versionE.body.id;
        facts.versionD = {status: facts.versionD.status, id: facts.versionD.body && facts.versionD.body.id, err: facts.versionD.status >= 400 ? facts.versionD.body : undefined};
        facts.versionE = {status: facts.versionE.status, id: draftE, err: facts.versionE.status >= 400 ? facts.versionE.body : undefined};
        // S2: E's draft assigned to future issue B, not scheduled
        const put = await api(page, 'PUT', `submissions/${E.submissionId}/publications/${draftE}`, {issueId: B.id});
        facts.s2Assign = {status: put.status, issueId: put.body && put.body.issueId, pubStatus: put.body && put.body.status, err: put.status >= 400 ? put.body : undefined};
        facts.storedAfterVersions = stored(app, ids);
        await issues.goto('Future Issues');
        facts.s2ItemsB = flat(await issues.items('Future Issues', nameB).innerText().catch((e) => `ERR ${e.message}`));
        record('s2-future-issues', await screen(page));
        await shot(page, 's2-future-issues');
        const pv = await page.context().newPage();
        const rB = await pv.goto(app.url(`/index.php/${ctx.path}/issue/view/${B.id}`));
        await idle(pv).catch(() => {});
        facts.s2PreviewB = {status: rB && rB.status(), titles: (await pv.locator('.obj_issue_toc .obj_article_summary .title').allInnerTexts()).map((x) => flat(x, 120))};
        record('s2-preview-b', await screen(pv));
        await shot(pv, 's2-preview-b');
        await pv.close();
        save();

        // S1: unpublish A
        await issues.goto('Back Issues');
        try {
            const q = await issues.openQuestion('Back Issues', nameA, 'Unpublish Issue', 'Are you sure you want to unpublish this published issue?');
            const r = await issues.answer(q, 'OK', /unpublish-issue/);
            facts.unpublish = {status: r && r.status()};
        } catch (e) { facts.unpublish = err(e); }
        facts.storedAfterUnpublish = stored(app, ids);
        facts.itemsAAfterUnpublish = flat(await (async () => { await issues.goto('Future Issues'); return issues.items('Future Issues', nameA).innerText(); })().catch((e) => `ERR ${e.message}`));
        save();
        // Decline D and D0 at their stage
        await idle(page);
        for (const [k, s] of [['D', D], ['D0', D0]]) {
            const st = Number(stored(app, [s.submissionId])[0].stage);
            const decision = st === 1 ? 8 : 6;
            const r = await api(page, 'POST', `submissions/${s.submissionId}/decisions`, {decision, stageId: st});
            facts[`decline${k}`] = {stage: st, decision, status: r.status, err: r.status >= 400 ? r.body : undefined};
        }
        facts.storedAfterDecline = stored(app, ids);
        save();
        // Publish A again
        try {
            await issues.goto('Future Issues');
            const win = await issues.openPublish(nameA);
            await win.mailBox().uncheck();
            await win.ok();
            facts.publish = 'ok';
        } catch (e) { facts.publish = err(e); }
        await idle(page).catch(() => {});
        facts.storedAfterRepublish = stored(app, ids);
        facts.itemsABack = flat(await (async () => { await issues.goto('Back Issues'); return issues.items('Back Issues', nameA).innerText(); })().catch((e) => `ERR ${e.message}`));
        // Reader side
        const rA = await reader.page.goto(app.url(`/index.php/${ctx.path}/issue/view/${A.id}`));
        await idle(reader.page).catch(() => {});
        facts.tocA = {status: rA && rA.status(), titles: (await reader.page.locator('.obj_issue_toc .obj_article_summary .title').allInnerTexts()).map((x) => flat(x, 120))};
        record('s1-toc-a', await screen(reader.page));
        await shot(reader.page, 's1-toc-a');
        for (const [k, s] of [['D', D], ['D0', D0]]) {
            const r = await reader.page.goto(app.url(`/index.php/${ctx.path}/article/view/${s.submissionId}`));
            facts[`article${k}`] = {status: r && r.status(), h1: flat(await reader.page.locator('h1').first().innerText().catch(() => null), 120)};
        }
        facts.oai = {};
        {
            const r = await reader.page.request.get(app.url(`/index.php/${ctx.path}/oai?verb=ListIdentifiers&metadataPrefix=oai_dc`));
            const x = await r.text();
            facts.oai.status = r.status();
            for (const [k, s] of [['D', D], ['D0', D0]]) {
                const m = x.match(new RegExp(`<header([^>]*)>\\s*<identifier>[^<]*article/${s.submissionId}</identifier>`));
                facts.oai[k] = m ? (m[1].trim() || 'live') : 'absent';
            }
        }
        facts.decisions = sql(app, `select submission_id, decision, stage_id from edit_decisions where submission_id in (${ids.join(',')}) order by edit_decision_id`);
        // the workflow's status of D (stored)
        facts.subStatusAfter = sql(app, `select submission_id, status from submissions where submission_id in (${ids.join(',')}) order by 1`);
    } catch (e) {
        facts.fatal = err(e);
    } finally {
        facts.serverLog = slog.since(from, {only: `/${ctx.path}/`});
        save();
        await reader.close();
        await close();
    }
});
