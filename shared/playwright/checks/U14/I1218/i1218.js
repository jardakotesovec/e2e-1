// U14 claim check, chunk I1218 (housekeeping incidental, 2026-12-18): with public comments
// on, an article published with the version stage "Author's Original" shows an empty
// comments section under the Default Theme and logs a page error (the comments data is
// printed as JSON into a single-quoted attribute, article_details.tpl:299 `|json_encode`,
// and the stage name's apostrophe ends it; U76 A65 under Eidos).
// Spec: docs/specs/U14-reader-comments-and-moderation.md — Rule 3 (3a, 3b, 3c), Rule 4 (4a,
// 4b); footnotes d, f, pr13242.
//
// Seeds its own scratch journal (public comments on; a manager, an editor, a section
// editor, an author, two readers) and drives, signed out and per level:
//   vor    published Version of Record 1.0 (seed), two approved comments and a pending
//          one: the two blocks, "All Comments (N)" and its scroll, both "Sign in to leave a
//          comment" buttons, the Login round trip, the box per level, the sidebar count
//          after a submit, after deleting an own pending and an own approved comment
//   many   published, 26 approved comments: the order box / comments / "Show 1 more comments"
//   vor2   published 1.0 with comments; the manager publishes 1.1 (Create New Version,
//          Version of Record): the parts, the accordion, the closed notice, the older
//          part's menus and a report filed from it, the older version's own address
//   ao     published on screen as "Author's Original"           (the incidental)
//   aovor  published "Author's Original" 1.0, then a Version of Record (AO earlier)
//   vorao  seeded VoR 1.0 with approved comments, then an "Author's Original" version
//   draft  never published: the manager's preview of its article page
// "Published Manuscript Under Review" is not driven: its publish asks for an associated
// review round (r1/r2 2026-12-18: refused on a seed without one, and on a version after a
// Version of Record the round is greyed); Version of Record is the stage end without an
// apostrophe.
// Each article page read records the comments element as the server sent it, the page
// errors and console errors of the load, the blocks (readBlocks) and screen().
// On OMP and OPS: the side menu (3c) with comments on and off, manager / editor /
// section editor; a published item's page with comments on (no blocks, no page error;
// OPS publishes a seed as "Author's Original").
//
//   PROBE_FEATURE=U14 PROBE_AGENT=cci1218h PROBE_RUN=r1 PROBE_NOTES_FEATURE=U14 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U14/I1218/i1218.js
//   … PROBE_RUN=r2 … (a second run seeds its own journal); the same for omp and ops.
// Outputs: .reports/U14/cci1218h/ (i1218-*-<run>-<app>.json, shots). State between the
// script's own steps: outFile('i1218-state'). No other script or env part.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, serverLog} =
    require('../../../probe');

const T = 30_000;
const RUN = process.env.PROBE_RUN || 'r0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[i1218]', new Date().toISOString().slice(11, 19), RUN, ...a);
const BOX_LABEL = 'What do you think about this publication? Type your comments here.';

// ---------------------------------------------------------------------------- reading helpers
async function textOf(locator) {
    try {
        if ((await locator.count()) === 0) return null;
        return (await locator.first().innerText()).trim();
    } catch { return null; }
}
async function state(locator) {
    const count = await locator.count().catch(() => 0);
    if (!count) return {count};
    const el = locator.first();
    return {count, visible: await el.isVisible().catch(() => null), enabled: await el.isEnabled().catch(() => null), text: (await el.innerText().catch(() => '')).trim()};
}

