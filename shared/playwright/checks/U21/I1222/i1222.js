// U21 claim check I1222 (docs/tracking/incidentals.md): everyday saves while someone else's Native XML import runs, on
// MariaDB (or MySQL), OJS `main` without a fix. Spec: docs/specs/U21-submission-wizard.md Rules 5 and 5a; the sibling
// entry is U41 A36. Records; asserts nothing: the reader judges.
//
// Two people at once: the manager imports on the probe server, the other person works on the reauth variant (+91), a
// second server on the same database, since each `php -S` answers one request at a time. Each process seeds its own
// scratch context (tag i21…): {t}m manager, {t}e Journal editor, {t}a Author, {t}b Journal editor + Author; an older
// submission, two source submissions (exported on screen, repeated COPIES times into outFile('import.xml')), then the
// newest submission (or draft). Each save is made once with no import ("control"), then once pressed as soon as the
// import's transaction has written rows; the database's waiting statements are read about once a second as root.
//
// PART (one per process):
//   begin          Author, "Begin Submission": pressed during a long import, again at once after it answers, and a third
//                  time when the import is over; then My Submissions, and again after a reload
//   beginshort     the same press once, during a short import
//   editorial      {t}b, "Submit As" › "Journal editor" (no contributor is stored), long import; editorialshort: short
//                  (after either, the drafts are looked for in "Active submissions", as the presser and the manager)
//   submitas       {t}b, "Submit As" › "Author", long import; submitasshort: short
//   titlenew       Journal editor, "Title & Abstract" › "Save" on the newest submission; titleold: on the older one;
//                  titlenewlong, titleoldlong: the same during a long import
//   subtitlenew    Journal editor, "Title & Abstract": a "Subtitle" stored for the first time on the newest submission;
//                  subtitleold: on the older one (each control on another submission); subtitlenewlong: long import
//   uploadnew      Author, a file added on "Upload Files" of the newest draft; uploadold: of a draft older than others;
//                  uploadfiles: uploadnew, the imported submissions carrying a file each
//   announcement   the second manager-level user, "Add Announcement" › "Save"
//   register       a visitor, "Register"
//   wizard         Author, the wizard's "Details" of the newest draft: a title typed, "Continue", long import
//   wizardfirst    the same for an "Abstract" typed for the first time in a draft begun on screen just before the import
// Env: COPIES (default: long 600, begin 900, short 200, uploadfiles 120), NOIMPORT=1 (the control alone; for the "begin" parts, the draft's
// Contributors step too), AFFILIATION=<text> (the Author's profile carries it; none without).
//
// Run (PostgreSQL control: no line, PROBE_FEATURE=U21, under bin/app-lock.sh shared ojs --):
//   npm run db -- start mariadb; PKP_E2E_LINE=mariadb npm run fleet-prep -- --feature U21-ma --apps ojs --notes U21 --reset
//   PART=begin PROBE_RUN=r1 PKP_E2E_LINE=mariadb PROBE_FEATURE=U21-ma PROBE_NOTES_FEATURE=U21 PROBE_AGENT=ccI1222 \
//     node bin/probe.js ojs shared/playwright/checks/U21/I1222/i1222.js        (each PART; r2)
//   The other lines of Rule 5: rule5.js (its header) and ../I27F/i27f.js PHASES=start,closed,rules, both on PostgreSQL.
//   The row's own drive: checks/issues/add-contributor-fails-during-native-import/walk.js begin (LOCKS=1).
// One import at a time on the install. Outputs in .reports/<PROBE_FEATURE>/ccI1222/: i1222-<part>-facts-<run>-ojs.json,
// i1222-<part>-<step>-<run>-ojs.{json,png}. No input file. Never in CI.
const fs = require('fs');
const path = require('path');
const {execFile} = require('child_process');
const {forEachApp, launch, signIn, screen, shot, record, loc, idle, sql, tag, outFile} = require('../../../probe');
const {waitForEditorReady} = require('../../../support/richtext.js');

const T = 30_000;
const LONG = 400_000;
const ROOT = path.join(__dirname, '../../../../..');
const PART = process.env.PART || 'begin';
const isLong = /^(begin|editorial|submitas|wizard|wizardfirst)$|long$/.test(PART);
const COPIES = Number(process.env.COPIES || (PART === 'begin' ? 900 : PART === 'uploadfiles' ? 120 : isLong ? 600 : 200));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 500) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const sec = (ms) => Number((ms / 1000).toFixed(1));

