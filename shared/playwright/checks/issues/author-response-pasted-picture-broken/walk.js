// Kept walk for docs/issues/U30-A14-author-response-pasted-picture-broken.md (spec U30, register A14).
// On PKP's default test dataset (a dataset fleet), OJS, submission 1 ("The Signalling Theory
// Dividends", author amwandenga, review round 1 decided, so the author's round shows the "Author
// Response" card):
//   Writing  1-2 amwandenga opens submission 1, Review, Round 1; 3 "Submit Response" on the card (the
//            window, its toolbar); 4 types the text; 5 pastes a picture (clipboard, Ctrl+V);
//            6 ticks "Alan Mwandenga"; 7 "Submit Response"; 8 "View Submitted Response"; 9 reload, again.
//   Reading  10-11 dbarnes opens submission 1, Review, Round 1; 12 "View Response".
//   Modifying 13 "Modify Response" › "Modify Author Response"; 14 pastes a picture; 15 "Save Changes".
// Each step records what it saw (and what it threw) rather than stopping, so the same script shows the
// fix's state in a trial. The stored response is read from the fleet's database as evidence only.
// The kit builds nothing; the script needs only ./lib.js and the kit. A press has no response window
// (U30 OMP1, its own report) and a preprint server no review: OJS only. On stable-3_5_0 there is no
// "Author Response" card: step 2 records the round and the walk ends there.
// WALK_MODE=neighbour runs only the neighbour check for a fix trial: rvaca pastes the same picture into
// Settings › Website › "Appearance" › "Setup" › "Page Footer", a box with an upload address, and the
// picture is uploaded and shown from the site's public files (nothing saved).
// Run:
//   npm run fleet-prep -- --feature <feature> --dataset <n> --reset
//   PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/issues/author-response-pasted-picture-broken/walk.js
//   (3.5: PKP_E2E_LINE=stable-3_5_0 PROBE_RUN=r35 in front, the 3.5 fleet's feature)
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, note, loc, idle, sql, serverLog, outFile} = require('../../../probe');
const K = require('./lib.js');

const MODE = process.env.WALK_MODE || 'steps';
const SUB = 1;
const ROUND = 1;
const TEXT = 'u30ir1214a We thank the reviewers. The figure below shows the revised model.';
const RED = K.png(40, 20, [200, 30, 30]);
const BLUE = K.png(40, 20, [30, 30, 200]);
const AUTHOR_WINDOW = 'Submit Your Response to Reviewer Feedback';

