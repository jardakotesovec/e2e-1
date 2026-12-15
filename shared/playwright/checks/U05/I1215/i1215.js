// U05 housekeeping claim check I1215 (docs/process/briefs/claim-check.md): the incidentals row
// on Profile › "Notifications" — the tab's opening sentence ("Unchecking an item will prevent
// notifications of the event from showing up in the system and also from being emailed to
// you. Checked events will appear in the system …") against the event types that only send an
// email; plus every checklist line of Fields' tab paragraph, its row table and its box table
// (spec lines 66–78, 82–85, 89–90).
//
// One entry script, two parts (PART=tab|effects|all, default all), each on scratch contexts
// it seeds itself; nothing on publicknowledge is changed (manager.maya's tab is only read).
//
//   tab      A: one account per permission level the app ships (manager, Section Editor,
//               assistant, reviewer, author, reader; OJS also the subscription manager) and
//               admin (auto-enrolled as manager) read the tab: opening sentence, groups, rows,
//               each row's two boxes (label, ticked, greyed). B: editorialStatsEmail false,
//               its manager and author. admin's site-level tab (index/user/profile/
//               notificationSettings). manager.maya on publicknowledge (read only).
//               Box round trip as A's manager on "Discussion added." (email box ticked, then
//               "Enable…" unticked: read greyed, Save, same page and reload; "Enable…"
//               re-ticked, Save, reload). The tab left once with an unsaved change.
//   effects  C (announcements on; OJS two titled future issues): round 1 with every box at its
//               default, round 2 after the boxes are changed ON SCREEN:
//               - statistics report (scenarios/task statisticsReport; no screen starts it):
//                 mgr (round 2: "Enable…" unticked), mgr2 (round 2: "Do not send me an email…"
//                 ticked); Tasks window and editorial dashboard read, mailboxes read.
//               - announcement posted on screen with "Send an email …" ticked: rd (round 2:
//                 "Enable…" unticked), rd2 (round 2: "Do not send…" ticked), au the control.
//               - {OJS} issue published on screen with its email box ticked: rd ("Enable…"
//                 unticked on "An issue has been published." in round 2), au the control.
//               - {OJS OMP} review submitted on screen by the reviewer: se (round 2: "Enable…"
//                 unticked on "A reviewer has commented on …"), ed (an assigned Journal/Press
//                 editor) the control.
//               - control row that shows in the application: the "needs an editor" task the
//                 seeded submission raises for mgr.
//
// Run per app, under the slot's lock, twice (PROBE_RUN=r1, r2):
//   PROBE_RUN=r1 PROBE_NOTES_FEATURE=U05 PROBE_FEATURE=U05 PROBE_AGENT=ccI1215 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U05/I1215/i1215.js
// (PART=tab or PART=effects narrows; outputs in .reports/U05/ccI1215/, the facts file
// i1215-<part>-<run>-<app>.json.) No other script or file is read.
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, drainJobs} = require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const PART = process.env.PART || 'all';
const T = 45_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const email = (u) => `${u}@mail.test`;
const now = new Date();
const PREV_MID = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)).toISOString().slice(0, 10);

async function safeScreen(page) {
    try {
        return await screen(page);
    } catch (e) {
        return {url: page.url(), screenError: flat(e.message, 200)};
    }
}

async function snap(page, name, extra = {}) {
    const s = await safeScreen(page);
    await shot(page, name).catch(() => {});
    record(name, {...s, ...extra});
    return s;
}

