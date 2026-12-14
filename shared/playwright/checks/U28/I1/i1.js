// U28 claim check, chunk I1 (2026-12-14): the incidentals row U28 2026-12-08 of
// docs/tracking/incidentals.md, "a reviewer's HTML upload under 'Reviewer Files' shows the
// refusal's alert and then a second alert 'undefined'" (UrlInDivHandler.js), and the lines it
// bears on in docs/specs/U28-reviewers-review.md: Fields step 3 "Reviewer Files", Rule 15 "Who is
// refused", Side effects "Uploading a reviewer file". Started from the kept walk
// shared/playwright/checks/issues/reviewer-upload-html-error/walk.js (a dataset-fleet walk) and the
// I28 script shared/playwright/checks/U28/I28/i28-revise.js; this one seeds its own scratch data.
//
// Per app (OJS, OMP) and per run, two scratch contexts of its own:
//   A  restrict off: manager, section editor (stage participant), funding coordinator
//      (participant), author (submitter), reader, reviewers Rita (accepted), Dee (declined),
//      Cal (accepted, then cancelled on screen by the section editor), Nora (no assignment);
//      one submission in External Review with one round file (article.pdf) given to the reviewers
//   B  "Restrict File Access" on: section editor, author, reviewer Rhea (invited), one round file
// Phases, in order (every screen recorded with screen() and a PNG):
//   P1 section editor: "Cancel Reviewer" on Cal
//   P2 the wizard address typed as admin, manager, section editor, funding coordinator, author,
//      reader, Nora, Dee, Cal; signed out (Login page, then signing in there as Rita);
//      "My Assignments as Reviewer" typed by every non-reviewer account and by Rita (control)
//   P3 Rita: step 1's "Review Files" and its file link (the control for B), the link pressed
//   P4 that file link typed by the section editor, manager, admin, funding coordinator, author,
//      reader, Nora, and signed out (Rule 15's file-link sentence)
//   P5 Rita, step 3 "Reviewer Files": a PDF; a second PDF with one listed; the HTML file (every
//      browser alert in order, the "Dependent Files" request); the HTML row's "Edit"; a PDF row's
//      "Edit" with a name saved; "Change File"; a pick left unsaved; "Delete"; the section
//      editor's row of Rita before the submit (H9); "Submit Review";
//      step 3 after (the controls, the HTML row's "Edit" again)
//   P6 section editor and manager: "Read Review" › "Reviewer Files"
//   P7 context B: Rhea's step 1 (no files), accept, step 3 (files)
// OPS: read-only control (no reviewer role): the wizard and list addresses typed as admin.
//
// Run (one app per call, under the slot's shared app lock; each run seeds afresh):
//   PROBE_RUN=r1 PROBE_FEATURE=U28 PROBE_AGENT=ccI1 PROBE_NOTES_FEATURE=U28 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U28/I1/i1.js
//   … omp and ops likewise; PROBE_RUN=r2 the second run.
// No other script, PART or input file is needed. Outputs: .reports/U28/ccI1/; the facts file
// outFile('i1-facts.json') and the console log carry what the report cites. No assertions.
const fs = require('fs');
const os = require('os');
const path = require('path');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, serverLog, outFile, users} =
    require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const SRC = path.join(REPO, 'apps/ojs/playwright/fixtures/files/article.pdf');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'u28i1-'));
const mk = (name, body) => { const p = path.join(DIR, name); if (body == null) fs.copyFileSync(SRC, p); else fs.writeFileSync(p, body); return {path: p, name}; };
const FILES = {
    first: mk('i1-first.pdf'),
    second: mk('i1-second.pdf'),
    html: mk('i1-notes.html', '<!DOCTYPE html>\n<html>\n<head><title>Notes</title></head>\n<body><p>Notes on the tables</p></body>\n</html>\n'),
    third: mk('i1-third.pdf'),
    fourth: mk('i1-fourth.pdf'),
    fifth: mk('i1-fifth.pdf'),
};
const T = 30000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 800) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const RUN = process.env.PROBE_RUN || 'r0';

