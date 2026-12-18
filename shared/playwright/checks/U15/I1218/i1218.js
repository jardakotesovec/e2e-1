// U15 claim check I1218 (incidentals row 2026-12-11, pkp/pkp-lib#6626 read): Rule 3 "What text is searched" and
// footnote c, above all whether a contributor's given and family names still find the article once the contributor
// has a "Preferred Public Name". On `main` the Search page answers 500 (U15 A21, pkp-e2e#1260), so main's half is
// read from the search index (`submissions_fulltext`, written by UpdateSubmissionSearchJob) and the Search page is
// visited only to record its answer; on stable-3_5_0 (the control, ArticleSearchIndex) every word is typed into the
// Search page's own box as a visitor, and the keyword index (`submission_search_*`) is read beside it.
//
// One run, per app:
//   1. seeds a scratch context (tag u15i1218…; English and French submission languages; a section, OMP a series,
//      whose name is a made-up word) and one published item whose every searchable part carries its own made-up
//      word: the submitter contributor (given G1, family F1), a second contributor (G2, F2; on stable-3_5_0, whose
//      seed has no `contributors`, added on screen in step 2), title, subtitle, prefix (set on the version's row by
//      SQL, as the "Prefix" box stores it), abstract, a French title, a keyword, a subject (not on 3.5's OMP seed),
//      an HTML galley (OMP main: an HTML publication format; none on 3.5's OMP, whose seed 500s on it) whose only
//      distinctive word is "Dependent"; drains the queue and reads the index (state A: no Preferred Public Name);
//   2. as the context's manager on the workflow: "Unpublish" (OPS "Unpost"); Contributors: the first contributor's
//      "Edit" window left once with a Preferred Public Name typed and not saved ("Close"; dialogs and notices kept),
//      reopened, then Preferred Public Name "P1 P2" typed and "Save" (Country picked when empty: the submitter's
//      own entry has none and the window requires it); the second contributor given "P3", saved, then reopened,
//      the box emptied and saved; the list read on the same page and after a reload; author_settings read;
//      "Publish" (OPS "Post"); the queue drained; the index read again (state B);
//   3. signed out: the landing page, the header "Search" link, the bare Search page, then every word of the seed
//      typed into the page's own box and sent with its "Search" button (where the page has no box, as on main
//      under A21, the address the form sends, search/index?query=…, is opened and its status kept; on main each
//      word is also matched against the item's index rows the way DatabaseEngine::buildQuery() asks, `indexMatch`);
//      the English title word and the first family name with the site read in French.
// Outputs (in .reports/U15/cci1218d/): i1218-facts-<run>-<app>.json (seed, index A and B, contributor rows,
// author_settings, each query's listed items or status), i1218-screens-<run>-<app>.json (every screen()),
// i1218-*.png, log-<run>-<app>.txt (when redirected as below), the kit's run record. No other script, env part or
// input file is needed. Run each line twice, each run under its own PROBE_RUN, one app per command, in the
// background (a lock wait can be long):
//   PROBE_FEATURE=U15 PROBE_AGENT=cci1218d PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U15/I1218/i1218.js > .reports/U15/cci1218d/log-r1-ojs.txt 2>&1    (omp, ops; r2)
//   PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=U15 PROBE_AGENT=cci1218d PROBE_RUN=s1 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U15/I1218/i1218.js > .reports/U15/cci1218d/log-s1-ojs.txt 2>&1
//     (omp, ops; s2) — PROBE_FEATURE=U15 with the line drives the slot's stable-3_5_0 campaign fleet
//     (.reports/U15-3_5/fleet.json) and keeps the outputs beside main's.
// Never in CI.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, idle, drainJobs, sql, tag, note} =
    require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const wf = (page) => page.locator('[role="dialog"]:visible').first();
const controls = (page) => page.locator('[data-cy="workflow-controls-right"]');

