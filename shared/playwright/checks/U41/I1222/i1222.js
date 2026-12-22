// U41 claim check I1222 (incidentals row 2026-12-21, from the U20 claim check I1221): which language's "Preferred
// Public Name" (PPN) a reader's page, and the workflow's Contributors page, shows for a contributor who has one saved
// in one language only, in both, or in none. Spec: docs/specs/U41-contributors-and-affiliations.md, Fields row
// "Preferred Public Name", Rules 3, 7, 14, 15 (and OMP1, OMP2 for the names a press's book page prints).
// Records; asserts nothing: the reader judges.
//
// One run per app (one process per app), on a scratch context of its own (tag i41i1222…; English and French as
// interface, form and submission languages; ORCID on; OJS a published issue). People: manager {t}m, assigned section
// editor {t}s, assigned copyeditor {t}c (OJS, OMP), reader {t}r, author {t}a "Quilla Brandt" (names in English).
// Published items, all by {t}a:
//   X  (English): Quilla (names en; PPN en only; a typed affiliation, a bio, an unauthenticated ORCID iD),
//      Tomas Varga (names en, fr "Thomas Vargas"; PPN en only; a registry-picked affiliation, the browser's registry
//      answer routed), Nadia Okoro (names en; PPN fr only), Lior Halden (names en; PPN en and fr). On OMP a chapter
//      with its own page by Quilla and Nadia.
//   F  (French): Quilla (her names copied from the account; PPN en only), Basile Fournier (names fr; PPN fr only).
//   Y  (OMP, English, five contributors): Quilla (an affiliation, PPN en only), Tomas (no affiliation, PPN en only).
//   V  (OMP, Edited Volume): Quilla as "Volume editor" (PPN en only), Tomas an author.
// Phases: s0 (every reader page before any PPN); edit (the manager saves the names through "Edit" on the published
// items; the list on the same page and after a reload; one "Edit" left with a French PPN typed and unsaved); s1
// (every reader page signed out in English and French: landing pages, book chapter, issue / catalog / archive,
// home, search; X's landing page as the Reader and the manager); wf (the Contributors page in the interface in
// English and in French: rows, "Edit", Delete confirmation, "Order" arrows, "Preview", for the manager; rows and
// "Preview" for the section editor, the copyeditor, the author); s2 (Tomas's PPN emptied and saved: his row, X's page).
//
// Runs (per app, under the slot's lock, in the background; r1 then r2, each seeds afresh):
//   PROBE_FEATURE=U41 PROBE_AGENT=ccI1222 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U41/I1222/i1222.js                                             (omp, ops; r2)
// The rest of Rules 3, 7, 14, 15, 15a and scenario 6 (the "Abbreviated" leads, Anonymous in the Delete window and
// Preview, role names, CRediT, "Author Biographies" for two, OMP1, OMP2, the
// Anonymous credit) is read by the kept script ../SW20/sw20.js, parts reader, french, extra, form, order, run beside this one:
//   PART=reader,french,extra,form,order PROBE_FEATURE=U41 PROBE_AGENT=ccI1222 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U41/SW20/sw20.js                         (omp, ops; r2)
// and by affiliations.js in this folder (two affiliations' comma and order, the two ORCID icons), run the same way:
//     node bin/probe.js ojs shared/playwright/checks/U41/I1222/affiliations.js                (omp, ops; r1, r2)
// No env part and no input file. Outputs in .reports/U41/ccI1222/: i1222-facts-<run>-<app>.json (one key per read),
// i1222-NN-<step>-<run>-<app>.{json,png} (screens), the kit's run record. Never in CI.
const {forEachApp, launch, signIn, screen, shot, record, loc, idle, sql, tag, note, drainJobs} = require('../../../probe');
const {waitForEditorReady} = require('../../../support/richtext.js');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const SFU = {ror: 'https://ror.org/0213rcc28', name: 'Simon Fraser University', country: 'Canada'};
const LANGS = ['en', 'fr_CA'];

