// U56 claim check, chunk I1215 (incidentals row: "Signature" emptied and "Save" pressed on
// Settings › Workflow › "Emails"). Spec lines: the Fields row "Signature" (64), Rule 2
// (123–152), Settings bullet 1 (426–429), the "Left out" item "Signature" emptied (846), fn-c.
// docs/specs/U56-emails-management.md
//
// Seeds its own scratch context per app and run (nothing is changed on publicknowledge):
//   T — manager mg, author au; every draft carries one contributor co (an address of its own),
//       so each submit sends the confirmation to au and "(Other Authors)" to co.
// Phases (PHASES=tab,sigall,mail,profile,empty,tpl; default all, in that order):
//   tab     the installed "Signature" (text, link address, "Insert Content" rows) as mg, as admin,
//           and read from the +90 server (the site at another address)
//   sigall  every "Manage Emails" row opened; which templates the screen fetched hold {$contextSignature}
//   mail    a submit with the installed signature, then a marker typed and saved, a submit
//   profile mg's own Profile › Contact "Signature" set; the journal's box unchanged
//   empty   the incidental: "Signature" emptied, "Save", the field read on the page and after a
//           reload, the page's errors per step, a second "Save", the stored row; a submit; admin's read
//   tpl     the marker back; the confirmation's default template saved without the placeholder; a submit
//
//   PROBE_FEATURE=U56 PROBE_AGENT=ccI1215 PROBE_RUN=r1 PROBE_NOTES_FEATURE=U56 \
//     bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U56/I1215/i1215.js
//   (run twice, PROBE_RUN=r1 and r2; REUSE=1 reuses the run's context from outFile('seed'))
//
// No assertions: every screen is recorded with screen()/shot(); facts-<run>-<app>.json collects
// the structured reads; errors-<run>-<app>.json lists every page error with the step it fell in.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, outFile} = require('../../../probe');

const ALL = 'tab,sigall,mail,profile,empty,tpl';
const PHASES = (process.env.PHASES || ALL).split(',');
const REUSE = process.env.REUSE === '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SELECT_ALL = process.platform === 'darwin' ? 'Meta+A' : 'Control+A';
const SIG_ID = 'emailSetup-emailSignature-control';
const re = (s) => new RegExp(`^${s.replace(/[()]/g, '\\$&')}$`);

