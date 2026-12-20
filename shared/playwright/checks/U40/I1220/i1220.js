// U40 claim check, chunk I1220 (housekeeping 2026-12-20): the incidentals row of 2026-12-17 on
// register entry A25 (docs/specs/U40-publication-metadata.md, A25 and its footnote f-a25): does A25's
// fault (Bold or Italic pressed after a typed space sends the rest of the word to the start of the
// box) reach U27's "Review Details" › "Modify Review" › "Competing Interests" box, and other rich-text
// boxes outside Settings? The row's own probe: .reports/U45/tojs1217-scripts/probe-ci-inorder.js.
//
// One scratch context per app and run (manager, author, reviewer), its manager signed in through the
// context's login page. Every box is driven the same way (legs, keys 150 ms apart unless named, the box read
// after each key through window.tinymce, which is the screen's own editor):
//   nospace   "I am" typed, toolbar "Bold", "not": the control (no space before the press).
//   simple    "Existing text. " typed, toolbar "Bold", "word": A25's own sequence.
//   italic    the same with the toolbar's "Italic"; ctrlb   the same with the keyboard's Ctrl+B.
//   empty     the empty box: "Bold", "Hello". fast / slow: "simple" with 0 ms / 600 ms between keys.
//   inorder   "I am " typed, "Bold", "not", "Bold", " ", "Italic", "aware", "Italic", " of any.":
//             the row's sequence (T-ojs-1).
// Boxes (PART=all runs every one the app has; PART=<name> one):
//   review    OJS, OMP: a completed review's "Review Details" window (row menu "Review Details"),
//             "Modify Review", "Modify Review" again in "Modify this review?", "I may have competing
//             interests (Specify below)", the three legs in "Competing Interests" (the box emptied
//             between legs through the editor), "Save Changes"; the statement read in the "Review
//             Details" window on the same page, again after a reload, and in review_assignments.
//             Then "Modify Review" once more, " unsaved" typed, the window's "Cancel": dialogs,
//             notices and what then shows; the window's question "The data on this form has
//             changed. …" answered "Yes", and what is stored after. OPS has no review (U27 {OJS OMP}): skipped.
//   license   all apps: Settings › Distribution › License › "License Terms" (A25's own box, on the
//             current ui-library), the legs, then "Save": the box read on the same page and after a
//             reload, and the License block of a published item's landing page (seeded published) read.
//   abstract  all apps: the workflow's Publication › "Title & Abstract" › "Abstract", the legs, the
//             form's "Save", the box read on the same page and after a reload.
//   guidance  OJS, OMP: Settings › Workflow › Review › "Reviewer Guidance" › "Competing Interests",
//             the legs, not saved.
//
//   PROBE_RUN=r1 PROBE_FEATURE=U40 PROBE_AGENT=ccI1220 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U40/I1220/i1220.js     (then PROBE_RUN=r2; app = ojs|omp|ops)
//   PART=review|license|abstract|guidance narrows to one box (default PART=all).
// Facts land in outFile('facts.json') (facts[-<part>]-<run>-<app>.json, PART other than all adds
// -<part>); snapshots u40i1220-<step>-<run>-<app>.json/.png. No assertions: the script records,
// the reader judges. Nothing else is read or needed.
const fs = require('fs');
const {forEachApp, launch, signIn, screen, shot, record, loc, idle, tag, sql, outFile} = require('../../../probe');

const T = 30_000;
const DELAY = 150;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

const LEGS = {
    nospace: [['type', 'I am'], ['press', 'Bold'], ['type', 'not']],
    simple: [['type', 'Existing text. '], ['press', 'Bold'], ['type', 'word']],
    italic: [['type', 'Existing text. '], ['press', 'Italic'], ['type', 'word']],
    ctrlb: [['type', 'Existing text. '], ['key', 'Control+b'], ['type', 'word']],
    empty: [['press', 'Bold'], ['type', 'Hello']],
    fast: [['delay', 0], ['type', 'Existing text. '], ['press', 'Bold'], ['type', 'word']],
    slow: [['delay', 600], ['type', 'Existing text. '], ['press', 'Bold'], ['type', 'word']],
    inorder: [['type', 'I am '], ['press', 'Bold'], ['type', 'not'], ['press', 'Bold'], ['type', ' '],
        ['press', 'Italic'], ['type', 'aware'], ['press', 'Italic'], ['type', ' of any.']],
};

