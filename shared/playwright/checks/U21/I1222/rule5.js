// U21 claim check I1222, the lines of Rule 5 that i1222.js and I27F/i27f.js leave: the chosen language, section (OJS,
// OPS) or type (OMP) on the draft "Begin Submission" makes, and the draft's submission date before and after "Submit"
// (OJS alone: Rule 14's half, shared code). Records; asserts nothing. A scratch context (tag i21r…) with English and
// French submission languages and two sections; {t}a is the Author.
//   PROBE_FEATURE=U21 PROBE_AGENT=ccI1222 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U21/I1222/rule5.js        (omp, ops; r2)
// Outputs in .reports/U21/ccI1222/: rule5-facts-<run>-<app>.json, rule5-<step>-<run>-<app>.{json,png}. Never in CI.
const path = require('path');
const {forEachApp, launch, signIn, screen, shot, record, idle, sql, tag} = require('../../../probe');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 300) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

forEachApp(async (app) => {
    const facts = {};
    const fact = (k, v) => { facts[k] = v; record('rule5-facts', facts); console.log(`[rule5 ${app.name}] ${k}: ${JSON.stringify(v)}`); };
    const {fillStartForm} = require('../../../../../apps/omp/playwright/pages/SubmissionWizardPages.js');
    const t = tag('i21r');
    const body = {tag: t, context: {supportedLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']}, users: [{username: `${t}a`, roles: ['author'], givenName: 'Quilla', familyName: 'Brandt'}]};
    if (app.name === 'ojs') body.sections = [{abbrev: 'ART', title: 'Articles'}, {abbrev: 'ALP', title: 'Alpha'}];
    if (app.name === 'ops') body.sections = [{abbrev: 'PRE', title: 'Preprints', path: 'preprints'}, {abbrev: 'ALP', title: 'Alpha', path: 'alpha'}];
    const C = await app.api.createContext(body);
    const {page, close} = await launch(app);
    const snap = async (name) => { const s = await screen(page); record(`rule5-${name}`, s); await shot(page, `rule5-${name}`).catch(() => {}); return s; };
    const row = (id) => sql(app, `select s.locale, s.date_submitted, s.submission_progress${app.name === 'omp' ? ', s.work_type' : `, (select ss.setting_value from section_settings ss where ss.section_id = p.section_id and ss.setting_name = 'title' limit 1)`} from submissions s join publications p on p.publication_id = s.current_publication_id where s.submission_id = ${id}`);
    async function begin(title, language) {
        await page.goto(app.url(`/index.php/${C.path || t}/en/submission`));
        await page.getByRole('button', {name: 'Begin Submission'}).waitFor({timeout: 30_000});
        await idle(page);
        await fillStartForm(page, {title, language, workType: app.name === 'omp' ? /Edited Volume/ : null});
        if (app.name !== 'omp') await page.getByRole('radio', {name: 'Alpha', exact: true}).check();
        await snap(`start-${language}`);
        await page.getByRole('button', {name: 'Begin Submission'}).click();
        await page.waitForURL(/[?&]id=\d+/, {timeout: 60_000, waitUntil: 'commit'});
        await page.locator('.submissionWizard__footer').waitFor({timeout: 30_000});
        await idle(page);
        const id = page.url().match(/[?&]id=(\d+)/)[1];
        await snap(`wizard-${language}`);
        fact(`begun in ${language}`, {id, step: flat(await page.locator('.pkpSteps__step__label--current').innerText()), details: flat(await page.locator('.submissionWizard__submissionDetails').innerText()), line: flat(await page.locator('#submission-configuration').innerText()), row: row(id)});
        return id;
    }
    try {
        await signIn(page, `${t}a`, {contextPath: C.path || t});
        await begin(`Titre ${t}`, 'French (Canada)');
        const id = await begin(`Title ${t}`, 'English');
        if (app.name === 'ojs') {
            const {SubmissionWizardPage} = require(path.join(app.suiteDir, 'pages/SubmissionWizardPage.js'));
            const w = new SubmissionWizardPage(page, C.path || t);
            await w.uploadFile();
            await w.continueTo('Details');
            await w.fillRichText('titleAbstract-abstract-control-en', 'An abstract.');
            await w.continueTo('Contributors');
            await w.continueTo('For the Editors');
            await w.continueToReview(id);
            await sleep(1500);
            await w.submitAndConfirm();
            await snap('submitted');
            fact('submitted', {id, row: row(id)});
        }
    } catch (e) {
        fact('ERROR', flat(e.stack || e.message, 900));
        await snap('error').catch(() => {});
        process.exitCode = 1;
    } finally {
        await close();
    }
});
