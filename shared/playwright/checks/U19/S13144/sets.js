// U19 claim check, chunk S13144 — OAI sets after pkp/pkp-lib#13144 (ojs 2fa13d285b, ops f25ed30cfb):
// a section whose abbreviation reads empty ("0", or one that keeps no character after Rule 7a such as "+",
// or none saved) is the set "{path}:section-{section id}". docs/specs/U19-oai-pmh.md: Fields rows ListSets
// (81, 112) and setSpec (144); Rules 7, 7a–7d, 8, 9d; Settings bullet 11; Cross-feature "Sections".
//
//   OJS / OPS (one process per app, each run self-contained, its own scratch contexts):
//   PROBE_RUN=r1 PROBE_NOTES_FEATURE=U19 PROBE_FEATURE=U19 PROBE_AGENT=ccS13144 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U19/S13144/sets.js
//   (the same with ops; PROBE_RUN=r2 for the second run). OMP is a read-only control (a scratch press with a
//   series, its "Series" window and ListSets; publicknowledge's ListSets read only):
//   PROBE_RUN=r1 … bin/app-lock.sh shared omp -- node bin/probe.js omp shared/playwright/checks/U19/S13144/sets.js
//   No env part or state file: everything is built and read in one process. The chunk's other scripts, each
//   self-contained with its run line in its header, run the same way: dates.js (Rule 9's opening with a fallback
//   set) and type.js (Settings bullet 11's "Identify items…" in the record).
//
// Scratch journal (server) A, tag u19s14…, manager A-mgr; sections, each seeded with a plain abbreviation and
// one or two published items (OJS: in issue Vol. 1 No. 1 (2026)):
//   ART "Articles" (control: a1 live, a2 unpublished on screen), ZRO "Zero Notes" (typed "0" on screen; z1, z2
//   unpublished), PLS "Plus Notes" (typed "+"; p1, p2 unpublished), NON "Bare Notes" (its abbrev rows deleted
//   with SQL: an upgraded install's section with none saved; n1), GON "Gone Notes" (typed "@"; g1 unpublished,
//   moved to "Articles" on screen, the section deleted on screen: Rule 7c), COL "Collide Notes" (typed
//   "section-{PLS id}", the fallback name of "Plus Notes"; c1), ACC "Études Diverses" (seeded "É D": Rule 7a's
//   other end; e1), TWN "Twin Notes" (typed "ART", the abbreviation of "Articles"; t1; added for r2). "Plus Two"
//   is created on screen with "+" (no item). Last (added for r2): "Zero Notes" typed "ZN" (the repair), then read.
// Scratch journal B (English and French), tag …b, manager B-mgr: ART, "Zero Bi" (typed en "0", fr_CA "ZF"),
//   "Plus Bi" (typed en "+", fr_CA "PF"), each with one published item: the abbreviation per language (A21)
//   beside the fallback, and the other journal of Rule 8.
// Reads: every OAI answer opened in a signed-out browser (screen() of the XSL view) and read raw through the
// same context's request API; ListSets, ListIdentifiers and ListRecords with each set, GetRecord, the
// site-wide address, from/until with a section's set (Rule 9d, A20). Links "Records" / "Identifiers" of a
// fallback set's block on the ListSets view pressed. Database reads (psql SELECT) are evidence only; the one
// write is NON's abbreviation rows. No assertions: the script records, the reader judges.
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, sql, serverLog} = require('../../../probe');
const {parseOai} = require('../../../pages/OaiPages.js');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[s14]', ...a);

const WORDS = {
    ojs: {unpublish: 'Unpublish', sectionPage: 'Publication Settings'},
    ops: {unpublish: 'Unpost', sectionPage: 'Preprint entry'},
};

