// PR review check — pkp/pkp-lib#13924, "Localize full text editor and HTML, PDF representations":
// pkp-lib#13992 + ui-library#1079 + ojs#6204 (a body text per language in one file, a language bar on "Body Text",
// the galleys exported in the language shown, the citation styles the CSL plugin enables). Drives OJS "Body Text":
//
//   PROBE_FEATURE=U48 PROBE_AGENT=pr13924 node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-13924/drive.js
//   LEGS=open,lang,…   runs only the named legs (state kept in state-ojs.json; delete it for a fresh seed)
//
// Legs (each on its own submission of journal J, English and French submission languages, plugins as a new
// journal has them, unless said):
//   open     a new body text: the language bar, the style select (value, options, greyed ones), the GET's
//            citationStyleIds and contentLocales, the CSL plugin's state in J
//   lang     English text saved, French chosen (empty?), French text saved, English back, a reload; each
//            language through the API; the stored file
//   dirty    unsaved English text, French chosen: the dialog; Cancel; then "Save and switch"
//   export   "Export" › HTML in French, then in English, then French again: the galleys (label, locale)
//   legacy   a file in main's shape ({doc, citationStyle: 'apa'}) written on disk, the page opened, French saved:
//            the English text and the style kept?
//   blank    a never-saved version: the badge on arrival, a switch to French and back with nothing typed (a
//            question? a file written?), then typed text and a switch
//   apa      the style switched to APA and saved, then the CSL plugin's enabled styles cut to IEEE alone
//            (plugin_settings): the page opened, the select, a save
//   badloc   the API asked for a language the journal does not support (de), on GET and PUT
//   json     (round 3, the JSON save) the PUT's edges: the round-2 form body, contentLocale in the body only or
//            missing, doc missing / a string / a list / not a doc, citationStyle null / a number / unknown,
//            spaces and empty attrs kept, the GET of an unwritten language (doc null), then the page opened
//   nostyle  journal K, CSL plugin disabled: a new body text's style select and save
//   label    (round 4, savedCitationStyleLabel) journal K, CSL plugin disabled: the stored style set on disk to
//            Vancouver, ABNT, an unknown ID: the select and the GET; a save with the greyed style kept; French
//            (unwritten) chosen and back; IEEE chosen and saved; then the plugin on with the style not enabled
//   delete   (round 5, the model carries its submission) DELETE on the `lang` file: the response, the row, the GET
//            after, a second DELETE, the page reopened (run after `lang`)
// Every plugin_settings write goes through sqlw(), which empties the fleet's Laravel cache so the app reads it.
// No assertions: facts per leg go to result files; the reader judges.
const fs = require('fs');
const path = require('path');
const {forEachApp, launch, signIn, shot, record, idle, tag, outDir, apiAs, sql} = require('../../../probe');

const T = 30_000;
const ONLY = (process.env.LEGS || '').split(',').map((s) => s.trim()).filter(Boolean);
const want = (leg) => !ONLY.length || ONLY.includes(leg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 3000) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const log = (...a) => console.log('[13924]', ...a);
const statePath = (app) => path.join(outDir(), `state-${app.name}.json`);
const REFS = [
    'Alpha, A. (2020). First reference title. Journal of Tests, 1(1), 1-2.',
    'An unstructured reference written as free text only, 1999.',
];
const LEGS = ['open', 'lang', 'dirty', 'export', 'legacy', 'apa', 'badloc'];

