// U17 claim check, chunk I1218 (housekeeping 2026-12-18): incidentals row "a section with no Abbreviation saved",
// and the lines it bears on in docs/specs/U17-sections.md: Fields row "Abbreviation" (with notes i, td2) and
// Settings bullet 12 (note k).
//
// Run (campaign fleet, one process per app, each run self-contained with its own scratch contexts; r1 then r2):
//   PROBE_RUN=r1 PROBE_FEATURE=U17 PROBE_AGENT=cci1218k bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U17/I1218/i1218.js
//   (the same with ops; omp is the read-only control: a scratch press's series window, which has no abbreviation)
// PART=a,b,c narrows (default all three): no state file passes between parts or scripts.
//   a  one-language scratch journal (server) A, manager A-mgr; sections ART "Articles", QZVK "Quartz Notes",
//      NON "Bare Notes", TWN "Twin Notes", one published item in QZVK and in NON (OJS: issue Vol. 1 No. 1 (2026)).
//      The "Abbreviation" box: empty, one space, 81 characters typed (with an 81-character title, on "Create
//      Section"), another section's abbreviation; the unsaved change left by "×" (both answers), "Cancel" and a page
//      leave; then NON's abbrev rows deleted with SQL (the state the row names) and its window opened and saved
//      unchanged, its table "Inactive" box pressed, then "BAR" typed and saved. Signed out: ListSets before and
//      after, and every reader page that could show the abbreviation "QZVK"; signed in: the item's workflow.
//   b  two-language scratch journal (server) B (en primary, en + fr_CA UI and Forms), manager B-mgr; sections ART,
//      BIL "Bi Notes" (abbreviations in English only, as a one-language seed leaves them). Unchanged "Save" (the
//      French box empty); English emptied with French typed; then French made the primary language on Settings ›
//      Website › Setup › Languages (a screen path to a section with no abbreviation in the primary language) and
//      the window saved unchanged, with the French abbreviation alone, then with the French title too; ListSets
//      before and after.
//   c  one-language scratch journal (server) C: "×" pressed after a refused "Save" (the box emptied, nothing sent;
//      one space, refused by the server), the browser's question recorded, the stored value read after a reload.
// Facts: .reports/U17/cci1218k/facts-<part>-<run>-<app>.json; screens beside them. No assertions.
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, sql, serverLog} = require('../../../probe');

const T = 30_000;
const RUN = process.env.PROBE_RUN || 'r0';
const PARTS = (process.env.PART || 'a,b,c').split(',').map((s) => s.trim());
const want = (p) => PARTS.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 800) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[i1218]', ...a);