/** The landing page's two comments blocks as data (K2's reader, with the part order). */
async function readBlocks(page) {
    const section = page.locator('#public-comments');
    const out = {sectionCount: await section.count()};
    if (!out.sectionCount) return out;
    out.sectionText = flat(await section.first().innerText().catch(() => null), 1500);
    out.heading = await textOf(section.locator('h2'));
    out.parts = [];
    for (const h of await section.getByRole('heading', {level: 3}).all()) {
        const button = h.getByRole('button');
        out.parts.push({label: (await h.innerText()).trim(), expanded: await button.getAttribute('aria-expanded').catch(() => null)});
    }
    out.regions = [];
    for (const region of await section.getByRole('region').all()) {
        const name = await region.getAttribute('aria-label') || await region.evaluate((el) => {
            const id = el.getAttribute('aria-labelledby');
            return id ? (document.getElementById(id)?.innerText || '').trim() : null;
        });
        if (name && !/^Version|^Author(?:'s)? Original|^Published Manuscript|^Unassigned/.test(name)) continue;
        const r = {
            name,
            visible: await region.isVisible(),
            box: await state(region.getByRole('textbox', {name: BOX_LABEL})),
            submit: await state(region.getByRole('button', {name: 'Submit', exact: true})),
            loginButton: await state(region.getByRole('button', {name: 'Sign in to leave a comment'})),
            closedNotice: await textOf(region.locator('[class*="PkpCommentsNotificationNotLatest"]')),
            closedNoticeIcon: await region.locator('[class*="PkpCommentsNotificationNotLatest"] svg').count(),
            showMore: await state(region.getByRole('button', {name: /^Show \d+ more comments$/})),
            // What the part holds, top to bottom: which of box / sign-in / notice / comment / show-more comes first.
            order: await region.evaluate((el) => {
                const marks = [];
                const walk = (n) => {
                    for (const c of n.children) {
                        const cls = String(c.className || '');
                        if (c.matches('textarea')) marks.push('box');
                        else if (c.matches('button') && /Sign in to leave a comment/.test(c.innerText)) marks.push('signin');
                        else if (/PkpCommentsNotificationNotLatest/.test(cls)) { marks.push('closed'); continue; }
                        else if (c.matches('article')) { marks.push('comment'); continue; }
                        else if (c.matches('button') && /^Show \d+ more comments$/.test(c.innerText.trim())) marks.push('showmore');
                        walk(c);
                    }
                };
                walk(el);
                return marks.filter((m, i) => !(m === 'comment' && marks[i - 1] === 'comment'));
            }).catch(() => null),
            comments: [],
        };
        for (const article of await region.locator('article').all()) {
            r.comments.push({
                text: await textOf(article.locator('[class*="messageBody"]')),
                author: await textOf(article.locator('[class*="authorName"]')),
                notice: await textOf(article.locator('[class*="NeedsApproval"]')),
                menuButton: await article.getByRole('button').count(),
            });
        }
        out.regions.push(r);
    }
    const sidebar = page.locator('.entry_details .item.comments');
    out.sidebar = {
        count: await sidebar.count(),
        heading: await textOf(sidebar.locator('h2')),
        text: flat(await sidebar.first().innerText().catch(() => null), 300),
        link: await state(sidebar.getByRole('link', {name: /^All Comments/})),
        linkHref: await sidebar.getByRole('link', {name: /^All Comments/}).first().getAttribute('href').catch(() => null),
        loginButton: await state(sidebar.getByRole('button', {name: 'Sign in to leave a comment'})),
    };
    return out;
}

async function scrollState(page) {
    return page.evaluate(() => {
        const el = document.getElementById('public-comments');
        const rect = el ? el.getBoundingClientRect() : null;
        return {hash: location.hash, scrollY: Math.round(window.scrollY), maxScrollY: document.documentElement.scrollHeight - window.innerHeight, top: rect ? Math.round(rect.top) : null, innerHeight: window.innerHeight};
    });
}

/**
 * Open an article's page (or a version's) and read it: response, the comments element as
 * sent, the page errors and console errors of the load, the server log lines, the blocks.
 */
async function readArticle(page, app, ctx, id, name, {version, shotToo = true} = {}) {
    const errors = [];
    const onErr = (e) => errors.push({type: 'pageerror', text: flat(e.message, 300)});
    const onConsole = (m) => { if (m.type() === 'error') errors.push({type: 'console', text: flat(m.text(), 300)}); };
    page.on('pageerror', onErr);
    page.on('console', onConsole);
    const slog = serverLog(app);
    const from = slog.mark();
    const url = version ? `/index.php/${ctx}/article/view/${id}/version/${version}` : `/index.php/${ctx}/article/view/${id}`;
    const response = await page.goto(app.url(url));
    await idle(page);
    await sleep(800);
    const s = await screen(page);
    const body = response ? await response.text().catch(() => '') : '';
    const m = body.match(/<pkp-comments(?:-section)?\b[^>]*>/);
    const o = {
        url: page.url().replace(/^https?:\/\/[^/]+/, ''),
        status: response ? response.status() : null,
        elementAsSent: m ? m[0].slice(0, 1500) : null,
        versionLine: flat(await page.locator('.item.versions, .versions').first().innerText({timeout: 1500}).catch(() => null), 300),
        abstractShown: await page.locator('.item.abstract').first().isVisible().catch(() => false),
        unmounted: await page.evaluate(() => [...document.querySelectorAll('pkp-comments, pkp-scroll-to-comments')].map((e) => e.tagName.toLowerCase())).catch(() => null),
        mainHeadingVisible: await page.getByRole('heading', {name: 'Comments on this publication'}).first().isVisible().catch(() => false),
        blocks: await readBlocks(page),
    };
    page.off('pageerror', onErr);
    page.off('console', onConsole);
    o.errors = errors;
    o.serverLog = slog.since(from, {only: `/${ctx}/`}).map((l) => flat(l, 300));
    record(`i1218-${name}`, {screen: s, read: o});
    if (shotToo) await shot(page, `i1218-${name}`);
    log(name, o.status, 'parts', JSON.stringify((o.blocks.parts || []).map((p) => `${p.label}:${p.expanded}`)), 'errors', errors.length, 'sidebar', o.blocks.sidebar && o.blocks.sidebar.link.text);
    return o;
}

async function openMenu(page, article) {
    await article.getByRole('button').first().click();
    await sleep(300);
    return (await page.getByRole('menuitem').allInnerTexts()).map((s) => s.trim());
}
async function closeMenu(page) { await page.keyboard.press('Escape'); await sleep(200); }

const captureResponse = async (page, predicate, action, timeout = 20_000) => {
    const waiting = page.waitForResponse(predicate, {timeout}).catch((e) => ({error: String(e).slice(0, 200)}));
    await action();
    const r = await waiting;
    if (r.error) return r;
    let body = null;
    try { body = await r.json(); } catch { body = (await r.text().catch(() => '')).slice(0, 300); }
    return {url: r.url().replace(/^https?:\/\/[^/]+/, ''), method: r.request().method(), status: r.status(), body};
};

async function readSideMenu(page) {
    const nav = page.locator('#app-nav, nav[aria-label="Site Navigation"]').first();
    if (!(await nav.count())) return {count: 0};
    return {count: 1, text: flat(await nav.innerText(), 800)};
}
/** The side menu's "Content" group pressed open; its entries. */
async function openContentGroup(page) {
    const nav = page.locator('#app-nav, nav[aria-label="Site Navigation"]').first();
    const group = nav.getByText('Content', {exact: true});
    const count = await group.count();
    if (!count) return {group: 0};
    await group.first().click();
    await sleep(500);
    const entries = await nav.getByRole('region', {name: 'Content'}).getByRole('treeitem').evaluateAll((els) => els.map((li) => li.getAttribute('aria-label') || li.textContent.replace(/\s+/g, ' ').trim())).catch(() => []);
    return {group: count, entries};
}

// ---------------------------------------------------------------------------- workflow helpers
const rightControls = (page) => page.locator('[data-cy="workflow-controls-right"]');

/**
 * On an open Publication page: "Publish" › "Review Publishing Details": the stage chosen by
 * its label, the revision significance when asked, "Don't Assign To An Issue" when the
 * group shows, "Confirm", then "Publish" in the question. Returns what it saw.
 */
async function publishAs(page, ctx, stageLabel, {minor = false} = {}) {
    const {PublicationScreen} = require(path.join(process.env.PKP_SUITE_DIR, 'pages', 'PublicationMetadataPages.js'));
    const pub = new PublicationScreen(page, ctx);
    const o = {stageLabel};
    const panel = await pub.pressPublish();
    const sel = panel.locator('select[name="versionStage"]');
    o.stageOptions = await sel.evaluate((s) => [...s.options].map((x) => ({value: x.value, text: x.innerText.trim()}))).catch(() => null);
    o.stageBefore = await sel.inputValue().catch(() => null);
    const opt = (o.stageOptions || []).find((x) => x.text.startsWith(stageLabel));
    if (opt) await sel.selectOption(opt.value);
    o.stageChosen = await sel.inputValue().catch(() => null);
    const minorSel = panel.locator('select[name="versionIsMinor"]');
    if (await minorSel.isVisible().catch(() => false)) {
        o.minorOptions = await minorSel.evaluate((s) => [...s.options].map((x) => ({value: x.value, text: x.innerText.trim(), disabled: x.disabled}))).catch(() => null);
        await minorSel.selectOption(minor ? 'true' : 'false').catch(() => {});
    }
    await sleep(400);
    // PMUR asks for the review round the version came from (a reka-ui combobox, its listbox portalled).
    const round = panel.getByRole('combobox', {name: 'Associated review round'});
    if (await round.isVisible().catch(() => false)) {
        await round.click();
        const options = page.getByRole('listbox').last().getByRole('option');
        await options.first().waitFor({timeout: T}).catch(() => {});
        o.roundOptions = await options.allInnerTexts().catch(() => null);
        const free = options.filter({hasNot: page.locator('[data-disabled]')}).first();
        if (await free.count()) await free.click(); else await options.first().click().catch(() => {});
        await sleep(400);
        o.roundChosen = flat(await round.innerText().catch(() => null), 120);
    }
    if ((await pub.issueAssignmentGroup(panel).count()) > 0) {
        await panel.getByRole('radio', {name: "Don't Assign To An Issue"}).check();
    }
    o.panel = flat(await panel.innerText().catch(() => null), 900);
    await panel.getByRole('button', {name: 'Confirm', exact: true}).click();
    const question = page.getByRole('dialog').filter({hasText: 'Are you sure you want to publish this?'});
    await question.waitFor({state: 'visible', timeout: T});
    o.question = flat(await question.innerText().catch(() => null), 500);
    const answered = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 60_000}).catch(() => null);
    await question.getByRole('button', {name: 'Publish', exact: true}).click();
    const r = await answered;
    o.publishStatus = r ? r.status() : null;
    await rightControls(page).getByRole('button', {name: /^Unpublish$/}).first().waitFor({timeout: T}).catch(() => { o.noUnpublish = true; });
    await idle(page);
    return o;
}