forEachApp(async (app) => {
    const facts = {app: app.name, run: RUN, steps: {}};
    const log = (...a) => console.log(`[${RUN} ${app.name}]`, ...a);
    const save = () => fs.writeFileSync(outFile('i1-facts.json'), JSON.stringify(facts, null, 2));
    const put = (k, v) => { facts.steps[k] = v; log(k, JSON.stringify(v).slice(0, 1800)); save(); };
    const sect = async (name, fn) => { try { await fn(); } catch (e) { put(`${name} FAILED`, flat(String(e).split('\n').slice(0, 3).join(' '), 500)); } };
    const slog = serverLog(app);
    const snap = async (page, name) => { const s = await screen(page); record(name, s); await shot(page, name).catch(() => {}); return s; };

    // every browser dialog of the run, in order, with the phase it came in (answered OK)
    const dialogs = [];
    let phase = 'start';
    const watchDialogs = (page) => page.on('dialog', async (d) => {
        dialogs.push({phase, type: d.type(), message: flat(d.message(), 300), at: new Date().toISOString()});
        await d.accept().catch(() => {});
    });
    const since = () => dialogs.length;
    const dialogsFrom = (i) => dialogs.slice(i).map((d) => `${d.type}: ${d.message}`);

    // the main-frame read of a typed address: final URL, status, h1, layout, text
    const typed = async (page, url, name) => {
        const r = await page.goto(url).catch((e) => ({err: flat(e.message, 200)}));
        await idle(page).catch(() => {});
        const s = await snap(page, name);
        return {
            url: page.url().replace(/^https?:\/\/[^/]+/, ''),
            status: r && r.status ? r.status() : r && r.err,
            title: s.title,
            h1: flat(await page.locator('h1').first().innerText().catch(() => null), 160),
            publicLayout: await page.locator('.pkp_structure_page, .pkp_structure_head').count(),
            backOffice: await page.locator('.app__header, .app__nav, [data-cy="app-nav"]').count(),
            text: flat(s.text && (s.text.main || s.text.body || JSON.stringify(s.text)), 400),
            notices: s.notices,
        };
    };

    if (app.name === 'ops') {
        const {page, close} = await launch(app);
        watchDialogs(page);
        try {
            await signIn(page, 'admin');
            put('ops wizard address (admin)', await typed(page, app.url(`/index.php/${app.contextPath}/reviewer/submission/1`), 'ops-wizard-admin'));
            put('ops list address (admin)', await typed(page, app.url(`/index.php/${app.contextPath}/dashboard/reviewAssignments`), 'ops-list-admin'));
            await signOut(page);
            put('ops dialogs', dialogsFrom(0));
        } finally { await close(); save(); }
        return;
    }

    // ------------------------------------------------------------ seed
    const t = tag('u28i1d14');
    const U = {mgr: `${t}mgr`, ed: `${t}ed`, asst: `${t}as`, au: `${t}au`, rdr: `${t}rd`, rev: `${t}rev`, dec: `${t}dec`, can: `${t}can`, nas: `${t}nas`};
    const ctx = await app.api.createContext({
        tag: t,
        context: {name: `U28 I1 ${t}`, contactName: 'I1 Contact', contactEmail: `${t}contact@mail.test`},
        users: [
            {username: U.mgr, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'},
            {username: U.ed, roles: ['sectionEditor'], givenName: 'Edna', familyName: 'Editor'},
            {username: U.asst, roles: ['funding'], givenName: 'Ada', familyName: 'Assistant'},
            {username: U.au, roles: ['author'], givenName: 'Arno', familyName: 'Author'},
            {username: U.rdr, roles: ['reader'], givenName: 'Ray', familyName: 'Reader'},
            {username: U.rev, roles: ['externalReviewer'], givenName: 'Rita', familyName: 'Reviewer'},
            {username: U.dec, roles: ['externalReviewer'], givenName: 'Dee', familyName: 'Declined'},
            {username: U.can, roles: ['externalReviewer'], givenName: 'Cal', familyName: 'Cancelled'},
            {username: U.nas, roles: ['externalReviewer'], givenName: 'Nora', familyName: 'Unassigned'},
        ],
    });
    const cp = ctx.path;
    const sub = await app.api.createSubmission({
        tag: `${t}a`, context: cp, submitter: U.au, submitted: true, title: `U28 I1 ${t}`,
        decisions: ['sendExternalReview'],
        reviewRounds: [{files: [{file: 'article.pdf'}], reviewers: [
            {username: U.rev, status: 'accepted'}, {username: U.dec, status: 'declined'}, {username: U.can, status: 'accepted'}]}],
        participants: [{username: U.ed, role: 'sectionEditor'}, {username: U.asst, role: 'funding'}],
    });
    const sid = sub.submissionId;
    const t2 = tag('u28i1d14b');
    const U2 = {ed: `${t2}ed`, au: `${t2}au`, rev: `${t2}rev`};
    const ctx2 = await app.api.createContext({
        tag: t2,
        context: {name: `U28 I1 B ${t2}`, contactName: 'I1 Contact', contactEmail: `${t2}contact@mail.test`},
        review: {restrictReviewerFileAccess: true},
        users: [
            {username: U2.ed, roles: ['sectionEditor'], givenName: 'Edda', familyName: 'Editor'},
            {username: U2.au, roles: ['author'], givenName: 'Alma', familyName: 'Author'},
            {username: U2.rev, roles: ['externalReviewer'], givenName: 'Rhea', familyName: 'Restricted'},
        ],
    });
    const cp2 = ctx2.path;
    const sub2 = await app.api.createSubmission({
        tag: `${t2}a`, context: cp2, submitter: U2.au, submitted: true, title: `U28 I1 B ${t2}`,
        decisions: ['sendExternalReview'],
        reviewRounds: [{files: [{file: 'article.pdf'}], reviewers: [{username: U2.rev, status: 'invited'}]}],
        participants: [{username: U2.ed, role: 'sectionEditor'}],
    });
    const sid2 = sub2.submissionId;
    put('seed', {tag: t, contextPath: cp, submissionId: sid, assignments: sub.reviewAssignments, tag2: t2, contextPath2: cp2, submissionId2: sid2});
    const wizURL = (step, c = cp, s = sid) => app.url(`/index.php/${c}/reviewer/submission/${s}${step ? `?step=${step}` : ''}`);
    const listURL = () => app.url(`/index.php/${cp}/dashboard/reviewAssignments`);
    const stored = () => {
        const out = sql(app, `select sf.submission_file_id, sf.file_stage, coalesce(sf.assoc_type::text,''), coalesce(sf.assoc_id::text,''),
            (select string_agg(setting_value, '/') from submission_file_settings s where s.submission_file_id = sf.submission_file_id and s.setting_name = 'name')
            from submission_files sf where sf.submission_id = ${Number(sid)} order by 1`);
        return out ? out.split('\n') : [];
    };

    // ------------------------------------------------------------ helpers (i28-revise.js's, adapted)
    const grid = (page) => page.locator('[id^="component-grid-files-attachment-reviewerreviewattachmentsgrid"]').first();
    const wizard = (page) => page.getByRole('dialog').filter({has: page.locator('.pkp_controller_fileUpload, div[id^="fileUploadWizard"]')}).last();
    const upBox = (page) => wizard(page).locator('.pkp_controller_fileUpload').first();
    const net = [];
    const watchNet = (page) => page.on('response', async (r) => {
        const u = r.url();
        if (!/file-upload-wizard|manage-file|edit-metadata|delete-file|reviewerreviewattachmentsgrid|reviewer-review-attachments-grid|dependent-files-grid|download-file/i.test(u)) return;
        let body = null; try { body = flat(await r.text(), 300); } catch (e) { /* a download */ }
        net.push({m: r.request().method(), op: u.replace(/^.*\$\$\$call\$\$\$\//, '').replace(/\?.*/, ''), query: (u.split('?')[1] || '').slice(0, 200),
            status: r.status(), type: r.headers()['content-type'], disposition: r.headers()['content-disposition'], body: /download-file/.test(u) && !/json/.test(r.headers()['content-type'] || '') ? '(file)' : body});
    });
    const take = () => net.splice(0, net.length);
    const listState = async (page) => {
        const g = grid(page);
        await g.waitFor({timeout: T}).catch(() => {});
        await page.waitForFunction(() => { const e = document.querySelector('[id^="component-grid-files-attachment-reviewerreviewattachmentsgrid"]'); return e && !/Loading/.test(e.innerText); }, null, {timeout: T}).catch(() => {});
        const rows = await g.locator('tbody tr.gridRow').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
        return {rows, text: flat(await g.innerText().catch(() => 'n/a'), 400), uploadLinks: await page.getByRole('link', {name: 'Upload File', exact: true}).count()};
    };
    const rowActions = async (page, nameRe) => {
        const row = grid(page).locator('tbody tr.gridRow').filter({hasText: nameRe}).first();
        if (!(await row.count())) return {row: null, actions: []};
        const more = row.locator('a.show_extras');
        if (await more.count()) { await more.first().click(); await idle(page); }
        const ctl = row.locator('xpath=following-sibling::tr[1]');
        const actions = await ctl.locator('a').evaluateAll((els) => els.filter((e) => e.offsetParent !== null).map((e) => e.innerText.trim()));
        return {row, ctl, actions};
    };
    const toStep3 = async (page) => {
        await page.goto(wizURL()); await idle(page);
        const sc = page.getByRole('button', {name: 'Save and continue'});
        if (await sc.count() && await sc.isEnabled()) { await sc.click(); await page.getByRole('button', {name: 'Continue to Step #3'}).waitFor({timeout: T}); await idle(page); }
        const c3 = page.getByRole('button', {name: 'Continue to Step #3'});
        if (await c3.count() && await c3.isEnabled()) { await c3.click(); await idle(page); }
        await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent.trim().startsWith('3.'), null, {timeout: T}).catch(() => {});
        await idle(page);
        await grid(page).waitFor({timeout: T}).catch(() => {});
        await idle(page);
    };
    const stepOne = async (page) => {
        const w = wizard(page);
        return {
            tabs: await w.getByRole('tab').allInnerTexts().catch(() => []),
            revise: await w.locator('select[id^="revisedFileId"]').count(),
            genre: await w.locator('select[id^="genreId"]').count(),
            box: flat(await upBox(page).innerText().catch(() => null), 200),
            text: flat(await w.innerText().catch(() => null), 600),
        };
    };
    const openUpload = async (page) => {
        await page.getByRole('link', {name: 'Upload File', exact: true}).click();
        await wizard(page).waitFor({timeout: T});
        await upBox(page).waitFor({timeout: T}).catch(() => {});
        await idle(page);
    };
    const pick = async (page, file) => {
        const answered = page.waitForResponse((r) => /upload-file/.test(r.url()) && r.request().method() === 'POST', {timeout: 60000}).catch(() => null);
        await wizard(page).locator('input[type="file"]').first().setInputFiles(file.path);
        const r = await answered;
        let body = null; if (r) { try { body = flat(await r.text(), 300); } catch (e) { /* none */ } }
        await upBox(page).getByText(file.name).first().waitFor({timeout: 10000}).catch(() => {});
        await sleep(500); await idle(page);
        return {status: r && r.status(), body};
    };
    // "Continue" to "2. Review Details": what it shows, settled, and the alerts it brought
    const toDetails = async (page, name) => {
        const d0 = since();
        const w = wizard(page);
        await w.getByRole('button', {name: 'Continue', exact: true}).click();
        await w.getByRole('tab', {name: '2. Review Details', exact: true}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T});
        await idle(page); await sleep(2000); await idle(page);
        const s = await snap(page, name);
        const panel = w.getByRole('tabpanel', {name: '2. Review Details'});
        return {
            text: flat(await panel.innerText().catch(() => null), 700),
            nameBoxes: await panel.getByRole('textbox').count().catch(() => null),
            dependentHeading: await panel.getByText('Dependent Files', {exact: true}).count().catch(() => null),
            loading: await panel.getByText('Loading', {exact: false}).count().catch(() => null),
            dialogs: dialogsFrom(d0), notices: s.notices,
        };
    };
    const toConfirmAndComplete = async (page) => {
        const w = wizard(page);
        await w.getByRole('button', {name: 'Continue', exact: true}).click();
        await w.getByRole('tab', {name: '3. Confirm', exact: true}).and(page.locator('[aria-selected="true"]')).waitFor({timeout: T});
        await idle(page);
        const confirm = flat(await w.getByRole('tabpanel', {name: '3. Confirm'}).innerText().catch(() => null), 300);
        await w.getByRole('button', {name: 'Complete', exact: true}).click();
        await w.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page); await sleep(800); await idle(page);
        return {confirm, closed: !(await w.isVisible().catch(() => false))};
    };
    const closeWizard = async (page) => {
        const d0 = since();
        const w = wizard(page);
        const cancel = w.getByRole('link', {name: 'Cancel', exact: true});
        const via = (await cancel.count()) && await cancel.first().isVisible() ? 'Cancel link' : 'Close button';
        if (via === 'Cancel link') await cancel.first().click(); else await w.getByRole('button', {name: /^Close/}).first().click();
        await sleep(1500);
        const confirm = page.locator('[role=dialog]:visible, [data-cy="dialog"]:visible').filter({hasText: /sure|unsaved|changes/i});
        let inPage = null;
        if (await confirm.count()) { inPage = flat(await confirm.last().innerText(), 200); const ok = confirm.last().getByRole('button', {name: /^(OK|Yes)$/}); if (await ok.count()) await ok.first().click(); }
        await w.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await sleep(1500); await idle(page);
        return {via, browserDialogs: dialogsFrom(d0), inPageConfirm: inPage, stillOpen: await w.isVisible().catch(() => false)};
    };
    const reload = async (page) => { await page.reload(); await idle(page); await grid(page).waitFor({timeout: T}).catch(() => {}); };
    // a row's "Edit": the window, settled; the alerts it brought; optionally a name saved
    const editRow = async (page, nameRe, name, newName) => {
        const d0 = since();
        const {actions, ctl} = await rowActions(page, nameRe);
        if (!actions.includes('Edit')) return {actions};
        await ctl.getByRole('link', {name: 'Edit', exact: true}).click();
        const dlg = page.getByRole('dialog').last();
        await dlg.waitFor({timeout: T});
        await page.waitForFunction(() => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); return d && d.querySelector('form, input'); }, null, {timeout: T}).catch(() => {});
        await idle(page); await sleep(2000); await idle(page);
        const s = await snap(page, name);
        const out = {
            actions,
            title: flat(await dlg.locator('h1, h2, .header').first().innerText().catch(() => null), 80),
            text: flat(s.text.dialog, 700),
            controls: await dlg.locator('input:visible, select:visible, button:visible, a:visible').evaluateAll((els) => els.map((e) => `${e.tagName}${e.type ? `[${e.type}]` : ''}${e.name ? `[name=${e.name}]` : ''}:${(e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40)}`)),
            dependentHeading: await dlg.getByText('Dependent Files', {exact: true}).count(),
            dialogs: dialogsFrom(d0), notices: s.notices,
        };
        const nameBox = dlg.locator('input[name^="name"]:visible').first();
        if (newName && await nameBox.count()) {
            await nameBox.fill(newName);
            await dlg.getByRole('button', {name: 'Save', exact: true}).first().click();
            await dlg.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page); await sleep(800);
            const s2 = await snap(page, `${name}-saved`);
            out.saved = {stillOpen: await dlg.isVisible().catch(() => false), list: await listState(page), notices: s2.notices};
        } else {
            // leave with "Cancel"
            const c = dlg.getByRole('link', {name: 'Cancel', exact: true}).or(dlg.getByRole('button', {name: 'Cancel', exact: true}));
            out.leftVia = (await c.count()) ? 'Cancel' : 'Close';
            if (await c.count()) await c.first().click(); else await dlg.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
            await dlg.waitFor({state: 'hidden', timeout: T}).catch(() => {});
            await idle(page);
            out.afterLeave = dialogsFrom(d0);
        }
        return out;
    };
    // a file address typed in a session: download or what shows
    const openLink = async (page, href, name) => {
        const d0 = net.length;
        const dlP = page.waitForEvent('download', {timeout: 20000}).catch(() => null);
        let gotoErr = null;
        await page.goto(href).catch((e) => { gotoErr = flat(e.message, 120); });
        const dl = gotoErr ? await dlP : await Promise.race([dlP, sleep(2500).then(() => null)]);
        await sleep(500);
        const resp = net.slice(d0).filter((x) => /download-file/.test(x.op)).pop() || null;
        if (dl) return {download: dl.suggestedFilename(), response: resp};
        const s = await snap(page, name);
        return {download: null, url: page.url().replace(/^https?:\/\/[^/]+/, ''), body: flat(await page.locator('body').innerText().catch(() => null), 300),
            title: s.title, publicLayout: await page.locator('.pkp_structure_page, .pkp_structure_head').count(), response: resp, gotoErr};
    };

    const {page, close} = await launch(app);
    watchDialogs(page);
    watchNet(page);
    try {
        // P1 section editor cancels Cal
        await sect('P1', async () => {
            phase = 'P1';
            await signIn(page, U.ed);
            await page.goto(app.url(`/index.php/${cp}/dashboard/editorial?workflowSubmissionId=${sid}`)); await idle(page);
            const row = page.getByRole('table', {name: 'Reviewers', exact: true}).getByRole('row').filter({hasText: 'Cal'}).first();
            await row.waitFor({timeout: T});
            await snap(page, 'P1-ed-round');
            await row.getByRole('button', {name: 'More Actions'}).click();
            await page.getByRole('menuitem', {name: 'Cancel Reviewer', exact: true}).click();
            const form = page.locator('form#cancelReviewForm'); await form.waitFor({timeout: T}); await idle(page);
            await form.getByRole('button', {name: 'Cancel Reviewer', exact: true}).click();
            await form.waitFor({state: 'hidden', timeout: T}); await idle(page);
            await page.reload(); await idle(page);
            await snap(page, 'P1-ed-cancelled');
            put('P1 Cal row after cancel', flat(await page.getByRole('table', {name: 'Reviewers', exact: true}).innerText().catch(() => 'n/a'), 500));
        });

        // P2 the wizard and list addresses typed
        await sect('P2', async () => {
            phase = 'P2';
            const who = {admin: 'admin', manager: U.mgr, sectionEditor: U.ed, fundingCoordinator: U.asst, author: U.au, reader: U.rdr,
                reviewerNoAssignment: U.nas, reviewerDeclined: U.dec, reviewerCancelled: U.can};
            for (const [role, user] of Object.entries(who)) {
                await sect(`P2 ${role}`, async () => {
                    await signIn(page, user);
                    put(`P2 wizard as ${role}`, await typed(page, wizURL(), `P2-wizard-${role}`));
                    if (!/^reviewer/.test(role)) put(`P2 list as ${role}`, await typed(page, listURL(), `P2-list-${role}`));
                });
            }
            await sect('P2 signed out', async () => {
                await signOut(page);
                const r = await typed(page, wizURL(), 'P2-wizard-signedout');
                put('P2 wizard signed out', r);
                const {LoginPage} = require('../../../pages/LoginPage.js');
                await new LoginPage(page).signIn(U.rev, users.getPassword(U.rev));
                await page.waitForURL((u) => !/\/login/.test(u.pathname), {timeout: T}).catch(() => {});
                await idle(page);
                const s = await snap(page, 'P2-after-login-rita');
                put('P2 after signing in there as Rita', {url: page.url().replace(/^https?:\/\/[^/]+/, ''), h1: flat(await page.locator('h1').first().innerText().catch(() => null), 160), notices: s.notices});
            });
            await sect('P2 Rita list', async () => {
                put('P2 list as Rita (control)', await typed(page, listURL(), 'P2-list-rita'));
            });
            put('P2 dialogs', dialogs.filter((d) => d.phase === 'P2'));
        });

        // P3 Rita's step 1 and its file link
        let href = null;
        await sect('P3', async () => {
            phase = 'P3';
            await signIn(page, U.rev);
            await page.goto(wizURL()); await idle(page);
            await page.locator('#reviewFilesStep1').waitFor({timeout: T}).catch(() => {});
            await page.waitForFunction(() => { const e = document.querySelector('#reviewFilesStep1'); return e && !/Loading/.test(e.innerText); }, null, {timeout: T}).catch(() => {});
            await idle(page);
            await snap(page, 'P3-rita-step1');
            const g = page.locator('#reviewFilesStep1');
            const link = g.locator('a[href*="download-file"]').first();
            href = await link.getAttribute('href').catch(() => null);
            if (href && !/^https?:/.test(href)) href = new URL(href, page.url()).href;
            put('P3 Rita step 1 Review Files', {grid: await g.count(), text: flat(await g.innerText().catch(() => null), 300), href: href && href.replace(/^https?:\/\/[^/]+/, '')});
            await loc(page, 'step 1 › Review Files › file link', link);
            if (href) put('P3 file link as Rita', await openLink(page, href, 'P3-link-rita'));
        });

        // P4 the file link typed by every other account
        await sect('P4', async () => {
            phase = 'P4';
            if (!href) { put('P4', 'no link'); return; }
            for (const [role, user] of Object.entries({sectionEditor: U.ed, manager: U.mgr, admin: 'admin', fundingCoordinator: U.asst, author: U.au, reader: U.rdr,
                reviewerNoAssignment: U.nas})) {
                await sect(`P4 ${role}`, async () => {
                    await signIn(page, user);
                    put(`P4 file link as ${role}`, await openLink(page, href, `P4-link-${role}`));
                });
            }
            await signOut(page);
            put('P4 file link signed out', await openLink(page, href, 'P4-link-signedout'));
            take();
        });

        // P5 Rita's step 3 "Reviewer Files"
        await sect('P5', async () => {
            phase = 'P5';
            await signIn(page, U.rev);
            const from = slog.mark();
            await sect('A first PDF', async () => {
                await toStep3(page);
                const s0 = await snap(page, 'P5-A0-step3');
                put('A0 step3', {list: await listState(page), upload: flat((s0.text.main || '').match(/Upload[\s\S]{0,200}/)?.[0], 240)});
                await openUpload(page);
                await snap(page, 'P5-A1-wizard-step1');
                put('A1 step1 (no files)', await stepOne(page));
                put('A2 pick', await pick(page, FILES.first));
                put('A3 details', await toDetails(page, 'P5-A3-details-pdf'));
                put('A4 complete', await toConfirmAndComplete(page));
                put('A5 list same page', await listState(page));
                await reload(page);
                put('A6 list after reload', await listState(page));
                put('A net', take());
            });
            await sect('B second PDF', async () => {
                await openUpload(page);
                await snap(page, 'P5-B1-wizard-step1-one-listed');
                put('B1 step1 (one listed)', await stepOne(page));
                put('B2 pick', await pick(page, FILES.second));
                put('B3 details', await toDetails(page, 'P5-B3-details-pdf2'));
                put('B4 complete', await toConfirmAndComplete(page));
                put('B5 list same page', await listState(page));
                put('B net', take());
            });
            await sect('C HTML', async () => {
                const d0 = since();
                await openUpload(page);
                put('C1 pick html', await pick(page, FILES.html));
                put('C2 details (html)', await toDetails(page, 'P5-C2-details-html'));
                await loc(page, 'upload wizard › 2. Review Details › Dependent Files', wizard(page).getByText('Dependent Files', {exact: true}));
                put('C3 complete', await toConfirmAndComplete(page));
                const s = await snap(page, 'P5-C4-list-same-page');
                put('C4 list same page', {list: await listState(page), notices: s.notices});
                await reload(page);
                await snap(page, 'P5-C5-list-reload');
                put('C5 list after reload', await listState(page));
                put('C dialogs in order', dialogsFrom(d0));
                put('C net', take());
            });
            await sect('D Edit HTML row', async () => {
                put('D1 Edit on the HTML row', await editRow(page, /i1-notes/, 'P5-D1-edit-html'));
                put('D net', take());
            });
            await sect('E Edit PDF row', async () => {
                put('E1 Edit on the first PDF, name saved', await editRow(page, /i1-first/, 'P5-E1-edit-pdf', 'i1-first-renamed.pdf'));
                await reload(page);
                await snap(page, 'P5-E2-list-reload');
                put('E2 list after reload', await listState(page));
                put('E net', take());
            });
            await sect('F Change File', async () => {
                await openUpload(page);
                put('F1 pick third', await pick(page, FILES.third));
                put('F2 Change File shown', await upBox(page).getByRole('button', {name: 'Change File', exact: true}).isVisible().catch(() => false));
                put('F3 pick fourth', await pick(page, FILES.fourth));
                put('F4 details', await toDetails(page, 'P5-F4-details'));
                put('F5 complete', await toConfirmAndComplete(page));
                put('F6 list same page', await listState(page));
                await reload(page);
                await snap(page, 'P5-F7-list-reload');
                put('F7 list after reload', await listState(page));
                put('F net', take());
            });
            await sect('G left unsaved', async () => {
                await openUpload(page);
                put('G1 pick fifth', await pick(page, FILES.fifth));
                put('G2 close unsaved', await closeWizard(page));
                await snap(page, 'P5-G3-list-same-page');
                put('G3 list same page', await listState(page));
                await reload(page);
                put('G4 list after reload', await listState(page));
                put('G net', take());
            });
            await sect('H Delete', async () => {
                const d0 = since();
                const {actions, ctl} = await rowActions(page, /i1-third/);
                put('H1 row actions', actions);
                if (!actions.includes('Delete')) return;
                await ctl.getByRole('link', {name: 'Delete', exact: true}).click();
                await sleep(1000);
                const conf = page.locator('[data-cy="dialog"]:visible, [role=dialog]:visible').last();
                await snap(page, 'P5-H2-delete-confirm');
                const ctext = flat(await conf.innerText().catch(() => null), 300);
                const ok = conf.getByRole('button', {name: /^(OK|Yes|Delete)$/});
                if (await ok.count()) await ok.first().click();
                await sleep(1500); await idle(page);
                const s3 = await snap(page, 'P5-H3-after-delete');
                put('H2 delete', {confirm: ctext, dialogs: dialogsFrom(d0), list: await listState(page), notices: s3.notices});
                await reload(page);
                put('H3 list after reload', await listState(page));
                put('H net', take());
            });
            put('P5 stored before submit', stored());
            // the section editor's row while the files are listed and the review is not yet submitted
            await sect('H9 editor before submit', async () => {
                await signIn(page, U.ed);
                await page.goto(app.url(`/index.php/${cp}/dashboard/editorial?workflowSubmissionId=${sid}`)); await idle(page);
                const row = page.getByRole('table', {name: 'Reviewers', exact: true}).getByRole('row').filter({hasText: 'Rita'}).first();
                await row.waitFor({timeout: T});
                await snap(page, 'P5-H9-ed-before-submit');
                const buttons = await row.getByRole('button').allInnerTexts();
                await row.getByRole('button', {name: 'More Actions'}).click();
                await page.getByRole('menuitem').first().waitFor({timeout: T}).catch(() => {});
                const menu = await page.getByRole('menuitem').allInnerTexts();
                const out = {row: flat(await row.innerText(), 200), buttons, menu};
                const rd = page.getByRole('menuitem', {name: 'Review Details', exact: true});
                if (await rd.count()) {
                    // the "Review Details" window before the submit: does it list Rita's files?
                    await rd.click();
                    const dlg = page.getByRole('dialog').last();
                    await dlg.waitFor({timeout: T});
                    await page.waitForFunction(() => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); return d && d.innerText.length > 150 && !/Loading/.test(d.innerText); }, null, {timeout: 20000}).catch(() => {});
                    await idle(page); await sleep(1500);
                    const s = await snap(page, 'P5-H9-ed-review-details-before-submit');
                    const text = s.text.dialog || '';
                    out.reviewDetails = {files: text.match(/i1-[\w-]+\.(pdf|html)/g) || [], block: flat((text.match(/Reviewer Files[\s\S]{0,300}/) || [''])[0], 300), text: flat(text, 900)};
                    const c = dlg.getByRole('button', {name: /^(Cancel|Close)$/}).first();
                    if (await c.count()) await c.click(); else await page.keyboard.press('Escape');
                    await dlg.waitFor({state: 'hidden', timeout: 10000}).catch(() => {});
                } else await page.keyboard.press('Escape');
                put('H9 editor row before submit', out);
                await signIn(page, U.rev);
            });
            await sect('I submit', async () => {
                await toStep3(page);
                const rec = page.locator('select#reviewerRecommendationId');
                if (await rec.count()) await rec.selectOption({label: 'Accept Submission'});
                await page.getByRole('button', {name: 'Submit Review', exact: true}).click();
                const confirm = page.getByRole('dialog').filter({hasText: 'Are you sure you want to submit this review?'}).last();
                await confirm.waitFor({timeout: 15000});
                await confirm.getByRole('button', {name: 'OK', exact: true}).click();
                await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent.includes('4.'), null, {timeout: T}).catch(() => {});
                await idle(page);
                await snap(page, 'P5-I1-step4');
                await page.goto(wizURL(3)); await idle(page); await grid(page).waitFor({timeout: T}).catch(() => {});
                await snap(page, 'P5-I2-step3-submitted');
                const st = await listState(page);
                const {actions} = await rowActions(page, /i1-second/);
                put('I2 step 3 after submit', {list: st, rowActionsSecond: actions});
                put('I3 Edit on the HTML row after submit', await editRow(page, /i1-notes/, 'P5-I3-edit-html-submitted'));
                put('I net', take());
            });
            put('P5 server log', slog.since(from, {only: `/${cp}/`}));
            await signOut(page);
        });

        // P6 the editor's and the manager's "Read Review"
        for (const [role, user] of [['sectionEditor', U.ed], ['manager', U.mgr]]) {
            await sect(`P6 ${role}`, async () => {
                phase = `P6 ${role}`;
                await signIn(page, user);
                await page.goto(app.url(`/index.php/${cp}/dashboard/editorial?workflowSubmissionId=${sid}`)); await idle(page);
                const row = page.getByRole('table', {name: 'Reviewers', exact: true}).getByRole('row').filter({hasText: 'Rita'}).first();
                await row.waitFor({timeout: T});
                await row.getByRole('button', {name: /Read Review/}).click();
                const dlg = page.getByRole('dialog').last();
                await dlg.waitFor({timeout: T});
                await page.waitForFunction(() => { const d = [...document.querySelectorAll('[role=dialog]')].pop(); return d && /i1-/.test(d.innerText); }, null, {timeout: 15000}).catch(() => {});
                await idle(page);
                const s = await snap(page, `P6-read-review-${role}`);
                const text = s.text.dialog || '';
                put(`P6 Read Review as ${role}`, {files: text.match(/i1-[\w-]+\.(pdf|html)/g) || [], block: flat((text.match(/Reviewer Files[\s\S]{0,300}/) || [''])[0], 300)});
                await signOut(page);
            });
        }

        // P7 context B, "Restrict File Access" on
        await sect('P7', async () => {
            phase = 'P7';
            await signIn(page, U2.rev);
            await page.goto(wizURL(null, cp2, sid2)); await idle(page);
            const s1 = await snap(page, 'P7-rhea-step1');
            put('P7 step 1 (restricted)', {grid: await page.locator('#reviewFilesStep1').count(), fileLinks: await page.locator('a[href*="download-file"]').count(),
                reviewFilesText: /Review Files/.test(s1.text.main || ''), text: flat(s1.text.main, 600)});
            const box = page.locator('input[name="privacyConsent"]');
            if (await box.count()) await box.check();
            await page.getByRole('button', {name: 'Accept Review, Continue to Step #2'}).click();
            await page.getByRole('button', {name: 'Continue to Step #3'}).waitFor({timeout: T}); await idle(page);
            await page.getByRole('button', {name: 'Continue to Step #3'}).click();
            await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent.trim().startsWith('3.'), null, {timeout: T}).catch(() => {});
            await idle(page);
            await page.waitForFunction(() => { const e = document.querySelector('#reviewFilesStep3'); return e && !/Loading/.test(e.innerText); }, null, {timeout: T}).catch(() => {});
            await snap(page, 'P7-rhea-step3');
            put('P7 step 3 after accepting', {grid: await page.locator('#reviewFilesStep3').count(), text: flat(await page.locator('#reviewFilesStep3').innerText().catch(() => null), 300),
                fileLinks: await page.locator('#reviewFilesStep3 a[href*="download-file"]').count()});
            await signOut(page);
        });
    } finally {
        facts.dialogs = dialogs;
        await close();
        save();
    }
    const notes = path.join(REPO, '.reports', process.env.PROBE_NOTES_FEATURE || process.env.PROBE_FEATURE || 'U28', 'screen-notes.md');
    if (!(fs.existsSync(notes) && fs.readFileSync(notes, 'utf8').includes(`[${app.name}] r1 2026-12-14: the reviewer's upload wizard`))) note(`[${app.name}] r1 2026-12-14: the reviewer's upload wizard "2. Review Details" for an HTML file: every browser alert comes in the run record's dialogs and in a page.on('dialog') list (i1.js watchDialogs); read the step after idle() plus 2 s, since the "Dependent Files" load and its alerts arrive after the tab flips. Script shared/playwright/checks/U28/I1/i1.js.`);
});
