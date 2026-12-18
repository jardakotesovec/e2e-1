// U34 claim check, chunk I1218 (incidentals row): the copy of a decision letter to the other
// contributors ("Notify All Authors") when several Authors are assigned. Spec lines: Side effects
// "The author's email" (424–435), Settings "Notify All Authors" (497–505), fn-m, fn-t.
//
// Per app one scratch context (tag u34i1218) with mgr (manager), se (sectionEditor, a Moderator on
// OPS, the deciding editor), au1 "Ada Alpha" (submitter), au2 "Ben Beta", au3 "Cleo Gamma" (authors),
// and these submissions (submitter au1, se in participants[]):
//   a  au2 + au3 assigned too (three assigned Authors); contributors[] "Dora Delta" (no account) and
//      "Ben Beta" with au2's own address → "Decline Submission" with the subject edited and a PDF
//      attached, at the default "Notify All Authors": the letter, Dora's copy, au2's single mail,
//      au1's author workflow (a Submission-stage letter: no "Notifications" list)
//   b  au1 alone assigned; contributor "Dora Delta" → "Send for Review" (OJS) / "Send to External
//      Review" (OMP) / "Decline Submission" (OPS), subject edited: the one-author copy
//   c  as a, Dora only → "Notify All Authors" flipped to the assigned-authors option on screen,
//      "Decline Submission": no copy; the setting restored afterwards
//   d  {OJS OMP} as a, Dora only → "Send for Review" / "Send to External Review" at the default: the
//      copy, and the review stage's "Notifications" list of au1, au2 and au3 (phase authors; b's au1 too)
// Phase seeded reads publicknowledge's Settings › Workflow › Emails as manager.maya (read-only).
// Settings › Workflow › Emails is read at the default, left once with the radio changed and unsaved,
// saved, reloaded and restored.
//
// Run per app, twice (r1, r2), each run seeding its own context; the state file is outFile('i1218-state.json'):
//   PROBE_FEATURE=U34 PROBE_AGENT=cci1218e PROBE_RUN=r1 PROBE_NOTES_FEATURE=U34 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U34/I1218/i1218.js
//   PHASES=seed,seeded,settings,a,b,c,d,authors   (default all; later phases reuse the state file of the same PROBE_RUN;
//   seed adds any submission the state file lacks)
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, outFile} =
    require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const PDF = path.join(REPO, 'apps/ojs/playwright/fixtures/files/article.pdf');
const ALL = ['seed', 'seeded', 'settings', 'a', 'b', 'c', 'd', 'authors'];
const PHASES = process.env.PHASES ? process.env.PHASES.split(',') : ALL;
const on = (p) => PHASES.includes(p);
const log = (...a) => console.log(...a);
const flat = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n || 400));

async function sect(name, fn) {
    try { await fn(); } catch (e) { log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 3).join(' | ')); record(`${name}-FAILED`, {error: String(e.stack || e).slice(0, 800)}); }
}
async function snap(page, name, extra) {
    let s;
    try { s = await screen(page); } catch (e) { s = {url: page.url(), error: String(e.message).slice(0, 200)}; }
    if (extra) Object.assign(s, extra);
    record(name, s);
    await shot(page, name).catch(() => {});
    return s;
}
const dialogTexts = (page) => page.locator('[role="dialog"]:visible').evaluateAll((els) => els.map((d) => ({
    name: d.getAttribute('aria-label') || (d.getAttribute('aria-labelledby') && document.getElementById(d.getAttribute('aria-labelledby'))?.innerText) || null,
    text: d.innerText.slice(0, 4000),
    buttons: [...d.querySelectorAll('button, a')].filter((b) => b.getClientRects().length).map((b) => (b.getAttribute('aria-label') || b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 80)).filter(Boolean).slice(0, 40),
}))).catch(() => []);
const topWin = (page) => page.locator('[role="dialog"]:visible').last();
async function closeTop(page) {
    const c = topWin(page).locator('button:visible, a:visible').filter({hasText: /^\s*(Cancel|Close)\s*$/}).last();
    if (await c.count()) { await c.click({timeout: 5000}).catch(() => {}); await idle(page); await page.waitForTimeout(400); }
    else { await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(400); }
}
// The wizard page as data: heading, rail, subject, recipients, attachments, footer buttons.
const wizInfo = (page) => page.evaluate(() => {
    const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const main = document.querySelector('main') || document.body;
    const txt = (e) => (e ? e.innerText.trim().replace(/\s+/g, ' ') : null);
    const labelOf = (i) => { const l = i.id && document.querySelector(`label[for="${i.id}"]`); return (l ? l.innerText : i.getAttribute('aria-label') || i.placeholder || '').trim(); };
    const subject = [...main.querySelectorAll('input')].filter(vis).find((i) => /^Subject/i.test(labelOf(i)));
    const btns = [...main.querySelectorAll('button')].filter(vis).map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 60);
    return {url: location.href, h1: txt(main.querySelector('h1')), subject: subject ? subject.value : null, subjectName: subject ? subject.name : null,
        recipients: txt(main.querySelector('.composer__recipients')), attachments: [...main.querySelectorAll('.composer__attachment')].filter(vis).map((e) => txt(e).slice(0, 200)),
        buttons: btns, text: main.innerText.slice(0, 4000)};
});

