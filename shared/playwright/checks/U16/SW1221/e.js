// U16 drift sweep SW1221, part E: the category picker's lines the kept checks (K1, K3, INC1204) leave open.
// Spec: docs/specs/U16-categories.md Rule 16c's last sentence (an OJS journal with no issue: no "Issue
// Assignment", the page's "Save" asks for no issue), Rule 18 / 18a with an ASSISTANT-level user ticked under
// "Editorial Assignments" (Funding coordinator, beside the manager-level Journal/Press editor), A12's window
// opened from the wizard's step on every app (OPS "For Readers"), OPS1's "on main such a save keeps them"
// (a category moderator row already stored, as an upgraded server has it, then the window's "Save").
// Run by the chunk's entry script (sw1221.js, PART=e) or directly, per app, r1 then r2:
//   PROBE_RUN=r1 PROBE_FEATURE=U16 PROBE_AGENT=ccSW1221 bin/app-lock.sh shared <app> -- \
//       node bin/probe.js <app> shared/playwright/checks/U16/SW1221/e.js
//   PHASES=seed,noissue,assign,wizard,arrival,ops1 (default all, in this order; noissue OJS only, assign OJS/OMP,
//   ops1 OPS only). State in outFile('e-state.json') (carries PROBE_RUN and the app); RESEED=1 starts over.
// Scratch context W per app (tag prefix u16sw1221e): categories "Arts", "Science" > "Physics"; the wizard asks
// for categories; NO issue on OJS; users mg manager, ed editor {OJS OMP}, fc funding {OJS OMP}, se sectionEditor,
// au author. Submissions: PR (OJS: in Production, ed a participant), D1 a draft of au (submitted on screen).
// Outputs .reports/U16/ccSW1221/e-<step>-<run>-<app>.json (screen() + facts) and .png, e-facts-<run>-<app>.json.
// The browser and helper block is K3's (shared/playwright/checks/U16/K3/k3.js), copied verbatim.
// No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql, axExposure} = require('../../../probe');