forEachApp(async (app) => {
    const run = process.env.PROBE_RUN || 'r0';
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp', isOPS = app.name === 'ops';
    const facts = {run, app: app.name};
    const fact = (k, v) => { facts[k] = v; record('i1222-facts', facts); console.log(`[i1222 ${run} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 1500)}`); };
    let n = 0;
    const snap = async (page, name) => {
        const k = `i1222-${String(++n).padStart(2, '0')}-${name}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 300)}; }
        record(k, s);
        await shot(page, k).catch(() => {});
        return s;
    };
    const step = async (key, fn) => {
        try { await fn(); } catch (e) { fact(`${key} ERROR`, flat(e.stack || e.message, 900)); }
    };

    // ================================================================== seed
    const t = tag('i41i1222');
    const user = (k, roles, givenName, familyName) => ({username: `${t}${k}`, roles, givenName, familyName, email: `${t}${k}@mail.test`});
    await app.api.createContext({
        tag: t, orcid: {},
        context: {name: `U41 I1222 ${t}`, acronym: 'I1222', primaryLocale: 'en', supportedLocales: LANGS, supportedFormLocales: LANGS, supportedSubmissionLocales: LANGS},
        users: [user('m', ['manager'], 'Mona', 'Manager'), user('s', ['sectionEditor'], 'Sid', 'Subeditor'), user('r', ['reader'], 'Rae', 'Reader'),
            user('a', ['author'], 'Quilla', 'Brandt'), ...(isOPS ? [] : [user('c', ['copyeditor'], 'Cora', 'Copy')])],
        ...(isOJS ? {issues: [{volume: 1, number: 1, year: 2026, published: true}]} : {}),
    });
    const person = (g, f, k) => ({givenName: g, familyName: f, email: `${t}${k}@mail.test`, country: 'CA'});
    const TOMAS = person('Tomas', 'Varga', 'tv'), NADIA = person('Nadia', 'Okoro', 'no'), LIOR = person('Lior', 'Halden', 'lh');
    const mk = async (key, extra) => {
        const r = await app.api.createSubmission({
            tag: `${t}${key.toLowerCase()}`, context: t, submitter: `${t}a`, submitted: true, published: true, abstract: 'An abstract.',
            participants: [{username: `${t}s`, role: 'sectionEditor'}, ...(isOPS ? [] : [{username: `${t}c`, role: 'copyeditor'}])],
            ...(isOJS ? {issue: {volume: 1, number: 1, year: 2026}} : {}), ...extra,
        });
        return {sid: r.submissionId, pid: r.publicationId || Number(sql(app, `select max(publication_id) from publications where submission_id=${r.submissionId}`)), chapters: r.chapters};
    };
    const I = {};
    I.X = await mk('X', {title: `Tidewords item X ${t}`, contributors: [TOMAS, NADIA, LIOR], author: {orcid: 'https://orcid.org/0000-0002-1825-0097', orcidIsVerified: false},
        ...(isOMP ? {chapters: [{title: 'Chapter by two', page: true, authors: [`${t}a`, NADIA.email]}]} : {})});
    I.F = await mk('F', {locale: 'fr_CA', title: {fr_CA: `Tidewords item F ${t}`}, abstract: {fr_CA: 'Un résumé.'}, contributors: [person('Basile', 'Fournier', 'bf')]});
    if (isOMP) {
        I.Y = await mk('Y', {title: `Tidewords item Y ${t}`, contributors: [TOMAS, NADIA, LIOR, person('Uma', 'Rios', 'ur')]});
        I.V = await mk('V', {title: `Tidewords item V ${t}`, contributors: [TOMAS], workType: 'editedVolume'});
    }
    const names = (pid) => sql(app, `select a.seq, a.author_id, s.setting_name, s.locale, s.setting_value from authors a join author_settings s on s.author_id = a.author_id where a.publication_id=${pid} and s.setting_name in ('givenName','familyName','preferredPublicName') and s.setting_value <> '' order by a.seq, a.author_id, s.setting_name, s.locale`).split('\n').filter(Boolean);
    fact('seed', {t, I, X: names(I.X.pid), F: names(I.F.pid)});
    const E = (rest = '') => app.url(`/index.php/${t}${rest}`);
    const landing = {ojs: 'article/view', omp: 'catalog/book', ops: 'preprint/view'}[app.name];
    const LISTLINE = '.obj_article_summary .authors, .obj_monograph_summary .author, .obj_preprint_summary .authors';

    // ================================================================== reader pages
    const texts = (page, sel) => page.locator(sel).evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
    const readItem = async (page, label, key, lang, rest = '') => {
        const r = await page.goto(E(`/${lang}/${landing}/${I[key].sid}${rest}`));
        await idle(page);
        await sleep(400);
        const s = await snap(page, `${label}-${key}${rest ? '-chapter' : ''}-${lang}`);
        return {
            status: r ? r.status() : null, url: page.url().replace(/^https?:\/\/[^/]+/, ''), lang: await page.locator('html').getAttribute('lang'),
            names: await texts(page, 'ul.authors > li > .name, .item.authors .label'),
            block: (await texts(page, '.item.authors')).map((x) => x.slice(0, 700)),
            bios: await texts(page, '.item.author_bios'),
            chapterAuthors: await texts(page, '.item.chapters .authors'),
            rorLinks: await page.locator('.item.authors a[href*="ror.org"]').evaluateAll((a) => a.map((x) => ({href: x.getAttribute('href'), text: x.innerText.trim(), label: x.getAttribute('aria-label')}))).catch(() => []),
            orcid: await page.locator('.item.authors .orcid').evaluateAll((a) => a.map((x) => ({text: x.innerText.trim(), icon: x.querySelector('svg') ? x.querySelector('svg').getAttribute('class') : null}))).catch(() => []),
            notices: s.notices,
        };
    };
    const readListings = async (page, label, lang) => {
        const out = {};
        const list = {ojs: '/issue/current', omp: '/catalog', ops: '/preprints'}[app.name];
        for (const [k, p] of [['listing', list], ['home', '/index'], ['search', '/search?query=Tidewords']]) {
            await page.goto(E(`/${lang}${p}`));
            await idle(page); await sleep(300);
            await snap(page, `${label}-${k}-${lang}`);
            out[k] = await page.locator('.obj_article_summary, .obj_monograph_summary, .obj_preprint_summary').evaluateAll((els) => els.map((e) => {
                const f = (x) => (x ? x.innerText.replace(/\s+/g, ' ').trim() : null);
                return {title: (f(e.querySelector('.title')) || '').replace(/^.*(item \w).*$/, '$1'), authors: f(e.querySelector('.authors, .author'))};
            })).catch(() => []);
        }
        return out;
    };
    const readers = async (label, {listings = true, items = Object.keys(I)} = {}) => {
        const {page, close} = await launch(app);
        try {
            for (const lang of LANGS) {
                for (const k of items) {
                    fact(`${label} ${k} ${lang}`, await readItem(page, label, k, lang));
                    if (isOMP && k === 'X') fact(`${label} X chapter ${lang}`, await readItem(page, label, k, lang, `/chapter/${I.X.chapters[0].id}`));
                }
                if (listings) fact(`${label} listings ${lang}`, await readListings(page, label, lang));
            }
        } finally { await close(); }
    };
    await step('drain', async () => { const d = await drainJobs(app); fact('drain', flat(JSON.stringify(d) || 'done', 200)); });
    await step('s0', () => readers('s0'));

    // ================================================================== the workflow's Contributors page
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300)}); await (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
    await page.route('https://api.ror.org/**', (route) => {
        const q = decodeURIComponent(route.request().url()).toLowerCase();
        const items = q.includes('simon') ? [{id: SFU.ror, names: [{lang: 'en', types: ['ror_display', 'label'], value: SFU.name}], status: 'active', locations: [{geonames_details: {country_name: SFU.country}}]}] : [];
        return route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: JSON.stringify({items})});
    });
    const panel = () => page.locator('.listPanel--contributor, .contributorsListPanel').first();
    const openList = async (key, {lang = 'en', author = false} = {}) => {
        await page.goto(E(`/${lang}/dashboard/${author ? 'mySubmissions' : 'editorial'}?workflowSubmissionId=${I[key].sid}&workflowMenuKey=publication_${I[key].pid}_contributors`));
        await idle(page);
        await panel().locator('.listPanel__item').first().waitFor({timeout: T}).catch(() => {});
        await idle(page); await sleep(500);
    };
    const readList = () => panel().evaluate((el) => {
        const vis = (x) => !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length);
        const name = (b) => (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim();
        const items = [...el.querySelectorAll('.listPanel__item')];
        return {header: [...el.querySelectorAll('button')].filter((b) => vis(b) && !items.some((i) => i.contains(b))).map(name),
            rows: items.filter(vis).map((i) => ({title: [...i.querySelectorAll('.listPanel__itemTitle')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()).join(' | '),
                badges: [...i.querySelectorAll('.pkpBadge')].filter(vis).map((b) => b.innerText.trim()), buttons: [...i.querySelectorAll('button')].filter(vis).map(name)}))};
    }).catch((e) => ({error: flat(e.message, 200)}));
    const titles = async () => { const l = await readList(); return l.rows ? l.rows.map((r) => r.title) : l; };
    /** The contributor window of the row at `i` (the row's buttons end "Edit", "Delete" in every language). */
    const openEdit = async (i) => {
        const buttons = panel().locator('.listPanel__item').nth(i).locator('button');
        await buttons.nth((await buttons.count()) - 2).click({timeout: T});
        const d = page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();
        await d.waitFor({timeout: T});
        await idle(page); await sleep(500);
        return d;
    };
    /** Show a language's boxes: the submission's own language shows on opening, the other after its button. */
    const showLang = async (d, l) => {
        if (!(await d.locator(`input[name="preferredPublicName-${l}"]`).isVisible())) {
            await d.getByRole('button', {name: l === 'en' ? /^English/ : /^French/}).first().click({timeout: T});
            await sleep(400);
        }
    };
    const fields = (d) => d.evaluate((el) => Object.fromEntries(['givenName', 'familyName', 'preferredPublicName'].flatMap((f) => ['en', 'fr_CA'].map((l) => {
        const x = el.querySelector(`[name="${f}-${l}"]`); return [`${f}-${l}`, x ? x.value : null];
    }))));
    const saveForm = async (d) => {
        const country = d.locator('select[name="country"]');
        if ((await country.inputValue().catch(() => null)) === '') await country.selectOption('CA');
        const resp = page.waitForResponse((r) => /\/contributors/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
        await d.locator('button').filter({hasText: /^\s*(Save|Enregistrer|Sauvegarder)\s*$/}).last().click();
        const r = await resp;
        await d.waitFor({state: 'detached', timeout: 10_000}).catch(() => {});
        await idle(page); await sleep(500);
        const open = await d.isVisible().catch(() => false);
        const out = {status: r ? r.status() : null, open};
        if (open) out.errors = flat((await d.locator('.pkpFieldError, .pkpFormErrors').allInnerTexts().catch(() => [])).join(' | '), 400);
        return out;
    };
    const addInstitution = async (d, text, typed) => {
        const f = d.locator('#contributor-affiliations');
        const s = f.locator('input.pkpAutosuggest__input');
        await s.click(); await s.pressSequentially(text, {delay: 20});
        await sleep(1200); await idle(page);
        const opts = f.locator('li.autosuggest__results-item').filter({hasText: text});
        await (typed ? opts.first() : opts.last()).click();
        await sleep(300);
        await f.getByRole('button', {name: 'Add', exact: true}).click();
        await sleep(1500); await idle(page);
        const err = page.getByRole('dialog').last().getByRole('button', {name: 'OK', exact: true});
        let error = null;
        if (await err.isVisible().catch(() => false)) { error = flat(await page.getByRole('dialog').last().innerText(), 200); await err.click(); await sleep(600); }
        return {rows: (await texts(page, '#contributor-affiliations tbody tr')).map((x) => x.slice(0, 100)), error};
    };
    const edit = async (key, i, values, {aff, bio, role} = {}) => {
        const d = await openEdit(i);
        const out = {before: await fields(d)};
        for (const [k, v] of Object.entries(values)) {
            await showLang(d, k.split('-')[1]);
            await d.locator(`input[name="${k}"]`).fill(v);
        }
        if (aff) out.aff = await addInstitution(d, aff.text, aff.typed);
        if (bio) {
            await waitForEditorReady(page, 'contributor-biography-control-en');
            await page.frameLocator('iframe[id="contributor-biography-control-en_ifr"]').locator('body').click();
            await page.keyboard.type(bio); await page.keyboard.press('Tab');
        }
        if (role) for (const [name, on] of Object.entries(role)) await d.getByRole('checkbox', {name, exact: true}).setChecked(on);
        await snap(page, `edit-${key}-${i}`);
        out.save = await saveForm(d);
        out.samePage = await titles();
        fact(`edit ${key} row ${i}${Object.values(values).includes('') ? ' (emptied)' : ''}`, out);
        if (out.save.open) { await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {}); await sleep(700); }
    };
    const ILSE = {'preferredPublicName-en': 'Dr. Ilse Moravec'}, XAVIER = {'preferredPublicName-en': 'Prof. Tomas Xavier'};
    try {
        await signIn(page, `${t}m`, {contextPath: t});
        await step('edit X', async () => {
            await openList('X');
            await snap(page, 'wf-X-before');
            fact('X list before', await readList());
            await loc(page, 'workflow Contributors: a row\'s Edit button (last but one)', panel().locator('.listPanel__item').first().locator('button'));
            await edit('X', 0, ILSE, {aff: {text: 'Harbour Institute', typed: true}, bio: 'Bio of the first contributor.'});
            await edit('X', 1, {'givenName-fr_CA': 'Thomas', 'familyName-fr_CA': 'Vargas', ...XAVIER}, {aff: {text: SFU.name, typed: false}});
            await edit('X', 2, {'preferredPublicName-fr_CA': 'Mme Nadine Okoro-Lys'});
            await edit('X', 3, {'preferredPublicName-en': 'Dr. Lior Hale', 'preferredPublicName-fr_CA': 'Docteur Lior Halde'});
            // left once with a change unsaved
            const d = await openEdit(0);
            await showLang(d, 'fr_CA');
            await loc(page, 'contributor Edit window: Preferred Public Name box (French)', d.locator('input[name="preferredPublicName-fr_CA"]'));
            await d.locator('input[name="preferredPublicName-fr_CA"]').fill('Nom non enregistré');
            await d.locator('input[name="preferredPublicName-fr_CA"]').blur();
            const dl = dialogs.length;
            await d.getByRole('button', {name: 'Close', exact: true}).first().click();
            await sleep(1000);
            const s = await snap(page, 'wf-X-left-unsaved');
            fact('X left unsaved', {dialogs: dialogs.slice(dl), notices: s.notices, windowOpen: await d.isVisible().catch(() => false), rows: await titles()});
            await openList('X');
            await snap(page, 'wf-X-after-reload');
            fact('X list after reload', await readList());
            const again = await openEdit(0);
            fact('X row 0 Edit after reload', await fields(again));
            await again.getByRole('button', {name: 'Close', exact: true}).first().click(); await sleep(700);
        });
        await step('edit F', async () => {
            await openList('F');
            await snap(page, 'wf-F-before');
            fact('F list before', await readList());
            await edit('F', 0, ILSE);
            await edit('F', 1, {'preferredPublicName-fr_CA': 'Dr Basile Roy'});
            await openList('F');
            fact('F list after reload', await readList());
        });
        if (isOMP) {
            await step('edit Y', async () => {
                await openList('Y');
                await edit('Y', 0, ILSE, {aff: {text: 'Harbour Institute', typed: true}});
                await edit('Y', 1, XAVIER);
            });
            await step('edit V', async () => {
                await openList('V');
                await edit('V', 0, ILSE, {role: {'Volume editor': true, Author: false}});
            });
        }
        fact('stored', Object.fromEntries(Object.entries(I).map(([k, v]) => [k, names(v.pid)])));

        // -------------------------------------------------------------- s1: the reader pages
        await step('s1', () => readers('s1'));
        await step('s1 roles', async () => {
            for (const who of ['r', 'm']) {
                const R = await launch(app);
                try {
                    await signIn(R.page, `${t}${who}`, {contextPath: t});
                    for (const lang of LANGS) fact(`s1 X ${lang} as ${who}`, await readItem(R.page, `s1-as-${who}`, 'X', lang));
                } finally { await R.close(); }
            }
        });

        // -------------------------------------------------------------- wf: the workflow in each interface language
        const preview = async (name) => {
            const l = await readList();
            const header = panel().locator('button').filter({visible: true});
            await header.nth(l.header.findIndex((x) => /^(Preview|Aperçu)$/.test(x))).click({timeout: T});
            const pv = page.getByRole('dialog').filter({has: page.locator('table')}).last();
            await pv.locator('tr').nth(2).waitFor({timeout: T}).catch(() => {});
            await idle(page);
            await snap(page, `${name}-preview`);
            const dlg = page.getByRole('dialog').last();
            const rows = await dlg.locator('tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('th, td')].map((c) => c.innerText.replace(/\s+/g, ' ').trim())));
            await dlg.getByRole('button', {name: /^(Close|Fermer)$/}).first().click({timeout: T});
            await panel().locator('button').first().waitFor({timeout: T});
            await sleep(1000);
            return rows;
        };
        await step('wf manager', async () => {
            await signIn(page, `${t}m`, {contextPath: t});
            for (const key of ['X', 'F']) for (const lang of LANGS) {
                await openList(key, {lang});
                await snap(page, `wf-m-${key}-${lang}`);
                fact(`wf m ${key} ${lang} list`, await readList());
                fact(`wf m ${key} ${lang} preview`, await preview(`wf-m-${key}-${lang}`));
                if (key !== 'X') continue;
                const out = {};
                for (const i of [0, 3]) {
                    await panel().locator('.listPanel__item').nth(i).locator('button').last().click({timeout: T});
                    await sleep(900);
                    const del = page.getByRole('dialog').last();
                    out[`delete ${i}`] = flat(await del.innerText().catch(() => null), 400);
                    if (i === 0) await snap(page, `wf-m-X-${lang}-delete`);
                    await del.getByRole('button', {name: /^(Cancel|Annuler)$/}).click({timeout: T});
                    await sleep(700);
                }
                await panel().locator('button').filter({visible: true}).first().click({timeout: T});
                await sleep(700);
                await snap(page, `wf-m-X-${lang}-order`);
                out.order = await panel().locator('button').evaluateAll((bs) => bs.filter((b) => b.getClientRects().length).map((b) => (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim()));
                await panel().getByRole('button', {name: /^(Cancel|Annuler)$/}).click({timeout: T}).catch(() => {});
                await sleep(500);
                fact(`wf m X ${lang} delete and order`, out);
            }
        });
        for (const who of ['s', ...(isOPS ? [] : ['c']), 'a']) await step(`wf ${who}`, async () => {
            await signIn(page, `${t}${who}`, {contextPath: t});
            for (const lang of LANGS) {
                await openList('X', {lang, author: who === 'a'});
                await snap(page, `wf-${who}-X-${lang}`);
                fact(`wf ${who} X ${lang}`, {list: await readList(), preview: await preview(`wf-${who}-X-${lang}`).catch((e) => flat(e.message, 200))});
            }
        });

        // -------------------------------------------------------------- s2: a name emptied
        await step('s2', async () => {
            await signIn(page, `${t}m`, {contextPath: t});
            await openList('X');
            await edit('X', 1, {'preferredPublicName-en': ''});
            await openList('X');
            await snap(page, 'wf-X-emptied-reload');
            fact('X list, row 1 emptied, after reload', await readList());
            await readers('s2', {listings: false, items: ['X']});
        });
        fact('browser dialogs', dialogs);
    } finally {
        await close();
    }
    if (run === 'r1') note(`I1222 [${app.name}]: the contributor "Edit" window's French boxes (input[name="preferredPublicName-fr_CA"]) show after its "French (Canada)" button (a French submission opens on French, with an "English" button); a published item's Contributors page saves them with no unpublish; the interface language comes from the address (/en/ or /fr_CA/ before dashboard/editorial), so a row's "Edit" is pressed by place (last button but one), not by name.`);
});
