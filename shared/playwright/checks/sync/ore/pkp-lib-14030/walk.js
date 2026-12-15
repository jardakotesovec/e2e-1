// pkp/pkp-lib#14030 (the `ore` port of pkp/pkp-lib#13813): the port drops
// `use PKP\publication\PKPPublication;` from api/v1/comments/UserCommentController.php while `ore`'s
// getPublicComments() still names PKPPublication::STATUS_PUBLISHED, so every read of an article's public
// comments answers 500 and the article's page lists none. Takes the steps of
// docs/issues/2026-12-15-pkp-lib-14030-ore.md on PKP's default test dataset, OJS on the `ore` line:
//
//   PKP_E2E_LINE=ore PROBE_FEATURE=ore14030 PROBE_AGENT=w node bin/probe.js ojs shared/playwright/checks/sync/ore/pkp-lib-14030/walk.js
//
// With fix.diff applied in checkouts/ore/ojs/lib/pkp the same run shows the Expected (and `git checkout`
// of the file undoes it). Each step records rather than throws, so the fixed app is read too.
const {forEachApp, launch, signIn, record, shot, idle} = require('../../../../probe');

const T = 30_000;
const EDITOR = 'dbarnes';
const ARTICLE = 17;
const TEXT = 'ore14030 comment by dphillips';
const flat = (s, n = 400) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const PAGES = '../../../../../../apps/ojs/playwright/pages';
const po = () => require(`${PAGES}/ReaderCommentsPages.js`);

/** The article's page: the public list's request and the comments it shows. */
async function landing(page, ctx) {
    const {ArticleCommentsPage} = po();
    const view = new ArticleCommentsPage(page, ctx);
    const list = page
        .waitForResponse((r) => /\/api\/v1\/comments\/public/.test(r.url()) && r.request().method() === 'GET', {timeout: T})
        .catch(() => null);
    await view.goto(ARTICLE);
    const r = await list;
    await idle(page);
    const shown = [];
    for (const article of await view.comments().all()) shown.push(flat(await view.body(article).innerText()));
    return {
        publicRequest: r ? {status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, '')} : null,
        comments: shown,
        block: (await view.mainBlock().count()) ? flat(await view.mainBlock().innerText(), 300) : null,
    };
}

forEachApp(async (app) => {
    if (app.name !== 'ojs') {
        record('skipped', {reason: 'ore is OJS only'});
        return;
    }
    const ctx = app.contextPath;
    const {page, close} = await launch(app);
    const out = {line: app.line || 'main'};
    const step = (name, data) => { out[name] = data; record('walk', out); };
    try {
        const {CommentsSettingsTab, ArticleCommentsPage, CommentsPage} = po();
        // 1. The editor switches public comments on.
        await signIn(page, EDITOR, {contextPath: ctx});
        const tab = new CommentsSettingsTab(page, ctx);
        await tab.goto();
        if (!(await tab.box().isChecked())) await tab.box().check();
        await tab.save();
        step('s1-enabled', true);
        // 2. A reader writes a comment on the article.
        await signIn(page, 'dphillips');
        const reader = new ArticleCommentsPage(page, ctx);
        await reader.goto(ARTICLE);
        await reader.writeComment(TEXT);
        step('s2-written', true);
        // 3. The editor approves it on Content › Comments.
        await signIn(page, EDITOR, {contextPath: ctx});
        const comments = new CommentsPage(page, ctx);
        await comments.goto();
        await comments.viewComment(comments.row(TEXT));
        await comments.setApproval('Approve Comment');
        step('s3-approved', {listedOnCommentsPage: await comments.row(TEXT).count()});
        // 4. A visitor who is not signed in opens the article; then the reader who wrote it.
        await page.context().clearCookies();
        step('s4-visitor', await landing(page, ctx));
        await signIn(page, 'dphillips');
        step('s5-writer', await landing(page, ctx));
        await shot(page, 'end');
    } catch (e) {
        step('error', flat(e && e.message, 600));
        await shot(page, 'error').catch(() => {});
    } finally {
        await close();
    }
});