/** A made-up letters-only word (endings outside the stemmer's suffixes, as K16b's). */
function makeWord(seen) {
    const pick = (s) => s[Math.floor(Math.random() * s.length)];
    for (;;) {
        let w = '';
        for (let i = 0; i < 4; i++) w += pick('bcfklmnprtvz') + pick('aeiou');
        w += pick('kmnptv');
        if (!seen.has(w)) { seen.add(w); return w; }
    }
}
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

function words() {
    const seen = new Set();
    const w = {};
    for (const k of ['G1', 'F1', 'G2', 'F2', 'P1', 'P2', 'P3', 'T', 'Pre', 'Sub', 'Abs', 'Fr', 'Key', 'Subj', 'Sec']) w[k] = makeWord(seen);
    for (const k of ['G1', 'F1', 'G2', 'F2', 'P1', 'P2', 'P3', 'Pre']) w[k] = cap(w[k]);
    return w;
}

/** [part, query]: one word per searchable part, plus combinations. */
function queries(w) {
    return [
        ['given name (preferred name set)', w.G1], ['family name (preferred name set)', w.F1],
        ['given + family (preferred name set)', `${w.G1} ${w.F1}`],
        ['preferred name word 1', w.P1], ['preferred name word 2', w.P2], ['preferred name, both words', `${w.P1} ${w.P2}`],
        ['given name (preferred name set then emptied)', w.G2], ['family name (preferred name set then emptied)', w.F2],
        ['the emptied preferred name', w.P3],
        ['title', w.T], ['prefix', w.Pre], ['subtitle', w.Sub], ['abstract', w.Abs], ['French title', w.Fr],
        ['galley text', 'Dependent'], ['keyword', w.Key], ['subject', w.Subj], ['section / series name', w.Sec],
    ];
}

async function readResults(page, sid) {
    const ids = await page.locator('.page_search a[href*="/article/view/"], .page_search a[href*="/catalog/book/"], .page_search a[href*="/preprint/view/"]')
        .evaluateAll((as) => [...new Set(as.map((a) => (a.getAttribute('href').match(/\/(?:article\/view|catalog\/book|preprint\/view)\/(\d+)/) || [])[1]).filter(Boolean))]);
    const notice = await page.locator('.page_search .cmp_notification, .page_search .search_results[role="status"], .page_search .monograph_count')
        .evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []);
    return {listed: ids.map((id) => (String(id) === String(sid) ? 'X' : `other:${id}`)), notice};
}

const searchForm = (page) => page.locator('.page_search form').filter({has: page.locator('input[name="query"]')}).last();

