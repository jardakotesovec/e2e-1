// Issue report docs/issues/U41-A36-add-contributor-fails-during-native-import.md (U41 A36): on MariaDB
// and MySQL, "Save" in "Add Contributor" waits for a running Native XML import and fails after 50 seconds.
//
// Modes (first argument):
//   steps (default)  the report's Steps: the manager exports two submissions and imports them repeated
//                    TIMES times, the editor presses "Save" in "Add Contributor" while the import runs.
//   begin            the Cause's reach: an author presses "Begin Submission" while the import runs.
//   credit           the Cause's reach: the editor gives the contributor added last a CRediT role in "Edit"
//                    while the import runs.
//   nb               what a fix must leave alone, no import running (runs alone): an "Edit" that swaps one
//                    CRediT role for another and "Author" for "Translator" drops the old ones.
//
// Seeded through the kit, as the Steps' preconditions, on the install's own journal (press, server): two
// submissions to export (no files) and the one the editor works on. The rest goes through the screens. Two
// people at once need two servers, since `php -S` answers one request at a time: the manager works on the
// probe server, the editor (author) on the reauth variant, another server on the same database.
//
// Env: TIMES, how often the two items are repeated (default: ojs 600, omp 110, ops 600; an import over a
// minute here); DELAY, seconds between "Import" and the save (default 1); LOCKS=1 reads the database's lock
// tables while the save waits (mysql and mariadb lines); DATASET=1, on an OJS that holds PKP's default test
// dataset, takes its users and submissions; WORKERS=1, with a probe server started with
// PHP_CLI_SERVER_WORKERS=2, uses that one server for both people; PDF=<file> keeps the submissions' files
// in the import file, each with this PDF as its content.
//
// Reset first:  PKP_E2E_LINE=mariadb npm run fleet-prep -- --feature <feature> --apps ojs --reset
// Run:          PKP_E2E_LINE=mariadb PROBE_FEATURE=<feature> PROBE_AGENT=<id> node bin/probe.js ojs \
//                 shared/playwright/checks/issues/add-contributor-fails-during-native-import/walk.js [steps|begin|credit|nb]
//               (PKP_E2E_LINE=mysql likewise; without a line on the PostgreSQL install)
// Fix trial:    PROBE_RUN=fix (steps), nb-in / nb-out (nb), with fix.diff applied or not.
// Facts: .reports/<feature>/<id>/u41c-facts-<mode>[-<run>]-<app>.json
const {forEachApp, launch, signIn, screen, shot, record, sql, tag} = require('../../../probe');
const L = require('./lib');

const MODE = process.argv.slice(2).find((a) => /^(steps|begin|credit|nb)$/.test(a)) || process.env.WALK_MODE || 'steps';