const T = 30_000;
const ALL = ['seed', 'noissue', 'assign', 'wizard', 'arrival', 'ops1'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const log = (...a) => console.log('[e]', new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const REPO = path.resolve(__dirname, '../../../../..');

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const statePath = outFile('e-state.json');
    const S = (!process.env.RESEED && fs.existsSync(statePath)) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('e-facts', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const MENU = isOJS ? 'Publication Settings' : isOMP ? 'Catalog Entry' : 'Preprint entry';
    const lastStep = isOPS ? 'For Readers' : 'For the Editors';

    if (on('seed') && !S.seeded) {
        const t = tag('u16sw1221e');
        S.t = t;
        const pw = `${t}w`;
        const u = (k, roles, g, f) => ({username: `${pw}${k}`, roles, givenName: g, familyName: f});
        const users = isOPS
            ? [u('mg', ['manager'], 'Wes', 'Manager'), u('se', ['sectionEditor'], 'Mo', 'Derator'), u('au', ['author'], 'Ada', 'Author')]
            : [u('mg', ['manager'], 'Wes', 'Manager'), u('ed', ['editor'], 'Eve', 'Editor'), u('fc', ['funding'], 'Fay', 'Funding'),
                u('se', ['sectionEditor'], 'Sam', 'Section'), u('au', ['author'], 'Ada', 'Author')];
        const r = await app.api.createContext({tag: pw, context: {name: `U16 SW1221 E ${pw}`, acronym: 'SWE', contactName: 'E Contact', contactEmail: `${pw}c@mail.test`},
            submitWithCategories: true, users, categories: [{path: 'arts', title: 'Arts'}, {path: 'sci', title: 'Science', children: [{path: 'phys', title: 'Physics'}]}]});
        S.W = {path: r.path || pw, id: r.contextId, cats: r.categories, u: Object.fromEntries(users.map((x) => [x.username.slice(pw.length), x.username]))};
        save();
        const sub = async (key, spec) => {
            try {
                const x = await app.api.createSubmission({tag: `${t}${key}`, context: S.W.path, submitter: S.W.u.au, title: `SWE ${key} ${t}`, abstract: `SWE ${key} abstract.`, ...spec});
                await sleep(1100);
                return {id: x.submissionId, pub: x.publicationId, status: x.status};
            } catch (e) { log('seed FAILED', key, String(e.message).slice(0, 600)); return {error: String(e.message).slice(0, 600)}; }
        };
        S.s = {};
        if (isOJS) S.s.PR = await sub('prod', {files: [{file: 'article.pdf'}], decisions: ['skipExternalReview', 'sendToProduction'], participants: [{username: S.W.u.ed, role: 'editor'}]});
        S.s.D1 = await sub('draftone', {submitted: false});
        S.seeded = true;
        save();
        record('e-seed', S);
    }
    if (!S.seeded) { log('no state; run seed first'); return; }
    if (PHASES.length === 1 && PHASES[0] === 'seed') return;
    // K3's helpers address the context as S.P
    S.P = S.W;

    const {page, close} = await launch(app);
    const jsDialogs = [];
    page.on('dialog', (d) => {
        jsDialogs.push({at: new Date().toISOString(), url: page.url(), type: d.type(), message: d.message().slice(0, 300)});
        log('[browser dialog]', d.type(), flat(d.message(), 200));
        d.accept().catch(() => {});
    });
    async function snap(name, extra = {}) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: String(e.message).slice(0, 200)}; }
        Object.assign(s, extra);
        record(name, s);
        await shot(page, name).catch(() => {});
        return s;
    }
    async function sect(name, fn) {
        try { return await fn(); } catch (e) {
            log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 4).join(' | '));
            fact(`${name}.FAILED`, String(e.message || e).slice(0, 600));
            await snap(`e-zz-failed-${name.replace(/[^a-z0-9]+/gi, '-')}`).catch(() => {});
            return null;
        }
    }
    const as = async (user, ctx) => { await signIn(page, user, {contextPath: ctx}); await idle(page); };
    const visitor = async () => { await signOut(page).catch(() => {}); };
    const cu = (ctx, p) => app.url(`/index.php/${ctx}${p}`);
    const catPage = (ctx, p) => cu(ctx, `/${isOPS ? 'preprints' : 'catalog'}/category/${p}`);
    const itemPage = (ctx, id) => cu(ctx, isOJS ? `/article/view/${id}` : isOPS ? `/preprint/view/${id}` : `/catalog/book/${id}`);
    const wf = () => page.locator('[role="dialog"]:visible').first();
    const tasksCount = async () => flat(await page.locator('header').first().innerText().catch(() => ''), 300);

    // the "Categories" field, as data (in the open dialog, the workflow's included, else the page)
    const FIELD = () => {
        const txt = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
        const vis = (e) => e.getClientRects().length > 0;
        const scopes = [...document.querySelectorAll('[role=dialog]')].filter(vis);
        const scope = scopes.length ? scopes[scopes.length - 1] : document;
        const f = [...scope.querySelectorAll('.pkpFormField, .pkpAutosuggest')].filter(vis).find((x) => /^Categories\b/.test(txt(x.querySelector('.pkpFormFieldLabel, legend, label, .pkpFormField__heading')) || ''));
        if (!f) return {present: false, dialogTitle: scopes.length ? txt(scope.querySelector('h1,h2')) : null};
        const group = f.closest('.pkpFormGroup');
        const input = f.querySelector('input:not([type=hidden])');
        return {present: true,
            label: txt(f.querySelector('.pkpFormFieldLabel, legend, label, .pkpFormField__heading')),
            description: txt(f.querySelector('.pkpFormField__description')),
            text: txt(f).slice(0, 600),
            group: group ? txt(group.querySelector('.pkpFormGroup__heading, legend, h2, h3')) : null,
            groupDescription: group ? txt(group.querySelector('.pkpFormGroup__description')) : null,
            input: input ? {role: input.getAttribute('role'), ariaLabel: input.getAttribute('aria-label'), placeholder: input.getAttribute('placeholder'), value: input.value} : null,
            chips: [...f.querySelectorAll('.pkpBadge, [class*=chip], [class*=Chip], [class*=selected] li, .pkpAutosuggest__selection')].filter(vis).map(txt).filter(Boolean),
            buttons: [...f.querySelectorAll('button')].filter(vis).map((b) => txt(b) || b.getAttribute('aria-label')),
            // the field's position relative to the input: is the button under it?
            layout: (() => { const b = [...f.querySelectorAll('button')].filter(vis).find((x) => /Select Categories/.test(txt(x))); if (!b || !input) return null; const rb = b.getBoundingClientRect(); const ri = input.getBoundingClientRect(); return {buttonTop: Math.round(rb.top), inputBottom: Math.round(ri.bottom)}; })()};
    };
    const readField = () => page.evaluate(FIELD);
    const fieldLoc = () => page.locator('.pkpFormField, .pkpAutosuggest').filter({has: page.locator('.pkpFormFieldLabel, legend, label, .pkpFormField__heading').filter({hasText: /^\s*Categories/})}).last();
    const fieldInput = () => fieldLoc().locator('input:not([type=hidden])').first();
    async function typeSuggest(text) {
        const inp = fieldInput();
        await inp.click();
        await inp.fill('');
        await inp.pressSequentially(text, {delay: 40});
        await sleep(1500);
        const opts = (await suggestOptions().allInnerTexts().catch(() => [])).map((x) => flat(x, 200)).filter(Boolean);
        return opts;
    }
    // the suggestions of the field's own list (a page's native <select> options are role=option too)
    const suggestOptions = () => page.locator('[role=listbox]:visible [role=option]');
    async function chooseSuggest(text, option) {
        const opts = await typeSuggest(text);
        const o = suggestOptions().filter({hasText: option}).first();
        if (await o.count()) { await o.click(); await sleep(800); return {opts, chosen: true}; }
        await page.keyboard.press('Escape').catch(() => {});
        return {opts, chosen: false};
    }
    // the "Select Categories" window, as data
    const WINDOW = () => {
        const txt = (e) => (e ? (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() : null);
        const vis = (e) => e.getClientRects().length > 0;
        const d = [...document.querySelectorAll('[role=dialog]')].filter(vis).filter((x) => /Select Categories/.test(txt(x.querySelector('h1,h2')) || '')).pop();
        if (!d) return {open: false};
        const r = d.getBoundingClientRect();
        const table = d.querySelector('table');
        const ths = table ? [...table.querySelectorAll('thead th')].map((th) => ({text: (th.textContent || '').trim(), shown: txt(th), srOnly: !!th.querySelector('.sr-only'), transform: getComputedStyle(th.querySelector('span') || th).textTransform})) : [];
        const rows = table ? [...table.querySelectorAll('tbody tr')].map((tr) => {
            const label = tr.querySelector('label, span');
            const box = tr.querySelector('input[type=checkbox]');
            const cell = tr.querySelector('td');
            const btn = tr.querySelector('td:last-child button');
            const lab = tr.querySelector('label') || tr.querySelector('td span');
            return {text: txt(tr), visible: vis(tr), weight: lab ? getComputedStyle(lab).fontWeight : null, pad: lab ? lab.style.paddingInlineStart || getComputedStyle(lab).paddingInlineStart : null,
                box: box ? {checked: box.checked, visible: vis(box)} : null,
                arrow: btn ? {name: txt(btn) || btn.getAttribute('aria-label'), expanded: btn.getAttribute('aria-expanded'), w: Math.round(btn.getBoundingClientRect().width)} : null};
        }) : [];
        return {open: true, heading: txt(d.querySelector('h1,h2')), box: {left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), vw: window.innerWidth},
            headers: ths, rows, buttons: [...d.querySelectorAll('button')].filter(vis).map((b) => txt(b) || b.getAttribute('aria-label')), text: txt(d).slice(0, 1500)};
    };
    const readWindow = () => page.evaluate(WINDOW);
    const pickWin = () => page.getByRole('dialog', {name: 'Select Categories'}).last();
    async function openWindow() {
        await fieldLoc().getByRole('button', {name: 'Select Categories'}).first().click();
        await pickWin().waitFor({timeout: T}); await idle(page); await sleep(900);
    }
    const winRow = (name) => pickWin().locator('tbody tr').filter({has: page.locator('label').filter({hasText: new RegExp(`^\\s*${name}\\s*$`)})}).first();
    async function tick(name, want = true) {
        const row = winRow(name);
        const box = row.locator('input[type=checkbox]').first();
        if ((await box.isChecked()) !== want) await box.click();
        await sleep(300);
    }
    async function pageSave(key) {
        const form = fieldLoc().locator('xpath=ancestor::form[1]');
        const once = async () => {
            const w = page.waitForResponse((r) => /\/publications\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: 12_000}).catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).last().click();
            const r = await w; await idle(page); await sleep(900);
            const status = await page.locator('[role=status]').allInnerTexts().catch(() => []);
            const errors = (await form.locator('.pkpFieldError, .pkpFormPage__status, .pkpFormErrors, [class*=error]').allInnerTexts().catch(() => [])).map((x) => flat(x, 160)).filter(Boolean);
            return {status: r ? r.status() : null, method: r ? r.request().method() : null, override: r ? r.request().headers()['x-http-method-override'] || null : null, formStatus: status.map((x) => flat(x, 80)).filter(Boolean), errors: [...new Set(errors)].slice(0, 8)};
        };
        const first = await once();
        if (first.status || !isOJS) return first;
        // OJS: an unscheduled article's page refuses its Save until "Issue Assignment" is answered
        if (key) await snap(`${key}-refused`, {save: first});
        const radios = await form.locator('input[type=radio]').evaluateAll((els) => els.map((r) => ({name: r.name, value: r.value, checked: r.checked, label: ((r.closest('label') || {}).innerText || '').trim()})));
        const dont = form.getByRole('radio', {name: /Don't Assign To An Issue/}).first();
        if (await dont.count()) await dont.check();
        const second = await once();
        return {first, radios, retriedWith: "Don't Assign To An Issue", second};
    }
    async function openWorkflow(ctx, sid, author) {
        await page.goto(cu(ctx, `/dashboard/${author ? 'mySubmissions' : 'editorial'}?workflowSubmissionId=${sid}`)); await idle(page); await sleep(1500);
    }
    async function openEntry(ctx, sid, pubId) {
        if (pubId && S.menuKeyShape) {
            await page.goto(cu(ctx, `/dashboard/editorial?workflowSubmissionId=${sid}&workflowMenuKey=${S.menuKeyShape.replace('{pub}', pubId)}`));
            await idle(page); await sleep(1500);
        } else {
            await openWorkflow(ctx, sid);
            const link = wf().getByRole('link', {name: MENU, exact: true}).last();
            await link.click(); await idle(page); await sleep(1500);
            const m = /workflowMenuKey=([^&]+)/.exec(page.url());
            if (m && !S.menuKeyShape) { S.menuKeyShape = decodeURIComponent(m[1]).replace(/_\d+_/, '_{pub}_'); save(); }
        }
        await fieldLoc().waitFor({timeout: 12_000}).catch(() => {});
        await idle(page); await sleep(600);
    }
    const PARTICIPANTS = () => {
        const vis = (e) => e.getClientRects().length > 0;
        const dlg = [...document.querySelectorAll('[role=dialog]')].filter(vis)[0] || document.body;
        const h = [...dlg.querySelectorAll('h1,h2,h3,h4')].filter(vis).find((x) => /^participants$/i.test(x.textContent.trim()));
        if (!h) return {present: false};
        let box = h.parentElement;
        for (let i = 0; i < 4 && box && !box.querySelector('ul, [role=list]'); i++) box = box.parentElement;
        return {present: true, items: box ? [...box.querySelectorAll('li')].filter(vis).map((li) => li.innerText.split('\n').map((x) => x.trim()).filter(Boolean).join('/')) : []};
    };
    const readParticipants = async (ctx, sid) => { await openWorkflow(ctx, sid); await sleep(800); return page.evaluate(PARTICIPANTS); };
    async function inbox(username) {
        await sleep(3000);
        try { const res = await app.mail._search({to: `${username}@mail.test`}); return (res.messages || []).map((m) => `${m.Created || ''} ${flat(m.Subject || m.subject, 160)}`); } catch (e) { return {error: flat(e.message, 200)}; }
    }
    // the Filters window of a list
    const filtersWin = () => page.getByRole('dialog').filter({has: page.getByRole('button', {name: 'Apply Filters', exact: true})}).last();
    async function openFilters() {
        await page.locator('main, #app-main').first().getByRole('button', {name: 'Filters', exact: true}).first().click();
        await filtersWin().getByRole('button', {name: 'Apply Filters', exact: true}).waitFor({timeout: T});
        await idle(page); await sleep(700);
    }
    const FILTERS = () => {
        const txt = (e) => (e ? (e.innerText || '').replace(/\s+/g, ' ').trim() : null);
        const vis = (e) => e.getClientRects().length > 0;
        const d = [...document.querySelectorAll('[role=dialog]')].filter(vis).filter((x) => /Apply Filters/.test(txt(x))).pop();
        if (!d) return {open: false};
        const labels = [...d.querySelectorAll('.pkpFormFieldLabel, legend, label.pkpFormFieldLabel, .pkpFormField__heading')].filter(vis).map(txt).filter(Boolean);
        return {open: true, labels, text: txt(d).slice(0, 1500)};
    };
    const listRows = async () => page.evaluate(() => [...document.querySelectorAll('main table tbody tr, #app-main table tbody tr')].map((tr) => (tr.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 160)));
    const listHeading = async () => flat(await page.locator('main h1, #app-main h1').first().innerText().catch(() => null), 120);
    const chipsRow = async () => page.evaluate(() => [...document.querySelectorAll('button[aria-label^="Clear filter"], div.bg-selection-light')].map((e) => (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim()));

    // ---- the submission wizard (as checks/U16/K1/k1.js walks it)
    const fixture = (f) => path.join(REPO, 'apps', app.name, 'playwright/fixtures/files', f);
    const currentStep = () => page.locator('.pkpSteps__step__label--current');
    async function continueTo(label) {
        const button = page.locator('.submissionWizard__footer').getByRole('button', {name: 'Continue', exact: true});
        for (let attempt = 0; ; attempt++) {
            await button.click();
            try { await currentStep().filter({hasText: label}).waitFor({timeout: 6000}); return; } catch (e) { if (attempt >= 2) throw e; }
        }
    }
    async function uploadWizardFile(marker) {
        if (isOJS) {
            const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', {name: 'Add File', exact: true}).click()]);
            await chooser.setFiles(fixture('article.pdf'));
            await page.getByRole('button', {name: 'Article Text', exact: true}).click();
            await page.locator('.listPanel__item--submissionFile').filter({hasText: 'article.pdf'}).getByText('Article Text').waitFor({timeout: 30000});
        } else if (isOMP) {
            await page.locator('.submissionFilesListPanel input[type="file"]').setInputFiles({name: `ms-${marker}.txt`, mimeType: 'text/plain', buffer: Buffer.from(`Manuscript ${marker}`)});
            const genreButton = page.locator('.listPanel--submissionFiles__setGenre').getByRole('button', {name: 'Book Manuscript', exact: true});
            await genreButton.waitFor({timeout: 30000});
            const saved = page.waitForResponse((r) => r.url().includes('/files/') && r.ok());
            await genreButton.click();
            await saved;
            await page.locator('.listPanel--submissionFiles__itemGenre').filter({hasText: 'Book Manuscript'}).first().waitFor({timeout: 20000});
        } else {
            const labelDialog = page.getByRole('dialog').filter({has: page.locator('#preprintGalleyForm')});
            await idle(page);
            for (let attempt = 0; ; attempt++) {
                await page.getByRole('link', {name: 'Add File', exact: true}).click();
                try { await labelDialog.first().waitFor({timeout: 5000}); break; } catch (e) { if (attempt >= 2) throw e; }
            }
            await labelDialog.locator('input[name="label"]').fill('PDF');
            await labelDialog.getByRole('button', {name: 'Save', exact: true}).click();
            const upload = page.getByRole('dialog').filter({has: page.locator('div[id^="fileUploadWizard"]')});
            const genreSelect = upload.locator('select[name="genreId"]').first();
            await genreSelect.waitFor({timeout: 30000});
            await genreSelect.selectOption({label: 'Preprint Text'});
            await upload.locator('input[type="file"]').setInputFiles(fixture('preprint.pdf'));
            const cont = upload.getByRole('button', {name: 'Continue', exact: true});
            await cont.waitFor({timeout: 30000});
            await page.waitForFunction(() => { const b = [...document.querySelectorAll('[role="dialog"] button')].find((x) => x.innerText.trim() === 'Continue'); return b && !b.disabled; }, null, {timeout: 30000});
            await cont.click();
            await upload.getByRole('tab', {name: '2. Review Details'}).waitFor({timeout: 30000});
            await upload.getByRole('button', {name: 'Continue', exact: true}).click();
            await upload.getByRole('tab', {name: '3. Confirm'}).waitFor({timeout: 30000});
            await upload.getByRole('button', {name: 'Complete', exact: true}).click();
            await upload.waitFor({state: 'hidden', timeout: 30000});
            await idle(page);
            await page.locator('.submissionWizard').getByRole('link', {name: 'PDF'}).first().waitFor({timeout: 20000});
        }
    }
    async function wizardTo(ctx, draft, upload) {
        await page.goto(cu(ctx, `/submission?id=${draft}`));
        await currentStep().first().waitFor({timeout: T}); await idle(page);
        if (upload) await uploadWizardFile(upload);
        await continueTo('Details'); await continueTo('Contributors'); await continueTo(lastStep);
        await idle(page); await sleep(900);
    }
    async function wizardSubmit(name) {
        const validated = page.waitForResponse((r) => r.url().includes('/submit') && r.request().method() === 'POST' && r.status() < 500, {timeout: 45000}).catch(() => null);
        await continueTo('Review');
        await validated;
        await page.locator('.submissionWizard__loadingReview').waitFor({state: 'hidden', timeout: 20000}).catch(() => {});
        const review = flat(await page.locator('.submissionWizard').innerText().catch(() => ''), 3000);
        await snap(`${name}-review`, {review});
        await page.locator('.submissionWizard__footer').getByRole('button', {name: 'Submit', exact: true}).click();
        const d = page.getByRole('dialog').filter({hasText: /will be submitted to|Are you sure you want to (complete|submit)/});
        await d.waitFor({timeout: 30000});
        await d.getByRole('button', {name: 'Submit', exact: true}).click();
        await page.getByRole('heading', {name: 'Submission complete'}).waitFor({timeout: 45000});
        await snap(`${name}-complete`);
        return review;
    }
    // Settings › Journal › Categories: the category window by row
    async function editCategory(ctx, name) {
        await page.goto(cu(ctx, '/management/settings/context')); await idle(page);
        await page.locator('#categories-button').click(); await idle(page);
        const table = page.locator('#categories table').first();
        await table.waitFor({timeout: T});
        const row = table.locator('tbody tr').filter({has: page.getByRole('cell', {name, exact: true})}).first();
        await row.getByRole('button', {name: 'More Actions'}).click();
        await page.getByRole('menuitem', {name: 'Edit', exact: true}).click();
        const w = page.getByRole('dialog', {name: /Edit Category/}).last();
        await w.waitFor({timeout: T});
        await w.locator('[name="path"]').first().waitFor({timeout: T});
        for (let i = 0; i < 20 && !(await w.locator('[name="path"]').first().inputValue().catch(() => '')); i++) await sleep(300);
        await idle(page); await sleep(600);
        return w;
    }
    const assignBoxes = (w) => w.locator('input[name^="subEditors"]').evaluateAll((els) => els.map((b) => ({name: b.name, value: b.value, checked: b.checked, label: ((b.closest('label') || {}).innerText || '').trim()})));
    async function saveCategoryWin(w) {
        const r = page.waitForResponse((x) => /\/api\/v1\/categories/.test(x.url()) && x.request().method() !== 'GET', {timeout: 15_000}).catch(() => null);
        await w.getByRole('button', {name: 'Save', exact: true}).click();
        const resp = await r; await sleep(500);
        const toasts = await page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert], [data-pc-name=toast], .p-toast-message')].map((e) => (e.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean));
        await idle(page); await sleep(400);
        return {status: resp ? resp.status() : null, method: resp ? resp.request().method() : null, toasts, stillOpen: await w.isVisible().catch(() => false)};
    }

    const catId = (p) => (S.W.cats || []).flatMap(function f(c) { return [c, ...(c.children || []).flatMap(f)]; }).find((c) => c.path === p);
    try {
        // ------------------------------------------------------------------ noissue {OJS}: Rule 16c, a journal with no issue
        if (isOJS && on('noissue')) await sect('noissue', async () => {
            const out = {};
            await as(S.W.u.mg, S.W.path);
            await openEntry(S.W.path, S.s.PR.id);
            const s1 = await snap('e-n-01-entry-no-issue');
            out.groups = await page.evaluate(() => { const vis = (e) => e.getClientRects().length > 0; const d = [...document.querySelectorAll('[role=dialog]')].filter(vis).pop() || document; return [...d.querySelectorAll('.pkpFormGroup__heading, .pkpFormGroup legend')].filter(vis).map((e) => e.innerText.trim()); });
            out.issueAssignment = /Issue Assignment/.test(s1.text.dialog || '');
            out.field = await readField();
            out.pick = await chooseSuggest('Ar', 'Arts');
            out.save = await pageSave('e-n-02');
            out.samePage = await readField();
            out.notices = (await snap('e-n-03-saved', {field: out.samePage})).notices;
            await page.reload(); await idle(page); await fieldLoc().waitFor({timeout: 12_000}).catch(() => {}); await sleep(800);
            out.afterReload = await readField();
            await snap('e-n-04-reloaded', {field: out.afterReload});
            fact('noissue', out);
        });

        // ------------------------------------------------------------------ assign {OJS OMP}: tick the assistant-level and manager-level users on "Arts"
        if (!isOPS && on('assign')) await sect('assign', async () => {
            const out = {};
            await as(S.W.u.mg, S.W.path);
            const w = await editCategory(S.W.path, 'Arts');
            out.boxesBefore = await assignBoxes(w);
            await snap('e-a-01-arts-window', {boxes: out.boxesBefore});
            for (const who of [/Fay Funding/, /Eve Editor/]) {
                const b = w.locator('label').filter({hasText: who}).locator('input').first();
                if (await b.count()) await b.check();
            }
            out.save = await saveCategoryWin(w);
            await page.reload(); await idle(page);
            await page.locator('#categories-button').click(); await idle(page); await sleep(600);
            out.tab = flat(await page.locator('#categories table').first().innerText().catch(() => null), 400);
            await snap('e-a-02-tab-assigned-to', {tab: out.tab});
            const w2 = await editCategory(S.W.path, 'Arts');
            out.boxesAfter = await assignBoxes(w2);
            await snap('e-a-03-arts-reopened', {boxes: out.boxesAfter});
            await w2.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
            fact('assign', out);
        });

        // ------------------------------------------------------------------ wizard: the "Select Categories" window from the wizard's step (A12), Arts ticked, submit
        if (on('wizard') && !S.D1submitted) await sect('wizard', async () => {
            const out = {};
            await as(S.W.u.au, S.W.path);
            await wizardTo(S.W.path, S.s.D1.id, `${S.t}d1`);
            out.step = flat(await currentStep().first().innerText().catch(() => null), 60);
            out.field = await readField();
            await snap('e-w-01-step', {field: out.field, step: out.step});
            await openWindow();
            out.window = await readWindow();
            out.headerAx = await axExposure(page, '[role=dialog] thead').catch((e) => ({error: flat(e.message, 200)}));
            await snap('e-w-02-window', {window: out.window, headerAx: out.headerAx});
            await tick('Arts', true);
            await pickWin().getByRole('button', {name: 'Save', exact: true}).click();
            await idle(page); await sleep(800);
            out.afterWindow = await readField();
            await snap('e-w-03-arts-ticked', {field: out.afterWindow});
            out.review = await wizardSubmit('e-w-04');
            S.D1submitted = new Date().toISOString(); save();
            fact('wizard', out);
        });

        // ------------------------------------------------------------------ arrival: participants; the ticked users' dashboards and mailboxes
        if (on('arrival')) await sect('arrival', async () => {
            const out = {submittedAt: S.D1submitted};
            await as(S.W.u.mg, S.W.path);
            out.participants = await readParticipants(S.W.path, S.s.D1.id);
            await snap('e-r-01-participants', {participants: out.participants});
            if (!isOPS) {
                for (const k of ['fc', 'ed']) {
                    await as(S.W.u[k], S.W.path);
                    await page.goto(cu(S.W.path, '/dashboard/editorial')); await idle(page); await sleep(1000);
                    out[`${k}Dashboard`] = {heading: await listHeading(), rows: await listRows()};
                    await snap(`e-r-02-${k}-dashboard`, out[`${k}Dashboard`]);
                    out[`${k}Mail`] = await inbox(S.W.u[k]);
                }
            }
            out.mgMail = await inbox(S.W.u.mg);
            fact('arrival', out);
        });

        // ------------------------------------------------------------------ ops1 {OPS}: a stored category moderator survives the window's "Save" on main
        if (isOPS && on('ops1')) await sect('ops1', async () => {
            const out = {};
            const ctxId = S.W.id || sql(app, `SELECT server_id FROM servers WHERE path='${S.W.path}'`);
            const cat = sql(app, `SELECT category_id FROM categories WHERE context_id=${ctxId} AND path='arts'`);
            const uid = sql(app, `SELECT user_id FROM users WHERE username='${S.W.u.se}'`);
            const ug = sql(app, `SELECT ug.user_group_id FROM user_groups ug JOIN user_user_groups uug ON uug.user_group_id=ug.user_group_id WHERE ug.context_id=${ctxId} AND ug.role_id=17 AND uug.user_id=${uid} LIMIT 1`);
            out.ids = {ctxId, cat, uid, ug};
            const rows = () => sql(app, `SELECT user_id, user_group_id FROM subeditor_submission_group WHERE context_id=${ctxId} AND assoc_type=525 AND assoc_id=${cat}`);
            if (!rows()) sql(app, `INSERT INTO subeditor_submission_group (context_id, assoc_id, user_id, assoc_type, user_group_id) VALUES (${ctxId}, ${cat}, ${uid}, 525, ${ug})`);
            out.before = rows();
            await as(S.W.u.mg, S.W.path);
            const w = await editCategory(S.W.path, 'Arts');
            out.boxes = await assignBoxes(w);
            out.group = flat(await w.locator('fieldset, .pkpFormGroup').filter({hasText: 'Editorial Assignments'}).last().innerText().catch(() => null), 400);
            await snap('e-o-01-arts-window', {boxes: out.boxes, group: out.group});
            out.save = await saveCategoryWin(w);
            out.after = rows();
            await page.reload(); await idle(page);
            await page.locator('#categories-button').click(); await idle(page); await sleep(600);
            out.tab = flat(await page.locator('#categories table').first().innerText().catch(() => null), 400);
            await snap('e-o-02-tab', {tab: out.tab, rows: out.after});
            fact('ops1', out);
        });
    } finally {
        record('e-dialogs', {jsDialogs}, {merge: true});
        await close();
    }
});
