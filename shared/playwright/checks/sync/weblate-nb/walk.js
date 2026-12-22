// Issue report docs/issues/2026-10-13-pkp-lib-weblate-nb.md (U57 A14, pkp-e2e#1143): the list of
// languages the apps download on `composer install` names Norwegian Bokmål `nb` since 2026-09-30,
// the apps ship it as `nb_NO`: it is no longer offered, and a site that uses it loses it. OJS, OMP
// and OPS on PKP's default test dataset (a dataset fleet), context `publicknowledge`. Every step is
// a screen, but the two on the server (the list, the cache folder). Helpers: ./lib.js.
// (norwegian.js beside it is the sync's first reproduction, left as it was.)
//
//   steps (default)
//     1      admin: "Install Locale" on today's list
//     2-3    the list as built before 2026-09-30, "Delete Data Caches"; admin installs Norwegian Bokmål
//     4      rvaca: Website › Setup › Languages: "UI"; "Add/Remove Languages" and "Submissions"
//     5-6    an author starts a submission in Norwegian; signed out, /publicknowledge/nb_NO
//     7-8    the update (the list downloaded again); at once: rvaca's and admin's pages
//     9-12   the cache emptied: /nb_NO, the author's submission, "Make a Submission", rvaca's pages
//     13     admin's "Languages"; "Enable" unticked on French
//   editor     (on a reset fleet): 2-4 again; dbarnes makes a submission in production Norwegian (its
//              "Change" beside "Current Submission Language:"); the update, the cache emptied; its
//              publication pages opened again
//   restore    (on a reset fleet): 2-5 and 14 again; the update; the way round (`nb` typed as `nb_NO` in
//              the file, "Delete Data Caches"): pages, wizard, publication pages. Then what the update
//              costs for good: "Add/Remove Languages" saved for German; Norwegian as the journal's
//              primary language and French disabled on the site; the way round after each
//   neighbour  (on a reset fleet, read-only but for the list): the update, then every language
//              "Install Locale" and "Add/Remove Languages" offer, and the journal in French
//   newer      (after `steps`, the fix in): the list changes under a warm cache; rvaca's dashboard
//   adopted    (on a reset fleet): today's list, `nb` added as submission language and a submission
//              started in it; the list with `nb_NO` again; the submission; `php tools/upgrade.php
//              upgrade`; the submission again
//
// It writes lib/pkp/lib/weblateLanguages/languages.json in the checkout (gitignored) and puts it
// back, so it runs under the exclusive lock. Reset the fleet first.
// Run (main): bin/app-lock.sh exclusive <app> -- env PROBE_FEATURE=<f> PROBE_AGENT=<id> node bin/probe.js <app> shared/playwright/checks/sync/weblate-nb/walk.js [mode]
// Run (3.5):  the same with PKP_E2E_LINE=stable-3_5_0 in front, PROBE_RUN=r35 and the line's fleet
// Facts: .reports/<f>/<id>/a14-<mode>[-<run>]-<app>.json
const fs = require('fs');
const {spawnSync} = require('child_process');
const {forEachApp, launch, signIn, idle, sql, serverLog, screen, shot, record} = require('../../../probe');
const L = require('./lib');

const mode = ['editor', 'restore', 'neighbour', 'newer', 'adopted'].find((m) => process.argv.includes(m)) || 'steps';
const AUTHOR = {ojs: 'ccorino', omp: 'aclark', ops: 'ccorino'};
const TITLE = 'u57b En norsk tekst';
/** An unpublished submission in production, by app (docs/process/dataset.md). */
const IN_PRODUCTION = {ojs: 5, omp: 4, ops: 1};

