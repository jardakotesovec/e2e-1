// Kept verification probe for ui-library#1094 (main) and #1095 (ore), pkp-lib#13901: the reader comments store
// (src/frontend/components/PkpComments/usePkpCommentsStore.js) now requests `comments/public` on page load only for
// the versions whose count (`commentsCountPerPublication`, approved comments plus the signed-in reader's own pending
// ones) is above zero. This counts the GET …/comments/public requests a page load sends and reads what the comments
// block shows. Run at the PR head (main, then ore with PKP_E2E_LINE=ore):
//   PROBE_FEATURE=sync PROBE_AGENT=cr node bin/probe.js ojs shared/playwright/checks/sync/ui-library-1094/comment-requests.js
//   a0  a visitor opens an article with no comments                               (expect 0 requests, the empty prompt)
//   a1  a visitor opens an article with one approved comment                       (expect 1 request, the comment)
//   p0  a visitor opens an article whose only comment is pending                   (expect 0 requests, nothing shown)
//   p1  that comment's writer opens it signed in                                   (expect 1 request, their pending comment)
//   n1  a signed-in reader posts the first comment on an article with none          (the comment appears, pending)
//   e0  the same no-comment article under the Eidos theme (pkp-comments-section)    (the request #1094 does not touch)
//   e1  the one-comment article under Eidos, its Comments tab opened                (the comment)
//   ep0/ep1  Eidos, an article whose only comment is pending: a visitor, then its writer signed in
//   en1 Eidos, the signed-in reader posts the first comment on an article with none
// Round 1 (986694c87b) left Eidos's PkpCommentsSection store requesting on every view (e0, the review's item 1);
// round 2 (9b63820689) gives it the same condition, and every leg here reads as expected.
// No assertions: the session judges.
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const {forEachApp, launch, signIn, signOut, shot, record, idle, tag} = require('../../../probe');
const log = (...a) => console.log(...a);