forEachApp(async (app) => {
    const times = Number(process.env.TIMES || {ojs: 600, omp: 110, ops: 600}[app.name]);
    const line = app.line || 'main';
    const facts = {mode: MODE, app: app.name, line, times, load0: L.load()};
    const fact = (k, v) => { facts[k] = v; record(`u41c-facts-${MODE}`, facts); console.log(`[${MODE} ${line} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 2500)}`); };
    const snap = async (page, name) => { const s = await screen(page); record(`u41c-${MODE}-${name}`, s); await shot(page, `u41c-${MODE}-${name}`).catch(() => {}); return s; };

    const t = tag('u41c');
    const mk = async (key, title, people) => {
        const s = await app.api.createSubmission({context: app.contextPath, tag: `${t}${key}`, submitter: 'author.alex', title: `${title} ${t}`,
            contributors: people.map(([givenName, familyName]) => ({givenName, familyName, email: `${t}${givenName.toLowerCase()}@mail.test`, country: 'CA'}))});
        return {id: s.submissionId, title: `${title} ${t}`, publicationId: s.publicationId || Number(sql(app, `select max(publication_id) from publications where submission_id = ${s.submissionId}`))};
    };
    // DATASET=1 (OJS): the install holds PKP's default test dataset, whose submissions 4 and 8 are exported and 7 worked on
    const DATASET = process.env.DATASET === '1';
    const held = (id, title) => ({id, title, publicationId: Number(sql(app, `select current_publication_id from submissions where submission_id = ${id}`))});
    const who = DATASET ? {manager: 'rvaca', editor: 'dbarnes', author: 'ccorino'} : {manager: 'manager.maya', editor: app.name === 'ops' ? 'sectioneditor.ana' : 'editor.diana', author: 'author.bea'};
    const one = DATASET ? held(4, 'Computer Skill Requirements') : await mk('a', 'Source One', [['Sven', 'Holm']]);
    const two = DATASET ? held(8, 'Traditions and Trends') : await mk('b', 'Source Two', [['Ivo', 'Dahl']]);
    const target = DATASET ? held(7, 'Developing efficacy beliefs') : await mk('x', 'Target', [['Gina', 'Lund']]);
    const roles = () => sql(app, `select a.author_id, r.credit_role_id, r.contributor_role_id from authors a left join credit_contributor_roles r on r.contributor_id = a.author_id where a.publication_id = ${target.publicationId} order by a.author_id, r.credit_contributor_role_id`).split('\n').filter(Boolean);
    fact('seed', {one: one.id, two: two.id, target});

    // WORKERS=1: the probe server itself answers two requests at once (started with PHP_CLI_SERVER_WORKERS=2)
    const EDITOR = process.env.WORKERS ? app.baseURL : app.variant('reauth');
    const B = await launch(app);
    const b = B.page;
    const signInEditor = async (user) => signIn(b, user, {contextPath: app.contextPath, origin: EDITOR});
    const openTarget = () => L.openContributors(b, EDITOR, app.contextPath, target);
    const saveBtn = (d) => d.getByRole('button', {name: 'Save', exact: true});

    if (MODE === 'nb') {
        await signInEditor(who.editor);
        await openTarget();
        let d = await L.openEdit(b, 'Lund');
        await L.addCredit(b, d, 1);
        fact('first save', await L.pressAndTime(b, saveBtn(d), /\/contributors/));
        await openTarget();
        d = await L.openEdit(b, 'Lund');
        fact('before the swap', {form: await L.readForm(b, d), rows: roles()});
        await d.locator('#contributor-creditRoles tbody tr').filter({has: b.locator('select')}).first().locator('select').first().selectOption({index: 3});
        await d.getByRole('checkbox', {name: 'Translator', exact: true}).check();
        await d.getByRole('checkbox', {name: 'Author', exact: true}).uncheck();
        fact('swap save', await L.pressAndTime(b, saveBtn(d), /\/contributors/));
        await openTarget();
        d = await L.openEdit(b, 'Lund');
        fact('after the swap', {form: await L.readForm(b, d), rows: roles()});
        await snap(b, 'after-swap');
        fact('list', await L.readList(b).catch(() => null));
        await B.close();
        return;
    }

    const A = await launch(app);
    const a = A.page;
    try {
        // the manager: export the two submissions, repeat them, pick the file
        await signIn(a, who.manager, {contextPath: app.contextPath});
        await L.openNative(app, a);
        const exported = await L.exportItems(app, a, [one.title, two.title]);
        const file = L.repeatItems(exported, times, process.env.PDF);
        fact('import file', file);
        await L.openNative(app, a);
        fact('upload', await L.chooseFile(a, file.file));

        // the other person: the form filled in, its button not pressed yet
        let button, call;
        if (MODE === 'begin') {
            await signInEditor(who.author);
            await b.goto(`${EDITOR}/index.php/${app.contextPath}/en/submission`);
            const {fillStartForm} = require('../../../../../apps/omp/playwright/pages/SubmissionWizardPages.js');
            const section = b.getByRole('radio', {name: 'Articles', exact: true});
            await b.getByRole('button', {name: 'Begin Submission'}).waitFor({timeout: L.T});
            if (await section.count()) await section.check();
            await fillStartForm(b, {title: `Begun ${t}`, language: DATASET ? 'English' : null});
            button = b.getByRole('button', {name: 'Begin Submission'});
            call = /\/api\/v1\/submissions(\?|$)/;
        } else {
            await signInEditor(who.editor);
            await openTarget();
            fact('list before', await L.readList(b));
            let d;
            if (MODE === 'credit') {
                d = await L.openEdit(b, 'Lund');
                await L.addCredit(b, d, 1);
            } else {
                d = await L.openAdd(b, {given: 'Lea', family: 'u41c', email: `${t}lea@mail.test`});
            }
            button = saveBtn(d);
            call = /\/contributors/;
        }
        await snap(b, 'filled');

        const log = L.variantLog(app, EDITOR.split(':').pop());
        const from = log.mark();
        const run = await L.pressImport(a);
        await L.sleep(1000 * Number(process.env.DELAY || 1));
        const during = process.env.LOCKS ? async () => { await L.sleep(4000); return L.lockState(line); } : undefined;
        const calls = [];
        b.on('response', (r) => { if (r.request().method() !== 'GET') r.text().catch(() => '').then((body) => calls.push(`${((Date.now() - run.start) / 1000).toFixed(1)} s: ${r.status()} ${new URL(r.url()).pathname}${r.status() >= 500 ? ` ${L.flat(body, 400)}` : ''}`)); });
        const save = await L.pressAndTime(b, button, call, during);
        if (MODE === 'begin' && save.status === 200) {
            // the form saves the title in a second request before the wizard opens
            const opened = await b.waitForURL(/[?&]id=\d+/, {timeout: 90_000, waitUntil: 'commit'}).then(() => true).catch(() => false);
            fact('wizard opened', {opened, seconds: Number(((Date.now() - save.sent) / 1000).toFixed(1)), importStillRunning: run.end === null});
        }
        fact('requests', calls);
        fact('save', {...save, pressedAfterImportStart: Number(((save.sent - run.start) / 1000).toFixed(1)), importStillRunning: run.end === null});
        const same = await snap(b, 'after-save');
        fact('same page', {url: b.url().replace(EDITOR, ''), notices: same.notices, formOpen: MODE === 'begin' ? null : await L.form(b).isVisible(), list: MODE === 'begin' ? null : await L.readList(b), formText: MODE === 'begin' ? L.flat(same.text.main, 600) : L.flat(await L.form(b).locator('.pkpFormPage__footer').innerText().catch(() => null))});
        await run.done;
        fact('import', {status: run.status, seconds: Number(((run.end - run.start) / 1000).toFixed(1)), items: file.items, load: L.load(), text: run.text && run.text.slice(0, 200), error: run.error});
        await snap(a, 'import-results');
        fact('server log', log.since(from).slice(0, 6));
        if (MODE === 'begin') {
            // [submission, its contributor, the contributor's roles] of the submissions not yet submitted
            fact('stored incomplete submissions', sql(app, `select s.submission_id, a.author_id, count(r.contributor_role_id) from submissions s left join authors a on a.publication_id = s.current_publication_id left join credit_contributor_roles r on r.contributor_id = a.author_id where s.submission_progress <> '' group by s.submission_id, a.author_id`).split('\n').filter(Boolean));
            await b.goto(`${EDITOR}/index.php/${app.contextPath}/en/dashboard/mySubmissions`);
            await snap(b, 'my-submissions');
            // what the author can do with it: open it and go through the wizard's steps
            const left = b.getByRole('button', {name: /Complete submission/}).or(b.getByRole('link', {name: /Complete submission/})).first();
            if (save.status >= 500 && (await left.isVisible().catch(() => false))) {
                await left.click();
                await b.locator('.pkpSteps__buttons, .submissionWizard__footer').first().waitFor({timeout: L.T}).catch(() => {});
                const steps = [];
                for (let i = 0; i < 6; i++) {
                    const w = await snap(b, `wizard-${i}`);
                    steps.push({url: b.url().replace(EDITOR, ''), text: L.flat(w.text.main, 1200), buttons: await b.locator('main button:visible, .submissionWizard button:visible').allInnerTexts().then((x) => x.map((y) => L.flat(y, 40)).slice(-12))});
                    const next = b.getByRole('button', {name: 'Continue', exact: true});
                    if (!(await next.isVisible().catch(() => false))) break;
                    await next.click();
                    await L.sleep(2500);
                }
                fact('the unfinished submission, opened', steps);
            }
        } else {
            if (MODE === 'steps' && (await L.form(b).isVisible())) {
                fact('stored roles before the second save', roles());
                fact('second save, the import over', await L.pressAndTime(b, button, call));
            }
            await openTarget();
            await snap(b, 'after-reload');
            fact('list after reload', await L.readList(b));
            fact('stored roles', roles());
        }
    } catch (e) {
        fact('ERROR', L.flat(e.stack || e.message, 1500));
        await snap(b, 'error').catch(() => {});
        await snap(a, 'error-manager').catch(() => {});
    } finally {
        await A.close();
        await B.close();
    }
});