forEachApp(async (app) => {
    if (!app.dataset) throw new Error('walk.js changes the dataset: run it on a dataset fleet');
    const {SiteLanguagesList, JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
    const file = L.listFile(app);
    const original = fs.readFileSync(file);
    const stat = fs.statSync(file);
    const log = serverLog(app);
    const facts = {app: app.name, line: app.line || 'main', run: process.env.PROBE_RUN || null, mode};
    const fact = (k, v) => {
        facts[k] = v;
        console.log(`[fact] ${app.name} ${k}: ${JSON.stringify(v).slice(0, 1800)}`);
    };
    const step = async (k, fn) => {
        const from = log.mark();
        let v;
        try {
            v = await fn();
        } catch (e) {
            v = {error: L.flat(e.stack || e.message, 500)};
        }
        const errors = [...new Set(log.since(from).filter((l) => !/pkp\.sfu\.ca|DOMDocument|plugin-gallery/.test(l)).map((l) => L.flat(l.replace(/^\[[^\]]*\] /, ''), 420)))].slice(0, 8);
        fact(k, errors.length ? {result: v, serverLog: errors} : v);
        return v;
    };
    const base = `/index.php/${app.contextPath}`;
    const open = async (page, name, address) => {
        const r = await page.goto(app.url(address));
        await idle(page);
        await L.sleep(800);
        const s = await screen(page);
        record(`a14-${name}`, s);
        await shot(page, `a14-${name}`);
        return {
            status: r && r.status(),
            url: page.url().replace(app.baseURL, ''),
            lang: await page.locator('html').getAttribute('lang').catch(() => null),
            title: await page.title(),
            body: L.flat(await page.locator('body').innerText().catch(() => null), 260),
        };
    };
    const user = (page, name) => signIn(page, name, name === 'admin' ? {} : {contextPath: app.contextPath});
    const settings = () => ({
        site: sql(app, 'select installed_locales, supported_locales from site'),
        context: sql(app, `select setting_name, setting_value from ${app.contextTables.settings} where ${app.contextTables.id}=1 and setting_name in ('supportedLocales','supportedFormLocales','supportedSubmissionLocales','supportedAddedSubmissionLocales') order by 1`),
    });

    const {page, close} = await launch(app);
    const visitor = await launch(app);
    const site = new SiteLanguagesList(page);
    const tab = new JournalLanguagesTab(page, app.contextPath, {locale: 'en'});
    const offered = async () => {
        await site.goto();
        const win = await site.openInstall();
        const labels = await L.boxLabels(win);
        await shot(page, `a14-install-locale-${mode}`);
        await win.cancel();
        return labels;
    };
    const addSubmissionLanguage = async (code) => {
        await tab.goto();
        const win = await tab.openAddRemove();
        const label = L.norwegianLabels(await L.boxLabels(win));
        await win.box(code).check();
        await win.save();
        const r = await tab.pressSubmission(code, 'submissionLocale');
        return {label, status: r.response.status(), alerts: r.alerts, row: await tab.submission.cellTexts(code)};
    };
    try {
        if (mode === 'steps') {
            fact('list at the start', L.norwegianIn(app));
            await user(page, 'admin');
            await step('1 update', () => L.composerUpdate(app));
            await step('1 Delete Data Caches', () => L.deleteDataCaches(page, app));
            await step('1 Install Locale offers', async () => {
                const labels = await offered();
                return {count: labels.length, norwegian: L.norwegianLabels(labels)};
            });

            await step('2 the older list', () => L.putList(app, L.NB));
            await step('2 Delete Data Caches', () => L.deleteDataCaches(page, app));
            await step('3 Norwegian installed', async () => {
                const r = await site.install([L.NB]);
                await site.reload();
                await shot(page, 'a14-site-languages-before');
                return {status: r.status(), codes: await site.codes(), row: await site.localeAndCode(L.NB)};
            });
            await user(page, 'rvaca');
            await step('4 UI', async () => {
                await tab.goto();
                const r = await tab.pressWebsite(L.NB, 'uiLocale');
                return {status: r.response.status(), alerts: r.alerts, row: await tab.website.cellTexts(L.NB)};
            });
            await step('4 Submissions', () => addSubmissionLanguage(L.NB));
            await user(page, AUTHOR[app.name]);
            await step('5 languages offered', () => L.submissionLanguages(page, app));
            const id = await step('5 submission begun', () => L.beginSubmission(page, app, {title: TITLE, language: L.NB}));
            fact('5 stored', sql(app, `select submission_id, locale from submissions where submission_id=${Number(id)}`));
            await step('6 /nb_NO', () => open(visitor.page, 'nb-before', `${base}/${L.NB}`));
            await step('6 /nb_NO/about', () => open(visitor.page, 'nb-about-before', `${base}/${L.NB}/about`));

            await step('7 update', () => L.composerUpdate(app));
            await user(page, 'rvaca').catch(() => {});
            for (const [name, p] of [['dashboard', '/en/dashboard/editorial'], ['website', '/en/management/settings/website'], ['profile', '/en/user/profile']]) {
                await step(`8 rvaca ${name}`, () => open(page, `at-once-${name}`, base + p));
            }
            await user(page, 'admin').catch(() => {});
            await step('8 admin administration', () => open(page, 'at-once-admin', '/index.php/index/en/admin'));
            await step('8 /en', () => open(visitor.page, 'at-once-en', `${base}/en`));

            L.emptyCacheFolder(app);
            await step('10 /nb_NO', () => open(visitor.page, 'nb-after', `${base}/${L.NB}`));
            await step('10 /nb_NO/about', () => open(visitor.page, 'nb-about-after', `${base}/${L.NB}/about`));
            await step('10 /en', () => open(visitor.page, 'en-after', `${base}/en`));
            await user(page, AUTHOR[app.name]);
            await step('11 the submission, from My Submissions', async () => {
                await page.goto(app.url(`${base}/en/dashboard/mySubmissions`));
                await idle(page);
                await L.sleep(1_500);
                await shot(page, 'a14-my-submissions');
                const row = page.locator('tr', {hasText: TITLE}).first();
                const rowText = L.flat(await row.innerText({timeout: 10_000}).catch(() => null));
                const button = row.getByRole('button', {name: 'Complete submission'}).or(row.getByRole('link', {name: 'Complete submission'})).first();
                const pressed = (await button.count()) > 0;
                let status = null;
                if (pressed) {
                    const answer = page.waitForResponse((r) => /\/submission\?id=\d+|\/submission\/\d+/.test(r.url()) && r.request().resourceType() === 'document', {timeout: 20_000}).catch(() => null);
                    await button.click();
                    const r = await answer;
                    status = r && r.status();
                    await L.sleep(1_500);
                }
                await shot(page, 'a14-complete-submission');
                return {rowText, pressed, status, url: page.url().replace(app.baseURL, ''), body: L.flat(await page.locator('body').innerText().catch(() => null), 260)};
            });
            await step('11 the submission, by address', () => open(page, 'wizard-after', `${base}/en/submission?id=${id}`));
            await step('12 languages offered', () => L.submissionLanguages(page, app));
            await user(page, 'rvaca');
            for (const [name, p] of [['dashboard', '/en/dashboard/editorial'], ['workflow', `/en/dashboard/editorial?currentViewId=active&workflowSubmissionId=${id}`]]) {
                await step(`12 rvaca ${name}`, () => open(page, `later-${name}`, base + p));
            }
            await step('12 rvaca Languages', async () => {
                await tab.goto();
                await shot(page, 'a14-context-languages-after');
                const out = {website: {}, submission: {}};
                for (const c of await tab.website.codes()) out.website[c] = await tab.website.cellTexts(c);
                for (const c of await tab.submission.codes()) out.submission[c] = await tab.submission.cellTexts(c);
                return out;
            });
            await user(page, 'admin');
            await step('13 admin Languages', async () => {
                await site.goto();
                await shot(page, 'a14-site-languages-after');
                return site.codes();
            });
            fact('13 stored before', settings());
            await step('13 French disabled', async () => {
                await site.enableBox('fr_CA').click();
                const r = await site.answer('Disable', 'OK');
                return r.status();
            });
            fact('13 stored after', settings());
        } else if (mode === 'editor') {
            const id = IN_PRODUCTION[app.name];
            await step('the older list', () => L.putList(app, L.NB));
            L.emptyCacheFolder(app);
            await user(page, 'admin');
            await step('Norwegian installed', async () => (await site.install([L.NB])).status());
            await user(page, 'rvaca');
            await step('UI', async () => {
                await tab.goto();
                return (await tab.pressWebsite(L.NB, 'uiLocale')).response.status();
            });
            await step('Submissions', () => addSubmissionLanguage(L.NB));
            await user(page, 'dbarnes');
            const view = async (when) => {
                for (const name of ['Title & Abstract', 'Metadata', 'Permissions & Disclosure', 'Issue', 'Contributors']) {
                    await step(`${when}: ${name}`, async () => {
                        const r = await L.openPublicationPage(page, app, id, name);
                        await shot(page, `a14-${when}-${name.replace(/\W+/g, '')}`);
                        return r;
                    });
                }
            };
            await step('language changed', () => L.changeSubmissionLanguage(page, app, id, {title: TITLE, abstract: 'Et sammendrag.'}));
            fact('stored', sql(app, `select submission_id, locale from submissions where submission_id=${id}`));
            await view('before');
            await step('update', () => L.composerUpdate(app));
            L.emptyCacheFolder(app);
            await view('after');
        } else if (mode === 'restore') {
            const production = IN_PRODUCTION[app.name];
            const languages = () => ({primary: sql(app, `select primary_locale from ${app.contextTables.table} where ${app.contextTables.id}=1`), ...settings()});
            await step('the older list', () => L.renameInList(app));
            L.emptyCacheFolder(app);
            await user(page, 'admin');
            await step('Norwegian installed', async () => (await site.install([L.NB])).status());
            await user(page, 'rvaca');
            await step('UI', async () => {
                await tab.goto();
                return (await tab.pressWebsite(L.NB, 'uiLocale')).response.status();
            });
            await step('Submissions', () => addSubmissionLanguage(L.NB));
            await user(page, 'dbarnes');
            await step('language changed', () => L.changeSubmissionLanguage(page, app, production, {title: TITLE, abstract: 'Et sammendrag.'}));
            await user(page, AUTHOR[app.name]);
            const id = await step('submission begun', () => L.beginSubmission(page, app, {title: TITLE, language: L.NB}));

            const update = async () => {
                const r = await L.composerUpdate(app);
                L.emptyCacheFolder(app);
                return r.norwegian;
            };
            const look = async (when, {editor = true} = {}) => {
                await step(`${when}: /nb_NO`, () => open(visitor.page, `restore-${when}-nb`, `${base}/${L.NB}`));
                await step(`${when}: /`, () => open(visitor.page, `restore-${when}-home`, base));
                await user(page, AUTHOR[app.name]);
                await step(`${when}: unfinished submission`, () => open(page, `restore-${when}-wizard`, `${base}/en/submission?id=${id}`));
                await step(`${when}: languages offered`, () => L.submissionLanguages(page, app));
                if (!editor) return;
                await user(page, 'dbarnes');
                for (const name of ['Title & Abstract', 'Metadata']) await step(`${when}: ${name}`, () => L.openPublicationPage(page, app, production, name));
            };
            const wayRound = async () => {
                const norwegian = await L.renameInList(app);
                await user(page, 'admin');
                await L.deleteDataCaches(page, app);
                return norwegian;
            };
            fact('stored at first', languages());
            await step('A update', update);
            await look('A updated');
            await step('A way round', wayRound);
            await look('A way round');

            await step('B update', update);
            await user(page, 'rvaca');
            await step('B German added', async () => {
                await tab.goto();
                const win = await tab.openAddRemove();
                await win.box('de').check();
                await win.save();
                return tab.submission.codes();
            });
            fact('B stored', languages());
            await step('B way round', wayRound);
            await look('B way round');

            await user(page, 'rvaca');
            await step('C Norwegian added again', () => addSubmissionLanguage(L.NB));
            await step('C Norwegian primary', async () => {
                await tab.goto();
                const r = await tab.pressWebsite(L.NB, 'contextPrimary');
                return {status: r.response.status(), alerts: r.alerts};
            });
            fact('C stored before', languages());
            await step('C update', update);
            await look('C updated', {editor: false});
            await user(page, 'admin');
            await step('C French disabled', async () => {
                await site.goto();
                await site.enableBox('fr_CA').click();
                return (await site.answer('Disable', 'OK')).status();
            });
            fact('C stored after', languages());
            await step('C way round', wayRound);
            await look('C way round');
            await user(page, 'admin');
            await step('C site list', async () => {
                await site.goto();
                await shot(page, 'a14-restore-C-site-list');
                const ticked = {};
                for (const c of await site.codes()) ticked[c] = await site.enableBox(c).isChecked();
                return ticked;
            });
        } else if (mode === 'neighbour') {
            await step('update', () => L.composerUpdate(app));
            await user(page, 'admin');
            await step('Delete Data Caches', () => L.deleteDataCaches(page, app));
            await step('Install Locale', offered);
            await step('site list', async () => site.codes());
            await user(page, 'rvaca');
            await step('Add/Remove Languages', async () => {
                await tab.goto();
                const win = await tab.openAddRemove();
                return L.boxLabels(win);
            });
            await step('/fr_CA', () => open(visitor.page, 'nb-fr', `${base}/fr_CA`));
        } else if (mode === 'newer') {
            await step('the list names nb_NO', () => L.putList(app, L.NB));
            await step('before: /nb_NO', () => open(visitor.page, 'newer-before', `${base}/${L.NB}`));
            await step('the list names nb', () => L.putList(app, 'nb'));
            await user(page, 'rvaca').catch(() => {});
            await step('rvaca dashboard, no cache emptied', () => open(page, 'newer-dashboard', `${base}/en/dashboard/editorial`));
        } else {
            await step('list: nb', () => L.putList(app, 'nb'));
            L.emptyCacheFolder(app);
            await user(page, 'rvaca');
            await step('nb added', () => addSubmissionLanguage('nb'));
            await user(page, AUTHOR[app.name]);
            const id = await step('begun in nb', () => L.beginSubmission(page, app, {title: `${TITLE} nb`, language: 'nb'}));
            await step('list: nb_NO', () => L.putList(app, L.NB));
            L.emptyCacheFolder(app);
            await step('the submission', () => open(page, 'adopted-before', `${base}/en/submission?id=${id}`));
            await step('upgrade', () => {
                const r = spawnSync('php', ['tools/upgrade.php', 'upgrade'], {cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: app.configFile}, encoding: 'utf8', maxBuffer: 1 << 26});
                return {exit: r.status, tail: L.flat(`${r.stdout}${r.stderr}`.slice(-400))};
            });
            fact('stored', {submission: sql(app, `select locale from submissions where submission_id=${Number(id)}`), ...settings()});
            await step('the submission, after the upgrade', () => open(page, 'adopted-after', `${base}/en/submission?id=${id}`));
            await step('languages offered', () => L.submissionLanguages(page, app));
        }
    } finally {
        fs.writeFileSync(file, original);
        fs.utimesSync(file, stat.atime, stat.mtime);
        record(`a14-${mode}`, facts);
        await close();
        await visitor.close();
    }
});