forEachApp(async (app) => {
    if (app.name !== 'ojs') return;
    const S = fs.existsSync(statePath(app)) ? JSON.parse(fs.readFileSync(statePath(app), 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath(app), JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('facts', {[k]: v}, {merge: true}); log(k, JSON.stringify(v).slice(0, 3000)); };

    if (!S.seeded) {
        const t = tag('u48l');
        const mk = async (p, extra = {}) => {
            const r = await app.api.createContext({tag: p, context: {name: `U48 PR13924 ${p}`, acronym: 'PRL', contactName: 'PR Contact', contactEmail: `${p}c@mail.test`,
                supportedSubmissionLocales: ['en', 'fr_CA']}, ...extra,
            users: [{username: `${p}mgr`, roles: ['manager'], givenName: 'Mira', familyName: 'Manager'}, {username: `${p}au`, roles: ['author'], givenName: 'Ava', familyName: 'Author'}]});
            return {path: r.path || p, id: r.contextId || r.id, mgr: `${p}mgr`, au: `${p}au`};
        };
        S.J = await mk(`${t}j`);
        S.K = await mk(`${t}k`, {plugins: {citationstylelanguageplugin: {enabled: false}}});
        S.s = {};
        for (const k of LEGS) {
            const r = await app.api.createSubmission({tag: `${t}${k}`, context: S.J.path, submitter: S.J.au, title: `PR13924 ${k} ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s[k] = {id: r.submissionId, pub: r.publicationId};
        }
        const r = await app.api.createSubmission({tag: `${t}nostyle`, context: S.K.path, submitter: S.K.au, title: `PR13924 nostyle ${t}`,
            decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
        S.s.nostyle = {id: r.submissionId, pub: r.publicationId, K: true};
        S.seeded = true;
        save();
        fact('seed', S);
    }
    const ctxId = (C) => sql(app, `select journal_id from journals where path = '${C.path}'`);
    // A plugin_settings row written by SQL is read only once the fleet's Laravel cache is emptied (patterns.md "sql").
    const flushCache = () => {
        for (const d of ['opcache', `opcache-ds${app.dataset}`, '_db']) {
            const dir = path.join(path.resolve(app.root), 'cache', d);
            if (fs.existsSync(dir)) for (const e of fs.readdirSync(dir)) if (!e.startsWith('.')) fs.rmSync(path.join(dir, e), {recursive: true, force: true});
        }
    };
    const sqlw = (q) => { const r = sql(app, q); flushCache(); return r; };
    const cslRows = (C) => sql(app, `select setting_name || '=' || coalesce(setting_value, '<NULL>') from plugin_settings where plugin_name = 'citationstylelanguageplugin' and context_id = ${ctxId(C)} order by 1`).split('\n').filter(Boolean);

    const {page, close} = await launch(app);
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(flat(m.text(), 300)); });
    page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + flat(e.message, 300)));
    const reqs = [];
    page.on('response', async (r) => {
        if (!/\/bodyText/.test(r.url())) return;
        const q = r.request();
        reqs.push({m: q.method(), url: r.url().replace(/^https?:\/\/[^/]+/, ''), status: r.status(), post: q.method() === 'GET' ? null : flat(q.postData(), 600)});
    });

    let signedAs = null;
    async function as(C) {
        if (signedAs === C.mgr) return;
        if (signedAs) await page.context().clearCookies();
        await signIn(page, C.mgr);
        signedAs = C.mgr;
    }
    const ctxOf = (s) => (s.K ? S.K : S.J);
    const url = (s) => app.url(`/index.php/${ctxOf(s).path}/dashboard/editorial?workflowSubmissionId=${s.id}&workflowMenuKey=publication_${s.pub}_bodyText`);
    const R = () => page.locator('.sciflow-body-text').first();
    const editor = () => page.locator('sciflow-editor [contenteditable]').first();
    const bar = () => page.getByRole('group', {name: /Body text language/});

    async function open(s) {
        await as(ctxOf(s));
        await page.goto(url(s));
        await idle(page);
        await editor().waitFor({state: 'visible', timeout: T});
        await page.waitForFunction(() => { const el = document.querySelector('#sciflow-citation-style'); return el && !el.disabled; }, null, {timeout: 8000}).catch(() => {});
        await sleep(1200);
    }
    async function state(name) {
        const st = await page.evaluate(() => {
            const f = (s) => (s || '').replace(/\s+/g, ' ').trim();
            const root = document.querySelector('.sciflow-body-text');
            const ed = document.querySelector('sciflow-editor');
            const editable = document.querySelector('sciflow-editor [contenteditable]');
            const sel = document.querySelector('#sciflow-citation-style');
            const group = document.querySelector('[role="group"][aria-label]');
            return {
                bar: group ? {label: group.getAttribute('aria-label'), text: f(group.innerText), buttons: [...group.querySelectorAll('button')].map((b) => ({t: f(b.innerText), pressed: b.getAttribute('aria-pressed'), disabled: b.disabled}))} : null,
                editorLang: ed ? ed.getAttribute('lang') : null,
                editorText: editable ? f(editable.innerText) : null,
                style: sel ? {value: sel.value, disabled: sel.disabled, options: [...sel.options].map((o) => (o.disabled ? '(greyed) ' : '') + o.text)} : null,
                cites: editable ? [...editable.querySelectorAll('cite')].map((c) => f(c.innerText)) : null,
                unsaved: root ? /Unsaved Changes/.test(root.innerText) : null,
                notices: [...document.querySelectorAll('[role="alert"], .pkpNotification, [data-cy="notification"]')].map((n) => f(n.innerText)).filter(Boolean).slice(0, 5),
            };
        });
        fact(name, st);
        await shot(page, name).catch(() => {});
        return st;
    }
    async function typeAtEnd(text) {
        await editor().click();
        await page.keyboard.press('ControlOrMeta+End');
        await page.keyboard.type(text);
        await sleep(500);
    }
    async function saveDoc() {
        const n = reqs.length;
        await R().getByRole('button', {name: 'Save', exact: true}).first().click();
        for (let i = 0; i < 60 && !reqs.slice(n).some((r) => r.m !== 'GET'); i++) await sleep(250);
        await idle(page);
        await sleep(800);
        return reqs.slice(n).map((r) => ({m: r.m, url: r.url, status: r.status, post: r.post}));
    }
    // A language chosen; when the "Save your changes?" dialog opens, its text is recorded under `dialogKey` and
    // `answer` pressed ("Save and switch" by default).
    async function pick(label, dialogKey = null, answer = 'Save and switch') {
        await bar().getByRole('button', {name: label}).click();
        await sleep(900);
        const dlg = page.getByRole('dialog').filter({hasText: 'Save your changes?'}).last();
        if (await dlg.isVisible().catch(() => false)) {
            const n = reqs.length;
            fact(dialogKey || `dialog.${label}`, flat(await dlg.innerText()));
            await dlg.getByRole('button', {name: answer}).click();
            await sleep(2500);
            fact(`${dialogKey || `dialog.${label}`}.requests`, reqs.slice(n).map((r) => ({m: r.m, url: r.url, status: r.status, post: flat(r.post, 300)})));
        } else if (dialogKey) fact(dialogKey, 'no dialog');
        await sleep(400);
        await idle(page);
        await editor().waitFor({state: 'visible', timeout: T}).catch(() => {});
        await sleep(1500);
    }
    const apiGet = async (s, loc) => {
        const r = await apiAs(page, 'GET', `submissions/${s.id}/publications/${s.pub}/bodyText${loc ? `?contentLocale=${loc}` : ''}`);
        const txt = await r.text();
        let j = null; try { j = JSON.parse(txt); } catch (e) { /* */ }
        return {status: r.status(), citationStyleIds: j && j.citationStyleIds, citationStyles: j && j.citationStyles, savedCitationStyleLabel: j && j.savedCitationStyleLabel, contentLocales: j && j.contentLocales, bodyTextContent: flat(j ? j.bodyTextContent : txt, 700), errors: j && !j.bodyTextContent ? flat(txt, 400) : undefined};
    };
    const filesDir = () => {
        const cfg = fs.readFileSync(path.isAbsolute(app.configFile) ? app.configFile : path.join(__dirname, '../../../../..', app.configFile), 'utf8');
        return (cfg.match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
    };
    const storedPath = (s) => sql(app, `select f.path from files f join submission_files sf on sf.file_id = f.file_id where sf.file_stage = 22 and sf.assoc_id = ${s.pub}`);
    const stored = (s) => { const p = storedPath(s); return p ? flat(fs.readFileSync(path.join(filesDir(), p), 'utf8'), 1500) : null; };
    const galleys = (s) => sql(app, `select g.label || '|' || coalesce(g.locale, '') || '|' || coalesce(g.submission_file_id::text, '') from publication_galleys g where g.publication_id = ${s.pub} order by g.galley_id`).split('\n').filter(Boolean);

    // ------------------------------------------------------------------ open
    if (want('open')) {
        const s = S.s.open;
        fact('open.csl.J', cslRows(S.J));
        fact('open.csl.K', cslRows(S.K));
        await open(s);
        await state('open.arrival');
        fact('open.api', await apiGet(s));
        fact('open.api.fr', await apiGet(s, 'fr_CA'));
    }

    // ------------------------------------------------------------------ lang
    if (want('lang')) {
        const s = S.s.lang;
        await open(s);
        await typeAtEnd('English body text.');
        fact('lang.saveEn', await saveDoc());
        await state('lang.enSaved');
        await pick('French (Canada)');
        await state('lang.frChosen');
        await typeAtEnd('Texte français.');
        fact('lang.saveFr', await saveDoc());
        await pick('English');
        await state('lang.enBack');
        await page.reload();
        await idle(page);
        await editor().waitFor({state: 'visible', timeout: T});
        await sleep(1500);
        await state('lang.reload');
        fact('lang.api.en', await apiGet(s, 'en'));
        fact('lang.api.fr', await apiGet(s, 'fr_CA'));
        fact('lang.stored', stored(s));
    }

    // ------------------------------------------------------------------ dirty
    if (want('dirty')) {
        const s = S.s.dirty;
        await open(s);
        await typeAtEnd('Unsaved English.');
        await bar().getByRole('button', {name: 'French (Canada)'}).click();
        await sleep(800);
        const dlg = page.getByRole('dialog').filter({hasText: 'Save your changes?'}).last();
        fact('dirty.dialog', flat(await dlg.innerText().catch(() => null)));
        await shot(page, 'dirty.dialog').catch(() => {});
        await dlg.getByRole('button', {name: 'Cancel'}).click().catch((e) => fact('dirty.cancelErr', String(e.message)));
        await sleep(800);
        await state('dirty.afterCancel');
        await bar().getByRole('button', {name: 'French (Canada)'}).click();
        await sleep(800);
        const n = reqs.length;
        await page.getByRole('dialog').filter({hasText: 'Save your changes?'}).last().getByRole('button', {name: 'Save and switch'}).click().catch((e) => fact('dirty.saveErr', String(e.message)));
        await sleep(3000);
        await idle(page);
        fact('dirty.requests', reqs.slice(n));
        await state('dirty.afterSaveAndSwitch');
        fact('dirty.api.en', await apiGet(s, 'en'));
    }

    // ------------------------------------------------------------------ export
    if (want('export')) {
        const s = S.s.export;
        const exportHtml = async (name) => {
            const n = reqs.length;
            await R().getByRole('button', {name: 'Export'}).first().click();
            await page.getByRole('menuitem', {name: /HTML/}).first().click();
            for (let i = 0; i < 80 && !reqs.slice(n).some((r) => r.m === 'POST'); i++) await sleep(250);
            await sleep(1500);
            fact(`${name}.requests`, reqs.slice(n).map((r) => ({m: r.m, url: r.url, status: r.status})));
            fact(`${name}.galleys`, galleys(s));
            await state(name);
        };
        await open(s);
        await typeAtEnd('English for export.');
        await saveDoc();
        await pick('French (Canada)');
        await typeAtEnd('Français pour export.');
        await saveDoc();
        await exportHtml('export.fr1');
        await pick('English');
        await exportHtml('export.en1');
        await pick('French (Canada)');
        await exportHtml('export.fr2');
        const files = sql(app, `select g.locale || '|' || f.path from publication_galleys g join submission_files sf on sf.submission_file_id = g.submission_file_id join files f on f.file_id = sf.file_id where g.publication_id = ${s.pub} order by g.galley_id`).split('\n').filter(Boolean);
        fact('export.htmlHeads', files.map((l) => { const [loc, p] = l.split('|'); return loc + ': ' + flat(fs.readFileSync(path.join(filesDir(), p), 'utf8'), 160); }));
    }

    // ------------------------------------------------------------------ legacy
    if (want('legacy')) {
        const s = S.s.legacy;
        await open(s);
        await typeAtEnd('Seed.');
        await saveDoc(); // a file to overwrite
        const old = JSON.stringify({doc: {type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text: 'Saved by main before the PR.'}]}]}, citationStyle: 'apa'});
        fs.writeFileSync(path.join(filesDir(), storedPath(s)), old);
        fact('legacy.written', old);
        await open(s);
        await state('legacy.opened');
        await pick('French (Canada)');
        await state('legacy.frChosen');
        await typeAtEnd('Version française.');
        fact('legacy.saveFr', await saveDoc());
        await pick('English');
        await state('legacy.enBack');
        fact('legacy.stored', stored(s));
    }

    // ------------------------------------------------------------------ blank
    // A15/A14 meet the new bar: a version whose Body Text was never saved, a language chosen without typing.
    if (want('blank')) {
        if (!S.s.blank) {
            const t = tag('u48l');
            const r = await app.api.createSubmission({tag: `${t}blank`, context: S.J.path, submitter: S.J.au, title: `PR13924 blank ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s.blank = {id: r.submissionId, pub: r.publicationId};
            save();
        }
        const s = S.s.blank;
        await open(s);
        await state('blank.arrival');
        fact('blank.fileBefore', storedPath(s) || 'no file');
        await pick('French (Canada)', 'blank.toFrench', 'Cancel');
        await state('blank.afterCancel');
        await pick('French (Canada)', 'blank.toFrench2');
        await state('blank.french');
        fact('blank.fileAfter', stored(s) || 'no file');
        await pick('English', 'blank.backToEnglish');
        await state('blank.english');
        fact('blank.fileEnd', stored(s) || 'no file');
        // Typed text still asks.
        await typeAtEnd('Typed.');
        await pick('French (Canada)', 'blank.typedToFrench', 'Cancel');
        await state('blank.typedCancelled');
    }

    // ------------------------------------------------------------------ apa
    if (want('apa')) {
        // The CSL plugin switched on in J with nothing configured (a journal that enabled it and kept its defaults).
        const s = S.s.apa;
        const cid = ctxId(S.J);
        sqlw(`delete from plugin_settings where plugin_name = 'citationstylelanguageplugin' and context_id = ${cid}`);
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${cid}, 'enabled', '1', 'bool')`);
        fact('apa.cslOn', cslRows(S.J));
        await open(s);
        await state('apa.newDocCslOn');
        fact('apa.api', await apiGet(s));
        // Cite the structured-free reference in the default style, as a new document would.
        await typeAtEnd('Text for APA.');
        await R().locator('li').filter({hasText: 'An unstructured reference'}).first().getByRole('button', {name: 'Cite'}).click().catch((e) => fact('apa.citeErr', String(e.message)));
        await R().locator('li').filter({hasText: 'First reference title'}).first().getByRole('button', {name: 'Cite'}).click().catch((e) => fact('apa.citeErr2', String(e.message)));
        await sleep(1200);
        await state('apa.citedDefault');
        fact('apa.saveDefault', await saveDoc());
        fact('apa.storedDefault', stored(s));
        // The journal's primary citation style set to APA in the plugin: does a new document follow it?
        if (!S.s.apa2) {
            const t = tag('u48l');
            const r = await app.api.createSubmission({tag: `${t}apa2`, context: S.J.path, submitter: S.J.au, title: `PR13924 apa2 ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s.apa2 = {id: r.submissionId, pub: r.publicationId};
            save();
        }
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${cid}, 'primaryCitationStyle', 'ieee', 'string')`);
        await open(S.s.apa2);
        await state('apa.newDocPrimaryIeee');
        // The saved style taken out of the plugin's enabled list: the page, then a save.
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${cid}, 'enabledCitationStyles', '["ieee","apa"]', 'object')`);
        await open(s);
        await state('apa.cutToIeeeApa');
        fact('apa.cslRows', cslRows(S.J));
        // Round 3: the saved APA taken out of the enabled list altogether: how the select names it.
        sqlw(`update plugin_settings set setting_value = '["ieee"]' where plugin_name = 'citationstylelanguageplugin' and context_id = ${cid} and setting_name = 'enabledCitationStyles'`);
        await open(s);
        await state('apa.cutToIeee');
        fact('apa.apiCutToIeee', await apiGet(s));
        // And the plugin disabled: only IEEE offered.
        sqlw(`update plugin_settings set setting_value = '0' where plugin_name = 'citationstylelanguageplugin' and context_id = ${cid} and setting_name = 'enabled'`);
        await open(s);
        await state('apa.pluginOff');
        // Put J back as it was (no plugin rows).
        sqlw(`delete from plugin_settings where plugin_name = 'citationstylelanguageplugin' and context_id = ${cid}`);
    }

    // ------------------------------------------------------------------ badloc
    if (want('badloc')) {
        const s = S.s.badloc;
        await open(s);
        fact('badloc.get.de', await apiGet(s, 'de'));
        fact('badloc.get.empty', await apiGet(s, ''));
        const csrf = await page.evaluate(() => window.pkp.currentUser.csrfToken);
        const base = await page.evaluate(() => window.pkp.context.apiBaseUrl);
        const put = async (q, body) => {
            const r = await page.request.fetch(`${base.replace(/\/$/, '')}/submissions/${s.id}/publications/${s.pub}/bodyText${q}`, {
                method: 'PUT', headers: {'X-Csrf-Token': csrf, 'Content-Type': 'application/json'}, data: body, failOnStatusCode: false});
            return {status: r.status(), body: flat(await r.text(), 300)};
        };
        const doc = JSON.stringify({doc: {type: 'doc', content: []}});
        fact('badloc.put.de', await put('?contentLocale=de', doc));
        fact('badloc.put.fr', await put('?contentLocale=fr_CA', doc));
        fact('badloc.put.badStyle', await put('?contentLocale=fr_CA', JSON.stringify({doc: {type: 'doc', content: []}, citationStyle: 'nope'})));
        fact('badloc.put.notDoc', await put('', JSON.stringify({doc: {type: 'paragraph'}})));
    }

    // ------------------------------------------------------------------ json
    if (want('json')) {
        if (!S.s.json) {
            const t = tag('u48l');
            const r = await app.api.createSubmission({tag: `${t}json`, context: S.J.path, submitter: S.J.au, title: `PR13924 json ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s.json = {id: r.submissionId, pub: r.publicationId};
            save();
        }
        const s = S.s.json;
        await open(s);
        const csrf = await page.evaluate(() => window.pkp.currentUser.csrfToken);
        const base = await page.evaluate(() => window.pkp.context.apiBaseUrl);
        const endpoint = (q) => `${base.replace(/\/$/, '')}/submissions/${s.id}/publications/${s.pub}/bodyText${q}`;
        const put = async (q, body, type = 'application/json') => {
            const r = await page.request.fetch(endpoint(q), {method: 'PUT', headers: {'X-Csrf-Token': csrf, 'Content-Type': type}, data: body, failOnStatusCode: false});
            return {status: r.status(), body: flat(await r.text(), 300)};
        };
        const form = async (q, body) => {
            const r = await page.request.fetch(endpoint(q), {method: 'PUT', headers: {'X-Csrf-Token': csrf}, multipart: {bodyText: body}, failOnStatusCode: false});
            return {status: r.status(), body: flat(await r.text(), 300)};
        };
        const empty = {type: 'doc', content: []};
        fact('json.fileBefore', storedPath(s) || 'no file');
        fact('json.get.fr.unwritten', await apiGet(s, 'fr_CA'));
        fact('json.form.round2', await form('?contentLocale=en', JSON.stringify({doc: empty})));
        fact('json.noQueryLocale', await put('', JSON.stringify({doc: empty, contentLocale: 'en'})));
        fact('json.noDoc', await put('?contentLocale=en', JSON.stringify({citationStyle: 'ieee'})));
        fact('json.docString', await put('?contentLocale=en', JSON.stringify({doc: 'doc'})));
        fact('json.docList', await put('?contentLocale=en', JSON.stringify({doc: [1, 2]})));
        fact('json.docNumber', await put('?contentLocale=en', JSON.stringify({doc: 5})));
        fact('json.docContentNotList', await put('?contentLocale=en', JSON.stringify({doc: {type: 'doc', content: 'x'}})));
        fact('json.bodyList', await put('?contentLocale=en', JSON.stringify([1])));
        fact('json.bodyNotJson', await put('?contentLocale=en', '{not json'));
        fact('json.styleNull', await put('?contentLocale=en', JSON.stringify({doc: empty, citationStyle: null})));
        fact('json.styleNumber', await put('?contentLocale=en', JSON.stringify({doc: empty, citationStyle: 5})));
        fact('json.styleUnknown', await put('?contentLocale=en', JSON.stringify({doc: empty, citationStyle: 'nope'})));
        fact('json.localeList', await put('?contentLocale[]=en', JSON.stringify({doc: empty})));
        fact('json.textPlainType', await put('?contentLocale=en', JSON.stringify({doc: empty}), 'text/plain'));
        fact('json.fileAfterRefusals', storedPath(s) || 'no file');
        const kept = {type: 'doc', attrs: {}, content: [{type: 'paragraph', content: [{type: 'text', text: '  Spaced  text '}]}, {type: 'paragraph', content: []}]};
        fact('json.saveSpaced', await put('?contentLocale=en', JSON.stringify({doc: kept})));
        fact('json.storedSpaced', stored(s));
        fact('json.get.en', await apiGet(s, 'en'));
        fact('json.get.fr.stillUnwritten', await apiGet(s, 'fr_CA'));
        fact('json.saveStyleOnFr', await put('?contentLocale=fr_CA', JSON.stringify({doc: empty, citationStyle: 'ieee'})));
        fact('json.storedBoth', stored(s));
        await open(s);
        await state('json.opened');
        await pick('French (Canada)', 'json.toFrench');
        await state('json.french');
    }

    // ------------------------------------------------------------------ nostyle
    if (want('nostyle')) {
        const s = S.s.nostyle;
        fact('nostyle.csl.K', cslRows(S.K));
        await open(s);
        await state('nostyle.arrival');
        await typeAtEnd('Text with the plugin off.');
        fact('nostyle.save', await saveDoc());
        fact('nostyle.stored', stored(s));
    }

    // ------------------------------------------------------------------ label
    if (want('label')) {
        if (!S.s.label) {
            const t = tag('u48l');
            const r = await app.api.createSubmission({tag: `${t}label`, context: S.K.path, submitter: S.K.au, title: `PR13924 label ${t}`,
                decisions: ['skipExternalReview', 'sendToProduction'], citationsRaw: REFS});
            S.s.label = {id: r.submissionId, pub: r.publicationId, K: true};
            save();
        }
        const s = S.s.label;
        const kid = ctxId(S.K);
        sqlw(`delete from plugin_settings where plugin_name = 'citationstylelanguageplugin' and context_id = ${kid}`);
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${kid}, 'enabled', '0', 'bool')`);
        fact('label.csl.K', cslRows(S.K));
        await open(s);
        await typeAtEnd('Label seed.');
        await saveDoc();
        fact('label.storedSeed', stored(s));
        // Every "citationStyle" key in the stored file set to `id`, whatever the file's shape.
        const setStyle = (id) => {
            const f = path.join(filesDir(), storedPath(s));
            const walk = (o) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (k === 'citationStyle') o[k] = id; else walk(o[k]); } };
            const j = JSON.parse(fs.readFileSync(f, 'utf8'));
            walk(j);
            fs.writeFileSync(f, JSON.stringify(j));
            return flat(JSON.stringify(j), 400);
        };
        for (const id of ['nlm-citation-sequence', 'associacao-brasileira-de-normas-tecnicas', 'apa', 'not-a-style']) {
            fact(`label.written.${id}`, setStyle(id));
            await open(s);
            await state(`label.opened.${id}`);
            fact(`label.api.${id}`, await apiGet(s, 'en'));
        }
        // Vancouver again: a save with the greyed style left selected.
        setStyle('nlm-citation-sequence');
        await open(s);
        await typeAtEnd(' Saved with Vancouver greyed.');
        fact('label.saveGreyed', await saveDoc());
        await state('label.afterSaveGreyed');
        fact('label.storedAfterSaveGreyed', stored(s));
        await open(s);
        await state('label.reopenedAfterSaveGreyed');
        // French (unwritten) chosen, then English back.
        await pick('French (Canada)', 'label.toFrench');
        await state('label.french');
        fact('label.api.fr', await apiGet(s, 'fr_CA'));
        await pick('English', 'label.backToEnglish');
        await state('label.englishBack');
        // IEEE chosen and saved: the greyed option gone? a reload.
        await page.locator('#sciflow-citation-style').selectOption('ieee').catch((e) => fact('label.selectErr', String(e.message)));
        await sleep(1500);
        await state('label.ieeeChosen');
        fact('label.saveIeee', await saveDoc());
        fact('label.storedIeee', stored(s));
        await open(s);
        await state('label.reopenedIeee');
        // The plugin on in K, Vancouver saved but not among its enabled styles.
        setStyle('nlm-citation-sequence');
        sqlw(`update plugin_settings set setting_value = '1' where plugin_name = 'citationstylelanguageplugin' and context_id = ${kid} and setting_name = 'enabled'`);
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${kid}, 'enabledCitationStyles', '["ieee","apa"]', 'object')`);
        await open(s);
        await state('label.pluginOnNotEnabled');
        fact('label.api.pluginOnNotEnabled', await apiGet(s, 'en'));
        sqlw(`delete from plugin_settings where plugin_name = 'citationstylelanguageplugin' and context_id = ${kid}`);
        sqlw(`insert into plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) values ('citationstylelanguageplugin', ${kid}, 'enabled', '0', 'bool')`);
    }

    // ---------------------------------------------------------------- delete
    // (round 5, the BodyText model carries its submission) the DELETE endpoint on the `lang` submission's file
    // (English and French written): the response, the submission_files row, the GET after; a second DELETE.
    if (want('delete')) {
        const s = S.s.lang;
        await open(s);
        const csrf = await page.evaluate(() => window.pkp.currentUser.csrfToken);
        const base = await page.evaluate(() => window.pkp.context.apiBaseUrl);
        const del = async () => {
            const r = await page.request.fetch(`${base.replace(/\/$/, '')}/submissions/${s.id}/publications/${s.pub}/bodyText`, {
                method: 'DELETE', headers: {'X-Csrf-Token': csrf}, failOnStatusCode: false});
            const txt = await r.text();
            let j = null; try { j = JSON.parse(txt); } catch (e) { /* */ }
            return {status: r.status(), keys: j && !Array.isArray(j) ? Object.keys(j) : null, fileId: j && j.submissionFile ? j.submissionFile.id : undefined,
                fileStage: j && j.submissionFile ? j.submissionFile.fileStage : undefined, body: flat(txt, 600)};
        };
        fact('delete.fileBefore', storedPath(s) || 'no file');
        fact('delete.first', await del());
        fact('delete.fileAfter', storedPath(s) || 'no file');
        fact('delete.getAfter', await apiGet(s, 'en'));
        fact('delete.second', await del());
        await open(s);
        await state('delete.reopened');
    }

    fact('consoleErrors', consoleErrors.slice(0, 30));
    fact('bodyTextRequests', reqs.filter((r) => r.status >= 400));
    await close();
});