/** Open a never-published submission's "Title & Abstract" and publish it as `stageLabel`. */
async function publishFirst(page, ctx, sid, stageLabel) {
    const {PublishScreen} = require(path.join(process.env.PKP_SUITE_DIR, 'pages', 'PublishSchedulePages.js'));
    const pub = new PublishScreen(page, ctx);
    await pub.gotoWorkflow(sid);
    const entry = pub.entryLink('Title & Abstract').first();
    if (!(await entry.isVisible().catch(() => false))) await page.getByRole('link', {name: 'Publication', exact: true}).last().click();
    await entry.click();
    await page.getByRole('heading', {name: 'Publication: Title & Abstract'}).first().waitFor({timeout: T});
    await idle(page);
    return publishAs(page, ctx, stageLabel);
}

/** "Create New Version" with the stage chosen by label, then publish it. */
async function newVersion(page, ctx, sid, fromLabel, stageLabel, {minor = false} = {}) {
    const {PublishScreen} = require(path.join(process.env.PKP_SUITE_DIR, 'pages', 'PublishSchedulePages.js'));
    const pub = new PublishScreen(page, ctx);
    const o = {};
    await pub.gotoWorkflow(sid);
    await pub.openVersionEntry(fromLabel, 'Title & Abstract');
    const dialog = await pub.openCreateVersionDialog();
    const sel = dialog.locator('select[name="versionStage"]');
    o.dialogStageOptions = await sel.evaluate((s) => [...s.options].map((x) => ({value: x.value, text: x.innerText.trim()}))).catch(() => null);
    const opt = (o.dialogStageOptions || []).find((x) => x.text.startsWith(stageLabel));
    if (opt) await sel.selectOption(opt.value);
    const minorSel = dialog.locator('select[name="versionIsMinor"]');
    if (await minorSel.isVisible().catch(() => false)) {
        o.dialogMinorOptions = await minorSel.evaluate((s) => [...s.options].map((x) => ({value: x.value, text: x.innerText.trim(), disabled: x.disabled}))).catch(() => null);
        await minorSel.selectOption(minor ? 'true' : 'false').catch(() => {});
    }
    const dround = dialog.getByRole('combobox', {name: 'Associated review round'});
    if (await dround.isVisible().catch(() => false)) {
        await dround.click();
        const options = page.getByRole('listbox').last().getByRole('option');
        await options.first().waitFor({timeout: T}).catch(() => {});
        o.dialogRoundOptions = await options.allInnerTexts().catch(() => null);
        await options.first().click().catch(() => {});
        await sleep(400);
    }
    o.dialog = flat(await dialog.innerText().catch(() => null), 600);
    o.newPublicationId = await pub.confirmVersionDialog(dialog);
    await idle(page);
    await sleep(800);
    // The new version's node: the last version treeitem.
    const nodes = await pub.versionMenuItems().evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.textContent.trim().split('\n')[0]));
    o.versionNodes = nodes;
    const newest = nodes.find((n) => n !== fromLabel && /Unassigned|Author|Version|Published/.test(n)) || nodes[nodes.length - 1];
    o.openedNode = newest;
    await pub.openVersionEntry(newest, 'Title & Abstract');
    o.publish = await publishAs(page, ctx, stageLabel, {minor});
    return o;
}