forEachApp(async (app) => {
    const line = app.line || 'main';
    const db = line === 'mariadb' || line === 'mysql' ? line : null;
    const facts = {part: PART, line, copies: COPIES};
    const fact = (k, v) => { facts[k] = v; record(`i1222-${PART}-facts`, facts); console.log(`[${PART} ${process.env.PROBE_RUN || ''}] ${k}: ${JSON.stringify(v).slice(0, 1800)}`); };
    const E = app.variant('reauth');

    // ------------------------------------------------------------ seed
    const t = tag('i21');
    const C = await app.api.createContext({
        tag: t, enableAnnouncements: true,
        users: [
            {username: `${t}m`, roles: ['manager']}, {username: `${t}e`, roles: ['editor']},
            {username: `${t}a`, roles: ['author'], givenName: 'Quilla', familyName: 'Brandt', ...(process.env.AFFILIATION ? {affiliation: process.env.AFFILIATION} : {})},
            {username: `${t}b`, roles: ['editor', 'author'], givenName: 'Bo', familyName: 'Lind'},
        ],
    });
    const ctx = C.path || t;
    const mk = async (key, title, extra = {}) => {
        const s = await app.api.createSubmission({context: ctx, tag: `${t}${key}`, submitter: `${t}a`, title, ...extra});
        return {id: s.submissionId, title, pub: Number(sql(app, `select max(publication_id) from publications where submission_id = ${s.submissionId}`))};
    };
    const draft = /^(upload|wizard)/.test(PART) ? {submitted: false} : {};
    const files = PART === 'uploadfiles' ? {files: [{file: 'article.pdf'}]} : {};
    const old = await mk('o', `Older ${t}`, draft);
    const srcA = await mk('s1', `Source One ${t}`, files);
    const srcB = await mk('s2', `Source Two ${t}`, files);
    const newest = await mk('n', `Newest ${t}`, draft);
    fact('seed', {ctx, old, srcA, srcB, newest});

    // ------------------------------------------------------------ the database, read as root while a save waits
    const rootSql = (q) => new Promise((res) => execFile('node', [path.join(ROOT, 'bin/db-server.js'), 'sql', db, q], {encoding: 'utf8'}, (e, out) => res(e ? [] : out.trim().split('\n').filter(Boolean))));
    const Q_IMPORT = 'select max(trx_rows_modified) from information_schema.innodb_trx';
    const Q_WAITS = db === 'mysql'
        ? "select r.trx_query, l.lock_mode, l.object_name, l.index_name, l.lock_data, bt.trx_rows_modified from performance_schema.data_lock_waits w join information_schema.innodb_trx r on r.trx_id = w.requesting_engine_transaction_id join information_schema.innodb_trx bt on bt.trx_id = w.blocking_engine_transaction_id join performance_schema.data_locks l on l.engine_lock_id = w.requesting_engine_lock_id"
        : 'select r.trx_query, l.lock_mode, l.lock_table, l.lock_index, l.lock_data, bt.trx_rows_modified from information_schema.innodb_lock_waits w join information_schema.innodb_trx r on r.trx_id = w.requesting_trx_id join information_schema.innodb_trx bt on bt.trx_id = w.blocking_trx_id join information_schema.innodb_locks l on l.lock_id = w.requested_lock_id';
    /** Samples the waiting statements until stopped: [{statement, lock, first, last}] in seconds since `t0`. */
    function sampler(t0) {
        const seen = new Map();
        let on = true;
        let samples = 0;
        const loop = (async () => {
            while (on && db) {
                for (const row of await rootSql(Q_WAITS)) {
                    const c = row.split('\t');
                    const key = `${flat(c[0], 60)}|${c[2]}|${c[3]}`;
                    const at = sec(Date.now() - t0);
                    if (!seen.has(key)) seen.set(key, {statement: flat(c[0], 400), lock: c.slice(1, 5).map((x) => flat(x, 120)).join(' · '), blockerRowsModified: Number(c[5]), first: at});
                    seen.get(key).last = at;
                }
                samples++;
                await sleep(700);
            }
        })();
        return async () => { on = false; await loop; return {samples, waits: [...seen.values()]}; };
    }

    // ------------------------------------------------------------ the manager: export two, repeat them, import
    const NATIVE = `/index.php/${ctx}/en/management/importexport/plugin/NativeImportExportPlugin`;
    const IMPORT_CALL = /NativeImportExportPlugin\/import(\?|$)/;
    const tabs = (p) => p.locator('#importExportTabs > ul > li').count();
    async function openNative(p) { await p.goto(app.url(NATIVE)); await p.locator('#importExportTabs').waitFor({timeout: T}); await idle(p); }
    async function prepareImport(p) {
        await signIn(p, `${t}m`, {contextPath: ctx});
        await openNative(p);
        await p.getByRole('tab', {name: 'Export Articles', exact: true}).first().click();
        const tab = p.locator('#exportSubmissions-tab');
        await tab.locator('.listPanel__item').first().waitFor({timeout: T});
        await idle(p);
        for (const s of [srcA, srcB]) await tab.locator('.listPanel__item').filter({hasText: s.title}).first().locator('input[type=checkbox]').check();
        const before = await tabs(p);
        await tab.getByRole('button', {name: 'Export Articles', exact: true}).click();
        for (let i = 0; i < 120 && (await tabs(p)) <= before; i++) await sleep(500);
        const dl = p.waitForEvent('download', {timeout: T});
        await p.locator('#importExportTabs [role="tabpanel"]:visible').first().getByRole('button', {name: 'Download Exported File'}).click();
        const native = outFile('native.xml');
        await (await dl).saveAs(native);
        let xml = fs.readFileSync(native, 'utf8');
        if (PART !== 'uploadfiles') xml = xml.replace(/<(submission_file|article_galley)\b[\s\S]*?<\/\1>/g, '');
        xml = xml.replace(/>\s+</g, '><'); // the test server takes uploads up to 2 MB
        const items = xml.match(/<article\b[\s\S]*<\/article>/)[0];
        const file = outFile('import.xml');
        fs.writeFileSync(file, xml.replace(items, () => `${items}\n`.repeat(COPIES)));
        await openNative(p);
        await p.getByRole('tab', {name: 'Import', exact: true}).first().click();
        await idle(p);
        const up = p.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 60_000});
        await p.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
        fact('import file', {upload: (await up).status(), articles: (items.match(/<article\b/g) || []).length * COPIES, submissionFiles: (items.match(/<submission_file\b/g) || []).length * COPIES, bytes: fs.statSync(file).size});
        await idle(p);
    }
    async function pressImport(p) {
        const st = {start: null, end: null, status: null};
        const before = await tabs(p);
        p.on('request', (r) => { if (IMPORT_CALL.test(r.url()) && !st.start) st.start = Date.now(); });
        st.done = p.waitForResponse((r) => IMPORT_CALL.test(r.url()), {timeout: 900_000}).then(async (r) => {
            st.end = Date.now(); st.status = r.status();
            for (let i = 0; i < 60 && (await tabs(p)) <= before; i++) await sleep(500);
            await idle(p);
            st.text = flat(await p.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 160);
        }).catch((e) => { st.error = flat(e.message); });
        await p.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
        for (let i = 0; i < 100 && !st.start; i++) await sleep(50);
        // press only once the import's transaction has written rows
        if (db) { for (let i = 0; i < 100 && !st.end; i++) { st.rowsAtPress = Number((await rootSql(Q_IMPORT))[0]) || 0; if (st.rowsAtPress > 200) break; await sleep(150); } } else await sleep(3000);
        return st;
    }

    // ------------------------------------------------------------ the other person
    const B = await launch(app);
    const b = B.page;
    const calls = [];
    const started = new Map();
    B.context.on('request', (r) => { if (r.method() !== 'GET') started.set(r, Date.now()); });
    B.context.on('response', (r) => {
        const q = r.request();
        if (!started.has(q)) return;
        const e = {at: started.get(q), op: q.headers()['x-http-method-override'] || q.method(), url: r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0], status: r.status(), seconds: sec(Date.now() - started.get(q))};
        calls.push(e);
        if (r.status() >= 400) r.text().then((x) => { e.answer = flat(x, 250); }).catch(() => {});
    });
    const snap = async (name, p = b) => { const s = await screen(p); record(`i1222-${PART}-${name}`, s); await shot(p, `i1222-${PART}-${name}`).catch(() => {}); return s; };
    const url = (p) => `${E}/index.php/${ctx}/en${p}`;
    const rich = (id) => b.evaluate((i) => window.tinymce?.get(i)?.getContent({format: 'text'}) ?? null, id).catch(() => null);
    async function typeRich(id, text) {
        await b.locator(`#${id}_ifr`).waitFor({state: 'visible', timeout: T});
        await waitForEditorReady(b, id);
        await b.frameLocator(`#${id}_ifr`).locator('body').click();
        await b.keyboard.press('ControlOrMeta+A');
        await b.keyboard.press('Delete');
        await b.keyboard.type(text);
        await sleep(400);
    }
    const answer = (re, op) => b.waitForResponse((r) => re.test(r.url().split('?')[0]) && r.request().method() !== 'GET' && (!op || (r.request().headers()['x-http-method-override'] || r.request().method()) === op), {timeout: LONG});

    /** Press, wait for the last answer; what the page shows 3 s in, the writes with their times, the waiting statements. */
    async function timed(name, press, st = null) {
        const t0 = Date.now();
        const stop = sampler(t0);
        const mid = sleep(3000).then(() => shot(b, `i1222-${PART}-${name}-3s`, {viewport: true})).catch(() => {});
        let error = null;
        const got = await press().catch((e) => { error = flat(e.message, 300); return null; });
        const end = Date.now();
        const out = {seconds: sec(end - t0), result: got, error};
        if (st) Object.assign(out, {pressedAfterImportStart: sec(t0 - st.start), rowsAtPress: st.rowsAtPress, importStillRunningAtAnswer: st.end === null});
        Object.assign(out, await stop());
        await mid;
        out.requests = calls.filter((c) => c.at >= t0 - 50).map(({at, ...c}) => ({sentAt: sec(at - t0), ...c}));
        await idle(b).catch(() => {});
        const s = await snap(name);
        out.url = s.url.replace(E, '');
        out.notices = s.notices;
        out.dialog = flat(s.text.dialog, 300);
        fact(name, out);
        return out;
    }

    // ------------------------------------------------------------ the saves
    const TITLE = 'titleAbstract-title-control-en';
    const ABS = 'titleAbstract-abstract-control-en';
    let begun = newest.id; // the draft the wizard parts work on
    const SUB = 'titleAbstract-subtitle-control-en';
    const wfTitle = async (sub) => { await b.goto(url(`/dashboard/editorial?workflowSubmissionId=${sub.id}&workflowMenuKey=publication_${sub.pub}_titleAbstract`)); await idle(b); await waitForEditorReady(b, TITLE); await idle(b); };
    const start = async (title, as) => {
        await b.goto(url('/submission'));
        await b.getByRole('button', {name: 'Begin Submission'}).waitFor({timeout: T});
        await idle(b);
        await typeRich('startSubmission-title-control', title);
        if (as) await b.getByRole('radio', {name: as, exact: true}).check();
        for (const re of [/meets all of these requirements/, /agree to have my data collected/]) { const x = b.getByRole('checkbox', {name: re}); if (await x.count()) await x.check(); }
    };
    /** "Begin Submission": to the wizard's address, or the first refused answer. */
    const begin = async () => {
        const refused = b.waitForResponse((r) => /\/api\/v1\/submissions/.test(r.url()) && r.request().method() !== 'GET' && r.status() >= 400, {timeout: LONG}).then((r) => `refused ${r.status()}`);
        const opened = b.waitForURL(/[?&]id=\d+/, {timeout: LONG, waitUntil: 'commit'}).then(() => 'wizard opened');
        refused.catch(() => {}); opened.catch(() => {});
        await b.getByRole('button', {name: 'Begin Submission'}).click();
        return Promise.race([refused, opened]);
    };
    const formState = async () => ({
        title: await rich('startSubmission-title-control'),
        button: await b.getByRole('button', {name: 'Begin Submission'}).evaluateAll((x) => x.map((e) => ({text: e.innerText.trim(), disabled: e.disabled}))),
        spinner: await b.locator('.pkpFormPage__footer .pkpSpinner:visible, .pkpForm .pkpSpinner:visible').count(),
        foot: flat(await b.locator('.pkpFormPage__footer').first().innerText().catch(() => null), 200),
    });
    const drafts = () => sql(app, `select s.submission_id, s.submission_progress, (select count(*) from publication_settings ps where ps.publication_id = s.current_publication_id and ps.setting_name = 'title') as titles, (select count(*) from authors a where a.publication_id = s.current_publication_id) as contributors, (select count(*) from authors a join credit_contributor_roles r on r.contributor_id = a.author_id where a.publication_id = s.current_publication_id) as roles, (select count(*) from stage_assignments sa where sa.submission_id = s.submission_id) as participants from submissions s where s.context_id = ${C.contextId} and s.submission_id > ${newest.id} and s.submission_progress <> '' order by 1`).split('\n').filter(Boolean);
    const myList = async (name) => {
        await b.goto(url('/dashboard/mySubmissions'));
        await b.locator('table tbody tr').first().waitFor({timeout: T}).catch(() => {});
        const s = await snap(name);
        return {rows: (await b.locator('table tbody tr').allInnerTexts()).map((x) => flat(x, 200)), heading: flat(s.text.main, 120)};
    };
    const FIXTURE = path.join(ROOT, 'apps/ojs/playwright/fixtures/files/article.pdf');
    const fileRows = async () => (await b.locator('.listPanel__item--submissionFile').allInnerTexts()).map((x) => flat(x, 160));

    const T1 = `Control ${t}`;
    const T2 = `During ${t}`;
    const target = /old/.test(PART) ? old : newest;
    const defs = {
        begin: {user: 'a', prepare: (x) => start(x), press: begin},
        editorial: {user: 'b', prepare: (x) => start(x, 'Journal editor'), press: begin},
        submitas: {user: 'b', prepare: (x) => start(x, 'Author'), press: begin},
        title: {
            user: 'e', prepare: async (x) => { await wfTitle(target); await typeRich(TITLE, x); },
            press: async () => { const a = answer(/\/publications\/\d+$/, 'PUT'); await b.getByRole('dialog').getByRole('button', {name: 'Save', exact: true}).last().click(); return (await a).status(); },
            after: async () => { const same = await rich(TITLE); await wfTitle(target); return {titleSamePage: same, titleAfterReload: await rich(TITLE)}; },
        },
        subtitle: {
            user: 'e', prepare: async (x) => { await wfTitle(x === T1 ? srcB : target); await waitForEditorReady(b, SUB); await typeRich(SUB, x); },
            press: () => defs.title.press(),
            after: async () => { const same = await rich(SUB); await b.reload(); await idle(b); await waitForEditorReady(b, SUB); return {subtitleSamePage: same, subtitleAfterReload: await rich(SUB), title: await rich(TITLE)}; },
        },
        upload: {
            user: 'a', prepare: async () => { await b.goto(url(`/submission?id=${target.id}`)); await b.locator('.submissionWizard__footer').waitFor({timeout: T}); await idle(b); },
            press: async () => {
                const [chooser] = await Promise.all([b.waitForEvent('filechooser'), b.getByRole('button', {name: 'Add File', exact: true}).click()]);
                const up = answer(/\/submissions\/\d+\/files$/, 'POST');
                await chooser.setFiles(FIXTURE);
                const s1 = (await up).status();
                if (s1 >= 400) return [s1];
                const g = answer(/\/submissions\/\d+\/files\/\d+$/, 'PUT');
                await b.getByRole('button', {name: 'Article Text', exact: true}).last().click();
                return [s1, (await g).status()];
            },
            after: async () => { const same = await fileRows(); await b.reload(); await idle(b); return {filesSamePage: same, filesAfterReload: await fileRows()}; },
        },
        announcement: {
            user: 'b',
            prepare: async (x) => {
                await b.goto(url('/management/settings/announcements'));
                await idle(b);
                await b.getByRole('button', {name: 'Add Announcement', exact: true}).click();
                await b.locator('input[name="title-en"]').waitFor({timeout: T});
                await idle(b);
                await b.locator('input[name="title-en"]').fill(x);
            },
            press: async () => { const a = answer(/\/announcements$/, 'POST'); await b.getByRole('dialog').getByRole('button', {name: 'Save', exact: true}).last().click(); return (await a).status(); },
            after: async () => { const read = async () => (await b.locator('.listPanel__item').allInnerTexts()).map((x) => flat(x, 120)); const same = await read(); await b.reload(); await idle(b); return {listSamePage: same, listAfterReload: await read()}; },
        },
        register: {
            user: null, n: 0,
            prepare: async () => {
                const n = ++defs.register.n;
                await B.context.clearCookies();
                await b.goto(url('/user/register'));
                const f = b.locator('form#register');
                for (const [k, v] of Object.entries({givenName: 'Runa', familyName: `Vik${n}`, affiliation: 'PKP', email: `${t}r${n}@mail.test`, username: `${t}r${n}`, password: `${t}r${n}${t}`, password2: `${t}r${n}${t}`})) await f.locator(`input[name="${k}"]`).fill(v);
                await f.locator('select[name="country"]').selectOption({label: 'Canada'});
                const consent = f.locator('input[name="privacyConsent"]');
                if (await consent.count()) await consent.check();
            },
            press: async () => { const a = answer(/\/user\/register/, 'POST'); await b.locator('form#register button.submit').click(); return (await a).status(); },
            after: async () => ({page: flat(await b.locator('main, .pkp_structure_main').first().innerText().catch(() => null), 200), users: sql(app, `select username from users where username like '${t}r%' order by user_id`).split('\n')}),
        },
        wizardfirst: {
            user: 'a',
            prepare: async (x) => {
                await start(x);
                await begin();
                await b.locator('.submissionWizard__footer').waitFor({timeout: T});
                await idle(b);
                begun = b.url().match(/[?&]id=(\d+)/)[1];
                await cont('Details');
                await typeRich(ABS, `Abstract ${x}`);
            },
            press: () => defs.wizard.press(),
            after: async () => ({...await wizardState(), title: await rich(TITLE), abstract: await rich(ABS)}),
        },
        wizard: {
            user: 'a',
            prepare: async (x) => {
                await b.goto(url(`/submission?id=${newest.id}`));
                await b.locator('.submissionWizard__footer').waitFor({timeout: T});
                await idle(b);
                await cont('Details');
                await typeRich(TITLE, x);
            },
            press: async () => { const a = answer(/\/publications\/\d+$/, 'PUT'); await b.locator('.submissionWizard__footer').getByRole('button', {name: 'Continue', exact: true}).click(); return (await a).status(); },
            after: async () => ({...await wizardState(), title: await rich(TITLE)}),
        },
    };
    const wizardState = async () => ({step: flat(await b.locator('.pkpSteps__step__label--current').innerText().catch(() => null), 60), footer: flat(await b.locator('.submissionWizard__footer').innerText().catch(() => null), 160)});
    async function cont(label) {
        for (let i = 0; i < 4; i++) {
            if ((await wizardState()).step?.endsWith(label)) return;
            await b.locator('.submissionWizard__footer').getByRole('button', {name: 'Continue', exact: true}).click();
            await b.locator('.pkpSteps__step__label--current').filter({hasText: new RegExp(`${label}\\s*$`)}).waitFor({timeout: 10_000}).catch(() => {});
            await idle(b);
        }
    }

    const def = defs[Object.keys(defs).find((k) => PART.startsWith(k) && !(k === 'begin' && PART.startsWith('editorial')))];
    if (!def) throw new Error(`unknown PART=${PART}`);
    const A = await launch(app);
    const a = A.page;
    try {
        if (def.user) await signIn(b, `${t}${def.user}`, {contextPath: ctx, origin: E});
        if (process.env.NOIMPORT !== '1') await prepareImport(a);

        // once with no import
        await def.prepare(T1);
        await snap('control-ready');
        await timed('control', () => def.press());
        if (def.after) fact('control left', await def.after());
        if (process.env.NOIMPORT === '1') {
            if (def.press === begin) {
                await cont('Contributors');
                const s = await snap('control-contributors');
                fact('control contributors', {affiliation: process.env.AFFILIATION || null, list: flat(await b.locator('.listPanel--contributor, .contributorsListPanel, [data-cy="contributor-manager"]').first().innerText(), 200), notices: s.notices});
            }
            return;
        }

        // once during the import
        await def.prepare(T2);
        const st = await pressImport(a);
        const first = await timed('during', () => def.press(), st);
        if (def.press === begin) fact('during left', {...await formState(), drafts: drafts()});
        if (PART === 'begin' && first.result !== 'wizard opened') {
            await timed('second-press', () => def.press(), {...st, get end() { return st.end; }});
            fact('second press left', {...await formState(), drafts: drafts()});
            if (/^refused/.test(facts['second-press'].result || '')) {
                await st.done;
                await timed('press-after-import', () => def.press(), st);
            }
        }
        if (PART.startsWith('wizard')) { fact('wizard right after', await wizardState()); await sleep(5000); await snap('during-later'); fact('wizard 5 s later', await wizardState()); }
        await st.done;
        fact('import', {status: st.status, seconds: sec(st.end - st.start), text: st.text, error: st.error});
        if (PART.startsWith('wizard')) {
            await sleep(3000);
            fact('wizard, the import over', await wizardState());
            await snap('import-over');
            await loc(b, 'wizard footer (its "Saving" line)', b.locator('.submissionWizard__footer'));
            await b.goto(url(`/submission?id=${begun}`));
            await b.locator('.submissionWizard__footer').waitFor({timeout: T});
            await idle(b);
            await cont('Details');
        }
        if (def.after) { fact('during left', await def.after()); await snap('after-reload'); }
        if (def.press === begin) {
            fact('my submissions', await myList('my-submissions'));
            fact('my submissions, reloaded', await myList('my-submissions-reload'));
            fact('drafts', drafts());
            if (def.user === 'b') {
                // the control's draft and the refused one, looked for by number in the editorial dashboard's "Active submissions"
                const [made, left] = drafts().map((d) => d.split('|')[0]);
                const find = async (p, origin, who) => {
                    await p.goto(`${origin}/index.php/${ctx}/en/dashboard/editorial?currentViewId=active`);
                    await p.locator('table tbody tr').first().waitFor({timeout: T}).catch(() => {});
                    await idle(p);
                    const whole = await snap(`active-${who}`, p);
                    const out = {'whole list': {heading: flat(whole.text.main, 40), rows: (await p.locator('table tbody tr').allInnerTexts()).map((x) => flat(x, 90)).slice(0, 8), count: await p.locator('table tbody tr').count()}};
                    for (const [k, id] of [['control draft', made], ['refused draft', left]]) {
                        const box = p.getByRole('searchbox', {name: /Search submissions, ID/}).last();
                        await box.fill(String(id));
                        await box.press('Enter');
                        await sleep(1500);
                        const s = await snap(`find-${k.split(' ')[0]}-${who}`, p);
                        out[k] = {id, heading: flat(s.text.main, 40), rows: (await p.locator('table tbody tr').allInnerTexts()).map((x) => flat(x, 200))};
                    }
                    return out;
                };
                fact('active list, the presser', await find(b, E, 'presser'));
                fact('active list, the manager', await find(a, app.baseURL, 'manager'));
                // the refused draft's own control, pressed by the manager
                if (left) {
                    const c = a.locator('table tbody tr').filter({hasText: left}).getByText('Complete submission', {exact: true}).first();
                    await loc(a, 'Active submissions: the row\'s "Complete submission"', c);
                    await c.click();
                    await sleep(3000);
                    const s = await snap('refused-opened-manager', a);
                    fact('refused draft opened, the manager', {url: a.url().replace(app.baseURL, ''), text: flat(s.text.main, 500), dialog: flat(s.text.dialog, 300), notices: s.notices});
                }
                await b.goto(url('/dashboard/mySubmissions?currentViewId=incomplete-submissions'));
                await b.locator('table tbody tr').first().waitFor({timeout: T}).catch(() => {});
                const inc = await snap('incomplete-mine');
                fact('my incomplete submissions', {heading: flat(inc.text.main, 60), rows: (await b.locator('table tbody tr').allInnerTexts()).map((x) => flat(x, 200))});
            }
        }
    } catch (e) {
        fact('ERROR', flat(e.stack || e.message, 1200));
        await snap('error').catch(() => {});
        await snap('error-manager', a).catch(() => {});
        process.exitCode = 1;
    } finally {
        await A.close();
        await B.close();
    }
});