forEachApp(async (app) => {
    const sf = outFile('i1218-state.json');
    const sc = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    const save = () => fs.writeFileSync(sf, JSON.stringify(sc, null, 2));
    const isOMP = app.name === 'omp';
    const isOPS = app.name === 'ops';
    const ctxUrl = (p) => app.url(`/index.php/${sc.contextPath}${p}`);
    const stageKey = isOPS ? 'workflow_5' : 'workflow_1';
    const workflow = (id) => ctxUrl(`/dashboard/editorial?workflowSubmissionId=${id}&workflowMenuKey=${stageKey}`);
    const authorWorkflow = (id) => ctxUrl(`/dashboard/mySubmissions?workflowSubmissionId=${id}`);
    const mailOf = (u) => `${u}@mail.test`;

    if (on('seed') && !sc.contextPath) {
        const t = tag('u34i1218');
        const people = [['mgr', 'manager', 'Mira', 'Manager'], ['se', 'sectionEditor', 'Sid', 'Section'],
            ['au1', 'author', 'Ada', 'Alpha'], ['au2', 'author', 'Ben', 'Beta'], ['au3', 'author', 'Cleo', 'Gamma']];
        const users = people.map(([k, role, g, f]) => ({username: `${t}${k}`, roles: [role], givenName: g, familyName: f}));
        const ctx = await app.api.createContext({tag: t, context: {name: `U34 I1218 ${t}`, acronym: 'U34I', contactName: 'I1218 Contact', contactEmail: `${t}contact@mail.test`}, users});
        sc.tag = t; sc.contextPath = ctx.path || t; sc.contextName = `U34 I1218 ${t}`;
        sc.users = Object.fromEntries(people.map(([k]) => [k, `${t}${k}`]));
        sc.subs = {};
        save();
    }
    if (on('seed') && sc.contextPath) {
        const t = sc.tag, u = sc.users;
        const se = {username: u.se, role: 'sectionEditor'};
        const dora = (k) => ({givenName: 'Dora', familyName: 'Delta', email: `${t}dora${k}@mail.test`});
        const three = [se, {username: u.au2, role: 'author'}, {username: u.au3, role: 'author'}];
        const seeds = {
            a: {title: `I1218 A three authors ${t}`, participants: three, contributors: [dora('a'), {givenName: 'Ben', familyName: 'Beta', email: mailOf(u.au2)}]},
            b: {title: `I1218 B one author ${t}`, participants: [se], contributors: [dora('b')]},
            c: {title: `I1218 C assigned only ${t}`, participants: three, contributors: [dora('c')]},
            ...(isOPS ? {} : {d: {title: `I1218 D three authors review ${t}`, participants: three, contributors: [dora('d')]}}),
        };
        for (const [k, spec] of Object.entries(seeds)) {
            if (sc.subs[k]) continue;
            const r = await app.api.createSubmission({tag: `${t}${k}`, context: sc.contextPath, submitter: u.au1, ...spec});
            sc.subs[k] = {id: r.submissionId, title: spec.title, dora: spec.contributors[0].email, contributors: r.contributors};
            log(`[seed ${k}]`, r.submissionId, JSON.stringify(r.contributors || []));
        }
        save(); record('seed', sc);
    }
    const u = sc.users, S = sc.subs;
    const {page, close} = await launch(app);
    const dialogsSeen = [];
    page.on('dialog', async (d) => { dialogsSeen.push({type: d.type(), message: d.message(), url: page.url()}); log('[browser dialog]', d.type(), flat(d.message(), 120)); await d.accept().catch(() => {}); });
    const signInAs = async (user) => { await signIn(page, user, {contextPath: sc.contextPath}); await idle(page); };

    async function readSetting(label) {
        const radios = page.locator('input[name="notifyAllAuthors"]');
        await radios.first().waitFor({timeout: 30000});
        const values = await radios.evaluateAll((els) => els.map((e) => ({value: e.value, checked: e.checked, label: (document.querySelector(`label[for="${e.id}"]`) || e.closest('label') || {}).innerText?.trim()})));
        const block = await radios.first().evaluate((e) => { const f = e.closest('fieldset, .pkpFormField'); return f ? f.innerText.trim().replace(/\s+/g, ' ').slice(0, 600) : null; });
        await snap(page, label, {values, block});
        log(`[${label}]`, JSON.stringify(values.map((v) => `${v.checked ? '(x)' : '( )'} ${v.label}`)));
        return values;
    }
    async function openEmailsTab(label) {
        await page.goto(ctxUrl('/management/settings/workflow')); await idle(page);
        const tab = page.getByRole('tab', {name: 'Emails', exact: true});
        await tab.waitFor({timeout: 30000});
        await loc(page, 'Settings › Workflow: the "Emails" tab', tab);
        await tab.click(); await idle(page);
        return readSetting(label);
    }
    async function setNotifyAll(value, label) {
        await openEmailsTab(`${label}-before`);
        const radio = page.locator(`input[name="notifyAllAuthors"][value="${value}"]`);
        await loc(page, `Settings › Workflow › Emails: notifyAllAuthors radio value=${value}`, radio);
        await radio.check();
        const panel = page.getByRole('tabpanel', {name: 'Emails', exact: true});
        const saveBtn = panel.getByRole('button', {name: 'Save', exact: true}).first();
        await loc(page, 'Settings › Workflow › Emails: the form\'s "Save"', saveBtn);
        await saveBtn.click();
        await page.locator('[role="status"]:has-text("Saved")').first().waitFor({timeout: 15000}).catch(() => {});
        await idle(page);
        const same = await readSetting(`${label}-saved-same-page`);
        await page.reload(); await idle(page);
        await page.getByRole('tab', {name: 'Emails', exact: true}).click(); await idle(page);
        const reloaded = await readSetting(`${label}-saved-reloaded`);
        return {same, reloaded};
    }
    async function openWorkflow(id, label) {
        await page.goto(workflow(id)); await idle(page);
        await page.locator('[role="dialog"]:visible').first().waitFor({timeout: 30000}).catch(() => {});
        await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
        await idle(page);
        const actions = await page.locator('[data-cy="workflow-action-items"] button:visible').allInnerTexts().catch(() => []);
        await snap(page, label, {actions});
        log(`[${label}] actions:`, JSON.stringify(actions));
        return actions;
    }
    async function pressDecision(name, label) {
        const btn = page.locator('[data-cy="workflow-action-items"]').getByRole('button', {name, exact: true});
        await loc(page, `workflow: the "${name}" decision button`, btn);
        await btn.click(); await idle(page);
        await page.waitForURL(/decision\/record/, {timeout: 30000});
        await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden', timeout: 30000}).catch(() => {});
        await idle(page);
        await page.waitForFunction(() => { const i = [...document.querySelectorAll('main input')].find((x) => x.name && /subject/i.test(x.name)); return !i || i.value.length > 0; }, null, {timeout: 20000}).catch(() => {});
        const w = await wizInfo(page);
        await snap(page, `${label}-p1`, {wiz: w});
        log(`[${label}] h1:`, w.h1, '| subject:', w.subject, '| recipients:', flat(w.recipients, 200));
        return w;
    }
    async function editSubject(text, label) {
        const box = page.locator('main').getByRole('textbox', {name: 'Subject:', exact: true});
        await loc(page, 'decision wizard: the email page\'s "Subject" box', box);
        await box.fill(text);
        await box.blur();
        const w = await wizInfo(page);
        record(`${label}-subject-edited`, {subject: w.subject});
        return w;
    }
    async function attachFile(label) {
        const att = page.getByRole('button', {name: 'Attach Files', exact: true}).first();
        await loc(page, 'decision wizard: "Attach Files"', att);
        await att.click(); await idle(page);
        const win = topWin(page);
        await win.waitFor({timeout: 30000}); await page.waitForTimeout(600); await idle(page);
        await snap(page, `${label}-attach-window`);
        const up = win.getByRole('button', {name: /Upload File/}).first();
        await up.click(); await idle(page); await page.waitForTimeout(400);
        await win.locator('input[type="file"]').first().setInputFiles(PDF);
        await page.waitForFunction(() => { const d = [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length).pop(); return d && /article\.pdf/.test(d.innerText); }, null, {timeout: 30000}).catch(() => {});
        await idle(page); await page.waitForTimeout(800);
        await win.getByRole('button', {name: 'Attach Files', exact: true}).last().click(); await idle(page);
        await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length).length === 0, null, {timeout: 15000}).catch(() => {});
        const w = await wizInfo(page);
        await snap(page, `${label}-attached`, {attachments: w.attachments});
        return w.attachments;
    }
    async function continueAndRecord(label) {
        const rec = page.getByRole('button', {name: 'Record Decision', exact: true});
        for (let i = 0; i < 6 && !(await rec.isVisible().catch(() => false)); i++) {
            await page.getByRole('button', {name: 'Continue', exact: true}).first().click(); await idle(page); await page.waitForTimeout(300);
            await snap(page, `${label}-p${i + 2}`, {wiz: await wizInfo(page)});
        }
        await loc(page, 'decision wizard: "Record Decision"', rec);
        await rec.click(); await idle(page);
        await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog]')].some((e) => e.getClientRects().length), null, {timeout: 30000}).catch(() => {});
        await page.waitForTimeout(600); await idle(page);
        const d = (await dialogTexts(page)).slice(-1)[0];
        await snap(page, `${label}-recorded`, {dialog: d});
        log(`[${label} recorded]`, flat(d && d.text, 200));
        return d;
    }
    async function mailRead(email, marker, label) {
        try {
            const m = await app.mail.find({to: email, contains: marker, timeoutMs: 30000});
            const full = await app.mail.fullMessage(m.ID).catch(() => null);
            const out = {to: email, subject: m.Subject, from: m.From, toList: (full && full.To || m.To || []).map((x) => `${x.Name} <${x.Address}>`), cc: full && full.Cc, attachments: full && (full.Attachments || []).map((a) => a.FileName), html: full && String(full.HTML || '').slice(0, 3000), text: flat(full && full.Text, 2000), count: await app.mail.count({to: email, contains: marker})};
            record(label, out);
            log(`[${label}]`, JSON.stringify({subject: out.subject, from: out.from, to: out.toList, att: out.attachments, count: out.count, text: flat(out.text, 400)}));
            return out;
        } catch (e) { record(label, {to: email, none: true, error: String(e.message).slice(0, 200)}); log(`[${label}] no mail:`, flat(e.message, 120)); return null; }
    }
    async function authorNotifications(user, id, label) {
        await signInAs(user);
        await page.goto(authorWorkflow(id)); await idle(page);
        await page.locator('[role="dialog"]:visible').first().waitFor({timeout: 30000}).catch(() => {});
        await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
        await idle(page); await page.waitForTimeout(500);
        const s = await snap(page, `${label}-workflow`);
        const dlg = page.locator('[role="dialog"]:visible').first();
        const h = dlg.getByRole('heading', {name: 'Notifications', exact: true}).first();
        const out = {heading: await h.count()};
        if (out.heading) {
            await loc(page, 'author workflow: the "Notifications" heading', h);
            const section = h.locator('xpath=ancestor::*[self::div or self::section][1]');
            out.rows = await section.locator('li, tr, button, a').evaluateAll((els) => els.map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 200)).filter(Boolean).slice(0, 10)).catch(() => []);
            const first = section.locator('button, a').first();
            if (await first.count()) {
                await first.click(); await idle(page); await page.waitForTimeout(800);
                const d = (await dialogTexts(page)).slice(-1)[0];
                out.letter = d && {name: d.name, text: flat(d.text, 1500)};
                await snap(page, `${label}-letter`, {letter: out.letter});
                await closeTop(page);
            }
        }
        out.dialogText = flat(s.text && s.text.dialog, 1500);
        record(`${label}-notifications`, out);
        log(`[${label}] notifications:`, JSON.stringify(out.rows), '| letter:', flat(out.letter && out.letter.text, 200));
        return out;
    }

    try {
        if (on('seeded')) await sect('seeded', async () => {
            await signIn(page, 'manager.maya', {contextPath: app.contextPath}); await idle(page);
            await page.goto(app.url(`/index.php/${app.contextPath}/management/settings/workflow`)); await idle(page);
            await page.getByRole('tab', {name: 'Emails', exact: true}).click(); await idle(page);
            await readSetting('seeded-publicknowledge-default');
        });
        if (on('settings')) await sect('settings', async () => {
            await signInAs(u.mgr);
            const def = await openEmailsTab('settings-default');
            // left once with the radio changed and unsaved: another tab, then away by address
            await page.locator('input[name="notifyAllAuthors"][value="false"]').check();
            const other = page.getByRole('tab', {name: 'Submission', exact: true}).or(page.getByRole('tab', {name: 'Review', exact: true})).first();
            const otherName = await other.innerText().catch(() => null);
            await other.click(); await idle(page); await page.waitForTimeout(400);
            await snap(page, 'settings-unsaved-other-tab', {otherName});
            await page.getByRole('tab', {name: 'Emails', exact: true}).click(); await idle(page);
            const back = await readSetting('settings-unsaved-back-on-tab');
            await page.goto(ctxUrl('/management/settings/workflow')); await idle(page);
            await page.getByRole('tab', {name: 'Emails', exact: true}).click(); await idle(page);
            const after = await readSetting('settings-unsaved-after-leave');
            record('settings-summary', {def, back, after, dialogs: dialogsSeen.slice()});
        });
        if (on('a')) await sect('a', async () => {
            await signInAs(u.se);
            await openWorkflow(S.a.id, 'a-se-workflow');
            const w = await pressDecision('Decline Submission', 'a-se-decline');
            sc.a = {defaultSubject: w.subject, recipients: w.recipients};
            const marker = `I1218A ${sc.tag}`;
            await editSubject(`${w.subject} ${marker}`, 'a-se-decline');
            sc.a.attachments = await attachFile('a-se-decline');
            sc.a.closing = await continueAndRecord('a-se-decline');
            save();
            const letter = await mailRead(mailOf(u.au1), marker, 'a-mail-au1');
            const au2 = await mailRead(mailOf(u.au2), marker, 'a-mail-au2');
            const au3 = await mailRead(mailOf(u.au3), marker, 'a-mail-au3');
            const dora = await mailRead(S.a.dora, marker, 'a-mail-dora');
            await page.waitForTimeout(3000);
            const au2Count = await app.mail.count({to: mailOf(u.au2), contains: marker});
            record('a-summary', {letter: letter && {subject: letter.subject, from: letter.from, to: letter.toList, att: letter.attachments, count: letter.count}, au2Count, au3: au3 && au3.count, dora: dora && {subject: dora.subject, from: dora.from, to: dora.toList, att: dora.attachments, html: dora.html, text: dora.text, count: dora.count}});
        });
        if (on('b')) await sect('b', async () => {
            await signInAs(u.se);
            await openWorkflow(S.b.id, 'b-se-workflow');
            const name = isOPS ? 'Decline Submission' : (isOMP ? 'Send to External Review' : 'Send for Review');
            const w = await pressDecision(name, 'b-se-decision');
            const marker = `I1218B ${sc.tag}`;
            await editSubject(`${w.subject} ${marker}`, 'b-se-decision');
            await continueAndRecord('b-se-decision');
            const letter = await mailRead(mailOf(u.au1), marker, 'b-mail-au1');
            const dora = await mailRead(S.b.dora, marker, 'b-mail-dora');
            record('b-summary', {decision: name, letter: letter && {subject: letter.subject, to: letter.toList}, dora: dora && {subject: dora.subject, from: dora.from, html: dora.html, text: dora.text}});
        });
        if (on('c')) await sect('c', async () => {
            await signInAs(u.mgr);
            const flipped = await setNotifyAll('false', 'c-mgr-flip');
            await signInAs(u.se);
            await openWorkflow(S.c.id, 'c-se-workflow');
            const w = await pressDecision('Decline Submission', 'c-se-decline');
            const marker = `I1218C ${sc.tag}`;
            await editSubject(`${w.subject} ${marker}`, 'c-se-decline');
            await continueAndRecord('c-se-decline');
            const letter = await mailRead(mailOf(u.au1), marker, 'c-mail-au1');
            await page.waitForTimeout(5000);
            const doraCount = await app.mail.count({to: S.c.dora, contains: marker});
            const au3Count = await app.mail.count({to: mailOf(u.au3), contains: marker});
            record('c-summary', {flipped, letter: letter && {subject: letter.subject, to: letter.toList, count: letter.count}, doraCount, au3Count});
            log('[c] dora copies:', doraCount, '| au3:', au3Count);
            await signInAs(u.mgr);
            const restored = await setNotifyAll('true', 'c-mgr-restore');
            record('c-restore', restored);
        });
        if (on('d') && S.d) await sect('d', async () => {
            await signInAs(u.se);
            await openWorkflow(S.d.id, 'd-se-workflow');
            const w = await pressDecision(isOMP ? 'Send to External Review' : 'Send for Review', 'd-se-decision');
            const marker = `I1218D ${sc.tag}`;
            await editSubject(`${w.subject} ${marker}`, 'd-se-decision');
            await continueAndRecord('d-se-decision');
            const letter = await mailRead(mailOf(u.au1), marker, 'd-mail-au1');
            const dora = await mailRead(S.d.dora, marker, 'd-mail-dora');
            record('d-summary', {letter: letter && {subject: letter.subject, to: letter.toList}, dora: dora && {subject: dora.subject, html: dora.html, text: dora.text}});
        });
        if (on('authors')) await sect('authors', async () => {
            const out = {a_au1: await authorNotifications(u.au1, S.a.id, 'a-au1')};
            if (S.d) {
                out.b_au1 = await authorNotifications(u.au1, S.b.id, 'b-au1');
                for (const k of ['au1', 'au2', 'au3']) out[`d_${k}`] = await authorNotifications(u[k], S.d.id, `d-${k}`);
            }
            record('authors-summary', Object.fromEntries(Object.entries(out).map(([k, v]) => [k, {heading: v.heading, rows: v.rows, letter: v.letter && flat(v.letter.text, 300)}])));
        });
        if (process.env.PROBE_RUN !== 'r2' && app.name === 'ojs') note(`I1218: the "Notify All Authors" radios are input[name="notifyAllAuthors"] with value "true"/"false" on Settings › Workflow › Emails (tab getByRole('tab', {name: 'Emails'})); the wizard's subject box is main.getByRole('textbox', {name: 'Subject:', exact: true}); contributors[] seeds the no-account contributor, so no "Add Contributor" drive is needed for the copy.`);
    } finally {
        record('dialogs', dialogsSeen);
        await close();
    }
});