// ---------------------------------------------------------------------------- the drive
forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const t = tag('u14i1218');
    const st = {tag: t, run: RUN};
    const saveState = () => fs.writeFileSync(outFile('i1218-state.json'), JSON.stringify(st, null, 2));
    const users = [
        {username: `${t}mgr`, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'},
        {username: `${t}ed`, roles: ['editor'], givenName: 'Eddie', familyName: 'Editor'},
        {username: `${t}se`, roles: ['sectionEditor'], givenName: 'Sid', familyName: 'Sectioned'},
        {username: `${t}au`, roles: ['author'], givenName: 'Ada', familyName: 'Author'},
        {username: `${t}rd1`, roles: ['reader'], givenName: 'Rosa', familyName: 'Writer'},
        {username: `${t}rd2`, roles: ['reader'], givenName: 'Rob', familyName: 'Reporter'},
    ].filter((u) => !(app.name === 'ops' && u.roles[0] === 'editor')); // OPS has no "editor" key
    st.context = await app.api.createContext({tag: t, enablePublicComments: true, users});
    const ctx = t;
    const off = `${t}off`;
    st.offContext = await app.api.createContext({tag: off, users: [
        {username: `${off}mgr`, roles: ['manager']}, {username: `${off}se`, roles: ['sectionEditor']}]});
    const sub = (k, extra) => app.api.createSubmission({tag: `${t}${k}`, context: ctx, submitter: `${t}au`, title: `I1218 ${k} ${t}`, ...extra});
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    try {
        if (isOJS) {
            st.vor = await sub('vor', {published: true, userComments: [
                {user: `${t}rd1`, text: 'I1218 approved comment by Rosa.', approved: true},
                {user: `${t}rd2`, text: 'I1218 approved comment by Rob.', approved: true},
                {user: `${t}rd1`, text: 'I1218 pending comment by Rosa.'},
            ]});
            st.many = await sub('many', {published: true, userComments: Array.from({length: 26}, (_, i) => ({user: `${t}rd2`, text: `I1218 bulk ${String(i + 1).padStart(2, '0')}.`, approved: true}))});
            st.vor2 = await sub('vortwo', {published: true, userComments: [
                {user: `${t}rd1`, text: 'I1218 v1 comment by Rosa.', approved: true},
                {user: `${t}rd2`, text: 'I1218 v1 comment by Rob.', approved: true},
            ]});
            // Never published: the manager's preview of its article page.
            st.draft = await sub('draft', {});
            st.ao = await sub('ao', {});
            st.aovor = await sub('aovor', {});
            st.vorao = await sub('vorao', {published: true, userComments: [
                {user: `${t}rd1`, text: 'I1218 VoR comment by Rosa before the AO version.', approved: true},
                {user: `${t}rd2`, text: 'I1218 VoR comment by Rob before the AO version.', approved: true},
            ]});
            saveState();
            const id = (k) => st[k].submissionId;
            log('seeded', ctx, ['vor', 'many', 'vor2', 'draft', 'ao', 'aovor', 'vorao'].map((k) => `${k}=${id(k)}`).join(' '));

            // ── signed out, the Version of Record article: the blocks, the link, the buttons ──
            await signOut(page);
            await readArticle(page, app, ctx, id('vor'), `anon-vor-${RUN}`);
            await loc(page, 'the sidebar "All Comments (N)" link', page.locator('.entry_details .item.comments').getByRole('link', {name: /^All Comments \(\d+\)$/}));
            await loc(page, 'the main block\'s "Sign in to leave a comment"', page.locator('#public-comments').getByRole('button', {name: 'Sign in to leave a comment'}));
            await loc(page, 'the sidebar "Sign in to leave a comment"', page.locator('.entry_details .item.comments').getByRole('button', {name: 'Sign in to leave a comment'}));
            {
                const before = await scrollState(page);
                await page.locator('.entry_details .item.comments').getByRole('link', {name: /^All Comments/}).click();
                await sleep(900);
                record(`i1218-anon-vor-allcomments-${RUN}`, {before, after: await scrollState(page), screen: await screen(page)});
                // The heading closes and reopens its (only) part.
                const header = page.locator('#public-comments').getByRole('heading', {level: 3}).first().getByRole('button');
                await header.click(); await sleep(400);
                const closed = await readBlocks(page);
                await header.click(); await sleep(400);
                const reopened = await readBlocks(page);
                record(`i1218-anon-vor-toggle-${RUN}`, {closed: closed.parts, closedVisible: (closed.regions || []).map((r) => r.visible), reopened: reopened.parts, reopenedVisible: (reopened.regions || []).map((r) => r.visible)});
                // The sidebar's "Sign in to leave a comment": where it goes.
                await page.locator('.entry_details .item.comments').getByRole('button', {name: 'Sign in to leave a comment'}).click();
                await page.waitForURL(/login/, {timeout: T});
                await idle(page);
                record(`i1218-anon-vor-sidebar-signin-${RUN}`, {url: page.url().replace(/^https?:\/\/[^/]+/, ''), screen: await screen(page)});
                // The main block's button → Login → sign in as rd1 → back on the article.
                await page.goto(app.url(`/index.php/${ctx}/article/view/${id('vor')}`));
                await idle(page);
                await page.locator('#public-comments').getByRole('button', {name: 'Sign in to leave a comment'}).click();
                await page.waitForURL(/login/, {timeout: T});
                await idle(page);
                const loginUrl = page.url().replace(/^https?:\/\/[^/]+/, '');
                const loginScreen = await screen(page);
                await page.locator('input#username').fill(`${t}rd1`);
                await page.locator('input#password').evaluate((el) => el.removeAttribute('maxlength'));
                await page.locator('input#password').fill(app.users.getPassword(`${t}rd1`));
                await page.locator('form#login button[type="submit"]').click();
                await page.waitForURL((u) => !u.pathname.includes('/login'), {timeout: T});
                await idle(page);
                await sleep(800);
                record(`i1218-anon-vor-login-return-${RUN}`, {loginUrl, loginScreen, landed: page.url().replace(/^https?:\/\/[^/]+/, ''), scroll: await scrollState(page), blocks: await readBlocks(page), screen: await screen(page)});
                await shot(page, `i1218-anon-vor-login-return-${RUN}`, {viewport: true});
            }

            // ── rd1 on vor: own pending counted in the part, not in the sidebar; submit; deletes ──
            {
                const b0 = await readArticle(page, app, ctx, id('vor'), `rd1-vor-${RUN}`);
                const box = page.locator('#public-comments').getByRole('textbox', {name: BOX_LABEL});
                await box.fill('I1218 new comment by Rosa.');
                const post = await captureResponse(page, (r) => /\/api\/v1\/comments$/.test(r.url()) && r.request().method() === 'POST', () => page.locator('#public-comments').getByRole('button', {name: 'Submit', exact: true}).click());
                await idle(page); await sleep(600);
                const b1 = await readBlocks(page);
                record(`i1218-rd1-vor-after-submit-${RUN}`, {post, parts: b1.parts, sidebar: b1.sidebar, comments: b1.regions?.[0]?.comments, screen: await screen(page)});
                // Delete the own pending comment (seeded), then the own approved one, reading the sidebar after each.
                const del = async (text, key) => {
                    const art = page.locator('#public-comments article').filter({hasText: text}).first();
                    const items = await openMenu(page, art);
                    await page.getByRole('menuitem', {name: 'Delete Comment'}).click();
                    await sleep(400);
                    const r = await captureResponse(page, (x) => /\/api\/v1\/comments\/\d+$/.test(x.url()) && x.request().method() !== 'GET', () => page.getByRole('dialog').getByRole('button', {name: 'Delete', exact: true}).click());
                    await idle(page); await sleep(600);
                    const b = await readBlocks(page);
                    record(`i1218-rd1-vor-${key}-${RUN}`, {menu: items, request: r, parts: b.parts, sidebar: b.sidebar, comments: b.regions?.[0]?.comments, screen: await screen(page)});
                    return b;
                };
                const b2 = await del('I1218 pending comment by Rosa.', 'delete-pending');
                const b3 = await del('I1218 approved comment by Rosa.', 'delete-approved');
                const b4 = await readArticle(page, app, ctx, id('vor'), `rd1-vor-reload-${RUN}`, {shotToo: false});
                log('3b counts', b0.blocks.sidebar.link.text, b1.sidebar.link.text, b2.sidebar.link.text, b3.sidebar.link.text, b4.blocks.sidebar.link.text);
            }

            // ── the box per level on vor ──
            for (const lv of ['au', 'se', 'ed', 'mgr', 'rd2']) {
                await signIn(page, `${t}${lv}`, {contextPath: ctx});
                await readArticle(page, app, ctx, id('vor'), `${lv}-vor-${RUN}`, {shotToo: lv === 'mgr'});
            }

            // ── many: the order inside the part ──
            await signOut(page);
            await readArticle(page, app, ctx, id('many'), `anon-many-${RUN}`, {shotToo: false});
            {
                // A long page: where "All Comments (N)" puts the main block when the page can scroll that far.
                const before = await scrollState(page);
                await page.locator('.entry_details .item.comments').getByRole('link', {name: /^All Comments/}).click();
                await sleep(900);
                record(`i1218-anon-many-allcomments-${RUN}`, {before, after: await scrollState(page)});
                await shot(page, `i1218-anon-many-allcomments-${RUN}`, {viewport: true});
            }
            await signIn(page, `${t}rd1`, {contextPath: ctx});
            await readArticle(page, app, ctx, id('many'), `rd1-many-${RUN}`, {shotToo: false});

            // ── vor2 before its second version (rd1), and the stage articles before publishing ──
            await readArticle(page, app, ctx, id('vor2'), `rd1-vor2-before-${RUN}`, {shotToo: false});

            // ── the manager publishes: ao (AO), aovor (AO then VoR), vorao (VoR then AO), vor2 1.1 ──
            await signIn(page, `${t}mgr`, {contextPath: ctx});
            const pubs = {};
            const tryStep = async (k, fn) => {
                try { pubs[k] = await fn(); } catch (e) { pubs[k] = {error: flat(e.message, 500), screen: await screen(page).catch(() => null)}; await shot(page, `i1218-publish-${k}-error-${RUN}`).catch(() => {}); }
                record(`i1218-publish-${RUN}`, pubs);
                log('publish', k, JSON.stringify(pubs[k]).slice(0, 300));
            };
            await tryStep('ao', () => publishFirst(page, ctx, id('ao'), "Author's Original"));
            await tryStep('aovor-ao', () => publishFirst(page, ctx, id('aovor'), "Author's Original"));
            await tryStep('aovor-vor', () => newVersion(page, ctx, id('aovor'), "Author's Original 1.0", 'Version of Record'));
            await tryStep('vorao-ao', () => newVersion(page, ctx, id('vorao'), 'Version of Record 1.0', "Author's Original"));
            await tryStep('vor2-11', () => newVersion(page, ctx, id('vor2'), 'Version of Record 1.0', 'Version of Record', {minor: true}));
            // The manager's preview of a never-published article.
            await readArticle(page, app, ctx, id('draft'), `mgr-draft-preview-${RUN}`);

            // ── the stage articles, as the manager (the incidental's read), signed out and as rd1 ──
            for (const who of ['mgr', 'anon', 'rd1']) {
                if (who === 'anon') await signOut(page); else await signIn(page, `${t}${who}`, {contextPath: ctx});
                for (const k of ['ao', 'aovor', 'vorao']) {
                    await readArticle(page, app, ctx, id(k), `${who}-${k}-${RUN}`, {shotToo: who !== 'rd1'});
                }
            }
            // The AO article's earlier-version page of aovor (AO 1.0's own address).
            await signOut(page);
            await readArticle(page, app, ctx, id('aovor'), `anon-aovor-v1-address-${RUN}`, {version: st.aovor.publicationId});

            // ── vor2 with two versions: signed out (parts, accordion), rd1, rd2 (report from the older part) ──
            {
                const v = await readArticle(page, app, ctx, id('vor2'), `anon-vor2-${RUN}`);
                const heads = page.locator('#public-comments').getByRole('heading', {level: 3});
                const older = heads.nth(1).getByRole('button');
                const newer = heads.nth(0).getByRole('button');
                await older.click(); await sleep(500);
                const a = await readBlocks(page);
                await older.click(); await sleep(500);
                const b = await readBlocks(page);
                await newer.click(); await sleep(500);
                const c = await readBlocks(page);
                record(`i1218-anon-vor2-accordion-${RUN}`, {
                    initial: v.blocks.parts,
                    afterOlderPressed: {parts: a.parts, regions: (a.regions || []).map((r) => ({name: r.name, visible: r.visible, closedNotice: r.closedNotice, icon: r.closedNoticeIcon, box: r.box.count, signin: r.loginButton.count, comments: r.comments.length, order: r.order}))},
                    afterOlderPressedAgain: {parts: b.parts, visible: (b.regions || []).map((r) => r.visible)},
                    afterNewerPressed: {parts: c.parts, visible: (c.regions || []).map((r) => r.visible)},
                    screen: await screen(page),
                });
                await older.click(); await sleep(500);
                await shot(page, `i1218-anon-vor2-older-open-${RUN}`);
                await loc(page, 'the older part\'s closed-discussion notice', page.locator('#public-comments [class*="PkpCommentsNotificationNotLatest"]'));
            }
            await signIn(page, `${t}rd1`, {contextPath: ctx});
            await readArticle(page, app, ctx, id('vor2'), `rd1-vor2-after-${RUN}`, {shotToo: false});
            {
                await page.locator('#public-comments').getByRole('heading', {level: 3}).nth(1).getByRole('button').click();
                await sleep(500);
                const b = await readBlocks(page);
                record(`i1218-rd1-vor2-older-open-${RUN}`, {parts: b.parts, regions: b.regions, screen: await screen(page)});
            }
            await signIn(page, `${t}rd2`, {contextPath: ctx});
            await readArticle(page, app, ctx, id('vor2'), `rd2-vor2-${RUN}`, {shotToo: false});
            {
                await page.locator('#public-comments').getByRole('heading', {level: 3}).nth(1).getByRole('button').click();
                await sleep(500);
                const target = page.locator('#public-comments article').filter({hasText: 'I1218 v1 comment by Rosa.'}).first();
                const items = await openMenu(page, target);
                const own = page.locator('#public-comments article').filter({hasText: 'I1218 v1 comment by Rob.'}).first();
                await closeMenu(page);
                const ownItems = await openMenu(page, own);
                await closeMenu(page);
                await openMenu(page, target);
                await page.getByRole('menuitem', {name: 'Report', exact: true}).click();
                await sleep(400);
                const dialog = page.getByRole('dialog');
                const dialogText = flat(await dialog.innerText().catch(() => null), 500);
                await dialog.getByRole('textbox').fill('I1218 report from the older version.');
                const post = await captureResponse(page, (r) => /\/reports$/.test(r.url()) && r.request().method() === 'POST', () => dialog.getByRole('button', {name: 'Submit', exact: true}).click());
                await idle(page); await sleep(600);
                record(`i1218-rd2-vor2-older-report-${RUN}`, {otherMenu: items, ownMenu: ownItems, dialogText, post, dialogsOpen: await page.getByRole('dialog').count(), screen: await screen(page)});
            }
            // The older version's own address, signed in (rd1) and out.
            await readArticle(page, app, ctx, id('vor2'), `rd2-vor2-v1-address-${RUN}`, {version: st.vor2.publicationId});
            await signOut(page);
            await readArticle(page, app, ctx, id('vor2'), `anon-vor2-v1-address-${RUN}`, {version: st.vor2.publicationId});

            // ── the stage articles once more signed out after a reload of the VoR control (no carry-over) ──
            await readArticle(page, app, ctx, id('vor'), `anon-vor-end-${RUN}`, {shotToo: false});
        } else {
            // OMP / OPS: a published item's page with comments on (no blocks; no page error).
            st.item = await sub('item', {published: true});
            saveState();
            await signOut(page);
            const word = app.name === 'omp' ? 'catalog/book' : 'preprint/view';
            const errors = [];
            page.on('pageerror', (e) => errors.push(flat(e.message, 300)));
            const resp = await page.goto(app.url(`/index.php/${ctx}/${word}/${st.item.submissionId}`));
            await idle(page);
            const body = resp ? await resp.text().catch(() => '') : '';
            record(`i1218-anon-item-${RUN}`, {status: resp && resp.status(), commentsElement: (body.match(/<pkp-comments[^>]*>/) || [null])[0], publicComments: await page.locator('#public-comments').count(), version: flat(await page.locator('.item.versions, .versions').first().innerText({timeout: 1500}).catch(() => null), 200), errors, screen: await screen(page)});
            await shot(page, `i1218-anon-item-${RUN}`);
        }

        // ── Rule 3c: the side menu, comments on and off, per level (every app) ──
        for (const [key, c] of [['on', ctx], ['off', off]]) {
            const roles = key === 'on' && app.name !== 'ops' ? ['mgr', 'ed', 'se'] : ['mgr', 'se'];
            for (const role of roles) {
                await signIn(page, `${c}${role}`, {contextPath: c});
                await page.goto(app.url(`/index.php/${c}/dashboard/editorial`));
                await idle(page);
                const s = await screen(page);
                record(`i1218-menu-${key}-${role}-${RUN}`, {url: page.url().replace(/^https?:\/\/[^/]+/, ''), screen: s, sideMenu: await readSideMenu(page), content: await openContentGroup(page)});
                if (role === 'mgr' && key === 'on') await shot(page, `i1218-menu-${key}-${role}-${RUN}`);
            }
        }
        if (isOJS) {
            // The author's own side menu (mySubmissions).
            await signIn(page, `${t}au`, {contextPath: ctx});
            await page.goto(app.url(`/index.php/${ctx}/dashboard/mySubmissions`));
            await idle(page);
            record(`i1218-menu-on-au-${RUN}`, {url: page.url().replace(/^https?:\/\/[^/]+/, ''), screen: await screen(page), sideMenu: await readSideMenu(page), content: await openContentGroup(page)});
        }
        await signOut(page);
        saveState();
    } finally {
        await close();
    }
});