forEachApp(async (app) => {
    const on = (p) => PHASES.includes(p);
    const ops = app.name === 'ops';
    const ackName = ops ? 'Submission Acknowledgement (Pending Moderation)' : 'Submission Confirmation';
    const seedFile = outFile('seed');
    let S = REUSE && fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')) : null;
    if (!S) {
        const T = tag('u56i');
        await app.api.createContext({tag: T, users: [
            {username: `${T}mg`, givenName: 'Mira', familyName: 'Manager', email: `${T}mg@mail.test`, roles: ['manager']},
            {username: `${T}au`, givenName: 'Abel', familyName: 'Author', email: `${T}au@mail.test`, roles: ['author']},
        ]});
        S = {T, drafts: 0, createdThrough: app.baseURL};
        fs.writeFileSync(seedFile, JSON.stringify(S, null, 2));
    }
    const T = S.T;
    const u = (k) => `${T}${k}`;
    const saveSeed = () => fs.writeFileSync(seedFile, JSON.stringify(S, null, 2));
    const log = (k, v) => console.log(`[${app.name} ${k}]`, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 3000));
    const F = (k, v) => { record('facts', {[k]: v}, {merge: true}); log(k, v); };

    const {page, close} = await launch(app);
    let step = 'start';
    const errs = [];
    const dialogs = [];
    page.on('pageerror', (e) => errs.push({step, kind: 'pageerror', text: String(e.message || e).slice(0, 300), at: new Date().toISOString()}));
    page.on('console', (m) => { if (m.type() === 'error') errs.push({step, kind: 'console', text: m.text().slice(0, 300), at: new Date().toISOString()}); });
    page.on('dialog', async (d) => { dialogs.push({step, type: d.type(), message: d.message(), url: page.url()}); await d.accept().catch(() => {}); });
    const errsOf = (s) => errs.filter((e) => e.step === s).map((e) => `${e.kind}: ${e.text}`);
    const ctx = (p, base = app.baseURL) => `${base}/index.php/${T}${p}`;
    const snap = async (label, extra) => { const s = await screen(page); record(label, extra ? {...s, extra} : s); await shot(page, label).catch(() => {}); return s; };

    // ------------------------------------------------------------ the "Emails" tab
    const panel = () => page.locator('#emails');
    async function openTab(base) {
        await page.goto(ctx('/management/settings/workflow', base));
        await idle(page);
        await page.getByRole('tab', {name: 'Emails', exact: true}).click();
        await idle(page);
        await panel().locator('input[name="submissionAcknowledgement"]').first().waitFor({timeout: 30000});
        await page.waitForFunction((id) => window.tinymce && window.tinymce.get(id) && window.tinymce.get(id).initialized, SIG_ID, {timeout: 20000}).catch(() => {});
    }
    // what the tab shows of "Signature": its label, description, editor, content, link
    async function sigState() {
        return page.evaluate((id) => {
            const p = document.querySelector('#emails');
            const vis = (e) => !!(e && e.getClientRects().length);
            const ed = window.tinymce && window.tinymce.get(id);
            const ifr = document.getElementById(`${id}_ifr`);
            const field = document.getElementById(id) ? document.getElementById(id).closest('.pkpFormField') : null;
            const labels = [...p.querySelectorAll('.pkpFormFieldLabel, legend, label')].filter(vis).map((e) => e.innerText.trim());
            const content = ed ? ed.getContent() : null;
            const a = ifr && ifr.contentDocument ? ifr.contentDocument.querySelector('a') : null;
            return {
                labelShown: labels.includes('Signature'),
                labels,
                fieldInDom: !!field,
                fieldText: field ? field.innerText.trim().slice(0, 400) : null,
                editor: ed ? {initialized: !!ed.initialized} : null,
                iframeVisible: vis(ifr),
                content,
                link: a ? {text: a.innerText, href: a.getAttribute('href')} : null,
                insertButtons: [...p.querySelectorAll('button')].filter(vis).map((b) => b.innerText.trim()).filter((t) => /Insert/.test(t)),
                status: [...p.querySelectorAll('[role=status]')].map((e) => e.innerText.trim()).filter(Boolean),
                errors: [...p.querySelectorAll('.pkpFieldError, .pkpFormField__error')].filter(vis).map((e) => e.innerText.trim()).filter(Boolean),
            };
        }, SIG_ID);
    }
    async function typeRich(id, text) {
        const ifr = page.locator(`#${id}_ifr`);
        const body = (await ifr.count()) ? page.frameLocator(`#${id}_ifr`).locator('body') : page.locator(`#${id}`);
        await body.click();
        await page.keyboard.press(SELECT_ALL);
        await page.keyboard.press('Delete');
        if (text) await body.pressSequentially(text, {delay: 5});
        await sleep(400);
    }
    // press the tab's "Save": the request the page sent, the answer, the inline status, the notices
    async function saveTab(label) {
        const reqP = page.waitForRequest((r) => /\/api\/v1\/contexts\/\d+/.test(r.url()) && r.method() !== 'GET', {timeout: 20000})
            .then((r) => { const raw = r.postData() || ''; let b = null; try { b = JSON.parse(raw); } catch (e) { b = null; } const m = raw.match(/emailSignature[^&,}]*/); return {method: r.method(), override: r.headers()['x-http-method-override'] || null, contentType: r.headers()['content-type'] || null, keys: b && typeof b === 'object' ? Object.keys(b) : null, emailSignature: b && typeof b === 'object' && 'emailSignature' in b ? b.emailSignature : (m ? m[0].slice(0, 200) : '(not sent)'), raw: raw.slice(0, 300)}; }).catch(() => null);
        const respP = page.waitForResponse((r) => /\/api\/v1\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: 20000})
            .then(async (r) => { const j = await r.json().catch(() => null); return {status: r.status(), emailSignature: j && 'emailSignature' in j ? j.emailSignature : '(absent)'}; }).catch(() => null);
        await panel().getByRole('button', {name: 'Save', exact: true}).click();
        const req = await reqP;
        const resp = await respP;
        const saved = await panel().locator('[role="status"]:has-text("Saved")').first().waitFor({timeout: 8000}).then(() => true).catch(() => false);
        await idle(page);
        const st = await sigState();
        const s = await snap(label, {req, resp, saved, st});
        return {req, resp, saved, st, notices: s.notices};
    }

    // ------------------------------------------------------------ Manage Emails
    async function openManage() {
        await page.goto(ctx('/management/settings/manageEmails'));
        await idle(page);
        await page.locator('main').getByRole('button', {name: /^Edit /}).first().waitFor({timeout: 30000});
    }
    const rowNames = () => page.evaluate(() => [...document.querySelectorAll('main button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).filter((s) => /^Edit /.test(s)).map((s) => s.replace(/^Edit (Edit )?/, '')));
    async function closeTop(nameRe) {
        const d = page.getByRole('dialog', {name: nameRe}).last();
        await d.getByRole('button', {name: 'Close', exact: true}).first().click();
        await d.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
        await sleep(700); // the modal store's 450 ms slot (patterns 4f)
    }
    async function openEmail(name) {
        const btn = page.locator('main').getByRole('button', {name: `Edit ${name}`, exact: true});
        if (!(await btn.count())) return {absent: true};
        const respP = page.waitForResponse((r) => /api\/v1\/(mailables|emailTemplates)\//.test(r.url()) && r.request().method() === 'GET', {timeout: 20000}).catch(() => null);
        await btn.click();
        const r = await respP;
        const data = r ? await r.json().catch(() => null) : null;
        const kind = r && /mailables/.test(r.url()) ? 'multi' : 'single';
        const dlg = kind === 'multi' ? page.getByRole('dialog', {name, exact: true}) : page.getByRole('dialog', {name: 'Edit Template'});
        await dlg.last().waitFor({timeout: 20000}).catch(() => {});
        await idle(page);
        return {kind, data, status: r && r.status(), dlg: dlg.last()};
    }
    // the email's default template: body set, "Save"
    async function editDefaultBody(name, body, label) {
        const o = await openEmail(name);
        if (o.absent) return {absent: true};
        if (o.kind === 'multi') {
            await o.dlg.getByRole('button', {name: 'Edit', exact: true}).first().click();
            await page.getByRole('dialog', {name: 'Edit Template'}).last().waitFor({timeout: 15000});
            await idle(page);
        }
        const d = page.getByRole('dialog', {name: 'Edit Template'}).last();
        await page.waitForFunction(() => window.tinymce && window.tinymce.get('editEmailTemplate-body-control-en') && window.tinymce.get('editEmailTemplate-body-control-en').initialized, null, {timeout: 15000}).catch(() => {});
        await typeRich('editEmailTemplate-body-control-en', body);
        const respP = page.waitForResponse((r) => /api\/v1\/emailTemplates/.test(r.url()) && r.request().method() !== 'GET', {timeout: 20000}).then((r) => ({status: r.status()})).catch(() => null);
        await d.getByRole('button', {name: 'Save', exact: true}).click();
        const resp = await respP;
        const closed = await d.waitFor({state: 'hidden', timeout: 8000}).then(() => true).catch(() => false);
        await sleep(700);
        await idle(page);
        await snap(label, {resp, closed});
        if (o.kind === 'multi') await closeTop(re(name)).catch(() => {});
        return {kind: o.kind, resp, closed};
    }

    // ------------------------------------------------------------ wizard + mail
    async function submitDraft(label) {
        S.drafts += 1; saveSeed();
        const dt = `${T}d${S.drafts}`;
        const title = `I1215 draft ${dt}`;
        const {submissionId} = await app.api.createSubmission({tag: dt, context: T, submitter: u('au'), title, submitted: false,
            contributors: [{givenName: 'Cleo', familyName: 'Coauthor', email: `${dt}co@mail.test`}]});
        await signIn(page, u('au'), {contextPath: T});
        const out = {submissionId, title, co: `${dt}co@mail.test`};
        step = `${label}-wizard`;
        try {
            if (app.name === 'ojs') {
                const {SubmissionWizardPage} = require(path.join(app.suiteDir, 'pages', 'SubmissionWizardPage.js'));
                const w = new SubmissionWizardPage(page, T);
                await w.goto(submissionId);
                await w.expectStep('Upload Files');
                await w.uploadFile();
                await w.continueTo('Details');
                await w.continueTo('Contributors');
                await w.continueTo('For the Editors');
                await w.continueToReview(submissionId);
                await w.submitAndConfirm();
            } else {
                const W = require(path.join(app.suiteDir, 'pages', 'SubmissionWizardPages.js'));
                await page.goto(W.wizardUrl(T, submissionId));
                await idle(page);
                if (app.name === 'omp') await W.completeAndSubmitDraft(page, `ms-${dt}.txt`); else await W.completeAndSubmitDraft(page);
            }
            out.submitted = true;
        } catch (e) {
            out.error = String(e.stack || e).split('\n').slice(0, 3).join(' | ');
        }
        await snap(`${label}-submitted`, out);
        await signOut(page);
        return out;
    }
    async function mailOf(to, contains) {
        const m = await app.mail.find({to, contains, timeoutMs: 45000}).catch((e) => ({error: String(e.message).slice(0, 200)}));
        if (!m || m.error) return m;
        const full = await app.mail.fullMessage(m.ID);
        const html = (full.HTML || '').replace(/\r/g, '');
        const text = (full.Text || '').replace(/\r/g, '');
        return {subject: full.Subject, to: (full.To || []).map((a) => a.Address), textTail: text.trim().slice(-360), htmlTail: html.trim().slice(-500),
            dash: /—/.test(html), automated: /This is an automated message from/.test(html), marker: /I1215 sig/.test(html), profileMarker: /I1215 profile/.test(html)};
    }
    async function mailsFor(D, ackContains) {
        return {ack: await mailOf(`${u('au')}@mail.test`, ackContains || D.title), other: await mailOf(D.co, D.title)};
    }

    try {
        // ======================================================= tab: the installed signature
        if (on('tab')) {
            step = 'tab';
            await signIn(page, u('mg'), {contextPath: T});
            await openTab();
            await snap('t-01-tab-installed');
            const st = await sigState();
            await loc(page, 'Emails tab: Signature editor iframe', page.locator(`#${SIG_ID}_ifr`));
            await loc(page, 'Emails tab: Signature "Insert Content"', panel().getByRole('button', {name: 'Insert Content'}));
            await loc(page, 'Emails tab: Save', panel().getByRole('button', {name: 'Save', exact: true}));
            const desc = await panel().getByText('Emails sent automatically on behalf of the journal will have the following signature added.', {exact: true}).count();
            await panel().getByRole('button', {name: 'Insert Content'}).click();
            const ic = page.getByRole('dialog', {name: 'Insert Content'});
            await ic.waitFor({timeout: 15000});
            await idle(page);
            const is = await snap('t-02-insert-content');
            const rows = (await ic.getByRole('listitem').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
            await closeTop(/^Insert Content$/);
            F('t-installed', {st, descriptionCount: desc, insertRows: rows, insertDialog: is.text.dialog, createdThrough: S.createdThrough, contextHome: ctx('')});
            // the same tab served at another address (the +90 server, same database)
            const other = app.variant('validation');
            await openTab(other);
            const st2 = await sigState();
            await snap('t-03-tab-other-address');
            F('t-other-address', {base: other, link: st2.link, content: st2.content});
            await signOut(page);
            // admin, the other permission level, read-only
            await signIn(page, 'admin', {contextPath: T});
            await openTab();
            const sa = await sigState();
            await snap('t-04-tab-admin');
            F('t-admin', {labelShown: sa.labelShown, content: sa.content, insertButtons: sa.insertButtons});
            await signOut(page);
            F('t-errors', errsOf('tab'));
        }

        // ======================================================= sigall: Rule 2's list
        if (on('sigall')) {
            step = 'sigall';
            await signIn(page, u('mg'), {contextPath: T});
            await openManage();
            const names = await rowNames();
            await snap('a-01-list', {names});
            const out = [];
            for (const n of names) {
                await openManage();
                const o = await openEmail(n);
                if (o.absent) { out.push({name: n, absent: true}); continue; }
                const tpls = o.kind === 'multi' ? (o.data && o.data.emailTemplates) || [] : [o.data];
                out.push({name: n, kind: o.kind, status: o.status, templates: tpls.filter(Boolean).map((t) => ({key: t.key, sig: /\{\$contextSignature\}/.test((t.body && t.body.en) || '')}))});
                await closeTop(o.kind === 'multi' ? re(n) : /^Edit Template$/).catch(() => {});
            }
            F('a-sigall', {count: names.length, withSig: out.filter((x) => x.templates && x.templates.some((t) => t.sig)).map((x) => `${x.name} [${x.templates.filter((t) => t.sig).map((t) => t.key).join(',')}]`),
                failed: out.filter((x) => x.absent || x.status !== 200).map((x) => x.name)});
            F('a-errors', errsOf('sigall'));
            await signOut(page);
        }

        // ======================================================= mail: installed, then a marker
        if (on('mail')) {
            const D0 = await submitDraft('m-01-d0');
            F('m-d0', {D0, mails: await mailsFor(D0)});
            step = 'mail-set';
            await signIn(page, u('mg'), {contextPath: T});
            await openTab();
            await typeRich(SIG_ID, `I1215 sig ${T}`);
            const set = await saveTab('m-02-signature-set');
            await page.reload(); await idle(page);
            await openTab();
            const setReloaded = await sigState();
            await snap('m-03-signature-set-reloaded');
            await signOut(page);
            const D1 = await submitDraft('m-04-d1');
            F('m-set', {save: {req: set.req, resp: set.resp, saved: set.saved, samePage: set.st.content, notices: set.notices}, reloaded: setReloaded.content, errors: errsOf('mail-set'), D1, mails: await mailsFor(D1)});
        }

        // ======================================================= profile: the user's own "Signature"
        if (on('profile')) {
            step = 'profile';
            await signIn(page, u('mg'), {contextPath: T});
            await page.goto(ctx('/user/profile'));
            await idle(page);
            await page.getByRole('tab', {name: 'Contact', exact: true}).click();
            const form = page.locator('#contactForm');
            await form.waitFor({timeout: 30000});
            await page.waitForFunction(() => window.tinymce && window.tinymce.get().some((e) => /^signature/.test(e.id) && e.initialized), null, {timeout: 20000}).catch(() => {});
            const pid = await page.evaluate(() => (window.tinymce.get().find((e) => /^signature/.test(e.id)) || {}).id || null);
            await snap('p-01-profile-contact');
            let saveResp = null;
            if (pid) {
                await typeRich(pid, `I1215 profile ${T}`);
                // a scratch user has no Country, which the Contact form requires
                const country = form.locator('select[name="country"]');
                if (!(await country.inputValue().catch(() => ''))) await country.selectOption('CA');
                const respP = page.waitForResponse((r) => /saveContact|save-contact/i.test(r.url()), {timeout: 20000}).then(async (r) => ({status: r.status(), json: await r.json().then((j) => ({status: j.status})).catch(() => null)})).catch(() => null);
                await form.getByRole('button', {name: 'Save', exact: true}).click();
                saveResp = await respP;
                await idle(page);
            }
            await snap('p-02-profile-saved', {saveResp});
            await page.goto(ctx('/user/profile'));
            await idle(page);
            await page.getByRole('tab', {name: 'Contact', exact: true}).click();
            await form.waitFor({timeout: 30000});
            await page.waitForFunction(() => window.tinymce && window.tinymce.get().some((e) => /^signature/.test(e.id) && e.initialized), null, {timeout: 20000}).catch(() => {});
            const profileReloaded = await page.evaluate(() => { const e = window.tinymce.get().find((x) => /^signature/.test(x.id)); return e ? e.getContent() : null; });
            await snap('p-02b-profile-reloaded', {profileReloaded});
            await openTab();
            const st = await sigState();
            await snap('p-03-tab-after-profile');
            F('p-profile', {editorId: pid, saveResp, profileReloaded, journalSignature: st.content, errors: errsOf('profile')});
            await signOut(page);
        }

        // ======================================================= empty: the incidental
        if (on('empty')) {
            step = 'empty-before';
            await signIn(page, u('mg'), {contextPath: T});
            await openTab();
            const before = await sigState();
            await snap('e-01-before');
            await typeRich(SIG_ID, '');
            const typed = await sigState();
            step = 'empty-save';
            const s1 = await saveTab('e-02-saved-same-page');
            await sleep(2000);
            const s1later = await sigState();
            await snap('e-03-same-page-2s-later');
            const stored = sql(app, `SELECT count(*) FROM ${app.contextTables.settings} s JOIN ${app.contextTables.table} c ON c.${app.contextTables.id} = s.${app.contextTables.id} WHERE c.path = '${T}' AND s.setting_name = 'emailSignature'`).trim();
            const storedVal = sql(app, `SELECT locale, coalesce(setting_value, '<null>') FROM ${app.contextTables.settings} s JOIN ${app.contextTables.table} c ON c.${app.contextTables.id} = s.${app.contextTables.id} WHERE c.path = '${T}' AND s.setting_name = 'emailSignature'`).trim();
            // the same page: "Save" pressed a second time, nothing typed
            step = 'empty-save2';
            const s2 = await saveTab('e-04-second-save-same-page');
            // the same page: another tab of the page and back
            step = 'empty-tabs';
            await page.getByRole('tab', {name: 'Setup', exact: true}).first().click().catch(() => {});
            await idle(page);
            await page.getByRole('tab', {name: 'Emails', exact: true}).click();
            await idle(page);
            const backOnTab = await sigState();
            await snap('e-05-other-tab-and-back');
            // a reload
            step = 'empty-reload';
            await page.reload(); await idle(page);
            await openTab();
            await sleep(1500);
            const reloaded = await sigState();
            await snap('e-06-reloaded');
            // leaving the page with a change unsaved
            step = 'empty-leave';
            await panel().locator('input[name="notifyAllAuthors"]').nth(1).check().catch(() => {});
            await sleep(300);
            await page.goto(ctx('/management/settings/manageEmails'));
            await idle(page);
            await sleep(2000);
            await snap('e-07-left-unsaved');
            await signOut(page);
            F('e-empty', {before: before.content, typed: typed.content,
                save: {req: s1.req, resp: s1.resp, saved: s1.saved, notices: s1.notices, samePage: s1.st, twoSecondsLater: {labelShown: s1later.labelShown, fieldInDom: s1later.fieldInDom, editor: s1later.editor, iframeVisible: s1later.iframeVisible, content: s1later.content}},
                stored: {rows: stored, values: storedVal},
                errorsOnSave: errsOf('empty-save'),
                secondSave: {req: s2.req, resp: s2.resp, saved: s2.saved, notices: s2.notices, labelShown: s2.st.labelShown, content: s2.st.content}, errorsOnSecondSave: errsOf('empty-save2'),
                backOnTab: {labelShown: backOnTab.labelShown, fieldInDom: backOnTab.fieldInDom, content: backOnTab.content}, errorsTabs: errsOf('empty-tabs'),
                reloaded: {labelShown: reloaded.labelShown, fieldInDom: reloaded.fieldInDom, editor: reloaded.editor, iframeVisible: reloaded.iframeVisible, content: reloaded.content, insertButtons: reloaded.insertButtons}, errorsOnReload: errsOf('empty-reload'),
                leave: {dialogs: dialogs.filter((d) => d.step === 'empty-leave')}, errorsLeave: errsOf('empty-leave')});
            const D2 = await submitDraft('e-08-d2');
            F('e-mail', {D2, mails: await mailsFor(D2)});
            step = 'empty-admin';
            await signIn(page, 'admin', {contextPath: T});
            await openTab();
            const ad = await sigState();
            await snap('e-09-admin-after-empty');
            F('e-admin', {labelShown: ad.labelShown, fieldInDom: ad.fieldInDom, content: ad.content, errors: errsOf('empty-admin')});
            await signOut(page);
        }

        // ======================================================= tpl: the placeholder dropped
        if (on('tpl')) {
            step = 'tpl';
            await signIn(page, u('mg'), {contextPath: T});
            await openTab();
            await typeRich(SIG_ID, `I1215 sig ${T}`);
            const back = await saveTab('x-01-signature-set-again');
            await openManage();
            const ed = await editDefaultBody(ackName, 'I1215 body without the placeholder, {$recipientName}.', 'x-02-template-edited');
            await signOut(page);
            const D3 = await submitDraft('x-03-d3');
            F('x-tpl', {signatureSaved: back.resp, edit: ed, D3, mails: await mailsFor(D3, 'I1215 body without the placeholder'), errors: errsOf('tpl')});
        }
    } finally {
        record('errors', errs);
        record('dialogs', dialogs);
        await close();
    }
});