forEachApp(async (app) => {
    if (app.name === 'omp') return ompControl(app);
    const {SectionsTab} = require('../../../pages/SectionsPages.js');
    const isOJS = app.name === 'ojs';
    const t = tag('u19s14');
    const A = t, B = `${t}b`;
    const mA = `${A}mgr`, mB = `${B}mgr`;
    const F = {app: app.name, A, B, steps: {}, reads: {}, crashes: []};
    const fact = (k, v) => { F.steps[k] = v; log(`[${app.name} ${k}]`, flat(JSON.stringify(v), 700)); };
    const srv = serverLog(app);
    const from = srv.mark();
    const issue = {volume: 1, number: 1, year: 2026};

    // ---- seed
    await app.api.createContext({tag: A, users: [{username: mA, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
        sections: [
            {abbrev: 'ART', title: 'Articles'}, {abbrev: 'ZRO', title: 'Zero Notes'}, {abbrev: 'PLS', title: 'Plus Notes'},
            {abbrev: 'NON', title: 'Bare Notes'}, {abbrev: 'GON', title: 'Gone Notes'}, {abbrev: 'COL', title: 'Collide Notes'},
            {abbrev: 'É D', title: 'Études Diverses'}, {abbrev: 'TWN', title: 'Twin Notes'},
        ]});
    await app.api.createContext({tag: B, users: [{username: mB, roles: ['manager']}], issues: isOJS ? [{...issue, published: true}] : undefined,
        context: {name: {en: `Second ${B}`, fr_CA: `Deuxième ${B}`}, supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA']},
        sections: [{abbrev: 'ART', title: 'Articles'}, {abbrev: 'ZB', title: 'Zero Bi'}, {abbrev: 'PB', title: 'Plus Bi'}]});
    const ctxTable = isOJS ? {t: 'journals', id: 'journal_id'} : {t: 'servers', id: 'server_id'};
    const secRows = (ctx) => sql(app, `select s.section_id, coalesce((select string_agg(locale||'='||setting_value, ',' order by locale) from section_settings ss where ss.section_id=s.section_id and setting_name='abbrev'),'<none>'), (select setting_value from section_settings ss where ss.section_id=s.section_id and setting_name='title' and locale='en') from sections s join ${ctxTable.t} j on j.${ctxTable.id}=s.${ctxTable.id} where j.path='${ctx}' order by s.section_id`).split('\n').filter(Boolean).map((l) => l.split('|'));
    const secId = (ctx, title) => (secRows(ctx).find((r) => r[2] === title) || [])[0];
    const S = {};
    for (const [ctx, m, key, abbr] of [[A, mA, 'a1', 'ART'], [A, mA, 'a2', 'ART'], [A, mA, 'z1', 'ZRO'], [A, mA, 'z2', 'ZRO'], [A, mA, 'p1', 'PLS'], [A, mA, 'p2', 'PLS'],
        [A, mA, 'n1', 'NON'], [A, mA, 'g1', 'GON'], [A, mA, 'c1', 'COL'], [A, mA, 'e1', 'É D'], [A, mA, 't1', 'TWN'], [B, mB, 'ba', 'ART'], [B, mB, 'bz', 'ZB'], [B, mB, 'bp', 'PB']]) {
        const r = await app.api.createSubmission({tag: `${t}${key}`, context: ctx, submitter: m, title: `${key} ${t}`, section: abbr, published: true, ...(isOJS ? {issue} : {})});
        S[key] = r.submissionId;
    }
    F.subs = S;
    const ids = {ART: secId(A, 'Articles'), ZRO: secId(A, 'Zero Notes'), PLS: secId(A, 'Plus Notes'), NON: secId(A, 'Bare Notes'), GON: secId(A, 'Gone Notes'), COL: secId(A, 'Collide Notes'), ACC: secId(A, 'Études Diverses'), TWN: secId(A, 'Twin Notes'),
        ZB: secId(B, 'Zero Bi'), PB: secId(B, 'Plus Bi')};
    F.sectionIds = ids;
    fact('seeded', {subs: S, ids});

    // ---- signed-out viewer + raw reads
    const viewer = await launch(app);
    const V = viewer.page;
    V.setDefaultTimeout(T);
    const cu = (ctx, qs) => app.url(`/index.php/${ctx}/oai?${qs}`);
    async function oai(label, ctx, qs, {view = true} = {}) {
        const url = cu(ctx, qs);
        let viewStatus = null, s = null;
        if (view) {
            const resp = await V.goto(url).catch((e) => ({err: flat(e.message, 200)}));
            viewStatus = resp && typeof resp.status === 'function' ? resp.status() : resp && resp.err;
            await idle(V).catch(() => {});
            try { s = await screen(V); } catch (e) { s = {url: V.url(), screenError: flat(e.message, 300)}; }
        }
        const r = await V.request.get(url).catch(() => null);
        const body = r ? await r.text() : '';
        const p = parseOai(body);
        const out = {url: url.replace(app.baseURL, ''), status: r ? r.status() : null, viewStatus, error: p.error ? `${p.error.code}: ${p.error.message}` : null,
            sets: (p.sets || []).filter((x) => !ctx.startsWith('index') || x.spec.startsWith(A) || x.spec.startsWith(B)).map((x) => `${x.spec} = ${x.name}`),
            setCount: (p.sets || []).length,
            headers: (p.headers || []).filter((h) => !ctx.startsWith('index') || h.setSpecs.some((x) => x.startsWith(A) || x.startsWith(B)))
                .map((h) => `${h.deleted ? 'DELETED ' : ''}${h.identifier} ${h.datestamp} [${h.setSpecs.join(', ')}]`),
            token: p.token || null};
        if (out.status >= 500) { F.crashes.push({label, url: out.url, status: out.status, body: flat(body, 300)}); out.body = flat(body, 600); }
        if (view) record(`${label}`, {...out, pageText: s && s.text ? flat(s.text.main, 8000) : null, screen: s});
        F.reads[label] = out;
        log(`[${app.name} ${label}] ${out.status} ${out.error || ''} sets ${out.sets.length}/${out.setCount} headers ${out.headers.length}: ${flat(out.sets.join(' | ') + ' ' + out.headers.join(' | '), 900)}`);
        return out;
    }
    await oai('a-listsets-before', A, 'verb=ListSets', {view: false});

    // ---- screens as A's manager
    const {page, close} = await launch(app);
    page.setDefaultTimeout(T);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: d.message()}); await d.dismiss().catch(() => {}); });
    const tabOf = (ctx) => new SectionsTab(page, ctx, {locale: 'en'});
    async function editAbbrev(ctx, title, values, label) {
        const tab = tabOf(ctx);
        await tab.goto();
        const win = await tab.openEdit(title);
        const before = {};
        for (const k of Object.keys(values)) before[k] = await win.box(k).inputValue().catch(() => null);
        record(`${label}-window`, await screen(page));
        for (const [k, v] of Object.entries(values)) {
            if (k !== 'abbrev[en]') await win.box('abbrev[en]').click();
            await win.type(k, v);
        }
        const r = await win.saveAndClose();
        const s = await screen(page);
        record(`${label}-saved`, s);
        return {title, before, typed: values, status: r.status(), notices: s.notices, rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x))};
    }
    async function readAbbrev(ctx, title, label, {reload = false} = {}) {
        const tab = tabOf(ctx);
        if (reload) { await tab.goto(); await page.reload(); await tab.openTab(); } else await tab.goto();
        const win = await tab.openEdit(title);
        const v = {en: await win.box('abbrev[en]').inputValue().catch(() => null), fr_CA: await win.box('abbrev[fr_CA]').inputValue().catch(() => null)};
        record(label, await screen(page));
        await win.cancel();
        return v;
    }
    async function unpublish(ctx, sid, label) {
        const w = WORDS[app.name].unpublish;
        await page.goto(app.url(`/index.php/${ctx}/en/dashboard/editorial?workflowSubmissionId=${sid}`));
        await idle(page).catch(() => {});
        const button = page.getByRole('dialog').getByRole('button', {name: w, exact: true}).first();
        await button.waitFor({timeout: T});
        await sleep(1000);
        record(`${label}-workflow`, await screen(page));
        await button.click();
        const win = page.getByRole('dialog').filter({hasText: /Are you sure/}).last();
        await win.waitFor({timeout: T});
        const question = flat(await win.innerText(), 300);
        const resp = page.waitForResponse((x) => /\/unpublish/.test(x.url()) && x.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await win.getByRole('button', {name: w, exact: true}).click();
        const r = await resp;
        await idle(page).catch(() => {});
        await sleep(1000);
        record(`${label}-done`, await screen(page));
        return {status: r ? r.status() : null, question};
    }
    async function setSection(ctx, sid, title, label) {
        const w = WORDS[app.name];
        await page.goto(app.url(`/index.php/${ctx}/en/dashboard/editorial?workflowSubmissionId=${sid}`));
        await idle(page).catch(() => {});
        const nav = page.locator('[role="dialog"] nav');
        const entry = nav.locator('a, button').filter({hasText: new RegExp(`^\\s*${w.sectionPage}\\s*$`)}).last();
        await entry.waitFor({state: 'attached', timeout: T});
        await sleep(1000);
        if (!(await entry.isVisible())) await nav.locator('a, button').filter({hasText: /\d+\.\d+\s*$/}).last().click();
        await entry.click();
        await idle(page).catch(() => {});
        const sel = page.locator('select[name="sectionId"]').first();
        await sel.waitFor({state: 'visible', timeout: T});
        await sleep(800);
        record(`${label}-page`, await screen(page));
        const before = flat(await sel.locator('option:checked').innerText().catch(() => null));
        const options = (await sel.locator('option').allInnerTexts()).map((x) => flat(x));
        await sel.selectOption({label: title});
        const form = page.locator('form').filter({has: sel}).last();
        const saved = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await form.getByRole('button', {name: 'Save', exact: true}).click();
        const r = await saved;
        await idle(page).catch(() => {});
        await sleep(800);
        record(`${label}-saved`, await screen(page));
        return {before, options, chosen: title, status: r ? r.status() : null};
    }
    const step = async (name, fn) => {
        try { const r = await fn(); fact(name, r); return r; } catch (e) {
            fact(name, {error: flat(e.message, 500)});
            try { record(`err-${name.replace(/[^a-z0-9]+/gi, '-')}`, await screen(page)); await shot(page, `err-${name.replace(/[^a-z0-9]+/gi, '-')}`); } catch (x) { /* none */ }
            return null;
        }
    };

    try {
        await signIn(page, mA, {contextPath: A});
        await step('sections-tab', async () => {
            const tab = tabOf(A);
            await tab.goto();
            record('a-sections-tab', await screen(page));
            await shot(page, 'a-sections-tab');
            await loc(page, 'Sections tab: a row\'s arrow (Edit/Delete)', tab.row('Zero Notes').locator('a.show_extras'));
            return {rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x))};
        });
        // "0": the save read on the same page, after a reopen and after a reload
        await step('edit Zero Notes -> 0', () => editAbbrev(A, 'Zero Notes', {'abbrev[en]': '0'}, 'a-edit-zero'));
        await step('reread Zero Notes (same page)', () => readAbbrev(A, 'Zero Notes', 'a-reread-zero'));
        await step('reread Zero Notes (after reload)', () => readAbbrev(A, 'Zero Notes', 'a-reread-zero-reload', {reload: true}));
        await step('edit Plus Notes -> +', () => editAbbrev(A, 'Plus Notes', {'abbrev[en]': '+'}, 'a-edit-plus'));
        await step('reread Plus Notes (after reload)', () => readAbbrev(A, 'Plus Notes', 'a-reread-plus-reload', {reload: true}));
        await step('edit Gone Notes -> @', () => editAbbrev(A, 'Gone Notes', {'abbrev[en]': '@'}, 'a-edit-gone'));
        await step('edit Twin Notes -> ART (the abbreviation of "Articles")', () => editAbbrev(A, 'Twin Notes', {'abbrev[en]': 'ART'}, 'a-edit-twin'));
        await step(`edit Collide Notes -> section-${ids.PLS}`, () => editAbbrev(A, 'Collide Notes', {'abbrev[en]': `section-${ids.PLS}`}, 'a-edit-collide'));
        // sweep: an emptied abbreviation, saved; then left unsaved with something changed
        await step('sweep: Articles abbreviation emptied, Save', async () => {
            const tab = tabOf(A);
            await tab.goto();
            const win = await tab.openEdit('Articles');
            await win.box('abbrev[en]').fill('');
            let sent = 0;
            const onReq = (r) => { if (r.method() === 'POST' && /section-grid\/update-section|updateSection/.test(r.url())) sent += 1; };
            page.on('request', onReq);
            await win.saveButton().click();
            await sleep(2500);
            await idle(page).catch(() => {});
            page.off('request', onReq);
            const s = await screen(page);
            record('a-sweep-empty-save', s);
            await shot(page, 'a-sweep-empty-save');
            await loc(page, 'Section window: the message under "Abbreviation"', win.fieldError('abbrev[en]'));
            const errors = (await win.visibleErrors().allInnerTexts()).map((x) => flat(x));
            const stillOpen = await win.form().isVisible();
            // leave it with the box changed and unsaved
            await win.box('abbrev[en]').fill('XYZ');
            await win.box('title[en]').click();
            const d0 = dialogs.length;
            await win.cancel().catch(async () => { await page.keyboard.press('Escape'); });
            await sleep(800);
            const after = await readAbbrev(A, 'Articles', 'a-sweep-articles-after-cancel');
            return {saveRequests: sent, errors, stillOpen, dialogText: flat(s.text.dialog, 400), leaveDialogs: dialogs.slice(d0), abbrevAfterCancel: after};
        });
        await step('create section Plus Two (+)', async () => {
            const tab = tabOf(A);
            await tab.goto();
            const win = await tab.openAdd();
            record('a-create-window', await screen(page));
            await win.type('title[en]', 'Plus Two');
            await win.type('abbrev[en]', '+');
            if (!isOJS) await win.type('path', 'plustwo');
            const r = await win.saveAndClose();
            const s = await screen(page);
            record('a-create-saved', s);
            return {status: r.status(), notices: s.notices, rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x))};
        });
        ids.TWO = secId(A, 'Plus Two');
        // none saved (an upgraded install's section): the rows removed on the scratch journal
        fact('sql: Bare Notes abbrev rows deleted', sql(app, `delete from section_settings where section_id=${ids.NON} and setting_name='abbrev' returning locale, setting_value`));
        await step('Bare Notes window (no abbreviation)', async () => {
            const tab = tabOf(A);
            await tab.goto();
            const win = await tab.openEdit('Bare Notes');
            const v = await win.box('abbrev[en]').inputValue();
            record('a-bare-window', await screen(page));
            await win.saveButton().click();
            await sleep(2500);
            const errors = (await win.visibleErrors().allInnerTexts()).map((x) => flat(x));
            const stillOpen = await win.form().isVisible();
            record('a-bare-save', await screen(page));
            if (stillOpen) await win.cancel().catch(() => page.keyboard.press('Escape'));
            return {abbrevBox: v, errorsOnSave: errors, stillOpen};
        });
        F.sectionsA = secRows(A);

        // deleted records (stored with the set name of the moment)
        for (const k of ['a2', 'z2', 'p2', 'g1']) await step(`unpublish ${k}`, () => unpublish(A, S[k], `a-unpub-${k}`));
        await step('g1 moved to Articles', () => setSection(A, S.g1, 'Articles', 'a-g1-section'));
        await step('delete Gone Notes', async () => {
            const tab = tabOf(A);
            await tab.goto();
            const win = await tab.openDelete('Gone Notes');
            const question = flat(await win.root().innerText().catch(() => null));
            record('a-delete-gone-window', await screen(page));
            const r = await tab.confirm(win);
            const s = await screen(page);
            record('a-delete-gone-done', s);
            return {question, status: r.status(), notices: s.notices, rows: (await tab.titleCells().allInnerTexts()).map((x) => flat(x))};
        });
        F.tombstones = sql(app, `select dot.data_object_id, dot.set_spec, dot.set_name from data_object_tombstones dot where dot.data_object_id in (${[S.a2, S.z2, S.p2, S.g1].join(',')}) order by 1`);

        // B: the abbreviation per language
        await signIn(page, mB, {contextPath: B});
        await step('B edit Zero Bi -> en 0, fr_CA ZF', () => editAbbrev(B, 'Zero Bi', {'abbrev[en]': '0', 'abbrev[fr_CA]': 'ZF'}, 'b-edit-zero'));
        await step('B edit Plus Bi -> en +, fr_CA PF', () => editAbbrev(B, 'Plus Bi', {'abbrev[en]': '+', 'abbrev[fr_CA]': 'PF'}, 'b-edit-plus'));
        F.sectionsB = secRows(B);
    } finally {
        await close();
    }

    // ---- reads (signed out)
    const sp = (k) => `${A}:section-${ids[k]}`;
    try {
        const idf = parseOai(await (await V.request.get(cu(A, 'verb=Identify'))).text());
        const rid = idf.identify && idf.identify.repositoryIdentifier;
        F.repositoryIdentifier = rid;
        const kind = isOJS ? 'article' : 'preprint';
        await oai('a-listsets', A, 'verb=ListSets');
        await shot(V, 'a-listsets');
        await oai('a-listidentifiers', A, 'verb=ListIdentifiers&metadataPrefix=oai_dc');
        await oai('a-listrecords', A, 'verb=ListRecords&metadataPrefix=oai_dc');
        for (const [k, set] of [['art', `${A}:ART`], ['zero', sp('ZRO')], ['plus', sp('PLS')], ['bare', sp('NON')], ['gone', sp('GON')], ['two', sp('TWO')],
            ['collide', sp('PLS')], ['ed', `${A}:ED`], ['journal', A], ['raw0', `${A}:0`], ['rawplus', `${A}:%2B`], ['rawcol', `${A}:COL`], ['nope', `${A}:section-999999`],
            ['other', `${B}:section-${ids.PB}`], ['otherpk', 'publicknowledge']]) {
            if (k === 'collide') continue;
            await oai(`a-li-set-${k}`, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${set}`);
            if (['zero', 'plus', 'bare', 'gone', 'raw0'].includes(k)) await oai(`a-lr-set-${k}`, A, `verb=ListRecords&metadataPrefix=oai_dc&set=${set}`);
        }
        await shot(V, 'a-lr-set-raw0');
        // Rule 9d / A20 with a fallback set and the control
        for (const [k, set] of [['plus', sp('PLS')], ['zero', sp('ZRO')], ['art', `${A}:ART`]]) {
            await oai(`a-li-set-${k}-from2030`, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${set}&from=2030-01-01`);
            await oai(`a-li-set-${k}-until2020`, A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${set}&until=2020-01-01`);
        }
        await oai('a-li-journal-from2030', A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${A}&from=2030-01-01`);
        // GetRecord
        for (const k of ['p1', 'p2', 'z2', 'n1', 'c1', 'g1', 't1']) await oai(`a-getrecord-${k}`, A, `verb=GetRecord&metadataPrefix=oai_dc&identifier=oai:${rid}:${kind}/${S[k]}`);
        await shot(V, 'a-getrecord-g1');
        // the ListSets view's links of the "Plus Notes" block, pressed
        await V.goto(cu(A, 'verb=ListSets'));
        await idle(V).catch(() => {});
        const block = V.locator('div.oaiSet, .oaiSet, table').filter({hasText: sp('PLS')}).last();
        for (const link of ['Records', 'Identifiers']) {
            await V.goto(cu(A, 'verb=ListSets'));
            await idle(V).catch(() => {});
            const l = V.locator('a').filter({hasText: new RegExp(`^${link}$`)}).and(V.locator(`a[href*="set=${encodeURIComponent(sp('PLS'))}"], a[href*="set=${sp('PLS')}"]`)).first();
            const n = await l.count();
            await loc(V, `ListSets view: the "${link}" link of a fallback set's block`, l);
            if (!n) { fact(`press ${link} of ${sp('PLS')}`, {found: 0, blockText: flat(await block.innerText().catch(() => null), 400)}); continue; }
            const href = await l.getAttribute('href');
            await l.click();
            await V.waitForLoadState('load').catch(() => {});
            await idle(V).catch(() => {});
            const s = await screen(V);
            record(`a-press-${link.toLowerCase()}-plus`, s);
            fact(`press ${link} of ${sp('PLS')}`, {href, landed: V.url().replace(app.baseURL, ''), text: flat(s.text.main, 900)});
        }
        // the record view's setSpec links of a fallback record (GetRecord p1)
        await V.goto(cu(A, `verb=GetRecord&metadataPrefix=oai_dc&identifier=oai:${rid}:${kind}/${S.p1}`));
        await idle(V).catch(() => {});
        {
            const l = V.locator(`a[href*="set=${sp('PLS')}"], a[href*="set=${encodeURIComponent(sp('PLS'))}"]`).filter({hasText: /^Records$/}).first();
            const n = await l.count();
            if (n) {
                const href = await l.getAttribute('href');
                await l.click();
                await V.waitForLoadState('load').catch(() => {});
                await idle(V).catch(() => {});
                const s = await screen(V);
                record('a-press-record-setspec-records', s);
                fact('press setSpec Records on GetRecord p1', {href, landed: V.url().replace(app.baseURL, ''), text: flat(s.text.main, 900)});
            } else fact('press setSpec Records on GetRecord p1', {found: 0});
        }
        // site-wide
        await oai('site-listsets', 'index', 'verb=ListSets');
        for (const [k, set] of [['plus', sp('PLS')], ['zero', sp('ZRO')], ['bare', sp('NON')], ['gone', sp('GON')], ['art', `${A}:ART`], ['b-plus', `${B}:section-${ids.PB}`], ['b-zf', `${B}:ZF`], ['b-zero', `${B}:section-${ids.ZB}`]]) {
            await oai(`site-li-set-${k}`, 'index', `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${set}`);
        }
        await oai('site-lr-set-plus', 'index', `verb=ListRecords&metadataPrefix=oai_dc&set=${sp('PLS')}`);
        await oai('site-li-set-plus-from2030', 'index', `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${sp('PLS')}&from=2030-01-01`);
        await oai('site-getrecord-p2', 'index', `verb=GetRecord&metadataPrefix=oai_dc&identifier=oai:${rid}:${kind}/${S.p2}`);
        // ListSets paging at the site-wide address (line 81's resumptionToken)
        const site = F.reads['site-listsets'];
        if (site.token && site.token.value) {
            await oai('site-listsets-resume', 'index', `verb=ListSets&resumptionToken=${encodeURIComponent(site.token.value)}`);
        }
        await oai('a-listsets-badtoken', A, 'verb=ListSets&resumptionToken=nosuchtoken');
        // B, per language
        for (const loc2 of ['en', 'fr_CA']) {
            await oai(`b-${loc2}-listsets`, `${B}/${loc2}`, 'verb=ListSets');
            await oai(`b-${loc2}-listidentifiers`, `${B}/${loc2}`, 'verb=ListIdentifiers&metadataPrefix=oai_dc');
            for (const [k, set] of [['zf', `${B}:ZF`], ['zero', `${B}:section-${ids.ZB}`], ['pf', `${B}:PF`], ['plus', `${B}:section-${ids.PB}`]]) {
                await oai(`b-${loc2}-li-set-${k}`, `${B}/${loc2}`, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${set}`);
            }
        }
        // the repair: "Zero Notes" given a real abbreviation on screen; its earlier deleted record keeps section-{id} (A19)
        const p2 = await launch(app);
        try {
            const pg = p2.page;
            pg.setDefaultTimeout(T);
            await signIn(pg, mA, {contextPath: A});
            const tab = new SectionsTab(pg, A, {locale: 'en'});
            await tab.goto();
            const win = await tab.openEdit('Zero Notes');
            await win.type('abbrev[en]', 'ZN');
            const r = await win.saveAndClose();
            const sc = await screen(pg);
            record('a-repair-zero-saved', sc);
            fact('repair: Zero Notes -> ZN', {status: r.status(), notices: sc.notices});
        } finally {
            await p2.close();
        }
        await oai('a-repair-listsets', A, 'verb=ListSets');
        await oai('a-repair-li-set-zn', A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${A}:ZN`);
        await oai('a-repair-li-set-zero', A, `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${sp('ZRO')}`);
        await oai('a-repair-li', A, 'verb=ListIdentifiers&metadataPrefix=oai_dc');
        await oai('site-repair-li-set-zero', 'index', `verb=ListIdentifiers&metadataPrefix=oai_dc&set=${sp('ZRO')}`);
    } catch (e) {
        F.error = flat(e.stack || e.message, 1500);
        log('ERROR', F.error);
    } finally {
        await viewer.close();
    }
    F.dialogs = dialogs;
    F.serverLog = srv.since(from, {only: `/${t}`}).filter((l) => !/latest version info/.test(l)).slice(0, 30);
    record('s14-facts', F);
    note(`ccS13144 [${app.name}] (${process.env.PROBE_RUN || '-'}) sets.js: SectionsTab(page, ctx, {locale:'en'}).openEdit(title) + win.type('abbrev[en]', …) saves "0"/"+" on a scratch journal; the French twin box needs the English box clicked first; the OAI XSL view is read with screen() on a separate signed-out launch(app), raw XML via V.request.get().`);
});

// OMP, read only: a press's sets are its series; the series window has no "Abbreviation".
async function ompControl(app) {
    const t = tag('u19s14');
    const m = `${t}mgr`;
    const F = {app: app.name, steps: {}, reads: {}};
    await app.api.createContext({tag: t, users: [{username: m, roles: ['manager']}], series: [{path: 'ser1', title: 'Series One'}]});
    const {page, close} = await launch(app);
    try {
        await signIn(page, m, {contextPath: t});
        const {SectionsTab} = require('../../../pages/SectionsPages.js');
        const tab = new SectionsTab(page, t, {tab: 'Series', addLabel: 'Add Series', locale: 'en'});
        await tab.goto();
        record('omp-series-tab', await screen(page));
        const win = await tab.openEdit('Series One');
        const s = await screen(page);
        record('omp-series-window', s);
        await shot(page, 'omp-series-window');
        F.steps.seriesWindow = {
            boxes: await win.form().locator('input[name], textarea[name], select[name]').evaluateAll((els) => els.map((e) => e.getAttribute('name')).filter((n) => !/^(csrfToken|seriesId)$/.test(n))),
            abbrevBoxes: await win.form().locator('[name^="abbrev"]').count(),
            labels: (await win.form().locator('label').allInnerTexts()).map((x) => flat(x, 80)).filter(Boolean).slice(0, 40),
        };
        await win.cancel();
        for (const [k, ctx, qs] of [['scratch-listsets', t, 'verb=ListSets'], ['pk-listsets', 'publicknowledge', 'verb=ListSets'],
            ['pk-li-set-monographs', 'publicknowledge', 'verb=ListIdentifiers&metadataPrefix=oai_dc&set=publicknowledge:monographs'],
            ['pk-li', 'publicknowledge', 'verb=ListIdentifiers&metadataPrefix=oai_dc'],
            ['pk-li-set-section1', 'publicknowledge', 'verb=ListIdentifiers&metadataPrefix=oai_dc&set=publicknowledge:section-1']]) {
            await signOutView(page, app);
            const url = app.url(`/index.php/${ctx}/oai?${qs}`);
            const resp = await page.goto(url);
            await idle(page).catch(() => {});
            const sc = await screen(page);
            const r = await page.request.get(url);
            const p = parseOai(await r.text());
            const out = {status: r.status(), viewStatus: resp && resp.status(), error: p.error ? `${p.error.code}: ${p.error.message}` : null,
                sets: (p.sets || []).map((x) => `${x.spec} = ${x.name}`), headers: (p.headers || []).slice(0, 30).map((h) => `${h.deleted ? 'DELETED ' : ''}${h.identifier} [${h.setSpecs.join(', ')}]`), headerCount: (p.headers || []).length};
            record(`omp-${k}`, {...out, screen: sc});
            F.reads[k] = out;
            log(`[omp ${k}]`, flat(JSON.stringify(out), 900));
        }
    } catch (e) {
        F.error = flat(e.stack || e.message, 1200);
        log('ERROR', F.error);
    } finally {
        await close();
    }
    record('s14-omp-facts', F);
}

let signedOut = false;
async function signOutView(page, app) {
    if (signedOut) return;
    const {signOut} = require('../../../probe');
    await signOut(page).catch(() => {});
    signedOut = true;
}