forEachApp(async (app) => {
    const run = process.env.PROBE_RUN || 'r0';
    const main = !app.line || app.line === 'main';
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const facts = {run, line: app.line || 'main', app: app.name};
    const screens = {};
    const save = () => { record(`i1218-facts-${run}`, facts); record(`i1218-screens-${run}`, screens); };
    const fact = (k, v) => { facts[k] = v; console.log(`[i1218 ${run} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 1500)}`); };
    const snap = async (page, key, png = false) => {
        const s = await screen(page);
        screens[key] = s;
        if (png) await shot(page, `i1218-${run}-${key}`).catch(() => {});
        return s;
    };

    // ------------------------------------------------------------- 1. seed
    const t = tag('u15i1218');
    const w = words();
    await app.api.createContext({
        tag: t,
        context: {name: `U15 I1218 ${t}`, acronym: 'I1218', supportedLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
        ...(isOMP ? {series: [{path: 'ser', title: `${w.Sec} series`}]} : {sections: [{abbrev: 'ART', title: `${w.Sec} papers`}]}),
        users: [
            {username: `${t}m`, roles: ['manager']},
            {username: `${t}a`, roles: ['author'], givenName: w.G1, familyName: w.F1},
        ],
        ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {}),
    });
    const sub = await app.api.createSubmission({
        tag: `${t}x`, context: t, submitter: `${t}a`,
        title: {en: `${w.T} survey`, fr_CA: `Enquête ${w.Fr}`},
        subtitle: {en: `${w.Sub} findings`},
        abstract: `An abstract about ${w.Abs} measurements.`,
        keywords: [w.Key],
        // stable-3_5_0's OMP seed builds no `subjects`
        ...(main || !isOMP ? {subjects: [w.Subj]} : {}),
        // 3.5's seed has no `contributors` (built for main's contributor window): there the second one is added on screen
        ...(main ? {contributors: [{givenName: w.G2, familyName: w.F2, email: `${t}c@mail.test`}]} : {}),
        published: true,
        // stable-3_5_0's publish refuses a submission outside Copyediting or Production
        ...(!main && !isOPS ? {decisions: ['skipExternalReview', 'sendToProduction']} : {}),
        ...(isOJS ? {issue: {volume: 1, number: 1, year: 2026}, galleys: [{label: 'HTML', locale: 'en', file: 'article.html'}]} : {}),
        ...(isOPS ? {galleys: [{label: 'HTML', locale: 'en', file: 'preprint.html'}]} : {}),
        // stable-3_5_0 OMP: the seed's publicationFormats answers 500 there (SmartyException "Unknown resource type
        // 'plugins-3-plugins-pubIds-urn-pubIds-urn'", 2026-12-18), so the 3.5 press carries no format
        ...(isOMP ? {series: 'ser', ...(main ? {publicationFormats: [{name: 'HTML', file: 'article.html'}]} : {})} : {}),
    });
    const sid = sub.submissionId;
    const pid = Number(sql(app, `select max(publication_id) from publications where submission_id=${sid}`));
    // the "Prefix" box stores a plain string under the locale on the version's row
    sql(app, `delete from publication_settings where publication_id=${pid} and setting_name='prefix'`);
    sql(app, `insert into publication_settings (publication_id, locale, setting_name, setting_value) values (${pid}, 'en', 'prefix', '${w.Pre}')`);
    const authorIds = sql(app, `select author_id from authors where publication_id=${pid} order by seq, author_id`).split('\n').filter(Boolean);
    fact('seed', {ctx: t, sid, pid, words: w, authorIds});

    const db = app.line === 'mysql' || app.line === 'mariadb' ? app.line : 'pgsql';
    const indexMatches = (q) => sql(app, `select count(*) from submissions_fulltext where submission_id=${sid} and ((to_tsvector('english', "title") || to_tsvector('english', "abstract") || to_tsvector('english', "body") || to_tsvector('english', "authors")) @@ plainto_tsquery('english', '${q.replace(/'/g, "''")}'))`).trim();
    const readIndex = () => (main
        ? sql(app, `select locale, title, abstract, authors, length(body) as body_length, substr(body, 1, 120) as body_start from submissions_fulltext where submission_id=${sid} order by publication_id, locale`).split('\n').filter(Boolean)
        : sql(app, `select so.type, string_agg(kl.keyword_text, ' ' order by ok.submission_search_object_keyword_id) from submission_search_objects so join submission_search_object_keywords ok on ok.object_id = so.object_id join submission_search_keyword_list kl on kl.keyword_id = ok.keyword_id where so.submission_id=${sid} group by so.type order by so.type`).split('\n').filter(Boolean));
    const authorSettings = () => sql(app, `select a.author_id, s.locale, s.setting_name, '[' || coalesce(s.setting_value, '<null>') || ']' from authors a join author_settings s on s.author_id = a.author_id where a.publication_id=${pid} and s.setting_name in ('givenName','familyName','preferredPublicName') order by a.author_id, s.setting_name, s.locale`).split('\n').filter(Boolean);

    let drain = await drainJobs(app).catch((e) => ({error: flat(e.message)}));
    fact('drain A', {passes: drain.passes, counts: drain.counts, error: drain.error});
    // the prefix row was written after the publish queued its index job: a drain picks it up only if the job ran after it
    fact('index A (no Preferred Public Name)', readIndex());
    fact('author_settings A', authorSettings());
    save();

    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message(), url: page.url()}); await d.accept().catch(() => {}); });
    const E = (rest = '') => app.url(`/index.php/${t}${rest}`);
    try {
        // ------------------------------------------------------------- 2. manager: unpublish, Preferred Public Name, publish
        await signIn(page, `${t}m`, {contextPath: t});
        // stable-3_5_0 OPS: "Title & Abstract" answers 500 on a server whose section stores no abstract word limit
        // (known on that line, lines/stable-3_5_0 U26) and its "Error" window covers the workflow: publish from Contributors
        const pubKey = !main && isOPS ? 'contributors' : 'titleAbstract';
        const openWf = async (key) => {
            const k = main ? `publication_${pid}_${key}` : `publication_${key}`;
            await page.goto(E(`/dashboard/editorial?workflowSubmissionId=${sid}&workflowMenuKey=${k}`));
            await idle(page);
            await wf(page).waitFor({timeout: T}).catch(() => {});
            await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
            await idle(page); await sleep(800);
        };
        await openWf(pubKey);
        await snap(page, 'mgr-workflow-published', true);
        const unLabel = isOPS ? 'Unpost' : 'Unpublish';
        const unBtn = main ? controls(page).getByRole('button', {name: unLabel, exact: true}) : page.getByRole('button', {name: unLabel, exact: true}).first();
        await unBtn.click({timeout: T});
        const uw = page.getByRole('dialog').filter({hasText: /Are you sure you don't want this to be/}).last();
        await uw.waitFor({timeout: T});
        const ur = page.waitForResponse((r) => /\/unpublish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await uw.getByRole('button', {name: unLabel, exact: true}).last().click();
        const urr = await ur;
        await sleep(1500); await idle(page);
        fact('unpublish', {status: urr ? urr.status() : null, dbStatus: sql(app, `select status from publications where publication_id=${pid}`)});

        await openWf('contributors');
        const panel = page.locator('.listPanel--contributor');
        await panel.first().waitFor({timeout: T}).catch(() => {});
        await snap(page, 'mgr-contributors', true);
        const rowsText = async () => panel.locator('li.listPanel__item').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
        fact('contributors on open', await rowsText());
        const row = (text) => panel.locator('li.listPanel__item').filter({hasText: text}).first();
        await loc(page, 'workflow Contributors: a row\'s Edit button', row(w.F1).getByRole('button', {name: 'Edit', exact: true}));
        const openEdit = async (text) => {
            await row(text).getByRole('button', {name: 'Edit', exact: true}).click({timeout: T});
            const d = page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();
            await d.waitFor({timeout: T});
            await idle(page); await sleep(500);
            return d;
        };
        const saveEdit = async (d) => {
            // a submitter's own entry carries no country (the user had none), and "Country" is required: pick Canada
            const country = d.locator('select[name="country"]');
            const countryBefore = await country.inputValue().catch(() => null);
            if (countryBefore === '') await country.selectOption('CA');
            const saved = page.waitForResponse((r) => r.url().includes('/contributors') && r.request().method() === 'POST', {timeout: T}).catch(() => null);
            await d.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await saved;
            await d.waitFor({state: 'detached', timeout: T}).catch(() => {});
            await idle(page); await sleep(500);
            const open = await d.isVisible().catch(() => false);
            const out = {status: r ? r.status() : null, countryBefore, windowStillOpen: open};
            if (open) {
                out.errors = flat(await d.locator('.pkpFormField__error, .pkpFormErrors, [role="alert"]').allInnerTexts().catch(() => []), 400);
                await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await sleep(800);
            }
            return out;
        };

        if (!main) {
            // stable-3_5_0: "Add Contributor", the second contributor typed as the seed builds it on main
            await panel.getByRole('button', {name: 'Add Contributor', exact: true}).click({timeout: T});
            const a = page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();
            await a.waitFor({timeout: T});
            await idle(page); await sleep(500);
            await a.locator('input[name="givenName-en"]').fill(w.G2);
            await a.locator('input[name="familyName-en"]').fill(w.F2);
            await a.locator('input[name="email"]').fill(`${t}c@mail.test`);
            const role = a.getByRole('radio', {name: 'Author', exact: true});
            if (await role.count()) await role.first().check().catch(() => {});
            fact('3.5: second contributor added on screen', await saveEdit(a));
            fact('contributors after the add', await rowsText());
        }

        // the first contributor's window: left once with a value typed and not saved
        let d = await openEdit(new RegExp(`${w.F1}|${w.P1}`));
        const s1 = await snap(page, 'mgr-edit-first-contributor', true);
        fact('edit window fields', await d.locator('label').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean)));
        await loc(page, 'contributor Edit window: Preferred Public Name box', d.locator('input[name="preferredPublicName-en"]'));
        fact('edit window title', flat(s1.text.dialog, 200));
        await d.locator('input[name="preferredPublicName-en"]').fill('Typed Notsaved');
        await d.locator('input[name="preferredPublicName-en"]').blur();
        const dBefore = dialogs.length;
        const dlgNames = () => page.locator('[role="dialog"]:visible').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || (e.querySelector('h1,h2') || {}).innerText || '?'));
        const before = await dlgNames();
        await d.getByRole('button', {name: 'Close', exact: true}).first().click({timeout: T});
        await sleep(1200);
        const leave = await snap(page, 'mgr-edit-left-unsaved');
        fact('edit window left unsaved', {browserDialogs: dialogs.slice(dBefore), notices: leave.notices, dialogsBefore: before, dialogsAfter: await dlgNames(),
            stillOpen: await page.locator('input[name="preferredPublicName-en"]:visible').count()});
        if (await page.locator('input[name="preferredPublicName-en"]:visible').count()) {
            await page.keyboard.press('Escape'); await sleep(800);
        }
        d = await openEdit(new RegExp(`${w.F1}|${w.P1}`));
        fact('reopened after unsaved close: Preferred Public Name box', await d.locator('input[name="preferredPublicName-en"]').inputValue());
        await d.locator('input[name="preferredPublicName-en"]').fill(`${w.P1} ${w.P2}`);
        fact('first contributor saved', await saveEdit(d));
        fact('contributors after first save (same page)', await rowsText());

        // the second contributor: a Preferred Public Name saved, then emptied and saved
        d = await openEdit(new RegExp(`${w.F2}|${w.P3}`));
        await d.locator('input[name="preferredPublicName-en"]').fill(w.P3);
        fact('second contributor saved with a name', await saveEdit(d));
        fact('author_settings after the second contributor\'s name', authorSettings());
        d = await openEdit(new RegExp(`${w.F2}|${w.P3}`));
        await d.locator('input[name="preferredPublicName-en"]').fill('');
        fact('second contributor saved emptied', await saveEdit(d));
        fact('contributors after both saves (same page)', await rowsText());
        await openWf('contributors');
        await panel.first().waitFor({timeout: T}).catch(() => {});
        await snap(page, 'mgr-contributors-reloaded', true);
        fact('contributors after reload', await rowsText());
        d = await openEdit(new RegExp(`${w.F1}|${w.P1}`));
        fact('first contributor window after reload: Preferred Public Name', await d.locator('input[name="preferredPublicName-en"]').inputValue());
        await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
        await sleep(800);
        fact('author_settings B', authorSettings());
        save();

        // Publish / Post
        await openWf(pubKey);
        const pub = {};
        if (main) {
            if (isOPS) {
                const stageAction = page.getByRole('button', {name: 'Post the preprint', exact: true});
                const postControl = controls(page).getByRole('button', {name: 'Post', exact: true});
                await stageAction.or(postControl).first().waitFor({state: 'visible', timeout: T});
                if (!(await postControl.isVisible().catch(() => false)) && await stageAction.isVisible()) await stageAction.click();
                await postControl.click({timeout: T});
            } else {
                await controls(page).getByRole('button', {name: /^(Publish|Schedule For Publication)$/}).click({timeout: T});
            }
            const rpd = page.getByRole('dialog', {name: 'Review Publishing Details'});
            const confirmWin = page.getByRole('dialog').filter({hasText: /Are you sure you want to/}).last();
            if (isOJS) {
                await rpd.or(confirmWin).first().waitFor({state: 'visible', timeout: T});
                pub.panelShown = await rpd.isVisible().catch(() => false);
                if (pub.panelShown) {
                    await idle(page); await sleep(800);
                    for (const [sel, v] of [['select[name="versionStage"]', 'VoR'], ['select[name="versionIsMinor"]', 'false']]) {
                        const x = rpd.locator(sel);
                        if (await x.isVisible().catch(() => false) && !(await x.inputValue().catch(() => ''))) await x.selectOption(v).catch(() => {});
                    }
                    await rpd.getByRole('button', {name: 'Confirm', exact: true}).click();
                }
            }
            const win = page.getByRole('dialog').filter({hasText: /Are you sure you want to/}).last();
            await win.waitFor({timeout: T});
            await idle(page); await sleep(600);
            for (const [sel, v] of [['select[name="versionStage"]', 'VoR'], ['select[name="versionIsMinor"]', 'false']]) {
                const x = win.locator(sel);
                if (await x.isVisible().catch(() => false) && !(await x.inputValue().catch(() => ''))) await x.selectOption(v).catch(() => {});
            }
            const pw = page.waitForResponse((r) => /\/publications\/\d+\/publish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
            await win.getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/}).last().click();
            const pwr = await pw;
            pub.status = pwr ? pwr.status() : null;
            await controls(page).getByRole('button', {name: /^(Unpublish|Unpost|Unschedule)$/}).first().waitFor({timeout: T}).catch(() => {});
        } else {
            await page.getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/}).first().click({timeout: T});
            const win = page.getByRole('dialog').last();
            await win.waitFor({timeout: T});
            await idle(page); await sleep(1500);
            await snap(page, 'mgr-publish-window');
            const pw = page.waitForResponse((r) => /\/publications\/\d+\/publish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
            await win.getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/}).last().click();
            const pwr = await pw;
            pub.status = pwr ? pwr.status() : null;
        }
        await sleep(1500); await idle(page);
        await snap(page, 'mgr-workflow-republished', true);
        pub.dbStatus = sql(app, `select status from publications where publication_id=${pid}`);
        fact('publish', pub);
        await signOut(page);

        drain = await drainJobs(app).catch((e) => ({error: flat(e.message)}));
        fact('drain B', {passes: drain.passes, counts: drain.counts, error: drain.error});
        fact('index B (first contributor with a Preferred Public Name)', readIndex());
        save();

        // ------------------------------------------------------------- 3. visitor
        const landingPath = {ojs: `/en/article/view/${sid}`, omp: `/en/catalog/book/${sid}`, ops: `/en/preprint/view/${sid}`}[app.name];
        await page.goto(E(landingPath));
        await idle(page).catch(() => {});
        const land = await snap(page, 'visitor-landing', true);
        fact('landing: contributor names shown', {
            first: {preferred: (land.text.main || '').includes(`${w.P1} ${w.P2}`), given: (land.text.main || '').includes(w.G1), family: (land.text.main || '').includes(w.F1)},
            second: {given: (land.text.main || '').includes(w.G2), family: (land.text.main || '').includes(w.F2), emptied: (land.text.main || '').includes(w.P3)},
            authorsBlock: flat(await page.locator('.item.authors, .authors, .entry_details .item.authors').first().innerText({timeout: 3000}).catch(() => null), 300),
        });

        await page.goto(E('/en'));
        await idle(page).catch(() => {});
        await snap(page, 'visitor-home');
        const link = page.locator('header').getByRole('link', {name: 'Search', exact: true});
        await loc(page, 'context home: header Search link', link);
        let resp = null;
        if (await link.first().isVisible().catch(() => false)) {
            const r = page.waitForResponse((x) => x.request().isNavigationRequest(), {timeout: T}).catch(() => null);
            await link.first().click();
            resp = await r;
            await idle(page).catch(() => {});
            facts.reachedBy = 'header link';
        } else {
            resp = await page.goto(E('/en/search'));
            await idle(page).catch(() => {});
            facts.reachedBy = 'address';
        }
        await snap(page, 'visitor-search-bare', true);
        const hasBox = (await searchForm(page).locator('input[name="query"]').count()) > 0;
        fact('Search page', {reachedBy: facts.reachedBy, status: resp ? resp.status() : null, url: page.url().replace(/^https?:\/\/[^/]+/, ''), hasBox,
            formAction: hasBox ? await searchForm(page).getAttribute('action') : null});
        if (hasBox) {
            await loc(page, 'Search page: the query box', searchForm(page).locator('input[name="query"]'));
            await loc(page, 'Search page: the Search button', searchForm(page).locator('button[type="submit"]').first());
        }

        const doSearch = async (q, base = '/en') => {
            if ((await searchForm(page).locator('input[name="query"]').count()) > 0) {
                const form = searchForm(page);
                await form.locator('input[name="query"]').fill(q);
                const r = page.waitForResponse((x) => x.request().isNavigationRequest(), {timeout: T}).catch(() => null);
                await form.locator('button[type="submit"]').first().click();
                const rr = await r;
                await page.waitForLoadState('load').catch(() => {});
                await idle(page).catch(() => {});
                return {via: 'box', status: rr ? rr.status() : null};
            }
            // no box (the page failed): the address the journal's form sends
            const r = await page.goto(E(`${base}/search/index?query=${encodeURIComponent(q)}`));
            await idle(page).catch(() => {});
            return {via: 'address', status: r ? r.status() : null};
        };
        facts.queries = [];
        for (const [part, q] of queries(w)) {
            const how = await doSearch(q);
            const s = await snap(page, `visitor ${part}`);
            const r = await readResults(page, sid);
            // main: the match DatabaseEngine::buildQuery() asks of the index (whereFullText on the four columns, which
            // Laravel's PostgreSQL grammar writes as below), run on this item's rows, since the page itself answers 500
            const indexMatch = main && db === 'pgsql' ? indexMatches(q) : undefined;
            facts.queries.push({part, q, ...how, ...r, indexMatch, notices: s.notices});
            console.log(`[i1218 ${run} ${app.name}] ${part.padEnd(46)} ${JSON.stringify(q).padEnd(26)} -> ${how.via} ${how.status} ${r.listed.join(',') || '(none)'}${indexMatch === undefined ? '' : ` index-match ${indexMatch}`} | ${flat(r.notice.join(' / '), 70)}`);
        }
        save();

        // the site read in French: the English title word; then back to English (the session keeps the language)
        await page.goto(E('/fr_CA/search'));
        await idle(page).catch(() => {});
        const how = await doSearch(w.T, '/fr_CA');
        const sFr = await snap(page, 'visitor fr_CA title word', true);
        facts.queries.push({part: 'English title, site read in French', q: w.T, ...how, ...(await readResults(page, sid)), url: page.url().replace(/^https?:\/\/[^/]+/, ''), heading: flat(sFr.text.main, 120)});
        const howSub = await doSearch(w.F1, '/fr_CA');
        await snap(page, 'visitor fr_CA family name');
        facts.queries.push({part: 'family name (preferred name set), site read in French', q: w.F1, ...howSub, ...(await readResults(page, sid))});
        await page.goto(E('/en/search'));
        await idle(page).catch(() => {});
        facts.dialogs = dialogs;
        save();
    } finally {
        save();
        await close();
    }
    if (run === 'r1' && app.name === 'ojs') {
        note(`I1218: the workflow's contributor "Edit" window is found by its input[name="preferredPublicName-en"] (dialog filter), its "Close" button closes it; Search page queries read as in K16b (landing-link ids inside .page_search).`);
    }
});