// ------------------------------------------------------------------ the tab
/** The tab as data: intro sentence, groups in order, each row's sentence and both boxes. */
async function readTab(page) {
    const form = page.locator('form#notificationSettingsForm');
    await form.waitFor({timeout: T});
    return form.evaluate((f) => {
        const t = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : null);
        const root = f.querySelector('#notificationSettings') || f;
        const intro = [...f.querySelectorAll('p')].map(t).filter(Boolean);
        const groups = [];
        for (const node of root.querySelectorAll(':scope > h4, :scope > .section')) {
            if (node.tagName === 'H4') {
                groups.push({group: t(node), rows: []});
                continue;
            }
            const label = node.querySelector('ul.checkbox_and_radiobutton > label');
            const boxes = [...node.querySelectorAll('input[type=checkbox]')].map((i) => ({
                id: i.id,
                label: t(f.querySelector(`label[for="${i.id}"]`) || i.closest('label')),
                checked: i.checked,
                disabled: i.disabled,
            }));
            const row = {sentence: t(label), boxes};
            if (!row.sentence && !boxes.length) continue;
            if (groups.length) groups[groups.length - 1].rows.push(row);
            else groups.push({group: null, rows: [row]});
        }
        const buttons = [...f.querySelectorAll('button, input[type=submit], a.pkp_button')].map((b) => t(b) || b.value).filter(Boolean);
        const other = [...f.querySelectorAll('input:not([type=checkbox]):not([type=hidden]), select, textarea')].map((i) => i.name || i.id);
        return {intro, groups, buttons, otherFields: other, textStart: t(f).slice(0, 700)};
    });
}

const short = (tab) => tab.groups.map((g) => ({group: g.group, rows: g.rows.map((r) => `${r.boxes.map((b) => (b.checked ? 'x' : '-') + (b.disabled ? 'g' : '')).join('')} ${r.sentence}`)}));

function rowOf(tab, re) {
    for (const g of tab.groups) for (const r of g.rows) if (re.test(r.sentence || '')) return r;
    return null;
}

async function openTab(page, app, ctx) {
    await page.goto(app.url(`/index.php/${ctx}/user/profile/notificationSettings`));
    await idle(page);
    return readTab(page);
}

async function saveTab(page) {
    const form = page.locator('form#notificationSettingsForm');
    const posted = page.waitForResponse((r) => r.request().method() === 'POST' && /notification/i.test(r.url()), {timeout: T}).catch(() => null);
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const res = await posted;
    await idle(page);
    await sleep(500);
    return res ? res.status() : null;
}

/** On screen, as the signed-in account: set one row's boxes, Save, read same page and after reload. */
async function setRow(page, app, ctx, re, {enable, noEmail}, name) {
    const out = {};
    const before = await openTab(page, app, ctx);
    const row = rowOf(before, re);
    if (!row) return {error: `no row ${re}`, rows: short(before)};
    out.row = row.sentence;
    out.before = row.boxes.map((b) => [b.checked, b.disabled]);
    const form = page.locator('form#notificationSettingsForm');
    if (noEmail !== undefined) await form.locator(`input#${row.boxes[1].id}`).setChecked(noEmail);
    if (enable !== undefined) await form.locator(`input#${row.boxes[0].id}`).setChecked(enable);
    out.pressed = {enable: enable !== undefined ? `${row.boxes[0].label} → ${enable}` : null, noEmail: noEmail !== undefined ? `${row.boxes[1].label} → ${noEmail}` : null};
    const s0 = await snap(page, `${name}-changed`);
    out.changed = rowOf(await readTab(page), re).boxes.map((b) => [b.checked, b.disabled]);
    out.saveStatus = await saveTab(page);
    const s1 = await snap(page, `${name}-saved`);
    out.samePage = rowOf(await readTab(page), re).boxes.map((b) => [b.checked, b.disabled]);
    out.notices = s1.notices;
    out.savedText = flat(s1.text && s1.text.main, 300);
    await page.reload();
    await idle(page);
    const after = await readTab(page);
    await snap(page, `${name}-reloaded`);
    out.reloaded = rowOf(after, re).boxes.map((b) => [b.checked, b.disabled]);
    return out;
}