forEachApp(async (app) => {
    if (app.name !== 'ojs') { console.log(`[a14 ${app.name}] no author response window on this app: nothing to walk`); return; }
    const facts = {app: app.name, line: app.line || 'main', mode: MODE};
    const slog = serverLog(app, {match: /./});
    const errs = serverLog(app);
    const {page, close} = await launch(app);
    let n = 0;
    const snap = async (name, extra = {}) => {
        const id = `a14-${MODE}-${String(++n).padStart(2, '0')}-${name}`;
        const s = await screen(page).catch((e) => ({url: page.url(), error: K.flat(e.message)}));
        record(id, {...s, ...extra});
        await shot(page, id).catch(() => {});
    };
    const step = async (key, fn) => {
        try { facts[key] = await fn(); } catch (e) {
            facts[key] = {threw: K.flat(e.message, 400)};
            note(`U30 A14 walk (${app.name}, ${MODE}): step ${key} threw: ${K.flat(e.message, 200)}`);
            await snap(`${key}-threw`).catch(() => {});
        }
        console.log(`[a14 ${app.name} ${MODE}] ${key}`, JSON.stringify(facts[key]).slice(0, 1500));
        return facts[key];
    };
    const stored = () => sql(app, `select s.locale, s.setting_value from review_round_author_responses r join review_round_author_response_settings s using (response_id) where r.review_round_id = ${ROUND} and s.setting_name = 'authorResponse'`)
        .split('\n').filter(Boolean).map((l) => {
            const [locale, ...v] = l.split('|');
            const html = v.join('|');
            return {locale, pictures: [...html.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => K.shortSrc(m[1])), text: K.flat(html.replace(/src="data:[^"]*"/g, 'src="data:…"'), 300)};
        });
    const pasteStep = async (b) => {
        const from = slog.mark(), errFrom = errs.mark();
        let how;
        const {value: sent, errors} = await K.scriptErrors(page, () => K.traffic(page, async () => { how = await K.pastePicture(page, b, b === null ? null : (facts._nextPicture || RED)); }));
        return {how, sent, scriptErrors: errors, box: await K.boxPictures(page, b), notices: await K.editorNotices(page),
            serverLines: slog.since(from).filter((l) => /POST|GET .*dashboard/.test(l)).slice(-6), serverErrors: errs.since(errFrom)};
    };

    try {
        if (MODE === 'neighbour') {
            await signIn(page, 'rvaca', {contextPath: app.contextPath});
            await step('n1-page-footer', async () => {
                await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/website`));
                await idle(page);
                await page.locator('#appearance-button').first().click();
                await page.locator('#appearance').getByRole('tab', {name: 'Setup', exact: true}).first().click();
                await idle(page);
                const fid = await page.locator('textarea[id*="pageFooter"][id$="-en"]').first().getAttribute('id', {timeout: K.T});
                await page.waitForFunction((x) => window.tinymce && window.tinymce.get(x) && window.tinymce.get(x).initialized, fid, {timeout: K.T});
                const ifr = page.locator(`iframe#${fid}_ifr`);
                await loc(page, 'Appearance › Setup › "Page Footer" box (English)', ifr);
                await ifr.scrollIntoViewIfNeeded();
                const b = {ifr, id: fid, count: 1};
                const before = await K.boxPictures(page, b);
                const out = await pasteStep(b);
                await snap('n1-page-footer-after-paste', {box: out.box});
                return {iframe: b.id, before: before.shown, ...out};
            });
            return;
        }

        // ---- Writing (the author) ----
        await signIn(page, 'amwandenga', {contextPath: app.contextPath});
        const author = await step('s2-author-round', async () => {
            await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/mySubmissions?workflowSubmissionId=${SUB}&workflowMenuKey=workflow_3_${ROUND}`));
            await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: 60_000});
            await idle(page);
            const dialog = page.getByRole('dialog').first();
            const h = dialog.getByRole('heading', {name: 'Author Response', exact: true});
            const card = (await h.count()) ? K.flat(await h.first().locator('xpath=..').innerText().catch(() => null), 300) : null;
            await snap('s2-author-round');
            return {url: K.shortUrl(page.url()), card, submitResponse: await dialog.getByRole('button', {name: 'Submit Response', exact: true}).count(),
                headings: (await dialog.locator('h2, h3').allInnerTexts().catch(() => [])).map((x) => K.flat(x, 60)).filter(Boolean).slice(0, 20)};
        });
        if (!author || !author.submitResponse) {
            note(`U30 A14 walk (${app.name}, ${facts.line}): no "Submit Response" on the author's round; the walk ends at step 2`);
            return;
        }
        let win, b;
        await step('s3-open-window', async () => {
            await page.getByRole('dialog').first().getByRole('button', {name: 'Submit Response', exact: true}).click();
            win = K.visibleDialogs(page).filter({hasText: AUTHOR_WINDOW}).last();
            await win.waitFor({timeout: K.T});
            b = await K.box(win);
            await idle(page);
            const toolbar = await win.locator('.tox-tbtn').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.getAttribute('title')));
            await snap('s3-window');
            return {boxes: b.count, editor: b.id, toolbar};
        });
        await step('s4-type', async () => {
            const frame = await (await b.ifr.elementHandle()).contentFrame();
            await frame.locator('body').click();
            await frame.locator('body').pressSequentially(TEXT);
            return K.boxPictures(page, b);
        });
        await step('s5-paste', async () => {
            const out = await pasteStep(b);
            await snap('s5-after-paste', {box: out.box});
            return out;
        });
        await step('s6-tick', async () => {
            const cb = win.getByRole('checkbox', {name: 'Alan Mwandenga'});
            await cb.check();
            await idle(page);
            return {ticked: await cb.isChecked(), submitEnabled: await win.getByRole('button', {name: 'Submit Response', exact: true}).isEnabled()};
        });
        await step('s7-submit', async () => {
            const box = await K.boxPictures(page, b);
            let posted = null;
            const onReq = (q) => { if (/authorResponse/.test(q.url()) && q.method() !== 'GET') posted = {method: q.method(), url: K.shortUrl(q.url()), body: q.postData()}; };
            page.on('request', onReq);
            const from = errs.mark();
            const sent = await K.traffic(page, async () => {
                await win.getByRole('button', {name: 'Submit Response', exact: true}).click();
                await win.waitFor({state: 'hidden', timeout: K.T}).catch(() => {});
                await idle(page);
            });
            page.off('request', onReq);
            let postedPictures = null;
            if (posted && posted.body) {
                postedPictures = [...posted.body.matchAll(/<img[^>]*src=\\?"([^"\\]*)\\?"/g)].map((m) => K.shortSrc(m[1]));
                delete posted.body;
            }
            await snap('s7-after-submit');
            return {boxBeforeSubmit: box, sent: sent.filter((r) => /api\/v1/.test(r.url)), posted, postedPictures, serverErrors: errs.since(from), stored: stored()};
        });
        const viewAsAuthor = async (key) => {
            const btn = page.getByRole('dialog').first().getByRole('button', {name: 'View Submitted Response', exact: true});
            await btn.waitFor({timeout: K.T});
            await btn.click();
            const view = K.visibleDialogs(page).filter({hasText: AUTHOR_WINDOW}).last();
            await view.waitFor({timeout: K.T});
            await idle(page);
            const pictures = await K.shownPictures(view);
            const editable = await view.locator('iframe').count();
            await snap(key, {pictures});
            const text = K.flat(await view.innerText().catch(() => ''), 600);
            const closeBtn = view.getByRole('button', {name: /^Close/}).first();
            await closeBtn.click().catch(() => page.keyboard.press('Escape'));
            await view.waitFor({state: 'hidden', timeout: 10_000}).catch(() => {});
            return {pictures, editableBoxes: editable, text};
        };
        await step('s8-view-submitted', () => viewAsAuthor('s8-view-submitted'));
        await step('s9-reload-view', async () => {
            await page.reload();
            await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: 60_000});
            await idle(page);
            return viewAsAuthor('s9-view-after-reload');
        });

        // ---- Reading (the editor) ----
        await signIn(page, 'dbarnes', {contextPath: app.contextPath});
        let view;
        await step('s11-editor-round', async () => {
            await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${SUB}&workflowMenuKey=workflow_3_${ROUND}`));
            await page.locator('[data-cy="sidemodal-header"]').first().waitFor({timeout: 60_000});
            const table = page.getByRole('table', {name: 'Author Response'});
            await table.getByText(/Response submitted|A response was submitted/).first().waitFor({timeout: K.T}).catch(() => {});
            await idle(page);
            await snap('s11-editor-round');
            return {rows: (await table.locator('tbody tr').allInnerTexts()).map((r) => K.flat(r, 200))};
        });
        await step('s12-view-response', async () => {
            const btn = page.getByRole('table', {name: 'Author Response'}).getByRole('button', {name: 'View Response', exact: true}).first();
            await loc(page, 'the author row\'s "View Response"', btn);
            await btn.click();
            view = K.visibleDialogs(page).filter({hasText: 'Author Response to Reviews'}).last();
            await view.waitFor({timeout: K.T});
            await idle(page);
            const pictures = await K.shownPictures(view);
            await snap('s12-view-response', {pictures});
            return {pictures, editableBoxes: await view.locator('iframe').count()};
        });

        // ---- Modifying (the editor) ----
        let form, fb;
        await step('s13-modify', async () => {
            await view.getByRole('button', {name: 'Modify Response', exact: true}).click();
            const dlg = page.getByRole('dialog').filter({hasText: 'Modify this author response?'}).last();
            await dlg.waitFor({timeout: K.T});
            const question = K.flat(await dlg.innerText(), 300);
            await dlg.getByRole('button', {name: 'Modify Author Response', exact: true}).click();
            form = K.visibleDialogs(page).filter({has: page.getByRole('button', {name: 'Save Changes', exact: true})}).last();
            await form.waitFor({timeout: K.T});
            fb = await K.box(form);
            await idle(page);
            const box = await K.boxPictures(page, fb);
            await snap('s13-modify-window', {box});
            return {question, box};
        });
        await step('s14-paste', async () => {
            facts._nextPicture = BLUE;
            const out = await pasteStep(fb);
            await snap('s14-after-paste', {box: out.box});
            return out;
        });
        await step('s15-save', async () => {
            const from = errs.mark();
            const sent = await K.traffic(page, async () => {
                await form.getByRole('button', {name: 'Save Changes', exact: true}).click();
                await form.waitFor({state: 'hidden', timeout: K.T}).catch(() => {});
                await idle(page);
            });
            const pictures = await K.shownPictures(view);
            await snap('s15-after-save', {pictures});
            return {sent: sent.filter((r) => /api\/v1/.test(r.url)), serverErrors: errs.since(from), viewPictures: pictures, stored: stored()};
        });
    } finally {
        delete facts._nextPicture;
        fs.writeFileSync(outFile('a14-facts.json'), JSON.stringify(facts, null, 1));
        await close();
    }
});