forEachApp(async (app) => {
    const {ArticleCommentsPage} = require(path.join(ROOT, `apps/${app.name}/playwright/pages/ReaderCommentsPages.js`));
    const T = tag('cr1094');
    const u = (k, roles) => ({username: `${T}${k}`, givenName: k, familyName: 'Probe', email: `${T}${k}@mail.test`, roles});
    const users = [u('mg', ['manager']), u('au', ['author']), u('ra', ['reader']), u('rb', ['reader'])];
    await app.api.createContext({tag: T, enablePublicComments: true, users});
    const approved = `Approved comment ${T}.`, pending = `Pending comment ${T}.`, first = `First comment ${T}.`;
    const mk = (k, userComments = []) => app.api.createSubmission({tag: `${T}${k}`, context: T, submitter: `${T}au`,
        title: `Article ${k} ${T}`, published: true, userComments});
    const none = await mk('n');
    const one = await mk('o', [{user: `${T}rb`, text: approved, approved: true}]);
    const pend = await mk('p', [{user: `${T}ra`, text: pending, approved: false}]);
    const fresh = await mk('f');
    record('seed', {T, none: none.submissionId, one: one.submissionId, pend: pend.submissionId, fresh: fresh.submissionId});

    const {page, close} = await launch(app);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 300)));
    let reqs = [];
    page.on('request', (r) => {
        if (/\/api\/v1\/comments\/public/.test(r.url()) && r.method() === 'GET') reqs.push(r.url().replace(/^.*\/api\/v1\//, ''));
    });
    const lp = new ArticleCommentsPage(page, T);
    const block = async () => page.evaluate(() => {
        const el = document.querySelector('#public-comments, .article-tab-comments, [class*="comments" i]');
        return el ? el.innerText.trim().replace(/\s+/g, ' ').slice(0, 400) : null;
    });
    const leg = async (key, submissionId, after) => {
        reqs = [];
        await lp.goto(submissionId);
        await idle(page);
        await page.waitForTimeout(1500);
        const r = {requests: [...reqs], block: await block()};
        if (after) Object.assign(r, await after());
        r.pageErrors = errors.splice(0);
        await shot(page, key).catch(() => {});
        record(key, r);
        log(key, JSON.stringify(r));
        return r;
    };
    try {
        await leg('a0', none.submissionId);
        await leg('a1', one.submissionId, async () => ({shown: await page.getByText(approved).count()}));
        await leg('p0', pend.submissionId, async () => ({shown: await page.getByText(pending).count()}));
        await signIn(page, `${T}ra`);
        await leg('p1', pend.submissionId, async () => ({shown: await page.getByText(pending).count()}));
        await leg('n1-before', fresh.submissionId);
        reqs = [];
        await lp.box().fill(first);
        await lp.submitButton().click();
        await page.getByText(first).first().waitFor({timeout: 15000}).catch(() => {});
        const n1 = {requests: [...reqs], shown: await page.getByText(first).count(), block: await block(), pageErrors: errors.splice(0)};
        record('n1', n1);
        log('n1', JSON.stringify(n1));
        await signOut(page);

        // Eidos: a second journal on the theme main ships; skipped where the line has no Eidos (ore).
        const E = `${T}e`;
        const eidos = await app.api.createContext({tag: E, enablePublicComments: true, plugins: {eidostheme: {enabled: true}}, theme: 'eidos',
            users: [{...u('mg', ['manager']), username: `${E}mg`, email: `${E}mg@mail.test`}, {...u('au', ['author']), username: `${E}au`, email: `${E}au@mail.test`},
                {...u('ra', ['reader']), username: `${E}ra`, email: `${E}ra@mail.test`},
                {...u('rb', ['reader']), username: `${E}rb`, email: `${E}rb@mail.test`}]})
            .then(() => true, (e) => (log('eidos skipped', String(e.message || e).slice(0, 200)), false));
        let eNone, eOne, ePend, eFresh;
        if (eidos) {
            const mkE = (k, userComments = []) => app.api.createSubmission({tag: `${E}${k}`, context: E, submitter: `${E}au`,
                title: `Article ${k} ${E}`, published: true, userComments});
            eNone = await mkE('n');
            eOne = await mkE('o', [{user: `${E}rb`, text: approved, approved: true}]);
            ePend = await mkE('p', [{user: `${E}ra`, text: pending, approved: false}]);
            eFresh = await mkE('f');
            lp.contextPath = E;
        }
        if (eidos) {
            await leg('e0', eNone.submissionId);
            await leg('e1', eOne.submissionId, async () => {
                const tab = page.getByRole('tab', {name: /Comments/});
                const tabs = await tab.count();
                if (tabs) await tab.first().click();
                await page.waitForTimeout(1000);
                return {tabs, shown: await page.getByText(approved).count(), afterTabRequests: [...reqs]};
            });
            const openTab = async () => {
                const tab = page.getByRole('tab', {name: /Comments/});
                if (await tab.count()) await tab.first().click();
                await page.waitForTimeout(1000);
            };
            await leg('ep0', ePend.submissionId, async () => (await openTab(), {shown: await page.getByText(pending).count()}));
            await signIn(page, `${E}ra`);
            await leg('ep1', ePend.submissionId, async () => (await openTab(), {shown: await page.getByText(pending).count()}));
            await leg('en1-before', eFresh.submissionId, openTab);
            reqs = [];
            const panel = page.locator('.article-tab-comments');
            await panel.locator('textarea').first().fill(first);
            await panel.getByRole('button', {name: /Submit|Comment/}).last().click();
            await page.getByText(first).first().waitFor({timeout: 15000}).catch(() => {});
            const en1 = {requests: [...reqs], shown: await page.getByText(first).count(), block: await block(), pageErrors: errors.splice(0)};
            await shot(page, 'en1').catch(() => {});
            record('en1', en1);
            log('en1', JSON.stringify(en1));
        }
    } finally {
        await close();
    }
});