// ------------------------------------------------------------------ tasks, mail
async function tasksAt(page, app, pathAfter, name, TasksPanel) {
    await page.goto(app.url(pathAfter));
    const panel = new TasksPanel(page);
    await panel.bell().waitFor({timeout: T});
    await idle(page);
    const out = {bell: await panel.count()};
    await panel.open();
    await idle(page);
    out.rows = (await panel.rows().evaluateAll((rows) => rows.map((r) => (r.querySelector('.task .message') || r).textContent.replace(/\s+/g, ' ').trim()))).map((x) => flat(x, 200));
    await snap(page, name, {bell: out.bell});
    await panel.close().catch(() => {});
    return out;
}

async function mailbox(app, address) {
    const base = app.mail.url;
    const res = await (await fetch(`${base}/api/v1/search?query=${encodeURIComponent(`to:"${address}"`)}&limit=100`)).json();
    return (res.messages || []).map((m) => ({subject: m.Subject, created: m.Created})).sort((a, b) => a.created.localeCompare(b.created));
}

const split = (box, at) => ({round1: box.filter((m) => Date.parse(m.created) < Date.parse(at)).map((m) => m.subject), round2: box.filter((m) => Date.parse(m.created) >= Date.parse(at)).map((m) => m.subject)});

// ------------------------------------------------------------------ screen actions
async function postAnnouncement(page, app, ctx, title, name) {
    await page.goto(app.url(`/index.php/${ctx}/management/settings/announcements`));
    const add = page.getByRole('button', {name: /Add Announcement/i}).first();
    await add.waitFor({timeout: T});
    await snap(page, `${name}-list`);
    await add.click();
    const sendBox = page.getByRole('checkbox', {name: 'Send an email about this to all registered users.'});
    await sendBox.waitFor({timeout: T});
    const form = sendBox.locator('xpath=ancestor::form[1]');
    await form.locator('input[name^="title"], input[id^="title"]').first().fill(title);
    const body = form.frameLocator('iframe').first().locator('body');
    await body.click();
    await body.fill(`Short description ${title}`);
    const sendDefault = await sendBox.isChecked();
    if (!sendDefault) await sendBox.check();
    await snap(page, `${name}-form`, {sendDefault});
    const posted = page.waitForResponse((r) => r.request().method() === 'POST' && /\/api\/v1\/announcements/.test(r.url()), {timeout: T}).catch(() => null);
    await form.getByRole('button', {name: 'Save', exact: true}).click();
    const res = await posted;
    await form.waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await idle(page);
    await snap(page, `${name}-saved`);
    return {sendDefault, status: res ? res.status() : null};
}

async function publishIssueLoud(page, app, ctx, ident, name) {
    await page.goto(app.url(`/index.php/${ctx}/manageIssues`));
    await idle(page);
    const row = page.locator('tr.gridRow').filter({hasText: ident});
    await row.first().waitFor({timeout: T});
    await row.first().locator('a.show_extras').click();
    await idle(page);
    await page.getByRole('link', {name: 'Publish Issue'}).click();
    const dialog = page.getByRole('dialog').filter({hasText: 'Are you sure you want to publish the new issue?'});
    const box = dialog.locator('input[type="checkbox"]').first();
    await box.waitFor({timeout: T});
    const boxDefault = await box.isChecked();
    if (!boxDefault) await box.check();
    await snap(page, `${name}-dialog`, {boxDefault});
    await dialog.getByRole('button', {name: 'OK', exact: true}).click();
    await dialog.waitFor({state: 'hidden', timeout: T}).catch(() => {});
    await idle(page);
    await snap(page, `${name}-after`);
    return {boxDefault};
}

