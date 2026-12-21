// U20 claim check I1221 (incidentals row 2026-12-18, from the U15 claim check I1218 block I1218-4): which name the
// search-engine tags of a published item's landing page carry for a contributor with and without a "Preferred Public
// Name", against the name the page itself shows. Spec: docs/specs/U20-search-engine-metadata-and-analytics.md, the
// Fields rows "citation_author", "citation_author_institution" (line 152) and "DC.Creator.PersonalName" (line 179),
// register entry A6 (an author whose account holds an English name only, submitting in French) and footnotes q14, f-a6.
//
// One run, per app (one process per app):
//   1. seeds a scratch context (tag u20i1221…; English and French as interface, form and submission languages;
//      OJS a published issue) with a manager, an author A (given G1, family F1, Profile affiliation "Harbour
//      University") and an author B (G3, F3, names stored in English only), and two published items:
//        X  in English, submitted by A (A's contributor entry, copied from the account), a second contributor
//           (G2, F2, added as the wizard's "Add Contributor" does);
//        Y  in French, submitted by B (B's contributor entry copied from the account: the A6 state), a second
//           contributor (G4, F4, French names);
//   2. signed out (state A, nobody has a Preferred Public Name): X's and Y's landing pages, each in English and in
//      French (/en/…, /fr_CA/…): the page source's every <meta>, <link> and JSON-LD block, the ones carrying a name
//      word picked out, and what the page shows as each name (the authors block, the "How to Cite" text, the main
//      text's words);
//   3. as the manager on X's workflow: Contributors read; Y's Contributors read (the A6 entry as the workflow
//      shows it); X "Unpublish" (OPS "Unpost"); the first contributor's "Edit" window: Preferred Public Name
//      "P1 P2" typed and "Save" (Country picked when empty: the submitter's own entry has none and the window
//      requires it); the second contributor's "Edit" window: two affiliations typed ("Tide Institute", "Shore
//      College"), "Save"; the list read on the same page and after a reload; author_settings read; "Publish"
//      (OPS "Post");
//   4. signed out (state B): X's landing page in English and French, read as in 2.
// Outputs (in .reports/U20/ccI1221/): i1221-facts-<run>-<app>.json (seed, every landing read, the workflow reads,
// author_settings), i1221-screens-<run>-<app>.json (every screen()), i1221-*-<run>-<app>.png, the kit's run record.
// No other script, env part or input file is needed; each run seeds afresh. Run twice per app, each run under its
// own PROBE_RUN, in the background (a lock wait can pass 600 s):
//   PROBE_FEATURE=U20 PROBE_AGENT=ccI1221 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U20/I1221/i1221.js > .reports/U20/ccI1221/log-r1-ojs.txt 2>&1    (omp, ops; r2)
// Never in CI.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, idle, sql, tag, note} =
    require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const wf = (page) => page.locator('[role="dialog"]:visible').first();
const controls = (page) => page.locator('[data-cy="workflow-controls-right"]');

/** A made-up letters-only word, capitalised, so every occurrence in a page source is this run's. */
function makeWord(seen) {
    const pick = (s) => s[Math.floor(Math.random() * s.length)];
    for (;;) {
        let w = '';
        for (let i = 0; i < 4; i++) w += pick('bcfklmnprtvz') + pick('aeiou');
        w += pick('kmnptv');
        if (!seen.has(w)) { seen.add(w); return w.charAt(0).toUpperCase() + w.slice(1); }
    }
}
function words() {
    const seen = new Set();
    const w = {};
    for (const k of ['G1', 'F1', 'G2', 'F2', 'G3', 'F3', 'G4', 'F4', 'P1', 'P2']) w[k] = makeWord(seen);
    return w;
}