forEachApp(async (app) => {
    if (app.name === 'omp') return ompControl(app);
    const {SectionsTab, SectionWindow} = require('../../../pages/SectionsPages.js');
    const {JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
    const {parseOai} = require('../../../pages/OaiPages.js');
    const isOJS = app.name === 'ojs';
    const ctxTable = isOJS ? {t: 'journals', id: 'journal_id'} : {t: 'servers', id: 'server_id'};
    const issue = {volume: 1, number: 1, year: 2026};
    const srv = serverLog(app);

    const secRows = (ctx) => sql(app, `select s.section_id, s.is_inactive,
        coalesce((select string_agg(locale||'='||setting_value, ',' order by locale) from section_settings ss where ss.section_id=s.section_id and setting_name='abbrev'),'<none>'),
        coalesce((select string_agg(locale||'='||setting_value, ',' order by locale) from section_settings ss where ss.section_id=s.section_id and setting_name='title'),'<none>')
        from sections s join ${ctxTable.t} j on j.${ctxTable.id}=s.${ctxTable.id} where j.path='${ctx}' order by s.seq, s.section_id`)
        .split('\n').filter(Boolean).map((l) => l.split('|'));
    const secId = (ctx, title) => (secRows(ctx).find((r) => r[3].split(',').includes(`en=${title}`)) || [])[0];

    async function part(name, body) {
        const F = {app: app.name, run: RUN, part: name, steps: {}, reads: {}};
        const fact = (k, v) => { F.steps[k] = v; log(`[${app.name} ${name}] ${k}:`, flat(JSON.stringify(v), 900)); };
        const from = srv.mark();
        const {page, close} = await launch(app);
        page.setDefaultTimeout(T);
        const viewer = await launch(app);
        const V = viewer.page;
        V.setDefaultTimeout(T);
        // browser dialogs: answers queued per action; a page leave is accepted
        const dialogs = [];
        const answers = [];
        page.on('dialog', async (d) => {
            const a = d.type() === 'beforeunload' ? 'accept' : answers.shift() || 'dismiss';
            dialogs.push({type: d.type(), message: d.message(), answer: a});
            await (a === 'accept' ? d.accept() : d.dismiss()).catch(() => {});
        });
        // window saves posted
        let saves = [];
        page.on('request', (r) => { if (r.method() === 'POST' && /\/section-grid\/update-section/.test(r.url())) saves.push(r.url().replace(app.baseURL, '')); });
        const step = async (k, fn) => {
            try { const r = await fn(); fact(k, r); return r; } catch (e) {
                fact(k, {error: flat(e.message, 600)});
                const n = `err-${name}-${k.replace(/[^a-z0-9]+/gi, '-').slice(0, 50)}`;
                try { record(n, await screen(page)); await shot(page, n); } catch (x) { /* none */ }
                return null;
            }
        };
        const oai = async (label, ctx, qs, {view = false} = {}) => {
            const url = app.url(`/index.php/${ctx}/oai?${qs}`);
            let s = null;
            if (view) { await V.goto(url); await idle(V).catch(() => {}); s = await screen(V); }
            const r = await V.request.get(url);
            const body = await r.text();
            const p = parseOai(body);
            const out = {status: r.status(), error: p.error ? `${p.error.code}: ${p.error.message}` : null,
                sets: (p.sets || []).filter((x) => x.spec.startsWith(ctx)).map((x) => `${x.spec} = ${x.name}`),
                headers: (p.headers || []).map((h) => `${h.identifier} [${h.setSpecs.join(', ')}]`)};
            if (view) record(`${name}-${label}`, {...out, screen: s});
            F.reads[label] = out;
            log(`[${app.name} ${name}] oai ${label}:`, flat(JSON.stringify(out), 900));
            return out;
        };
        const ctx = {page, V, fact, step, oai, dialogs, answers, F, saves: () => saves, resetSaves: () => { saves = []; }};
        try {
            await body(ctx);
        } finally {
            F.dialogs = dialogs;
            F.serverLog = srv.since(from).slice(0, 40);
            record(`facts-${name}`, F);
            await close();
            await viewer.close();
        }
    }

    // window helpers (the page object's SectionWindow)
    const windowState = async (page, win) => ({
        open: await win.form().isVisible().catch(() => false),
        heading: flat(await win.heading().innerText().catch(() => null)),
        errors: (await win.visibleErrors().allInnerTexts().catch(() => [])).map((x) => flat(x)),
    });
    // which box each visible "This field is required." sits under (the input just before the label)
    const errorPlaces = (page) => page.locator('form#sectionForm label.error:visible').evaluateAll((ls) => ls.map((l) => {
        let p = l.previousElementSibling;
        while (p && !/^(INPUT|TEXTAREA|SELECT)$/.test(p.tagName)) p = p.previousElementSibling;
        return {text: l.innerText.trim(), for: l.getAttribute('for'), box: p ? p.getAttribute('name') : null};
    }));
    const boxValues = async (win, names) => {
        const o = {};
        for (const n of names) o[n] = await win.box(n).inputValue().catch(() => '<no box>');
        return o;
    };

    // ===================================================================== part a
    if (want('a')) await part('a', async ({page, V, fact, step, oai, dialogs, answers, saves, resetSaves}) => {
        const A = tag('u17i1218');
        const mA = `${A}mgr`;
        await app.api.createContext({tag: A, users: [{username: mA, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
            sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: 'QZVK', title: 'Quartz Notes'}, {abbrev: 'NON', title: 'Bare Notes'}, {abbrev: 'TWN', title: 'Twin Notes'}]});
        const subs = {};
        for (const [k, abbr, title] of [['q', 'QZVK', 'Quartz Tides'], ['n', 'NON', 'Bare Tides']]) {
            const r = await app.api.createSubmission({tag: `${A}${k}`, context: A, submitter: mA, title: `${title} ${A}`, section: abbr, published: true, ...(isOJS ? {issue} : {})});
            subs[k] = r.submissionId;
        }
        const ids = {ART: secId(A, 'Articles'), QZV: secId(A, 'Quartz Notes'), NON: secId(A, 'Bare Notes'), TWN: secId(A, 'Twin Notes')};
        fact('seeded', {A, subs, ids, rows: secRows(A)});
        await oai('listsets-seeded', A, 'verb=ListSets', {view: true});

        const tab = new SectionsTab(page, A, {locale: 'en'});
        await signIn(page, mA, {contextPath: A});
        await step('sections tab', async () => {
            await tab.goto();
            record('a-tab', await screen(page));
            await shot(page, 'a-tab');
            return {rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x))};
        });

        // ---- the "Abbreviation" box: shape, empty, one space
        await step('Quartz Notes window', async () => {
            const win = await tab.openEdit('Quartz Notes');
            record('a-quartz-window', await screen(page));
            await loc(page, 'Section window: "Abbreviation" box (English)', win.box('abbrev[en]'));
            const box = win.box('abbrev[en]');
            const attrs = await box.evaluate((e) => ({maxlength: e.getAttribute('maxlength'), required: e.required, cls: e.className, id: e.id}));
            const label = flat(await page.locator(`form#sectionForm label[for="${attrs.id}"]`).innerText().catch(() => null));
            const v = await box.inputValue();
            // empty
            await box.fill('');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            await idle(page).catch(() => {});
            const sEmpty = await screen(page);
            record('a-quartz-empty-save', sEmpty);
            await shot(page, 'a-quartz-empty-save');
            await loc(page, 'Section window: the message under "Abbreviation"', win.fieldError('abbrev[en]'));
            const empty = {sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: sEmpty.notices,
                underAbbrev: flat(await win.fieldError('abbrev[en]').innerText().catch(() => null))};
            // one space
            await box.fill(' ');
            resetSaves();
            const resp = await win.save().catch((e) => ({err: e.message}));
            await sleep(1500);
            const sSpace = await screen(page);
            record('a-quartz-space-save', sSpace);
            let json = null;
            try { json = resp.json ? await resp.json() : null; } catch (e) { json = null; }
            const space = {sent: saves().length, status: resp.status ? resp.status() : resp.err, jsonStatus: json && json.status, state: await windowState(page, win),
                places: await errorPlaces(page), notices: sSpace.notices, boxAfter: await box.inputValue().catch(() => null)};
            await win.cancel();
            return {abbrevBefore: v, attrs, label, empty, space, stored: secRows(A).find((r) => r[0] === ids.QZV)};
        });

        // ---- 81 characters typed, on "Create Section" (title too)
        const L81 = 'L'.repeat(70) + 'ABCDEFGHIJK';
        await step('Create Section with 81-character title and abbreviation', async () => {
            await tab.goto();
            const win = await tab.openAdd();
            record('a-create-window', await screen(page));
            await win.box('title[en]').click();
            await win.box('title[en]').pressSequentially(L81, {delay: 0});
            await win.box('abbrev[en]').click();
            await win.box('abbrev[en]').pressSequentially(L81, {delay: 0});
            if (!isOJS) await win.type('path', 'longnotes');
            const typed = {title: (await win.box('title[en]').inputValue()).length, abbrev: (await win.box('abbrev[en]').inputValue()).length,
                titleMax: await win.box('title[en]').getAttribute('maxlength')};
            const r = await win.save();
            await sleep(1500);
            const s = await screen(page);
            record('a-create-saved', s);
            const open = await win.form().isVisible().catch(() => false);
            const row = secRows(A).find((x) => x[3].includes('LLLLL'));
            return {typed, status: r.status(), open, notices: s.notices, storedAbbrevLen: row ? row[2].replace(/^en=/, '').length : null,
                storedTitleLen: row ? row[3].replace(/^en=/, '').length : null, rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x, 100))};
        });

        // ---- another section's abbreviation
        await step('Twin Notes given "ART" (the abbreviation of "Articles")', async () => {
            await tab.goto();
            const win = await tab.openEdit('Twin Notes');
            await win.type('abbrev[en]', 'ART');
            const r = await win.save();
            await sleep(1500);
            const s = await screen(page);
            record('a-twin-saved', s);
            const sameRead = {open: await win.form().isVisible().catch(() => false), notices: s.notices};
            await tab.reload();
            const w2 = await tab.openEdit('Twin Notes');
            const reread = await w2.box('abbrev[en]').inputValue();
            record('a-twin-reread', await screen(page));
            await w2.cancel();
            return {status: r.status(), sameRead, rereadAfterReload: reread, stored: secRows(A).filter((x) => [ids.ART, ids.TWN].includes(x[0]))};
        });

        // ---- an empty title and a one-space title (note td2)
        await step('Quartz Notes: title empty, then one space', async () => {
            await tab.goto();
            const win = await tab.openEdit('Quartz Notes');
            await win.box('title[en]').fill('');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            const s1 = await screen(page);
            record('a-title-empty-save', s1);
            const empty = {sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: s1.notices};
            await win.box('title[en]').fill(' ');
            const r = await win.save();
            await sleep(1500);
            const s2 = await screen(page);
            record('a-title-space-save', s2);
            const space = {status: r.status(), state: await windowState(page, win), places: await errorPlaces(page), notices: s2.notices};
            await win.cancel();
            return {empty, space};
        });

        // ---- leaving with an unsaved change: "×" (Cancel, then OK), "Cancel", a page leave
        await step('unsaved change left by ×, Cancel and a page leave', async () => {
            const out = {};
            await tab.goto();
            let win = await tab.openEdit('Quartz Notes');
            const x = win.root().getByRole('button', {name: /close/i}).first();
            out.closeName = await x.getAttribute('aria-label').catch(() => null) || flat(await x.innerText().catch(() => null));
            await win.box('abbrev[en]').fill('QZVX');
            await win.box('title[en]').click();
            let d0 = dialogs.length;
            answers.push('dismiss');
            await x.click();
            await sleep(1500);
            out.xDismiss = {dialogs: dialogs.slice(d0), open: await win.form().isVisible().catch(() => false), box: await win.box('abbrev[en]').inputValue().catch(() => null)};
            record('a-x-dismissed', await screen(page));
            d0 = dialogs.length;
            answers.push('accept');
            await x.click();
            await sleep(2500);
            out.xAccept = {dialogs: dialogs.slice(d0), open: await win.form().isVisible().catch(() => false)};
            record('a-x-accepted', await screen(page));
            await tab.goto();
            win = await tab.openEdit('Quartz Notes');
            out.afterX = await win.box('abbrev[en]').inputValue();
            await win.box('abbrev[en]').fill('QZVY');
            await win.box('title[en]').click();
            d0 = dialogs.length;
            await win.cancelLink().click();
            await sleep(2500);
            out.cancel = {dialogs: dialogs.slice(d0), open: await win.form().isVisible().catch(() => false)};
            record('a-cancelled', await screen(page));
            await sleep(600);
            win = await tab.openEdit('Quartz Notes');
            out.afterCancel = await win.box('abbrev[en]').inputValue();
            await win.box('abbrev[en]').fill('QZVZ');
            await win.box('title[en]').click();
            d0 = dialogs.length;
            await page.goto(app.url(`/index.php/${A}/en/dashboard/editorial`)).catch((e) => { out.leaveErr = flat(e.message, 200); });
            await idle(page).catch(() => {});
            out.leave = {dialogs: dialogs.slice(d0), url: page.url().replace(app.baseURL, '')};
            await tab.goto();
            win = await tab.openEdit('Quartz Notes');
            out.afterLeave = await win.box('abbrev[en]').inputValue();
            record('a-after-leave', await screen(page));
            await win.cancel();
            out.stored = secRows(A).find((r) => r[0] === ids.QZV);
            return out;
        });

        // ---- the row's state: no abbreviation saved
        fact('sql: Bare Notes abbrev rows deleted', sql(app, `delete from section_settings where section_id=${ids.NON} and setting_name='abbrev' returning locale, setting_value`));
        await oai('listsets-bare', A, 'verb=ListSets', {view: true});
        await step('Bare Notes: table row and window (no abbreviation)', async () => {
            await tab.goto();
            const sTab = await screen(page);
            record('a-bare-tab', sTab);
            const win = await tab.openEdit('Bare Notes');
            const opened = {heading: flat(await win.heading().innerText().catch(() => null)), boxes: await boxValues(win, ['title[en]', 'abbrev[en]'])};
            record('a-bare-window', await screen(page));
            await shot(page, 'a-bare-window');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            await idle(page).catch(() => {});
            const s = await screen(page);
            record('a-bare-save', s);
            await shot(page, 'a-bare-save');
            const unchanged = {pressed: 'Save', sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: s.notices,
                underAbbrev: flat(await win.fieldError('abbrev[en]').innerText().catch(() => null))};
            // a second "Save" (still nothing typed)
            resetSaves();
            await win.saveButton().click();
            await sleep(2000);
            unchanged.secondPress = {sent: saves().length, open: await win.form().isVisible().catch(() => false)};
            await win.cancel();
            return {rowTitles: (await tab.titleCells().allInnerTexts()).map((x) => flat(x, 100)), opened, unchanged};
        });
        await step('Bare Notes: the table\'s "Inactive" box (no abbreviation)', async () => {
            await tab.goto();
            const cw = await tab.pressInactive('Bare Notes');
            const question = flat(await cw.root().innerText().catch(() => null), 300);
            record('a-bare-inactive-confirm', await screen(page));
            const r = await tab.confirm(cw);
            await sleep(1000);
            const s = await screen(page);
            record('a-bare-inactive-done', s);
            const ticked = await tab.inactiveBox('Bare Notes').isChecked();
            const stored = secRows(A).find((x) => x[0] === ids.NON);
            // and back
            const cw2 = await tab.pressInactive('Bare Notes');
            const r2 = await tab.confirm(cw2);
            await sleep(800);
            return {question, status: r.status(), notices: s.notices, ticked, stored, back: {status: r2.status(), ticked: await tab.inactiveBox('Bare Notes').isChecked(), stored: secRows(A).find((x) => x[0] === ids.NON)}};
        });
        await step('Bare Notes: "BAR" typed and saved', async () => {
            await tab.goto();
            const win = await tab.openEdit('Bare Notes');
            await win.type('abbrev[en]', 'BAR');
            const r = await win.save();
            await sleep(1500);
            const s = await screen(page);
            record('a-bare-typed-saved', s);
            const same = {status: r.status(), open: await win.form().isVisible().catch(() => false), notices: s.notices};
            await tab.reload();
            const w2 = await tab.openEdit('Bare Notes');
            const reread = await w2.box('abbrev[en]').inputValue();
            record('a-bare-reread', await screen(page));
            await w2.cancel();
            return {same, rereadAfterReload: reread, stored: secRows(A).find((x) => x[0] === ids.NON)};
        });
        await oai('listsets-after', A, 'verb=ListSets', {view: true});
        await oai('listrecords-quartz', A, `verb=ListRecords&metadataPrefix=oai_dc&set=${A}:QZVK`);

        // ---- Settings bullet 12: no page shows the abbreviation ("QZVK")
        const pages = isOJS
            ? [['home', `/index.php/${A}`], ['issue-current', `/index.php/${A}/issue/current`], ['archive', `/index.php/${A}/issue/archive`],
                ['article', `/index.php/${A}/article/view/${subs.q}`], ['about-submissions', `/index.php/${A}/about/submissions`]]
            : [['home', `/index.php/${A}`], ['archive', `/index.php/${A}/preprints`], ['section-page', `/index.php/${A}/preprints/section/qzvk`],
                ['preprint', `/index.php/${A}/preprint/view/${subs.q}`], ['about-submissions', `/index.php/${A}/about/submissions`]];
        const hits = {};
        for (const [k, p] of pages) {
            await step(`reader page ${k}`, async () => {
                const resp = await V.goto(app.url(p));
                await idle(V).catch(() => {});
                const s = await screen(V);
                record(`a-reader-${k}`, s);
                const html = await V.content();
                const txt = JSON.stringify(s.text);
                hits[k] = {status: resp ? resp.status() : null, inText: txt.includes('QZVK'), inHtml: (html.match(/[^\n]{0,80}QZVK[^\n]{0,80}/g) || []).slice(0, 5),
                    quartzTitle: txt.includes('Quartz Notes'), item: txt.includes('Quartz Tides')};
                return hits[k];
            });
        }
        await step('workflow of the Quartz item (manager)', async () => {
            await page.goto(app.url(`/index.php/${A}/en/dashboard/editorial?workflowSubmissionId=${subs.q}`));
            await idle(page).catch(() => {});
            await sleep(1500);
            const s = await screen(page);
            record('a-workflow-quartz', s);
            const html = await page.content();
            return {inText: JSON.stringify(s.text).includes('QZVK'), inHtml: (html.match(/[^\n]{0,80}QZVK[^\n]{0,80}/g) || []).slice(0, 5)};
        });
    });

    // ===================================================================== part b
    if (want('b')) await part('b', async ({page, fact, step, oai, dialogs, answers, saves, resetSaves}) => {
        const B = `${tag('u17i1218')}b`;
        const mB = `${B}mgr`;
        await app.api.createContext({tag: B, users: [{username: mB, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
            context: {name: {en: `Bi ${B}`, fr_CA: `Bi fr ${B}`}, supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA']},
            sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: 'BIL', title: 'Bi Notes'}]});
        const r = await app.api.createSubmission({tag: `${B}i`, context: B, submitter: mB, title: `Bi Tides ${B}`, section: 'BIL', published: true, ...(isOJS ? {issue} : {})});
        const ids = {ART: secId(B, 'Articles'), BIL: secId(B, 'Bi Notes')};
        fact('seeded', {B, sub: r.submissionId, ids, rows: secRows(B), primary: sql(app, `select primary_locale from ${ctxTable.t} where path='${B}'`)});
        await oai('listsets-seeded', B, 'verb=ListSets', {view: true});
        const tab = new SectionsTab(page, B, {locale: 'en'});
        const names = ['title[en]', 'title[fr_CA]', 'abbrev[en]', 'abbrev[fr_CA]'];
        await signIn(page, mB, {contextPath: B});

        await step('Bi Notes window, Save unchanged (French box empty)', async () => {
            await tab.goto();
            record('b-tab', await screen(page));
            const win = await tab.openEdit('Bi Notes');
            const boxes = await boxValues(win, names);
            record('b-bi-window', await screen(page));
            await loc(page, 'Section window: "Abbreviation" box (French)', win.box('abbrev[fr_CA]'));
            const frMax = await win.box('abbrev[fr_CA]').getAttribute('maxlength').catch(() => null);
            const res = await win.save();
            await sleep(1500);
            const s = await screen(page);
            record('b-bi-unchanged-saved', s);
            return {boxes, frMax, status: res.status(), open: await win.form().isVisible().catch(() => false), notices: s.notices, stored: secRows(B).find((x) => x[0] === ids.BIL)};
        });
        await step('Bi Notes: English abbreviation emptied, French typed', async () => {
            await tab.goto();
            const win = await tab.openEdit('Bi Notes');
            await win.box('abbrev[en]').fill('');
            await win.type('abbrev[fr_CA]', 'BIF');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            const s = await screen(page);
            record('b-bi-french-only', s);
            const out = {sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: s.notices};
            await win.cancel();
            out.stored = secRows(B).find((x) => x[0] === ids.BIL);
            return out;
        });

        // French made the primary language
        await step('Languages: French "Primary locale" pressed', async () => {
            const lt = new JournalLanguagesTab(page, B, {locale: 'en'});
            await lt.goto();
            record('b-languages-before', await screen(page));
            const res = await lt.pressWebsite('fr_CA', 'contextPrimary');
            await sleep(1500);
            const s = await screen(page);
            record('b-languages-after', s);
            return {status: res.response && res.response.status(), alerts: res.alerts, notices: s.notices,
                primary: sql(app, `select primary_locale from ${ctxTable.t} where path='${B}'`)};
        });
        await oai('listsets-french-primary', B, 'verb=ListSets', {view: true});
        await step('Bi Notes and Articles after the switch: table and window', async () => {
            await tab.goto();
            const sTab = await screen(page);
            record('b-tab-after', sTab);
            const out = {rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x, 100))};
            // French primary: the window shows the French boxes and hides the English ones until a box is
            // focused, so the page object's waitLoaded() (title[en] visible) never passes; open it by hand
            const controls = await tab.rowControls('Articles');
            await controls.getByRole('link', {name: 'Edit', exact: true}).click();
            const win = new SectionWindow(page);
            await win.box('title[fr_CA]').waitFor({state: 'visible', timeout: T});
            await idle(page).catch(() => {});
            out.visibleBoxes = await win.form().locator('input[name^="title"]:visible, input[name^="abbrev"]:visible').evaluateAll((es) => es.map((e) => e.name));
            out.articles = await boxValues(win, names);
            out.marks = await page.locator('form#sectionForm label').filter({hasText: /\*/}).allInnerTexts().then((a) => a.map((x) => flat(x, 80))).catch(() => []);
            record('b-articles-window-after', await screen(page));
            await shot(page, 'b-articles-window-after');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            const s = await screen(page);
            record('b-articles-unchanged-save', s);
            await shot(page, 'b-articles-unchanged-save');
            out.unchanged = {pressed: 'Save', sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: s.notices};
            // the French abbreviation alone typed
            await win.type('abbrev[fr_CA]', 'ARTF');
            resetSaves();
            await win.saveButton().click();
            await sleep(2500);
            const s2 = await screen(page);
            record('b-articles-french-abbrev', s2);
            out.frenchAbbrev = {sent: saves().length, state: await windowState(page, win), places: await errorPlaces(page), notices: s2.notices};
            // and the French title
            await win.type('title[fr_CA]', 'Articles fr');
            const res = await win.save().catch((e) => ({err: e.message}));
            await sleep(1500);
            const s3 = await screen(page);
            record('b-articles-french-both', s3);
            out.frenchBoth = {status: res.status ? res.status() : res.err, open: await win.form().isVisible().catch(() => false), places: await errorPlaces(page), notices: s3.notices};
            if (out.frenchBoth.open) await win.cancel().catch(() => {});
            out.stored = secRows(B);
            return out;
        });
        await oai('listsets-after', B, 'verb=ListSets', {view: true});
    });

    // ===================================================================== part c
    // "×" after a refused "Save": the browser's refusal (empty box, nothing sent) and the server's (one space)
    if (want('c')) await part('c', async ({page, fact, step, dialogs, answers, saves, resetSaves}) => {
        const C = `${tag('u17i1218')}c`;
        const mC = `${C}mgr`;
        await app.api.createContext({tag: C, users: [{username: mC, roles: ['manager']}], sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: 'QZVK', title: 'Quartz Notes'}]});
        const tab = new SectionsTab(page, C, {locale: 'en'});
        await signIn(page, mC, {contextPath: C});
        for (const [k, typed] of [['empty', ''], ['space', ' ']]) {
            await step(`× after a refused Save (${k})`, async () => {
                await tab.goto();
                const win = await tab.openEdit('Quartz Notes');
                await win.box('abbrev[en]').fill(typed);
                await win.box('title[en]').click();
                resetSaves();
                await win.saveButton().click();
                await sleep(2500);
                await idle(page).catch(() => {});
                const s = await screen(page);
                record(`c-${k}-refused`, s);
                const refused = {sent: saves().length, notices: s.notices, places: await errorPlaces(page), box: await win.box('abbrev[en]').inputValue().catch(() => null)};
                const x = win.root().getByRole('button', {name: /close/i}).first();
                const d0 = dialogs.length;
                answers.push('accept');
                await x.click();
                await sleep(2500);
                const closed = {pressed: 'Close (×)', dialogs: dialogs.slice(d0), open: await win.form().isVisible().catch(() => false)};
                if (dialogs.length === d0) answers.length = 0;
                record(`c-${k}-x`, await screen(page));
                if (closed.open) await win.cancel().catch(() => {});
                await tab.reload();
                const w2 = await tab.openEdit('Quartz Notes');
                const reread = await w2.box('abbrev[en]').inputValue();
                await w2.cancel();
                return {refused, closed, rereadAfterReload: reread, stored: secRows(C).find((r) => r[3] === 'en=Quartz Notes')};
            });
        }
    });
});