async function walkReview(page, app, ctx, submissionId, marker, name) {
    await page.goto(app.url(`/index.php/${ctx}/reviewer/submission/${submissionId}`));
    await idle(page).catch(() => {});
    for (let i = 0; i < 4; i++) {
        const consent = page.locator('input[name="privacyConsent"], input[type=checkbox][name*="onsent"]');
        if (await consent.count()) await consent.first().check().catch(() => {});
        const next = page.getByRole('button', {name: /Accept Review, Continue to Step|Continue to Step|Save and continue/i}).first();
        if (!(await next.count()) || !(await next.isVisible().catch(() => false))) break;
        await next.click();
        await idle(page).catch(() => {});
    }
    const submit = page.getByRole('button', {name: 'Submit Review', exact: true}).first();
    await submit.waitFor({timeout: T});
    const n = await page.locator('iframe').count();
    for (let i = 0; i < n; i++) {
        const body = page.frameLocator('iframe').nth(i).locator('body');
        await body.click().catch(() => {});
        await body.fill(`Review comment ${marker} (${i + 1})`).catch(() => {});
    }
    const rec = page.locator('select#reviewerRecommendationId, select[name="reviewerRecommendationId"]').first();
    if (await rec.count()) await rec.selectOption({label: 'Accept Submission'});
    await snap(page, `${name}-filled`);
    await submit.click();
    const confirm = page.locator('[role="dialog"]:visible').last();
    await confirm.waitFor({timeout: 10000}).catch(() => {});
    const ok = confirm.getByRole('button', {name: /^(OK|Submit|Confirm)$/}).first();
    if (await ok.count()) await ok.click();
    await page.getByText('Review Submitted', {exact: false}).first().waitFor({timeout: 30000}).catch(() => {});
    await idle(page).catch(() => {});
    const s = await snap(page, `${name}-submitted`);
    return {url: page.url().replace(app.baseURL, ''), submitted: /Review Submitted/i.test((s.text && s.text.main) || '')};
}

