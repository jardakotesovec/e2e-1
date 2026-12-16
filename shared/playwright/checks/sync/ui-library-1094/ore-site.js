// Kept verification probe for ui-library#1095 (pkp-lib#13901 on `ore`) on the ORE site install (ORE's own theme,
// `../pkp-e2e-sec/ore-site/README.md`): counts the GET …/comments/public requests an article page sends on load, with
// the Comments tab closed, and after the tab is opened; reads whether the comments show. Run at the PR head and at the
// `ore` pointer, the ORE site rebuilt each time (setup.js):
//   PKP_E2E_LINE=ore-site PROBE_FEATURE=ore-site PROBE_AGENT=cr node bin/probe.js ojs shared/playwright/checks/sync/ui-library-1094/ore-site.js
//   o0  a visitor opens an article with no comments                (expect 0 requests at the head)
//   o1  a visitor opens an article with one approved comment        (requests, the comment in the tab)
//   op0 a visitor opens an article whose only comment is pending    (expect 0 at the head, nothing shown)
//   op1 its writer, signed in                                       (requests, their pending comment)
//   on1 the signed-in reader posts the first comment on an article with none (the comment appears)
// No assertions: the session judges.
const {forEachApp, launch, signIn, shot, record, idle, tag} = require('../../../probe');
const log = (...a) => console.log(...a);

forEachApp(async (app) => {
    const T = tag('ore1095');
    const approved = `Approved comment ${T}.`, pending = `Pending comment ${T}.`, first = `First comment ${T}.`;
    const mk = (k, userComments = []) => app.api.createSubmission({tag: `${T}${k}`, context: 'ore', submitter: 'author.alex',
        title: `Article ${k} ${T}`, published: true, userComments});
    const none = await mk('n');
    const one = await mk('o', [{user: 'author.bea', text: approved, approved: true}]);
    const pend = await mk('p', [{user: 'reader.rosa', text: pending, approved: false}]);
    const fresh = await mk('f');
    record('seed', {T, none: none.submissionId, one: one.submissionId, pend: pend.submissionId, fresh: fresh.submissionId});

    const {page, close} = await launch(app);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 300)));
    let reqs = [];
    page.on('request', (r) => {
        if (/\/api\/v1\/comments\/public/.test(r.url()) && r.method() === 'GET') reqs.push(r.url().replace(/^.*\/api\/v1\//, ''));
    });
    const url = (id) => `/index.php/ore/article/view/${id}`;
    const openTab = async () => {
        const c = page.locator('#public-comments');
        const tab = page.getByRole('tab', {name: /Comments/}).or(page.getByRole('link', {name: /^\s*Comments/})).first();
        if (await tab.count()) await tab.click().catch(() => {});
        await page.waitForTimeout(1500);
        return {panelVisible: await c.isVisible().catch(() => null)};
    };
    const leg = async (key, id, text) => {
        reqs = [];
        await page.goto(url(id));
        await idle(page);
        await page.waitForTimeout(1500);
        const r = {onLoad: [...reqs], panelVisibleOnLoad: await page.locator('#public-comments').isVisible().catch(() => null),
            commentComponents: await page.locator('#public-comments, #mobileComments').count()};
        Object.assign(r, await openTab());
        r.afterTab = [...reqs];
        if (text) r.shown = await page.getByText(text).filter({visible: true}).count();
        r.pageErrors = errors.splice(0);
        await shot(page, key).catch(() => {});
        record(key, r);
        log(key, JSON.stringify(r));
    };
    try {
        await leg('o0', none.submissionId);
        await leg('o1', one.submissionId, approved);
        await leg('op0', pend.submissionId, pending);
        await signIn(page, 'reader.rosa');
        await leg('op1', pend.submissionId, pending);
        await leg('on1-before', fresh.submissionId);
        reqs = [];
        const box = page.locator('#public-comments textarea').first();
        await box.fill(first);
        await page.locator('#public-comments').getByRole('button', {name: /Submit/}).first().click();
        await page.getByText(first).first().waitFor({timeout: 15000}).catch(() => {});
        const on1 = {requests: [...reqs], shown: await page.getByText(first).filter({visible: true}).count(), pageErrors: errors.splice(0)};
        await shot(page, 'on1').catch(() => {});
        record('on1', on1);
        log('on1', JSON.stringify(on1));
    } finally {
        await close();
    }
});
