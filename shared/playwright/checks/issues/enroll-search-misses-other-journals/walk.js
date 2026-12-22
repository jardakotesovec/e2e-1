// Issue report docs/issues/pkp-lib-14043-enroll-existing-user-misses-other-journals.md (pkp/pkp-lib#14043):
// in "Add Reviewer" › "Enroll Existing User", someone whose only role is in another journal of the
// install is not found.
//
// On PKP's default test dataset (OJS submission 12, OMP book 2; OPS has no review stage), through the
// screens alone; nothing is built by the kit. Modes, as the script's argument, run in this order on one load:
//   steps (default)  the report's Steps: `admin` creates a second journal, Nadia Okafor-ulc4 registers
//                    there as a reviewer, `dbarnes` types "Okafor" under "Search By Name" (picked and
//                    added when offered); "Create New Reviewer" with the same email when not; "Fritz".
//   prep             for `nb`: `phudson` takes the reviewer role of the second journal too (Profile ›
//                    "Roles"), Ivo Norole-ulc4 registers on the site with no role, `dbarnes` ends
//                    `cturner`'s reviewer role (Users & Roles › "Edit" › "Remove Role").
//   nb               the neighbour, read only: what the box suggests for an existing reviewer, a reviewer
//                    of both journals, a person with another role here, no role at all, an ended reviewer.
//   ended            `cturner` picked and added (offered only with the fix in).
//   other            the way round: `dbarnes` invites Nadia by email ("Invite to a role"), Nadia accepts, and
//                    the "Add Reviewer" list then has them; and what a section editor is offered.
// Each step records what it finds rather than throwing, so the same script reads the fixed code.
//
// Reset first:  npm run fleet-prep -- --feature issues-lc4 --dataset 7 --reset
// Run:          PROBE_FEATURE=issues-lc4 PROBE_AGENT=lc4 node bin/probe.js ojs shared/playwright/checks/issues/enroll-search-misses-other-journals/walk.js [mode]   (omp the same)
// stable-3_5_0: PKP_E2E_LINE=stable-3_5_0 in front of both, --feature issues-lc4-3_5, PROBE_RUN=r35
const {forEachApp, launch, signIn, signOut, record, idle} = require('../../../probe');
const L = require('./lib.js');

const MODE = process.argv[2] || 'steps';