/** Attributes of one start tag's source. */
function attrs(tagSrc) {
    const out = {};
    for (const m of tagSrc.matchAll(/([a-zA-Z_:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) out[m[1].toLowerCase()] = m[3] !== undefined ? m[3] : m[4];
    return out;
}

forEachApp(async (app) => {
    const run = process.env.PROBE_RUN || 'r0';
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const facts = {run, line: app.line || 'main', app: app.name};
    const screens = {};
    const save = () => { record('i1221-facts', facts); record('i1221-screens', screens); };
    const fact = (k, v) => { facts[k] = v; console.log(`[i1221 ${run} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 2500)}`); };
    let n = 0;
    const snap = async (page, key, png = false) => {
        const k = `${String(++n).padStart(2, '0')}-${key}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), screenError: flat(e.message, 200)}; }
        screens[k] = s;
        if (png) await shot(page, `i1221-${k}`).catch(() => {});
        return s;
    };

    // ------------------------------------------------------------- 1. seed
    const t = tag('u20i1221');
    const w = words();
    const ctx = await app.api.createContext({
        tag: t,
        context: {name: `U20 I1221 ${t}`, acronym: 'I1221', primaryLocale: 'en', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
        users: [
            {username: `${t}m`, roles: ['manager']},
            {username: `${t}a`, roles: ['author'], givenName: w.G1, familyName: w.F1, affiliation: 'Harbour University'},
            {username: `${t}b`, roles: ['author'], givenName: w.G3, familyName: w.F3},
        ],
        ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {}),
    });
    const base = {
        published: true,
        ...(isOJS ? {issue: {volume: 1, number: 1, year: 2026}} : {}),
    };
    const subX = await app.api.createSubmission({
        tag: `${t}x`, context: t, submitter: `${t}a`, ...base,
        title: {en: 'Tide survey I1221'}, abstract: 'An abstract about tides.',
        contributors: [{givenName: w.G2, familyName: w.F2, email: `${t}c2@mail.test`}],
    });
    const subY = await app.api.createSubmission({
        tag: `${t}y`, context: t, submitter: `${t}b`, ...base, locale: 'fr_CA',
        title: {fr_CA: 'Enquête sur les marées I1221', en: 'French-language item I1221'},
        abstract: {fr_CA: 'Résumé en français.', en: 'English abstract of a French item.'},
        contributors: [{givenName: w.G4, familyName: w.F4, email: `${t}c4@mail.test`}],
    });
    const X = {sid: subX.submissionId}, Y = {sid: subY.submissionId};
    for (const s of [X, Y]) {
        s.pid = Number(sql(app, `select max(publication_id) from publications where submission_id=${s.sid}`));
        s.locale = sql(app, `select locale from submissions where submission_id=${s.sid}`).trim();
    }
    const userNames = sql(app, `select u.username, s.locale, s.setting_name, s.setting_value from users u join user_settings s on s.user_id=u.user_id where u.username in ('${t}a','${t}b') and s.setting_name in ('givenName','familyName','preferredPublicName','affiliation') order by 1,3,2`).split('\n').filter(Boolean);
    const authorSettings = (pid) => sql(app, `select a.author_id, a.seq, s.locale, s.setting_name, '[' || coalesce(s.setting_value, '<null>') || ']' from authors a join author_settings s on s.author_id = a.author_id where a.publication_id=${pid} and s.setting_name in ('givenName','familyName','preferredPublicName') order by a.seq, a.author_id, s.setting_name, s.locale`).split('\n').filter(Boolean);
    const affRows = (pid) => sql(app, `select aa.author_id, aas.locale, aas.setting_value from author_affiliations aa join author_affiliation_settings aas on aas.author_affiliation_id=aa.author_affiliation_id where aa.author_id in (select author_id from authors where publication_id=${pid}) order by aa.author_id, aa.author_affiliation_id, aas.locale`).split('\n').filter(Boolean);
    fact('seed', {ctx: t, contextId: ctx.contextId, X, Y, words: w, userNames, authorsX: authorSettings(X.pid), authorsY: authorSettings(Y.pid), affX: affRows(X.pid)});
    save();

    const E = (rest = '') => app.url(`/index.php/${t}${rest}`);
    const landingPath = (sid, lang) => ({ojs: `/${lang}/article/view/${sid}`, omp: `/${lang}/catalog/book/${sid}`, ops: `/${lang}/preprint/view/${sid}`}[app.name]);
    const nameWords = Object.entries(w);

    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message(), url: page.url()}); await d.accept().catch(() => {}); });

    /** A landing page read signed out: the source's tags and what the page shows as each name. */
    const readLanding = async (label, s, lang) => {
        const resp = await page.goto(E(landingPath(s.sid, lang)));
        const status = resp ? resp.status() : null;
        const src = resp ? await resp.text().catch(() => '') : '';
        await idle(page).catch(() => {});
        const sc = await snap(page, `visitor-${label}-${lang}`, true);
        const head = src.split(/<\/head>/i)[0];
        const metas = [...src.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
        const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));
        const ld = [...src.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => flat(m[1], 1500));
        const hasWord = (v) => nameWords.filter(([, x]) => v && v.includes(x)).map(([k]) => k);
        const authorTags = metas.filter((m) => /^(citation_author|citation_author_institution|DC\.Creator\.PersonalName)$/.test(m.name || ''))
            .map((m) => ({name: m.name, content: m.content, words: hasWord(m.content)}));
        const otherNameTags = metas.filter((m) => !/^(citation_author|citation_author_institution|DC\.Creator\.PersonalName)$/.test(m.name || '') && hasWord(Object.values(m).join(' ')).length)
            .map((m) => ({...m, words: hasWord(Object.values(m).join(' '))}));
        const otherNameLinks = links.filter((l) => hasWord(Object.values(l).join(' ')).length);
        // every occurrence of a name word anywhere in the source outside the visible body's text, by context
        const occurrences = [];
        for (const [k, x] of nameWords) {
            let i = src.indexOf(x);
            while (i >= 0 && occurrences.length < 80) {
                occurrences.push({word: k, at: i, inHead: i < head.length, around: flat(src.slice(Math.max(0, i - 80), i + x.length + 40), 160)});
                i = src.indexOf(x, i + 1);
            }
        }
        const main = sc.text && sc.text.main || '';
        const blockText = async (sel) => flat(await page.locator(sel).first().innerText({timeout: 3000}).catch(() => null), 400);
        const out = {
            status, url: page.url().replace(/^https?:\/\/[^/]+/, ''), htmlLang: await page.locator('html').getAttribute('lang').catch(() => null),
            metaNames: [...new Set(metas.map((m) => m.name || m.property || m['http-equiv'] || m.charset).filter(Boolean))],
            authorTags, otherNameTags, otherNameLinks, jsonLd: ld,
            occurrences: occurrences.map(({at, ...o}) => o),
            visible: {
                authorsBlock: await blockText('.item.authors'),
                citation: await blockText('.item.citation, .citation_display, #citationOutput'),
                wordsShown: nameWords.filter(([, x]) => main.includes(x)).map(([k]) => k),
                preferredShown: main.includes(`${w.P1} ${w.P2}`),
            },
        };
        fact(`landing ${label} ${lang}`, out);
        return out;
    };

    try {
        // ------------------------------------------------------------- 2. visitor, state A
        for (const lang of ['en', 'fr_CA']) {
            await readLanding('A-X', X, lang);
            await readLanding('A-Y', Y, lang);
        }
        await loc(page, 'landing page: authors block', page.locator('.item.authors').first());
        save();

        // ------------------------------------------------------------- 3. manager
        await signIn(page, `${t}m`, {contextPath: t});
        const openWf = async (s, key) => {
            await page.goto(E(`/dashboard/editorial?workflowSubmissionId=${s.sid}&workflowMenuKey=publication_${s.pid}_${key}`));
            await idle(page);
            await wf(page).waitFor({timeout: T}).catch(() => {});
            await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
            await idle(page); await sleep(800);
        };
        const panel = page.locator('.listPanel--contributor');
        const rowsText = async () => panel.locator('li.listPanel__item').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));

        await openWf(Y, 'contributors');
        await panel.first().waitFor({timeout: T}).catch(() => {});
        await snap(page, 'mgr-Y-contributors', true);
        fact('Y contributors (workflow, interface in English)', await rowsText());

        await openWf(X, 'titleAbstract');
        await snap(page, 'mgr-X-published', true);
        const unLabel = isOPS ? 'Unpost' : 'Unpublish';
        await controls(page).getByRole('button', {name: unLabel, exact: true}).click({timeout: T});
        const uw = page.getByRole('dialog').filter({hasText: /Are you sure you don't want this to be/}).last();
        await uw.waitFor({timeout: T});
        const ur = page.waitForResponse((r) => /\/unpublish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await uw.getByRole('button', {name: unLabel, exact: true}).last().click();
        const urr = await ur;
        await sleep(1500); await idle(page);
        fact('X unpublish', {status: urr ? urr.status() : null, dbStatus: sql(app, `select status from publications where publication_id=${X.pid}`)});

        await openWf(X, 'contributors');
        await panel.first().waitFor({timeout: T}).catch(() => {});
        await snap(page, 'mgr-X-contributors', true);
        fact('X contributors on open', await rowsText());
        const row = (re) => panel.locator('li.listPanel__item').filter({hasText: re}).first();
        await loc(page, 'workflow Contributors: a row\'s Edit button', row(new RegExp(w.F1)).getByRole('button', {name: 'Edit', exact: true}));
        const openEdit = async (re) => {
            await row(re).getByRole('button', {name: 'Edit', exact: true}).click({timeout: T});
            const d = page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();
            await d.waitFor({timeout: T});
            await idle(page); await sleep(500);
            return d;
        };
        const saveEdit = async (d) => {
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
            if (r && r.status() >= 400) out.body = flat(await r.text().catch(() => ''), 500);
            if (open) {
                out.errors = flat(await d.locator('.pkpFormField__error, .pkpFormErrors, [role="alert"]').allInnerTexts().catch(() => []), 400);
                await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await sleep(800);
            }
            return out;
        };

        // first contributor: a Preferred Public Name in the submission's language
        let d = await openEdit(new RegExp(`${w.F1}|${w.P1}`));
        await snap(page, 'mgr-X-edit-first', true);
        await loc(page, 'contributor Edit window: Preferred Public Name box (English)', d.locator('input[name="preferredPublicName-en"]'));
        await d.locator('input[name="preferredPublicName-en"]').fill(`${w.P1} ${w.P2}`);
        fact('X first contributor saved with a Preferred Public Name', await saveEdit(d));

        // second contributor: two affiliations typed in the affiliation box
        d = await openEdit(new RegExp(w.F2));
        const aff = d.locator('input[id^="headlessui-combobox-input"]').first();
        const affLog = [];
        for (const inst of ['Tide Institute', 'Shore College']) {
            const a = {inst};
            try {
                await aff.click(); await aff.fill(inst); await sleep(2500);
                a.options = await page.getByRole('option').allInnerTexts().then((x) => x.map((y) => flat(y, 80))).catch(() => []);
                const opt = page.getByRole('option').filter({hasText: inst}).first();
                if (await opt.count()) await opt.click(); else await page.keyboard.press('Enter');
                await sleep(600);
                const rorDlg = page.getByRole('dialog').filter({hasText: /ROR API Error/}).last();
                if (await rorDlg.isVisible().catch(() => false)) {
                    a.rorDialog = flat(await rorDlg.innerText(), 200);
                    await rorDlg.getByRole('button', {name: 'OK', exact: true}).click().catch(() => {});
                    await sleep(500);
                }
                const addB = d.getByRole('button', {name: 'Add', exact: true}).first();
                a.addOffered = await addB.count();
                if (a.addOffered) { await addB.click(); await sleep(700); }
            } catch (e) { a.err = flat(e.message, 150); }
            affLog.push(a);
        }
        await snap(page, 'mgr-X-edit-second-affiliations', true);
        fact('X second contributor affiliations typed', affLog);
        fact('X second contributor saved', await saveEdit(d));
        fact('X contributors after saves (same page)', await rowsText());
        await openWf(X, 'contributors');
        await panel.first().waitFor({timeout: T}).catch(() => {});
        await snap(page, 'mgr-X-contributors-reloaded', true);
        fact('X contributors after reload', await rowsText());
        fact('X author_settings B', authorSettings(X.pid));
        fact('X affiliations B', affRows(X.pid));
        save();

        // Publish / Post
        await openWf(X, 'titleAbstract');
        const pub = {};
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
        await confirmWin.waitFor({timeout: T});
        await idle(page); await sleep(600);
        for (const [sel, v] of [['select[name="versionStage"]', 'VoR'], ['select[name="versionIsMinor"]', 'false']]) {
            const x = confirmWin.locator(sel);
            if (await x.isVisible().catch(() => false) && !(await x.inputValue().catch(() => ''))) await x.selectOption(v).catch(() => {});
        }
        const pw = page.waitForResponse((r) => /\/publications\/\d+\/publish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await confirmWin.getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/}).last().click();
        const pwr = await pw;
        pub.status = pwr ? pwr.status() : null;
        await controls(page).getByRole('button', {name: /^(Unpublish|Unpost|Unschedule)$/}).first().waitFor({timeout: T}).catch(() => {});
        await sleep(1500); await idle(page);
        await snap(page, 'mgr-X-republished', true);
        pub.dbStatus = sql(app, `select status from publications where publication_id=${X.pid}`);
        fact('X publish', pub);
        await signOut(page);

        // ------------------------------------------------------------- 4. visitor, state B
        for (const lang of ['en', 'fr_CA']) await readLanding('B-X', X, lang);
        facts.dialogs = dialogs;
        save();
    } finally {
        save();
        await close();
    }
    if (run === 'r1') {
        note(`I1221 [${app.name}]: landing-page tags read from the navigation response's text (all <meta>, head <link>, ld+json); the visible name from .item.authors; Preferred Public Name set in the workflow Contributors "Edit" window (input[name="preferredPublicName-en"]) after Unpublish/Unpost, then republished.`);
    }
});