// ------------------------------------------------------------------ OMP: the control (a series has no abbreviation)
async function ompControl(app) {
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const P = tag('u17i1218');
    const mP = `${P}mgr`;
    const F = {app: app.name, run: RUN, part: 'omp', steps: {}};
    await app.api.createContext({tag: P, users: [{username: mP, roles: ['manager']}], series: [{path: 'coast', title: 'Coastal Studies'}]});
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    const dialogs = [];
    const answers = [];
    page.on('dialog', async (d) => {
        const a = d.type() === 'beforeunload' ? 'accept' : answers.shift() || 'dismiss';
        dialogs.push({type: d.type(), message: d.message(), answer: a});
        await (a === 'accept' ? d.accept() : d.dismiss()).catch(() => {});
    });
    try {
        await signIn(page, mP, {contextPath: P});
        const tab = new SectionsTab(page, P, {tab: 'Series', addLabel: 'Add Series', locale: 'en'});
        await tab.goto();
        record('omp-tab', await screen(page));
        const win = await tab.openEdit('Coastal Studies');
        const s = await screen(page);
        record('omp-series-window', s);
        F.steps.window = {hasAbbreviation: /Abbreviation/i.test(s.text.dialog || ''), boxes: await win.form().locator('input[name], textarea[name], select[name]').evaluateAll((es) => es.map((e) => e.getAttribute('name')))};
        let sent = 0;
        page.on('request', (r) => { if (r.method() === 'POST' && /series-grid\/update-series/.test(r.url())) sent += 1; });
        await win.box('title[en]').fill('');
        await win.saveButton().click();
        await sleep(2500);
        const s1 = await screen(page);
        record('omp-title-empty', s1);
        F.steps.titleEmpty = {sent, errors: (await win.visibleErrors().allInnerTexts()).map((x) => flat(x)), open: await win.form().isVisible(), notices: s1.notices};
        await win.box('title[en]').fill(' ');
        const r = await win.save();
        await sleep(1500);
        const s2 = await screen(page);
        record('omp-title-space', s2);
        F.steps.titleSpace = {status: r.status(), errors: (await win.visibleErrors().allInnerTexts()).map((x) => flat(x)), open: await win.form().isVisible(), notices: s2.notices};
        const x = win.root().getByRole('button', {name: /close/i}).first();
        const d0 = dialogs.length;
        answers.push('accept');
        await x.click();
        await sleep(2000);
        F.steps.xAccept = {dialogs: dialogs.slice(d0), open: await win.form().isVisible().catch(() => false)};
        F.steps.stored = sql(app, `select string_agg(ss.locale||'='||ss.setting_name||'='||ss.setting_value, ' | ') from series s join presses p on p.press_id=s.press_id join series_settings ss on ss.series_id=s.series_id where p.path='${P}' and ss.setting_name='title'`);
        const v = await page.context().request.get(app.url(`/index.php/${P}/oai?verb=ListSets`));
        F.steps.listSets = flat((await v.text()).match(/<setSpec>[^<]*<\/setSpec>\s*<setName>[^<]*<\/setName>/g), 600);
    } catch (e) {
        F.error = flat(e.message, 600);
        try { record('omp-error', await screen(page)); } catch (x) { /* none */ }
    } finally {
        F.dialogs = dialogs;
        record('facts-omp', F);
        log(`[omp]`, flat(JSON.stringify(F), 2000));
        await close();
    }
}