forEachApp(async (app) => {
    const PART = process.env.PART || 'all';
    const want = (p) => PART === 'all' || PART === p;
    const facts = {app: app.name, line: app.line || 'main', part: PART};
    const file = outFile(PART === 'all' ? 'facts.json' : `facts-${PART}.json`);
    const fact = (k, v) => { facts[k] = v; fs.writeFileSync(file, JSON.stringify(facts, null, 1)); console.log(`[${app.name}] ${k}`, JSON.stringify(v).slice(0, 900)); };
    const hasReview = app.name !== 'ops';

    const t = tag('u40i1220');
    const users = [
        {username: `${t}mg`, givenName: 'Mona', familyName: 'Manager', roles: ['manager']},
        {username: `${t}au`, givenName: 'Ada', familyName: 'Author', roles: ['author']},
        ...(hasReview ? [{username: `${t}rv`, givenName: 'Rhea', familyName: 'Reviewer', roles: ['externalReviewer']}] : []),
    ];
    const C = await app.api.createContext({
        tag: t, users,
        ...(hasReview ? {review: {competingInterests: {en: '<p>Declare any competing interests.</p>'}}} : {}),
    });
    const sub = await app.api.createSubmission({
        tag: `${t}s`, context: t, submitter: `${t}au`, title: 'Axolotl limb memory',
        ...(app.name === 'ojs' ? {decisions: ['sendExternalReview']} : {}),
        ...(app.name === 'omp' ? {decisions: ['skipInternalReview']} : {}),
        ...(hasReview ? {reviewRounds: [{...(app.name === 'omp' ? {stage: 'external'} : {}), reviewers: [{username: `${t}rv`, status: 'completed'}]}]} : {}),
    });
    fact('seed', {context: C.path, submissionId: sub.submissionId, publicationId: sub.publicationId});

    const {page} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({at: Date.now(), type: d.type(), message: flat(d.message(), 200)});
        if (d.type() === 'beforeunload') await d.accept().catch(() => {}); else await d.dismiss().catch(() => {});
    });
    async function snap(name, extra) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), screenError: flat(e.message, 300)}; }
        if (extra) s.facts = extra;
        record(`u40i1220-${name}`, s);
        await shot(page, `u40i1220-${name}`).catch(() => {});
        return s;
    }
    const cu = (p) => app.url(`/index.php/${C.path}${p}`);

    // the editor and its toolbar
    const read = (id) => page.evaluate((i) => {
        const ed = window.tinymce && window.tinymce.get(i);
        if (!ed) return null;
        const rng = ed.selection.getRng();
        let caretAt = null;
        try { const r = ed.getDoc().createRange(); r.selectNodeContents(ed.getBody()); r.setEnd(rng.startContainer, rng.startOffset); caretAt = r.toString().length; } catch (e) { caretAt = String(e); }
        return {html: ed.getContent(), body: ed.getBody().innerHTML, text: ed.getBody().textContent, caretAt};
    }, id);
    const setContent = (id, html) => page.evaluate(([i, h]) => { const ed = window.tinymce.get(i); ed.setContent(h); ed.fire('change'); ed.fire('input'); }, [id, html]);
    const ready = (id) => page.waitForFunction((i) => Boolean(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), id, {timeout: T});
    const toolbar = (id) => page.locator('.tox-tinymce').filter({has: page.locator(`[id="${id}_ifr"]`)});
    async function idInside(scope) {
        await scope.locator('iframe').first().waitFor({state: 'visible', timeout: T});
        const ifr = await scope.locator('iframe').first().getAttribute('id');
        return ifr.replace(/_ifr$/, '');
    }
    async function legs(box, id, {only} = {}) {
        await ready(id);
        const tb = toolbar(id);
        const out = {
            id,
            tinymce: await page.evaluate(() => window.tinymce ? `${window.tinymce.majorVersion}.${window.tinymce.minorVersion}` : null),
            toolbar: await tb.locator('.tox-tbtn').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')).filter(Boolean)),
        };
        await loc(page, `${box}: toolbar "Bold"`, tb.getByRole('button', {name: 'Bold', exact: true}));
        for (const name of only || Object.keys(LEGS)) {
            await setContent(id, '');
            await page.locator(`[id="${id}_ifr"]`).contentFrame().locator('body').click();
            await page.keyboard.press('Control+End');
            await sleep(300);
            const steps = [];
            let delay = DELAY;
            for (const [kind, v] of LEGS[name]) {
                if (kind === 'delay') { delay = v; continue; }
                if (kind === 'press' || kind === 'key') {
                    if (kind === 'press') await tb.getByRole('button', {name: v, exact: true}).click(); // the toolbar's button alone
                    else await page.keyboard.press(v);
                    await sleep(300);
                    const r = await read(id);
                    steps.push({[kind]: v, body: r.body, caretAt: r.caretAt});
                } else {
                    for (const ch of v) {
                        await page.keyboard.type(ch);
                        await sleep(delay);
                        const r = await read(id);
                        steps.push({typed: ch, body: r.body, caretAt: r.caretAt});
                    }
                }
            }
            await sleep(500);
            out[name] = {final: await read(id), steps};
            console.log(`[${app.name}] ${box}.${name}`, out[name].final.html);
        }
        fact(`${box}.legs`, out);
        await snap(`${box}-legs`, {final: out.inorder ? out.inorder.final : null});
        return out;
    }

    await signIn(page, `${t}mg`, {contextPath: C.path});

    // ---- review: "Modify Review" › "Competing Interests" ----
    if (want('review') && hasReview) {
        const workflow = async () => {
            await page.goto('about:blank');
            await page.goto(cu(`/en/dashboard/editorial?workflowSubmissionId=${sub.submissionId}`));
            const modal = page.locator('[data-cy="active-modal"]').first();
            await modal.locator('[data-cy="reviewer-manager"]').waitFor({timeout: T});
            await idle(page);
            return modal;
        };
        const row = () => page.locator('[data-cy="reviewer-manager"]').getByRole('row').filter({hasText: 'Rhea Reviewer'}).first();
        const details = () => page.getByRole('dialog', {name: /^Review Details/}).last();
        async function openDetails() {
            await row().waitFor({timeout: T});
            await row().getByRole('button', {name: 'More Actions'}).click();
            const menu = page.getByRole('menu');
            await menu.getByRole('menuitem').first().waitFor({timeout: T});
            const items = (await menu.getByRole('menuitem').allInnerTexts()).map((x) => flat(x, 80));
            await menu.getByRole('menuitem', {name: 'Review Details', exact: true}).click();
            const d = details();
            await d.getByRole('button', {name: 'Modify Review', exact: true}).waitFor({timeout: T});
            await page.waitForFunction(() => {
                const ds = [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.offsetWidth || e.offsetHeight);
                const last = ds[ds.length - 1];
                return last && !/Loading/.test(last.innerText);
            }, null, {timeout: T}).catch(() => {});
            await idle(page);
            await sleep(800);
            return {items, d};
        }
        async function openModify(d) {
            await d.getByRole('button', {name: 'Modify Review', exact: true}).click();
            const confirm = page.getByRole('dialog').filter({hasText: 'Modify this review?'}).last();
            await confirm.waitFor({timeout: T});
            const confirmText = flat(await confirm.innerText(), 400);
            await confirm.getByRole('button', {name: 'Modify Review', exact: true}).click();
            const m = page.getByRole('dialog', {name: /^Modify Review/}).last();
            await m.getByRole('button', {name: 'Save Changes', exact: true}).waitFor({timeout: T});
            await idle(page);
            await sleep(800);
            return {confirmText, m};
        }
        const statementIn = async (d) => flat(await d.innerText(), 3000);

        await workflow();
        await snap('review-workflow');
        let {items, d} = await openDetails();
        await snap('review-details-before', {menu: items});
        const {confirmText, m} = await openModify(d);
        await snap('review-modify-open', {confirmText});
        await m.getByRole('radio', {name: 'I may have competing interests (Specify below)', exact: true}).check();
        await idle(page); await sleep(500);
        const group = m.locator('.pkpFormField, fieldset').filter({has: page.locator('iframe[id*="competingInterests"]')}).last();
        const id = await idInside(group);
        await loc(page, 'Modify Review: "Competing Interests" box iframe', m.locator('iframe[id*="-competingInterests-"]'));
        await snap('review-modify-specify');
        const out = await legs('review', id);
        // Save Changes (the review is not publicly shown: no second question)
        const t0 = Date.now();
        const resp = page.waitForResponse((r) => /\/reviewAssignments\/\d+\/review$/.test(r.url().split('?')[0]) && r.request().method() === 'POST', {timeout: T}).catch(() => null);
        await m.getByRole('button', {name: 'Save Changes', exact: true}).click();
        const r = await resp;
        let body = null;
        try { body = r ? JSON.parse(r.request().postData() || '{}').competingInterests : null; } catch (e) { body = flat(r.request().postData(), 600); }
        await m.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page); await sleep(800);
        const same = await snap('review-saved-same-page');
        fact('review.save', {status: r ? r.status() : 'no request', sent: body, dialogs: dialogs.filter((x) => x.at >= t0).map(({at, ...x}) => x),
            detailsSamePage: same.text && same.text.dialog ? flat(same.text.dialog, 3000) : null, typedInorder: out.inorder.final.html});
        fact('review.stored', sql(app, `select competing_interests from review_assignments where submission_id = ${sub.submissionId}`));
        // after a reload
        await page.reload();
        await workflow();
        ({d} = await openDetails());
        const reloaded = await snap('review-details-reloaded');
        fact('review.reloaded', reloaded.text && reloaded.text.dialog ? flat(reloaded.text.dialog, 3000) : await statementIn(d));
        const html = await d.evaluate((el) => {
            // the smallest element holding the statement's words and its formatting
            const c = [...el.querySelectorAll('*')].filter((x) => /aware/.test(x.textContent) && x.querySelector('strong, em'));
            c.sort((a, b) => a.textContent.length - b.textContent.length);
            return c[0] ? c[0].outerHTML : null;
        });
        fact('review.reloadedHTML', html);
        // left unsaved: "Modify Review", a change typed, the window's "Cancel"
        const again = await openModify(d);
        const id2 = await idInside(again.m.locator('.pkpFormField, fieldset').filter({has: page.locator('iframe[id*="competingInterests"]')}).last());
        await ready(id2);
        const before = await read(id2);
        await page.locator(`[id="${id2}_ifr"]`).contentFrame().locator('body').click();
        await page.keyboard.press('Control+End');
        await page.keyboard.type(' unsaved', {delay: 60});
        await sleep(400);
        const t1 = Date.now();
        await again.m.getByRole('button', {name: 'Cancel', exact: true}).click();
        await sleep(1500); await idle(page);
        const after = await snap('review-cancel-unsaved');
        // the window's own question "The data on this form has changed. …": its "Yes"
        const ask = page.getByRole('dialog').filter({hasText: 'The data on this form has changed'}).last();
        const asked = await ask.isVisible().catch(() => false);
        let afterYes = null;
        if (asked) {
            await loc(page, 'Modify Review Cancel: "The data on this form has changed" question', ask);
            await ask.getByRole('button', {name: 'Yes', exact: true}).click();
            await sleep(1500); await idle(page);
            const y = await snap('review-cancel-yes');
            afterYes = {modifyStillOpen: await again.m.isVisible().catch(() => false), detailsShown: await details().isVisible().catch(() => false),
                top: y.text && y.text.dialog ? flat(y.text.dialog, 1500) : null};
        }
        fact('review.cancel', {boxOnOpen: before ? before.html : null, dialogs: dialogs.filter((x) => x.at >= t1).map(({at, ...x}) => x),
            modifyStillOpen: await again.m.isVisible().catch(() => false), notices: after.notices, asked,
            top: after.text && after.text.dialog ? flat(after.text.dialog, 1500) : null, afterYes});
        fact('review.storedAfterCancel', sql(app, `select competing_interests from review_assignments where submission_id = ${sub.submissionId}`));
    }

    // ---- license: Settings › Distribution › License › "License Terms" ----
    if (want('license')) {
        try {
            await page.goto(cu('/management/settings/distribution'));
            await idle(page);
            await page.getByRole('tab', {name: 'License', exact: true}).click();
            await idle(page); await sleep(800);
            await snap('license-tab');
            const w = page.locator('.pkpFormField--richTextarea:visible').filter({hasText: 'License Terms'}).first();
            const id = await idInside(w);
            const out = await legs('license', id);
            // Save what the in-order leg left; read on the same page, after a reload, and on a published item's page
            const form = page.locator('form').filter({has: w}).first();
            const resp = page.waitForResponse((r) => /\/api\/v1\/contexts\/\d+$/.test(r.url().split('?')[0]) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await resp;
            await idle(page); await sleep(800);
            const samePage = await read(id);
            await snap('license-saved-same-page');
            await page.reload();
            await idle(page);
            await page.getByRole('tab', {name: 'License', exact: true}).click();
            await idle(page); await sleep(800);
            const id2 = await idInside(page.locator('.pkpFormField--richTextarea:visible').filter({hasText: 'License Terms'}).first());
            await ready(id2); await sleep(500);
            const reloaded = await read(id2);
            await snap('license-reloaded');
            const pub = await app.api.createSubmission({tag: `${t}p`, context: t, submitter: `${t}au`, title: 'Published axolotl', published: true});
            const landing = {ojs: `/article/view/${pub.submissionId}`, omp: `/catalog/book/${pub.submissionId}`, ops: `/preprint/view/${pub.submissionId}`}[app.name];
            await page.goto(cu(landing));
            await idle(page);
            const reader = await snap('license-reader-page');
            const block = await page.evaluate(() => {
                const c = [...document.querySelectorAll('body *')].filter((x) => /aware/.test(x.textContent) && x.querySelector('strong, em'));
                c.sort((a, b) => a.textContent.length - b.textContent.length);
                const el = c[0];
                return el ? {html: el.outerHTML.slice(0, 600), parentText: (el.closest('section, .item, div') || el).innerText.slice(0, 400)} : null;
            });
            fact('license.save', {status: r ? r.status() : 'no request', typed: out.inorder.final.html, samePage: samePage && samePage.html, reloaded: reloaded && reloaded.html,
                landing, readerBlock: block, readerNotices: reader.notices});
        } catch (e) { fact('license.err', flat(e.message, 400)); await snap('license-err'); }
    }

    // ---- abstract: Publication › "Title & Abstract" › "Abstract" ----
    if (want('abstract')) {
        try {
            await page.goto('about:blank');
            await page.goto(cu(`/en/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`));
            await idle(page); await sleep(1000);
            await snap('abstract-form');
            const w = page.locator('.pkpFormField--richTextarea:visible').filter({has: page.locator('label, legend, .pkpFormFieldLabel').filter({hasText: /^\s*Abstract/})}).first();
            await loc(page, 'Title & Abstract: "Abstract" field', w);
            const id = await idInside(w);
            const out = await legs('abstract', id);
            const form = page.locator('form').filter({has: w}).first();
            const t0 = Date.now();
            const resp = page.waitForResponse((r) => /\/publications\/\d+$/.test(r.url().split('?')[0]) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await resp;
            await idle(page); await sleep(800);
            const samePage = await read(id);
            const s = await snap('abstract-saved-same-page');
            fact('abstract.save', {status: r ? r.status() : 'no request', typed: out.inorder.final.html, samePage: samePage && samePage.html, notices: s.notices,
                dialogs: dialogs.filter((x) => x.at >= t0).map(({at, ...x}) => x)});
            await page.reload();
            await idle(page); await sleep(1500);
            const w2 = page.locator('.pkpFormField--richTextarea:visible').filter({has: page.locator('label, legend, .pkpFormFieldLabel').filter({hasText: /^\s*Abstract/})}).first();
            const id2 = await idInside(w2);
            await ready(id2);
            await sleep(800);
            fact('abstract.reloaded', (await read(id2)).html);
            await snap('abstract-reloaded');
            fact('abstract.stored', sql(app, `select locale, setting_value from publication_settings where publication_id = ${sub.publicationId} and setting_name = 'abstract'`));
        } catch (e) { fact('abstract.err', flat(e.message, 400)); await snap('abstract-err'); }
    }

    // ---- guidance: Settings › Workflow › Review › "Reviewer Guidance" › "Competing Interests" ----
    if (want('guidance') && hasReview) {
        try {
            const {ReviewSettingsPage} = require('../../../pages/ReviewSettingsPages.js');
            const settings = new ReviewSettingsPage(page, C.path);
            await settings.goto('Reviewer Guidance');
            await idle(page); await sleep(800);
            await snap('guidance-tab');
            const w = page.locator('.pkpFormField--richTextarea:visible').filter({hasText: 'Competing Interests'}).first();
            await legs('guidance', await idInside(w));
        } catch (e) { fact('guidance.err', flat(e.message, 400)); await snap('guidance-err'); }
    }
});