// ====================================================================== main
forEachApp(async (app) => {
    const {ProfilePage} = require(path.join(REPO, 'shared/playwright/pages/ProfilePage.js'));
    const {TasksPanel} = require(path.join(REPO, 'shared/playwright/pages/NotificationsPages.js'));
    const A = app.name;
    const hasReview = A !== 'ops';
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({type: d.type(), message: d.message(), at: page.url().replace(app.baseURL, '')});
        if (d.type() === 'beforeunload') await d.accept().catch(() => {});
    });

    try {
        // ================================================================== tab
        if (PART === 'tab' || PART === 'all') {
            const R = {app: A, part: 'tab'};
            const save = () => record('i1215-tab', R);
            const a = tag('u05i');
            const b = tag('u05i');
            R.ctx = {a, b};
            const levels = [['mgr', 'manager'], ['se', 'sectionEditor'], ['au', 'author'], ['rd', 'reader']];
            levels.push(A === 'ops' ? ['as', 'editorialBoardMember'] : ['as', 'copyeditor']);
            if (hasReview) levels.push(['rv', 'externalReviewer']);
            if (A === 'ojs') levels.push(['sm', 'subscriptionManager']);
            R.levels = Object.fromEntries(levels);
            R.seedA = await app.api.createContext({tag: a, users: levels.map(([k, r]) => ({username: `${a}${k}`, roles: [r]}))}).then((r) => ({contextId: r.contextId})).catch((e) => ({error: flat(e.message, 500)}));
            R.seedB = await app.api.createContext({tag: b, editorialStatsEmail: false, users: [{username: `${b}mgr`, roles: ['manager']}, {username: `${b}au`, roles: ['author']}]}).then((r) => ({contextId: r.contextId})).catch((e) => ({error: flat(e.message, 500)}));
            save();

            R.reads = {};
            const readAs = async (key, user, ctx, recName, {site = false} = {}) => {
                const o = {};
                try {
                    await signIn(page, user, site ? {} : {contextPath: ctx});
                    const url = site ? '/index.php/index/user/profile/notificationSettings' : `/index.php/${ctx}/user/profile/notificationSettings`;
                    await page.goto(app.url(url));
                    await idle(page);
                    await page.locator('form#notificationSettingsForm').waitFor({timeout: T});
                    await idle(page);
                    const s = await snap(page, recName);
                    const tab = await readTab(page);
                    o.landed = page.url().replace(app.baseURL, '');
                    o.intro = tab.intro;
                    o.groups = tab.groups.map((g) => g.group);
                    o.rows = short(tab);
                    o.boxLabels = [...new Set(tab.groups.flatMap((g) => g.rows.flatMap((r) => r.boxes.map((x) => x.label))))];
                    o.buttons = tab.buttons;
                    o.otherFields = tab.otherFields;
                    o.tabsBar = flat(await page.locator('#profileTabs > ul').innerText().catch(() => null), 200);
                    o.notices = s.notices;
                } catch (e) {
                    o.error = flat(e.stack || e.message, 600);
                    await snap(page, `${recName}-error`).catch(() => {});
                }
                R.reads[key] = o;
                save();
                return o;
            };

            if (!R.seedA.error) {
                for (const [k] of levels) await readAs(`A-${k}`, `${a}${k}`, a, `tab-A-${k}`);
                await readAs('A-admin', 'admin', a, 'tab-A-admin');
            }
            if (!R.seedB.error) {
                await readAs('B-mgr', `${b}mgr`, b, 'tab-B-mgr');
                await readAs('B-au', `${b}au`, b, 'tab-B-au');
            }
            await readAs('site-admin', 'admin', null, 'tab-site-admin', {site: true});
            await readAs('pk-maya', 'manager.maya', 'publicknowledge', 'tab-pk-maya');

            // ---- box round trip as A's manager, on "Discussion added."
            if (!R.seedA.error) {
                const rt = {};
                try {
                    await signIn(page, `${a}mgr`, {contextPath: a});
                    const profile = new ProfilePage(page, a);
                    let tab = await openTab(page, app, a);
                    const row = rowOf(tab, /^Discussion added\.$/);
                    const form = page.locator('form#notificationSettingsForm');
                    const en = form.locator(`input#${row.boxes[0].id}`);
                    const em = form.locator(`input#${row.boxes[1].id}`);
                    await loc(page, 'Profile › Notifications: "Discussion added." Enable box', en);
                    await loc(page, 'Profile › Notifications: "Discussion added." Do-not-email box', em);
                    await loc(page, 'Profile › Notifications: every "Enable these types of notifications." box', profile.allowBoxes());
                    await loc(page, 'Profile › Notifications: every "Do not send me an email…" box', profile.emailBoxes());
                    rt.defaults = row.boxes.map((x) => [x.label, x.checked, x.disabled]);
                    // step 1: the email box ticked alone, saved
                    await em.check();
                    rt.s1Save = await saveTab(page);
                    await page.reload();
                    await idle(page);
                    tab = await readTab(page);
                    rt.s1Reloaded = rowOf(tab, /^Discussion added\.$/).boxes.map((x) => [x.checked, x.disabled]);
                    await snap(page, 'rt-1-email-ticked-reloaded');
                    // step 2: "Enable…" unticked: read greyed before Save
                    await en.uncheck();
                    rt.s2Unsaved = {enable: await en.isChecked(), email: await em.isChecked(), emailDisabled: await em.isDisabled()};
                    await snap(page, 'rt-2-enable-unticked-unsaved');
                    rt.s2Save = await saveTab(page);
                    rt.s2SamePage = {enable: await en.isChecked(), email: await em.isChecked(), emailDisabled: await em.isDisabled()};
                    await snap(page, 'rt-2-saved-same-page');
                    await page.reload();
                    await idle(page);
                    await page.locator('form#notificationSettingsForm').waitFor({timeout: T});
                    rt.s2Reloaded = {enable: await en.isChecked(), email: await em.isChecked(), emailDisabled: await em.isDisabled()};
                    await snap(page, 'rt-2-reloaded');
                    // step 3: "Enable…" ticked again, saved, reload
                    await en.check();
                    rt.s3Unsaved = {enable: await en.isChecked(), email: await em.isChecked(), emailDisabled: await em.isDisabled()};
                    rt.s3Save = await saveTab(page);
                    await page.reload();
                    await idle(page);
                    await page.locator('form#notificationSettingsForm').waitFor({timeout: T});
                    rt.s3Reloaded = {enable: await en.isChecked(), email: await em.isChecked(), emailDisabled: await em.isDisabled()};
                    await snap(page, 'rt-3-reloaded');
                    // leave the tab once with a change unsaved (tick the email box), Cancel then OK
                    await em.check();
                    rt.leave = {};
                    rt.leave.cancelMsg = await profile.openAnswering('identity', {proceed: false}).catch((e) => `error: ${flat(e.message, 150)}`);
                    rt.leave.afterCancel = {email: await em.isChecked(), url: page.url().replace(app.baseURL, '')};
                    await snap(page, 'rt-leave-cancelled');
                    rt.leave.okMsg = await profile.openAnswering('identity', {proceed: true}).catch((e) => `error: ${flat(e.message, 150)}`);
                    await snap(page, 'rt-leave-ok');
                    await profile.open('notifications');
                    await idle(page);
                    rt.leave.afterReopen = {email: await em.isChecked()};
                    await snap(page, 'rt-leave-reopened');
                } catch (e) {
                    rt.error = flat(e.stack || e.message, 700);
                    await snap(page, 'rt-error').catch(() => {});
                }
                R.roundTrip = rt;
                save();
            }
            await signOut(page).catch(() => {});
            R.dialogs = dialogs.slice();
            save();
        }

        // ============================================================== effects
        if (PART === 'effects' || PART === 'all') {
            const R = {app: A, part: 'effects'};
            const save = () => record('i1215-effects', R);
            const c = tag('u05i');
            R.ctx = c;
            const U = (k) => `${c}${k}`;
            const users = [['mgr', 'manager'], ['mgr2', 'manager'], ['rd', 'reader'], ['rd2', 'reader'], ['au', 'author'], ['se', 'sectionEditor']];
            if (hasReview) users.push(['rv', 'externalReviewer'], ['ed', 'editor']);
            R.seed = await app.api.createContext({tag: c, enableAnnouncements: true, users: users.map(([k, r]) => ({username: U(k), roles: [r], email: email(U(k))}))})
                .then((r) => ({contextId: r.contextId}))
                .catch((e) => ({error: flat(e.message, 600)}));
            save();
            if (R.seed.error) return;
            R.sub = await app.api.createSubmission({tag: `${c}s`, context: c, submitter: U('au'), title: `I1215 control ${c}`, submitted: true, dateSubmitted: PREV_MID})
                .then((r) => ({id: r.submissionId}))
                .catch((e) => ({error: flat(e.message, 400)}));
            R.rsub = [];
            if (hasReview) {
                for (const n of [1, 2]) {
                    R.rsub.push(await app.api.createSubmission({tag: `${c}r${n}`, context: c, submitter: U('au'), title: `I1215 review ${n} ${c}`, submitted: true,
                        decisions: ['sendExternalReview'], reviewRounds: [{reviewers: [{username: U('rv'), status: 'accepted'}]}],
                        participants: [{username: U('se'), role: 'sectionEditor'}, {username: U('ed'), role: 'editor'}]})
                        .then((r) => ({id: r.submissionId}))
                        .catch((e) => ({error: flat(e.message, 400)})));
                }
            }
            save();
            const ev = (R.events = {});
            const step = async (key, fn) => {
                try {
                    ev[key] = await fn();
                } catch (e) {
                    ev[key] = {error: flat(e.stack || e.message, 700)};
                    await snap(page, `${key}-error`).catch(() => {});
                }
                save();
            };
            const statsRun = async () => {
                const r = await app.api.runTask({task: 'statisticsReport', context: c}).catch((e) => ({error: flat(e.message, 200)}));
                return {notified: (r.notified || []).map((u) => u.replace(c, '{c}')), mailed: (r.mailed || []).map((u) => u.replace(c, '{c}')), jobs: r.jobs, error: r.error};
            };

            // OJS: the two titled future issues, created on screen
            if (A === 'ojs') {
                await step('issuesCreated', async () => {
                    const {createIssue} = require(path.join(REPO, 'apps/ojs/playwright/pages/PublicationMetadataPages.js'));
                    await signIn(page, U('mgr'), {contextPath: c});
                    await createIssue(page, c, {volume: '1', number: '1', year: '2026', title: `Issue one ${c}`});
                    await createIssue(page, c, {volume: '1', number: '2', year: '2026', title: `Issue two ${c}`});
                    await snap(page, 'issues-future');
                    return {ok: true};
                });
            }

            // ------------------------------------------------ round 1: every box at its default
            const r1At = new Date().toISOString();
            R.r1At = r1At;
            await step('r1Tabs', async () => {
                const o = {};
                for (const k of ['mgr', 'rd', 'se']) {
                    await signIn(page, U(k), {contextPath: c});
                    const tab = await openTab(page, app, c);
                    await snap(page, `r1-tab-${k}`);
                    o[k] = short(tab);
                }
                return o;
            });
            await step('r1Control', async () => {
                await signIn(page, U('mgr'), {contextPath: c});
                return tasksAt(page, app, `/index.php/${c}/user/profile`, 'r1-control-mgr-tasks', TasksPanel);
            });
            await step('r1Stats', async () => {
                const o = {run: await statsRun()};
                await sleep(1500);
                for (const k of ['mgr', 'mgr2']) {
                    await signIn(page, U(k), {contextPath: c});
                    o[`${k}Tasks`] = await tasksAt(page, app, `/index.php/${c}/user/profile`, `r1-stats-${k}-tasks`, TasksPanel);
                }
                await page.goto(app.url(`/index.php/${c}/dashboard/editorial`));
                await idle(page);
                const d = await snap(page, 'r1-stats-mgr2-dashboard');
                o.dashboardMentionsReport = /kind reminder|editorial report/i.test(JSON.stringify(d.text || ''));
                return o;
            });
            await step('r1Ann', async () => {
                await signIn(page, U('mgr'), {contextPath: c});
                const o = {post: await postAnnouncement(page, app, c, `Ann one ${c}`, 'r1-ann')};
                o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                await sleep(1500);
                await signIn(page, U('rd'), {contextPath: c});
                o.rdTasks = await tasksAt(page, app, `/index.php/${c}/user/profile`, 'r1-ann-rd-tasks', TasksPanel);
                await page.goto(app.url(`/index.php/${c}`));
                await idle(page);
                const fe = await snap(page, 'r1-ann-rd-reader-home');
                o.rdReaderHeader = flat(await page.locator('#navigationUserWrapper, .pkp_navigation_user_wrapper').first().innerText().catch(() => null), 200);
                o.rdReaderHomeMentionsAnn = JSON.stringify(fe.text || '').includes(`Ann one ${c}`);
                return o;
            });
            if (A === 'ojs') {
                await step('r1Issue', async () => {
                    await signIn(page, U('mgr'), {contextPath: c});
                    const o = {publish: await publishIssueLoud(page, app, c, 'Vol. 1 No. 1 (2026)', 'r1-issue')};
                    o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                    await sleep(1500);
                    await signIn(page, U('rd'), {contextPath: c});
                    o.rdTasks = await tasksAt(page, app, `/index.php/${c}/user/profile`, 'r1-issue-rd-tasks', TasksPanel);
                    return o;
                });
            }
            if (hasReview && R.rsub[0] && R.rsub[0].id) {
                await step('r1Review', async () => {
                    await signIn(page, U('rv'), {contextPath: c});
                    const o = {review: await walkReview(page, app, c, R.rsub[0].id, `${c}-1`, 'r1-review')};
                    o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                    await sleep(1500);
                    for (const k of ['se', 'ed']) {
                        await signIn(page, U(k), {contextPath: c});
                        o[`${k}Tasks`] = await tasksAt(page, app, `/index.php/${c}/dashboard/editorial`, `r1-review-${k}-tasks`, TasksPanel);
                    }
                    return o;
                });
            }
            R.mailR1 = {};
            for (const [k] of users) R.mailR1[k] = (await mailbox(app, email(U(k)))).map((m) => m.subject.replace(c, '{c}'));
            save();

            // ------------------------------------------------ the boxes changed on screen
            await step('changes', async () => {
                const o = {};
                await signIn(page, U('mgr'), {contextPath: c});
                o.mgrStatsEnableOff = await setRow(page, app, c, /^Statistics report summary\.$/, {enable: false}, 'chg-mgr-stats');
                await signIn(page, U('mgr2'), {contextPath: c});
                o.mgr2StatsNoEmail = await setRow(page, app, c, /^Statistics report summary\.$/, {noEmail: true}, 'chg-mgr2-stats');
                await signIn(page, U('rd'), {contextPath: c});
                o.rdAnnEnableOff = await setRow(page, app, c, /announcement/i, {enable: false}, 'chg-rd-ann');
                if (A === 'ojs') o.rdIssueEnableOff = await setRow(page, app, c, /^An issue has been published\.$/, {enable: false}, 'chg-rd-issue');
                await signIn(page, U('rd2'), {contextPath: c});
                o.rd2AnnNoEmail = await setRow(page, app, c, /announcement/i, {noEmail: true}, 'chg-rd2-ann');
                if (hasReview) {
                    await signIn(page, U('se'), {contextPath: c});
                    o.seReviewEnableOff = await setRow(page, app, c, /^A reviewer has commented on/, {enable: false}, 'chg-se-review');
                }
                return o;
            });

            // ------------------------------------------------ round 2
            await sleep(1200);
            const r2At = new Date().toISOString();
            R.r2At = r2At;
            await step('r2Stats', async () => {
                const o = {run: await statsRun()};
                await sleep(1500);
                for (const k of ['mgr', 'mgr2']) {
                    await signIn(page, U(k), {contextPath: c});
                    o[`${k}Tasks`] = await tasksAt(page, app, `/index.php/${c}/user/profile`, `r2-stats-${k}-tasks`, TasksPanel);
                }
                return o;
            });
            await step('r2Ann', async () => {
                await signIn(page, U('mgr'), {contextPath: c});
                const o = {post: await postAnnouncement(page, app, c, `Ann two ${c}`, 'r2-ann')};
                o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                await sleep(1500);
                for (const k of ['rd', 'rd2']) {
                    await signIn(page, U(k), {contextPath: c});
                    o[`${k}Tasks`] = await tasksAt(page, app, `/index.php/${c}/user/profile`, `r2-ann-${k}-tasks`, TasksPanel);
                }
                return o;
            });
            if (A === 'ojs') {
                await step('r2Issue', async () => {
                    await signIn(page, U('mgr'), {contextPath: c});
                    const o = {publish: await publishIssueLoud(page, app, c, 'Vol. 1 No. 2 (2026)', 'r2-issue')};
                    o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                    await sleep(1500);
                    return o;
                });
            }
            if (hasReview && R.rsub[1] && R.rsub[1].id) {
                await step('r2Review', async () => {
                    await signIn(page, U('rv'), {contextPath: c});
                    const o = {review: await walkReview(page, app, c, R.rsub[1].id, `${c}-2`, 'r2-review')};
                    o.drain = await drainJobs(app).then((d) => ({passes: d.passes})).catch((e) => ({error: flat(e.message, 200)}));
                    await sleep(1500);
                    for (const k of ['se', 'ed']) {
                        await signIn(page, U(k), {contextPath: c});
                        o[`${k}Tasks`] = await tasksAt(page, app, `/index.php/${c}/dashboard/editorial`, `r2-review-${k}-tasks`, TasksPanel);
                    }
                    return o;
                });
            }
            await sleep(2000);
            R.mail = {};
            for (const [k] of users) {
                const box = (await mailbox(app, email(U(k)))).map((m) => ({...m, subject: m.subject.replace(c, '{c}')}));
                R.mail[k] = split(box, r2At);
            }
            await signOut(page).catch(() => {});
            R.dialogs = dialogs.slice();
            save();
        }
    } finally {
        await close();
    }
});