forEachApp(async (app) => {
    const W = L.WORDS[app.name];
    if (!W) return console.log(app.name, 'no review stage');
    const fact = (k, v) => {
        record(`enroll-${MODE}`, {[k]: v}, {merge: true});
        console.log('[enroll]', app.name, MODE, k, JSON.stringify(v).slice(0, 1200));
    };
    const attempt = async (k, fn) => {
        try {
            fact(k, await fn());
        } catch (e) {
            fact(k, {error: L.flat(e && e.message, 400)});
            await L.snap(page, `enroll-${MODE}-${k}-error`).catch(() => {});
        }
    };
    const ctx = {contextPath: app.contextPath};
    let {page, close} = await launch(app);

    if (MODE === 'steps') {
        await signIn(page, 'admin');
        await attempt('1-second-journal', () => L.createSecond(page, app));
        await close();
        ({page, close} = await launch(app));
        await attempt('2-register', () => L.register(page, app, L.SECOND, L.PERSON, {reviewer: true}));
        await L.snap(page, 'enroll-registered');
        await close();
        ({page, close} = await launch(app));
        await signIn(page, 'dbarnes', ctx);
        let modal = await L.openWorkflow(page, app, W.sub);
        fact('3-reviewers-before', await L.rows(modal));
        let win = await L.openForm(page, 'Enroll Existing User');
        const found = await L.suggestions(page, win, 'Okafor');
        fact('4-okafor', found);
        await L.snap(page, 'enroll-okafor');
        if (found.some((t) => t.includes('Okafor'))) {
            await attempt('4-added', () => L.pickAndAdd(page, win, 'Okafor'));
            await L.snap(page, 'enroll-added');
            modal = await L.openWorkflow(page, app, W.sub);
            fact('4-reviewers-after', await L.rows(modal));
        } else {
            await L.openWorkflow(page, app, W.sub);
            win = await L.openForm(page, 'Create New Reviewer');
            await attempt('5-create-new', async () => {
                await win.createGivenName().fill(L.PERSON.givenName);
                await win.createFamilyName().fill(L.PERSON.familyName);
                await win.username().fill('ulc4second');
                await win.createEmail().fill(L.PERSON.email);
                const r = await win.submit();
                await L.sleep(2000);
                const s = await L.snap(page, 'enroll-create-new');
                const m = (s.text.dialog || '').match(/[^\n]*already in use[^\n]*/);
                return {status: r.status(), message: m && m[0], notices: s.notices, windowOpen: await win.dialog().isVisible()};
            });
        }
        await L.openWorkflow(page, app, W.sub);
        win = await L.openForm(page, 'Enroll Existing User');
        fact('6-control-fritz', await L.suggestions(page, win, 'Fritz'));
    } else if (MODE === 'prep') {
        await attempt('both', async () => {
            await signIn(page, 'phudson', ctx);
            const {ProfilePage} = require('../../../pages/ProfilePage.js');
            await page.goto(app.url(`/index.php/${app.contextPath}/en/user/profile`));
            await idle(page);
            await page.locator('#profileTabs a[name="roles"]').click();
            const form = page.locator('form#rolesForm');
            await form.waitFor({timeout: L.T});
            await idle(page);
            await form.locator('#userGroupExtras a.toggleExtras').click();
            await L.sleep(600);
            const extra = form.locator('#userGroupExtras input[name^="reviewerGroup"]').first();
            await extra.check();
            const label = L.flat(await extra.evaluate((e) => (e.closest('label') || e.parentElement).innerText));
            const saved = page.waitForResponse((r) => /save-roles/.test(r.url()), {timeout: L.T});
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await saved;
            await idle(page);
            await page.reload();
            await idle(page);
            await page.locator('#profileTabs a[name="roles"]').click();
            await form.waitFor({timeout: L.T});
            await idle(page);
            return {label, status: r.status(), kept: await extra.isChecked(), pom: !!ProfilePage};
        });
        await close();
        ({page, close} = await launch(app));
        await attempt('no-role', () => L.register(page, app, 'index', L.NOROLE, {reviewer: false}));
        await close();
        ({page, close} = await launch(app));
        await signIn(page, 'dbarnes', ctx);
        await attempt('ended', async () => {
            await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/access`));
            await idle(page);
            const search = page.getByRole('searchbox').first();
            await search.fill('cturner');
            await search.press('Enter');
            await L.sleep(1500);
            await idle(page);
            const row = page.locator('tr').filter({hasText: 'cturner@mailinator.com'}).first();
            await row.waitFor({timeout: L.T});
            await row.locator('button').last().click();
            await page.getByRole('menuitem', {name: /^Edit$/}).first().click();
            await page.waitForURL(/management\/settings\/user\/\d+/, {timeout: L.T});
            await idle(page);
            await L.sleep(800);
            const role = page.locator('tr').filter({hasText: /Reviewer/}).filter({has: page.getByRole('button', {name: /Remove Role/i})}).first();
            await role.getByRole('button', {name: /Remove Role/i}).click();
            const dlg = page.locator('[role="dialog"]:visible').last();
            await dlg.getByRole('button', {name: /^Remove Role$/i}).waitFor({timeout: L.T});
            const text = L.flat(await dlg.innerText(), 300);
            const ended = page.waitForResponse((r) => r.request().method() !== 'GET' && /\/api\/v1\//.test(r.url()), {timeout: L.T});
            await dlg.getByRole('button', {name: /^Remove Role$/i}).click();
            const r = await ended;
            await idle(page);
            await L.sleep(1000);
            const s = await L.snap(page, 'enroll-role-ended');
            return {text, status: r.status(), main: L.flat(s.text.main, 700)};
        });
    } else if (MODE === 'nb') {
        await signIn(page, 'dbarnes', ctx);
        await L.openWorkflow(page, app, W.sub);
        const win = await L.openForm(page, 'Enroll Existing User');
        const seen = {};
        for (const [k, term] of [['reviewer here', 'Janssen'], ['reviewer in both', 'Hudson'], ['other role here', 'Fritz'], ['no role', 'Norole'], ['ended reviewer here', 'Turner']]) {
            seen[`${k}: ${term}`] = await L.suggestions(page, win, term);
        }
        fact('suggestions', seen);
        await L.snap(page, 'enroll-nb-screen');
    } else if (MODE === 'ended') {
        await signIn(page, 'dbarnes', ctx);
        await L.openWorkflow(page, app, W.sub);
        const win = await L.openForm(page, 'Enroll Existing User');
        const found = await L.suggestions(page, win, 'Turner');
        fact('turner', found);
        if (found.some((t) => t.includes('Catherine Turner'))) {
            await attempt('added', () => L.pickAndAdd(page, win, 'Catherine Turner'));
            fact('reviewers-after', await L.rows(await L.openWorkflow(page, app, W.sub)));
        }
    } else if (MODE === 'other') {
        const se = W.sectionEditor;
        await signIn(page, se.user, ctx);
        await attempt('section-editor', async () => {
            const modal = await L.openWorkflow(page, app, se.sub);
            const nav = L.flat(await page.locator('nav').allInnerTexts().then((a) => a.join(' | ')), 900);
            const win = await L.openForm(page, 'Enroll Existing User');
            return {user: se.user, sub: se.sub, rows: !!modal, okafor: await L.suggestions(page, win, 'Okafor'), nav};
        });
        await signOut(page).catch(() => {});
        const since = new Date();
        await signIn(page, 'dbarnes', ctx);
        await attempt('invite', async () => {
            await page.goto(app.url(`/index.php/${app.contextPath}/en/management/settings/access`));
            await idle(page);
            await page.getByRole('button', {name: 'Invite to a role'}).click();
            await page.getByLabel(/Search for a user by email address/).fill(L.PERSON.email);
            await page.getByRole('button', {name: 'Search User', exact: true}).click();
            const newRow = page.getByRole('row').filter({has: page.getByLabel(/^Select a new role/)}).last();
            await newRow.waitFor({timeout: L.T});
            await idle(page);
            const found = await L.snap(page, 'enroll-invite-found');
            await newRow.getByLabel(/^Select a new role/).selectOption({label: W.role});
            const today = new Intl.DateTimeFormat('en-CA', {year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
            await newRow.getByRole('textbox').fill(today);
            await page.getByRole('button', {name: 'Save And Continue'}).click();
            await page.locator('input[name="subject"]').waitFor({timeout: L.T});
            await page.locator('.composer__loadingTemplateMask').waitFor({state: 'detached', timeout: L.T}).catch(() => {});
            await page.getByRole('button', {name: 'Invite user to the role'}).click();
            const sent = page.getByRole('dialog').filter({hasText: 'Invitation Sent'});
            await sent.waitFor({timeout: L.T});
            return {found: L.flat(found.text.main, 500), sent: L.flat(await sent.innerText(), 300)};
        });
        await close();
        ({page, close} = await launch(app));
        await attempt('accept', async () => {
            const origin = new URL(app.baseURL).origin;
            let link = null;
            for (let i = 0; i < 60 && !link; i++) {
                for (const m of (await app.mail._search({to: L.PERSON.email, since})).messages || []) {
                    const f = ((await app.mail.fullMessage(m.ID)).HTML || '').match(/href=['"]([^'"]*\/invitation\/accept\?[^'"]+)['"]/i);
                    const l = f && f[1].replace(/&amp;/g, '&');
                    if (l && l.startsWith(origin)) link = l;
                }
                if (!link) await L.sleep(500);
            }
            if (!link) return 'no invitation email';
            const met = [];
            await page.goto(link);
            for (let i = 0; i < 6; i++) {
                await idle(page);
                await L.sleep(800);
                if (await page.locator('form#login').count()) {
                    met.push('login');
                    await page.locator('form#login input[name="username"]').fill(L.PERSON.username);
                    await page.locator('form#login input[name="password"]').fill(L.PERSON.username + L.PERSON.username);
                    await page.locator('form#login button.submit, form#login button[type="submit"]').first().click();
                    continue;
                }
                met.push(L.flat(await page.locator('h1, h2').allInnerTexts().then((a) => a.join(' | ')), 200));
                const b = page.getByRole('button', {name: /^(Skip ORCID verification|Save and continue|Accept And Continue to.*)$/i}).last();
                if (!(await b.count())) break;
                const last = /^Accept/i.test(await b.innerText());
                await b.click();
                if (last) {
                    const d = page.getByRole('dialog').filter({hasText: /assigned a new role/});
                    await d.waitFor({timeout: L.T}).catch(() => {});
                    met.push(L.flat(await d.innerText().catch(() => 'no dialog'), 200));
                    break;
                }
            }
            await L.snap(page, 'enroll-accepted');
            return met;
        });
        await close();
        ({page, close} = await launch(app));
        await signIn(page, 'dbarnes', ctx);
        await attempt('list-after', async () => {
            await L.openWorkflow(page, app, W.sub);
            await page.getByRole('button', {name: 'Add Reviewer', exact: true}).first().click();
            const dlg = page.getByRole('dialog', {name: /Add Reviewer/i}).last();
            await dlg.waitFor({timeout: L.T});
            await idle(page);
            await L.sleep(1000);
            const s = await L.snap(page, 'enroll-list-after');
            return {listed: (s.text.dialog || '').includes('Okafor-ulc4')};
        });
    }
    await close();
});
