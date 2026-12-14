// U63 claim check I1 (housekeeping 2026-12-14, an incidentals row dated 2026-12-08): the PubMed tool from the
// server's command line (`php tools/importExport.php PubMedExportPlugin <file> <journal> issue <id>` exits 255
// with a TypeError, the `articles` form works), read against Rule 20b (the Native XML Plugin's command line) and
// the PubMed XML Export Plugin's Rules 29-32 (with 35a for its Settings tab). Spec docs/specs/U63-import-export.md.
//
// Per app and run, one scratch tag (u63i1d14…) and these contexts:
//   A  {all} the Native source: Heron (published; OJS in Vol. 61 No. 1 (2026) with a PDF galley, OMP with a "PDF"
//      publication format, OPS with a galley), Axolotl (a review round with a file; OJS OMP), Finch (OMP:
//      published, no publication format)
//   D  {all} the Native command-line import target (manager {D}m)
//   O  {OMP} a press with its four ONIX details filled, holding Wren (published, a "PDF" format)
//   P  {OJS} the PubMed journal: Online ISSN 1234-5679, Vol. 61 No. 1 (2026) published holding Axolotl limb memory
//      and Bison horn growth (published, PDF galleys), Vol. 61 No. 2 (2026) unpublished holding Caracal den
//      survey (scheduled), Okapi field notes (submitted); manager {P}m. On OMP and OPS, A's manager reads the
//      PubMed tool's address (the read-only control of "{OJS}").
//
// Phases, in order (PHASES=seed,native,pubcli,pubweb,pubcli2; default all). State: outFile('i1-state.json'),
// per run and app; delete it (or use a new PROBE_RUN) for a fresh seed.
//   native   Rule 20b: CLI export of A's items; CLI import into D with the account named as Rule 20b writes
//            it (a bare {username}: {D}m, an unknown name) and as the tool's usage writes it (`--user_name`),
//            and with none, each import's event log users read; an invalid file on the CLI and on the
//            "Import" tab as {D}m; OMP's format/no-format files and O's export (OMP6)
//   pubcli   the row: PubMedExportPlugin issue <P's issue 1 | issue 2 | unknown id>, articles <ids | none>,
//            no arguments; the same `issue 1` / `articles` with the offline prepend (offline-prepend.php,
//            beside this script, loaded through `php -d auto_prepend_file=`), and offline-control.php (beside
//            it: a fetch of NLM's DTD and a libxml load of it) under it and without it as the control; on
//            publicknowledge `issue 1` (read-only, the row's own evidence);
//            OMP and OPS: the tool's name on their command line
//   pubweb   as {P}m: the tool's page (Rule 29), Rule 35a's tab switch and page leave, the article and issue
//            lists (Rules 31, 32, the positive control of the row: "Export Issues" with the same issue 1),
//            nothing ticked on both, "Save" of the NLM title and of an empty box (Rule 30); OMP/OPS: the
//            tool's address (Rule 5)
//   pubcli2  the CLI `issue` and `articles` forms again after the NLM title was saved (JournalTitle read);
//            then the title saved empty on the screen and Axolotl exported from the CLI and from the screen
//
// Run (main fleet; each app under the slot's lock, two runs; the phases after a code change on a seeded run:
// PHASES=native,pubcli with the same PROBE_RUN):
//   PROBE_FEATURE=U63 PROBE_AGENT=ccI1 PROBE_RUN=r1 PROBE_NOTES_FEATURE=U63 bin/app-lock.sh shared ojs -- \
//       node bin/probe.js ojs shared/playwright/checks/U63/I1/i1.js        (then omp, ops; then PROBE_RUN=r2)
// Facts: .reports/U63/ccI1/i1-<run>-<app>.json (merged per phase), snapshots i1-<step>-<run>-<app>.json/.png,
// the CLI and web files as outFile('i1-*.xml'). No assertions: the script records, the reader judges.
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {forEachApp, launch, signIn, signOut, record, screen, shot, idle, tag, outFile, sql, serverLog, note, loc} =
    require('../../../probe');

const REPO = path.resolve(__dirname, '../../../../..');
const PREPEND = path.join(__dirname, 'offline-prepend.php');
const ALL = ['seed', 'native', 'pubcli', 'pubweb', 'pubcli2'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const log = (...a) => console.log('[i1]', new Date().toISOString().slice(11, 19), ...a);

/** tools/importExport.php from the app's directory with the fleet's config; stdout and stderr kept apart. */
function cli(app, plugin, args, {offline = false} = {}) {
    const root = path.resolve(REPO, app.root);
    const env = {...process.env, PKP_CONFIG_FILE: path.isAbsolute(app.configFile) ? app.configFile : path.resolve(REPO, app.configFile)};
    const php = offline ? ['-d', `auto_prepend_file=${PREPEND}`] : [];
    const t0 = Date.now();
    const r = spawnSync('php', [...php, 'tools/importExport.php', plugin, ...args], {cwd: root, env, encoding: 'utf8', timeout: 300_000, maxBuffer: 32 * 1024 * 1024});
    const lines = (s) => String(s || '').split('\n').filter((l) => l.trim());
    const out = lines(r.stdout);
    const err = lines(r.stderr);
    const keep = (l) => !/^- The submission file \d+ was skipped/.test(l) && !/^PHP (Notice|Deprecated):\s+tempnam/.test(l);
    return {
        cmd: `php ${offline ? '-d auto_prepend_file=offline-prepend.php ' : ''}tools/importExport.php ${plugin} ${args.map((a) => (a.includes('/') ? path.basename(a) : a)).join(' ')}`,
        exit: r.status, signal: r.signal || null, ms: Date.now() - t0,
        stdout: out.filter(keep).slice(0, 40).map((l) => flat(l, 500)),
        stderr: err.filter(keep).slice(0, 20).map((l) => flat(l, 500)),
        skippedLines: [...out, ...err].filter((l) => /^- The submission file \d+ was skipped/.test(l)).map((l) => flat(l, 200)),
        tempnamNotices: [...out, ...err].filter((l) => /tempnam/.test(l)).length,
    };
}

/** What a PubMed file holds. */
function pubmedFile(file) {
    if (!fs.existsSync(file)) return {exists: false};
    const x = fs.readFileSync(file, 'utf8');
    return {
        exists: true, bytes: x.length,
        doctype: flat((x.match(/<!DOCTYPE[^>]*>/) || [null])[0], 200),
        articles: (x.match(/<Article>/g) || []).length,
        journalTitles: [...new Set([...x.matchAll(/<JournalTitle>([^<]*)<\/JournalTitle>/g)].map((m) => m[1]))],
        issns: [...new Set([...x.matchAll(/<Issn>([^<]*)<\/Issn>/g)].map((m) => m[1]))],
        titles: [...x.matchAll(/<ArticleTitle>([^<]*)<\/ArticleTitle>/g)].map((m) => flat(m[1], 120)),
        head: flat(x, 200),
    };
}

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const statePath = outFile('i1-state.json');
    const S = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, flat(JSON.stringify(v), 1500)); };
    const srv = serverLog(app);
    const entity = isOJS ? 'article' : isOMP ? 'monograph' : 'preprint';
    const ctxId = (p) => Number(sql(app, `select ${app.contextTables.id} from ${app.contextTables.table} where path = '${p}'`));
    const subRows = (p) => sql(app, `select submission_id, stage_id, status from submissions where context_id = ${ctxId(p)} order by 1`).split('\n').filter(Boolean);

    // ------------------------------------------------------------------ seed
    if (on('seed') && !S.t) {
        const t = (S.t = tag('u63i1d14'));
        const U = (u, roles, g, f) => ({username: u, roles, givenName: g, familyName: f});
        const newCtx = async (k, users, extra = {}) => {
            const p = `${t}${k}`;
            await app.api.createContext({tag: p, context: {name: `U63 I1 ${k.toUpperCase()} ${t}`, acronym: `I${k.toUpperCase()}`, contactName: 'I Contact', contactEmail: `${p}c@mail.test`, country: 'CA'}, users, ...extra});
            return p;
        };
        const sub = async (ctx, k, submitter, title, extra) => {
            const r = await app.api.createSubmission({tag: `${ctx}${k}`, context: ctx, submitter, title, ...extra});
            return {id: r.submissionId || r.id, title};
        };
        const file = isOJS || isOMP ? {files: [{file: 'article.pdf'}]} : {};
        S.A = await newCtx('a', [U(`${t}am`, ['manager'], 'Ama', 'Manager'), U(`${t}aau`, ['author'], 'Ada', 'Author')],
            isOJS ? {issues: [{volume: 61, number: 1, year: 2026, published: true}]} : {});
        S.subs = {};
        const pub = isOJS ? {decisions: ['skipExternalReview', 'sendToProduction'], galleys: [{label: 'PDF', file: 'article.pdf'}], published: true, issue: {volume: 61, number: 1, year: 2026}}
            : isOMP ? {decisions: ['skipExternalReview', 'sendToProduction'], publicationFormats: [{name: 'PDF', file: 'article.pdf'}], published: true}
                : {galleys: [{label: 'PDF', file: 'preprint.pdf'}], published: true};
        S.subs.heron = await sub(S.A, 'h', `${t}aau`, `Heron published ${t}`, {...file, ...pub});
        if (isOJS || isOMP) {
            try { S.subs.axolotl = await sub(S.A, 'x', `${t}aau`, `Axolotl review ${t}`, {...file, reviewRounds: [{files: [{file: 'article.pdf'}]}]}); } catch (e) { S.axolotlError = flat(e.message, 300); }
        }
        if (isOMP) {
            try { S.subs.finch = await sub(S.A, 'f', `${t}aau`, `Finch no format ${t}`, {...file, decisions: ['skipExternalReview', 'sendToProduction'], published: true}); } catch (e) { S.finchError = flat(e.message, 300); }
        }
        S.D = await newCtx('d', [U(`${t}dm`, ['manager'], 'Dee', 'Manager')]);
        if (isOMP) {
            S.O = await newCtx('o', [U(`${t}om`, ['manager'], 'Oona', 'Manager'), U(`${t}oau`, ['author'], 'Otto', 'Author')], {publisher: 'I Press', location: 'Vancouver', codeType: 'Proprietary (01)', codeValue: 'I1'});
            S.wren = (await sub(S.O, 'w', `${t}oau`, `Wren formatted ${t}`, {files: [{file: 'article.pdf'}], decisions: ['skipExternalReview', 'sendToProduction'], publicationFormats: [{name: 'PDF', file: 'article.pdf'}], published: true})).id;
        }
        if (isOJS) {
            const r = await app.api.createContext({tag: `${t}p`, context: {name: `U63 I1 PubMed ${t}`, acronym: 'IPM', contactName: 'P Contact', contactEmail: `${t}pc@mail.test`, country: 'CA'}, onlineIssn: '1234-5679',
                users: [U(`${t}pm`, ['manager'], 'Pia', 'Manager'), U(`${t}pau`, ['author'], 'Pat', 'Author')],
                issues: [{volume: 61, number: 1, year: 2026, published: true}, {volume: 61, number: 2, year: 2026}]});
            S.P = `${t}p`;
            S.issues = (r.issues || []).map((i) => ({id: i.id, volume: i.volume, number: i.number, published: i.published}));
            const gal = {files: [{file: 'article.pdf'}], decisions: ['skipExternalReview', 'sendToProduction'], galleys: [{label: 'PDF', file: 'article.pdf'}], published: true};
            S.p = {};
            S.p.axolotl = await sub(S.P, 'a', `${t}pau`, 'Axolotl limb memory', {...gal, issue: {volume: 61, number: 1, year: 2026}});
            S.p.bison = await sub(S.P, 'b', `${t}pau`, 'Bison horn growth', {...gal, issue: {volume: 61, number: 1, year: 2026}});
            S.p.caracal = await sub(S.P, 'c', `${t}pau`, 'Caracal den survey', {...gal, issue: {volume: 61, number: 2, year: 2026}});
            S.p.okapi = await sub(S.P, 'o', `${t}pau`, 'Okapi field notes', {files: [{file: 'article.pdf'}]});
            S.pStatus = sql(app, `select s.submission_id, s.status, p.issue_id from submissions s join publications p on p.publication_id = s.current_publication_id where s.context_id = ${ctxId(S.P)} order by 1`).split('\n');
        }
        save();
        fact('seed', {t, A: S.A, subs: S.subs, D: S.D, O: S.O || null, wren: S.wren || null, P: S.P || null, issues: S.issues || null, p: S.p || null, pStatus: S.pStatus || null, axolotlError: S.axolotlError || null, finchError: S.finchError || null});
        note(`ccI1 I1 [${app.name}]: scratch tag ${t}: A ${S.A} (Native source: Heron published${isOMP ? ' with a PDF format, Finch published no format' : ''}${isOJS || isOMP ? ', Axolotl review file' : ''}), D ${S.D} (CLI import target)${S.O ? `, O ${S.O} (ONIX filled, Wren)` : ''}${S.P ? `, P ${S.P} (PubMed: ISSN 1234-5679, Vol. 61 No. 1 (2026) published with Axolotl limb memory and Bison horn growth, No. 2 unpublished with Caracal den survey scheduled, Okapi field notes submitted)` : ''}; managers {ctx}m`);
    }
    const t = S.t;
    if (!t) throw new Error('no seed: run the seed phase first');

    // ------------------------------------------------------------------ native: Rule 20b, OMP6
    if (on('native')) {
        const o = {export: {}, import: {}};
        S.files = {};
        for (const [k, s] of Object.entries(S.subs)) {
            const f = outFile(`i1-native-${k}.xml`);
            if (fs.existsSync(f)) fs.unlinkSync(f);
            o.export[k] = cli(app, 'NativeImportExportPlugin', ['export', f, S.A, entity, String(s.id)]);
            o.export[k].file = fs.existsSync(f) ? {bytes: fs.statSync(f).size, publicationFormats: (fs.readFileSync(f, 'utf8').match(/<publication_format\b/g) || []).length} : null;
            if (o.export[k].file) S.files[k] = f;
        }
        // `who`: the account arguments after the journal path (Rule 20b's bare {username}, or the tool's own
        // `--user_name {username}`); the imported submissions' event log (the workflow's activity log) names
        // the account the import ran as
        const imp = async (k, file, ctx, who) => {
            const before = subRows(ctx);
            const r = cli(app, 'NativeImportExportPlugin', ['import', file, ctx, ...who]);
            const after = subRows(ctx);
            r.added = after.filter((x) => !before.includes(x));
            if (r.added.length) {
                const ids = r.added.map((x) => Number(x.split('|')[0]));
                r.uploaders = sql(app, `select sf.submission_id, sf.file_stage, u.username from submission_files sf left join users u on u.user_id = sf.uploader_user_id where sf.submission_id in (${ids.join(',')}) order by 1`).split('\n').filter(Boolean);
                r.eventLogUsers = sql(app, `select distinct coalesce(u.username, '<none>') from event_log e left join users u on u.user_id = e.user_id where e.assoc_type = 1048585 and e.assoc_id in (${ids.join(',')})`).split('\n').filter(Boolean);
            }
            o.import[k] = r;
        };
        // the file each app imports cleanly (OMP: a book with no publication format, OMP6)
        const okItem = isOMP ? 'finch' : 'heron';
        if (S.files.heron) await imp('heron-bare-username', S.files.heron, S.D, [`${t}dm`]);
        if (S.files[okItem]) {
            if (isOMP) await imp('finch-bare-username', S.files.finch, S.D, [`${t}dm`]);
            await imp(`${okItem}-unknown-bare-username`, S.files[okItem], S.D, [`${t}nosuchuser`]);
            await imp(`${okItem}-user-name-flag`, S.files[okItem], S.D, ['--user_name', `${t}dm`]);
            await imp(`${okItem}-user-name-flag-unknown`, S.files[okItem], S.D, ['--user_name', `${t}nosuchuser`]);
            await imp(`${okItem}-no-username`, S.files[okItem], S.D, []);
            // Rule 11 from the command line: the same file with an element the format lacks
            const bad = outFile('i1-native-invalid.xml');
            fs.writeFileSync(bad, fs.readFileSync(S.files[okItem], 'utf8').replace(/(<(article|monograph|preprint)\b[^>]*>)/, '$1<bogus_element/>'));
            await imp('invalid', bad, S.D, [`${t}dm`]);
            // the same invalid file on the "Import" tab, as D's manager (what Rule 20b says the CLI prints)
            const {page, close} = await launch(app);
            try {
                await signIn(page, `${t}dm`, {contextPath: S.D});
                await page.goto(app.url(`/index.php/${S.D}/management/importexport/plugin/NativeImportExportPlugin`));
                await idle(page).catch(() => {});
                const tabs = async () => page.locator('#importExportTabs [role="tab"]').evaluateAll((ts) => ts.map((x) => x.innerText.trim()));
                const up = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000}).catch(() => null);
                await page.locator('#importXmlForm input[type=file]').first().setInputFiles(bad);
                await up; await idle(page).catch(() => {}); await sleep(500);
                const n0 = (await tabs()).length;
                const n = subRows(S.D).length;
                await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
                for (let i = 0; i < 60 && (await tabs()).length === n0; i++) await sleep(500);
                await idle(page).catch(() => {}); await sleep(800);
                const s = await screen(page);
                record('i1-native-web-invalid', s);
                await shot(page, 'i1-native-web-invalid');
                o.webInvalid = {tabs: await tabs(), panel: flat(await page.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 1500), added: subRows(S.D).length - n};
            } finally {
                await close();
            }
        }
        if (isOMP && S.wren) {
            const f = outFile('i1-native-wren.xml');
            if (fs.existsSync(f)) fs.unlinkSync(f);
            o.export.wrenOnix = cli(app, 'NativeImportExportPlugin', ['export', f, S.O, 'monograph', String(S.wren)]);
            o.export.wrenOnix.file = fs.existsSync(f) ? {bytes: fs.statSync(f).size} : null;
        }
        o.dRows = subRows(S.D);
        save();
        fact('native', o);
    }

    // ------------------------------------------------------------------ pubcli: the row
    const pubCliRound = (label) => {
        const o = {};
        if (!isOJS) {
            const f = outFile(`i1-pub-${label}-absent.xml`);
            o.absent = cli(app, 'PubMedExportPlugin', [f, S.A, 'issue', '1']);
            o.absent.fileExists = fs.existsSync(f);
            return o;
        }
        const [i1, i2] = S.issues;
        const run = (k, args, opts) => {
            const f = outFile(`i1-pub-${label}-${k}.xml`);
            if (fs.existsSync(f)) fs.unlinkSync(f);
            o[k] = cli(app, 'PubMedExportPlugin', [f, ...args], opts);
            o[k].file = pubmedFile(f);
        };
        run('issue1', [S.P, 'issue', String(i1.id)]);
        run('issue2-unpublished', [S.P, 'issue', String(i2.id)]);
        run('issue-unknown', [S.P, 'issue', '999999']);
        run('articles-published', [S.P, 'articles', String(S.p.axolotl.id), String(S.p.bison.id)]);
        run('articles-scheduled', [S.P, 'articles', String(S.p.caracal.id)]);
        run('articles-none', [S.P, 'articles']);
        run('no-type', [S.P]);
        run('offline-issue1', [S.P, 'issue', String(i1.id)], {offline: true});
        run('offline-articles', [S.P, 'articles', String(S.p.axolotl.id)], {offline: true});
        // the control of the offline prepend (offline-control.php: a plain fetch of NLM's DTD and a libxml
        // validation against NLM's address), under it and without it; auto_prepend_file skips `php -r`
        const fetch = (pre) => spawnSync('php', [...(pre ? ['-d', `auto_prepend_file=${PREPEND}`] : []), path.join(__dirname, 'offline-control.php')],
            {encoding: 'utf8', timeout: 60_000}).stdout;
        o.offlineControl = {withPrepend: flat(fetch(true), 200), without: flat(fetch(false), 200)};
        if (label === 'before') run('publicknowledge-issue1', [app.contextPath, 'issue', '1']);
        return o;
    };
    if (on('pubcli')) {
        fact('pubcli', pubCliRound('before'));
    }

    // ------------------------------------------------------------------ pubweb
    if (on('pubweb')) {
        const {page, close} = await launch(app);
        page.setDefaultTimeout(20_000);
        let dialogMode = 'dismiss';
        const dialogs = [];
        page.on('dialog', (d) => {
            dialogs.push({type: d.type(), message: flat(d.message(), 300), answer: d.type() === 'beforeunload' ? 'accept' : dialogMode, at: rel(page.url())});
            (d.type() === 'beforeunload' || dialogMode === 'accept' ? d.accept() : d.dismiss()).catch(() => {});
        });
        const o = {};
        const snap = async (name, extra = {}) => {
            const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message, 300)}));
            record(`i1-${name}`, {...s, ...extra});
            await shot(page, `i1-${name}`).catch(() => {});
            return {url: rel(s.url), notices: s.notices};
        };
        try {
            if (!isOJS) {
                await signIn(page, `${t}am`, {contextPath: S.A});
                const r = await page.goto(app.url(`/index.php/${S.A}/management/importexport/plugin/PubMedExportPlugin`));
                await idle(page).catch(() => {});
                o.absent = {status: r ? r.status() : null, snap: await snap('pub-absent'), body: flat(await page.locator('body').innerText().catch(() => null), 600), html: flat(await page.content(), 300)};
                await signOut(page).catch(() => {});
                fact('pubweb', o);
                return;
            }
            const TOOL = `/index.php/${S.P}/management/importexport/plugin/PubMedExportPlugin`;
            const tabsNow = async () => page.locator('#exportTabs [role="tab"]').evaluateAll((ts) => ts.map((x) => `${x.innerText.trim()}${x.getAttribute('aria-selected') === 'true' ? '*' : ''}`)).catch(() => []);
            const tabLink = (name) => page.locator('#exportTabs > ul').getByRole('tab', {name, exact: true}).getByRole('link', {name, exact: true});
            const box = () => page.locator('#settings-tab').getByRole('textbox', {name: 'NLM Title Abbreviation', exact: true});
            const openTool = async () => {
                const r = await page.goto(app.url(TOOL));
                await idle(page).catch(() => {});
                await box().waitFor({timeout: 20_000}).catch(() => {});
                return r ? r.status() : null;
            };
            const openTab = async (name) => {
                await tabLink(name).click();
                await idle(page).catch(() => {});
                if (name === 'Export Articles') await page.locator('#exportSubmissions-tab .listPanel__item').first().waitFor({timeout: 20_000}).catch(() => {});
                if (name === 'Export Issues') await page.locator('#exportIssues-tab tr.gridRow').first().waitFor({timeout: 20_000}).catch(() => {});
                await sleep(400);
            };
            const pressExport = async (button, op, name) => {
                const from = srv.mark();
                const t0 = Date.now();
                const answered = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes(op), {timeout: 120_000});
                const downloaded = page.waitForEvent('download', {timeout: 120_000}).catch(() => null);
                await button.click();
                const res = await answered;
                const h = res.headers();
                const out = {request: `POST ${rel(res.url()).replace(/csrfToken=[^&]+/, 'csrf')}`, status: res.status(), seconds: Math.round((Date.now() - t0) / 100) / 10, contentType: h['content-type'] || null, disposition: h['content-disposition'] || null};
                if (/attachment/.test(out.disposition || '')) {
                    const dl = await downloaded;
                    const f = outFile(`i1-web-${name}.xml`);
                    await dl.saveAs(f);
                    out.download = {name: dl.suggestedFilename(), ...pubmedFile(f)};
                    await sleep(500);
                    out.urlAfter = rel(page.url());
                    out.tabsAfter = await tabsNow();
                } else {
                    await page.waitForLoadState('domcontentloaded').catch(() => {});
                    await sleep(500);
                    out.download = null;
                    out.snap = await snap(`web-${name}`);
                    out.heading = flat(await page.locator('h2').first().innerText().catch(() => null), 100);
                    out.errors = (await page.locator('body > p').allInnerTexts().catch(() => [])).map((x) => flat(x, 300)).filter(Boolean);
                    out.invalidXmlHeading = flat(await page.locator('h3').first().innerText().catch(() => null), 100);
                    out.fileText = flat(await page.locator('pre').first().innerText().catch(() => null), 400);
                }
                await sleep(800);
                out.log = srv.since(from, {only: `/${S.P}/`}).slice(0, 6);
                return out;
            };
            const tickArticle = async (title) => {
                const b = page.locator('#exportSubmissions-tab .listPanel__item label').filter({hasText: title}).first().locator('input[type=checkbox]');
                await b.check();
                return b.getAttribute('value');
            };
            const issueRow = (name) => page.locator('#exportIssues-tab tr.gridRow').filter({hasText: name}).first();
            const articlesButton = () => page.locator('#exportSubmissions-tab').getByRole('button', {name: 'Export Articles', exact: true});
            const issuesButton = () => page.locator('#exportIssues-tab').getByRole('button', {name: 'Export Issues', exact: true});
            const I1 = 'Vol. 61 No. 1 (2026)';
            const I2 = 'Vol. 61 No. 2 (2026)';

            await signIn(page, `${t}pm`, {contextPath: S.P});
            // Rule 29: the page, Settings open first
            o.open = {status: await openTool()};
            o.open.tabs = await tabsNow();
            o.open.box = await box().inputValue().catch(() => null);
            o.open.snap = await snap('pub-open');
            await loc(page, 'PubMed tool: the tab strip', page.locator('#exportTabs > ul').getByRole('tab'));
            await loc(page, 'PubMed Settings: NLM Title Abbreviation box', box());
            await loc(page, 'PubMed Settings: Save', page.locator('#settings-tab').getByRole('button', {name: 'Save', exact: true}));
            o.open.settingsButtons = await page.locator('#settings-tab').getByRole('button').allInnerTexts().then((a) => a.map((x) => flat(x, 40))).catch(() => []);
            o.open.settingsLinks = await page.locator('#settings-tab a').evaluateAll((as) => as.map((a) => ({text: a.innerText.trim(), href: a.getAttribute('href'), target: a.getAttribute('target')}))).catch(() => []);

            // Rule 35a on the PubMed Settings tab: a typed, unsaved title, another tab pressed (Cancel, then OK)
            await box().fill('U63 unsaved');
            await box().blur();
            dialogMode = 'dismiss';
            let d0 = dialogs.length;
            await tabLink('Export Articles').click();
            await sleep(1200);
            o.unsaved = {cancel: {dialogs: dialogs.slice(d0), tabs: await tabsNow(), box: await box().inputValue().catch(() => null)}};
            dialogMode = 'accept';
            d0 = dialogs.length;
            await openTab('Export Articles');
            o.unsaved.ok = {dialogs: dialogs.slice(d0), tabs: await tabsNow()};
            o.unsaved.okSnap = await snap('pub-35a-ok-articles');
            await openTab('Settings');
            await box().waitFor({timeout: 20_000}).catch(() => {});
            o.unsaved.back = {tabs: await tabsNow(), box: await box().inputValue().catch(() => null), saved: sql(app, `select setting_value from plugin_settings where plugin_name = 'pubmedexportplugin' and context_id = ${ctxId(S.P)} and setting_name = 'nlmTitle'`)};
            // the page left with the change in the box: what is asked, what is kept
            await box().fill('U63 unsaved leave');
            await box().blur();
            d0 = dialogs.length;
            dialogMode = 'accept';
            await page.goto(app.url(`/index.php/${S.P}/management/tools`)).catch((e) => { o.leaveError = flat(e.message, 200); });
            await idle(page).catch(() => {});
            o.unsaved.leave = {dialogs: dialogs.slice(d0), url: rel(page.url())};
            await openTool();
            o.unsaved.leave.boxOnReturn = await box().inputValue().catch(() => null);
            o.unsaved.leave.tabsOnReturn = await tabsNow();
            dialogMode = 'dismiss';

            // Rule 31: Export Articles (list, Select All, one ticked, nothing ticked)
            await openTab('Export Articles');
            o.articles = {titles: await page.locator('#exportSubmissions-tab .listPanel__item').allInnerTexts().then((a) => a.map((x) => flat(x, 160))).catch(() => [])};
            o.articles.buttons = await page.locator('#exportSubmissions-tab').getByRole('button').allInnerTexts().then((a) => a.map((x) => flat(x, 40))).catch(() => []);
            o.articles.snap = await snap('pub-articles');
            await loc(page, 'PubMed Export Articles: the export button', articlesButton());
            const selAll = page.locator('#exportSubmissions-tab').getByRole('button', {name: 'Select All', exact: true});
            if (await selAll.count()) {
                await selAll.click(); await sleep(400);
                o.articles.selectAll = {checked: await page.locator('#exportSubmissions-tab .listPanel__item input[type=checkbox]:checked').count(), buttons: await page.locator('#exportSubmissions-tab').getByRole('button').allInnerTexts().then((a) => a.map((x) => flat(x, 40)))};
                const selNone = page.locator('#exportSubmissions-tab').getByRole('button', {name: 'Select None', exact: true});
                if (await selNone.count()) { await selNone.click(); await sleep(400); }
                o.articles.selectNone = {checked: await page.locator('#exportSubmissions-tab .listPanel__item input[type=checkbox]:checked').count()};
            }
            o.articles.ticked = await tickArticle('Axolotl limb memory');
            o.articles.exportOne = await pressExport(articlesButton(), 'PubMedExportPlugin/exportSubmissions', 'articles-axolotl-before-save');
            o.articles.exportOne.boxStillTicked = await page.locator('#exportSubmissions-tab .listPanel__item input[type=checkbox]:checked').count().catch(() => null);
            await openTool();
            await openTab('Export Articles');
            o.articles.tickedScheduled = await tickArticle('Caracal den survey');
            o.articles.exportScheduled = await pressExport(articlesButton(), 'PubMedExportPlugin/exportSubmissions', 'articles-caracal');
            await openTool();
            await openTab('Export Articles');
            o.articles.exportNone = await pressExport(articlesButton(), 'PubMedExportPlugin/exportSubmissions', 'articles-none');

            // Rule 32: Export Issues (the row's positive control: issue 1, the same as the CLI's)
            await openTool();
            await openTab('Export Issues');
            o.issues = {rows: await page.locator('#exportIssues-tab tr.gridRow').allInnerTexts().then((a) => a.map((x) => flat(x, 160))).catch(() => []),
                columns: await page.locator('#exportIssues-tab').getByRole('columnheader').allInnerTexts().then((a) => a.map((x) => flat(x, 40))).catch(() => []),
                buttons: await page.locator('#exportIssues-tab').getByRole('button').allInnerTexts().then((a) => a.map((x) => flat(x, 40))).catch(() => [])};
            o.issues.snap = await snap('pub-issues');
            await loc(page, 'PubMed Export Issues: an issue row box', issueRow(I1).locator('input[type=checkbox]'));
            await loc(page, 'PubMed Export Issues: the export button', issuesButton());
            await issueRow(I1).locator('input[type=checkbox]').check();
            o.issues.exportI1 = await pressExport(issuesButton(), 'PubMedExportPlugin/exportIssues', 'issues-i1-before-save');
            await openTool();
            await openTab('Export Issues');
            await issueRow(I2).locator('input[type=checkbox]').check();
            o.issues.exportI2 = await pressExport(issuesButton(), 'PubMedExportPlugin/exportIssues', 'issues-i2');
            await openTool();
            await openTab('Export Issues');
            o.issues.exportNone = await pressExport(issuesButton(), 'PubMedExportPlugin/exportIssues', 'issues-none');

            // Rule 30: "Save" of the NLM title, the reload, the files; then saved empty
            await openTool();
            await box().fill('U63 I1 Abbr');
            const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /PubMedExportPlugin/.test(r.url()), {timeout: 30_000}).catch(() => null);
            await page.locator('#settings-tab').getByRole('button', {name: 'Save', exact: true}).click();
            const sr = await saved;
            o.save = {status: sr ? sr.status() : null, request: sr ? rel(sr.url()).replace(/csrfToken=[^&]+/, 'csrf') : null};
            o.save.snap = await snap('pub-saved');
            o.save.stored = sql(app, `select setting_value from plugin_settings where plugin_name = 'pubmedexportplugin' and context_id = ${ctxId(S.P)} and setting_name = 'nlmTitle'`);
            await page.reload(); await idle(page).catch(() => {});
            await box().waitFor({timeout: 20_000}).catch(() => {});
            o.save.afterReload = {tabs: await tabsNow(), box: await box().inputValue().catch(() => null)};
            await openTab('Export Issues');
            await issueRow(I1).locator('input[type=checkbox]').check();
            o.save.exportI1 = await pressExport(issuesButton(), 'PubMedExportPlugin/exportIssues', 'issues-i1-after-save');
            await openTool();
            await openTab('Export Articles');
            await tickArticle('Axolotl limb memory');
            o.save.exportArticle = await pressExport(articlesButton(), 'PubMedExportPlugin/exportSubmissions', 'articles-axolotl-after-save');
            save();
            fact('pubweb', o);
        } catch (e) {
            o.error = flat(e.stack, 1500);
            await snap('pub-error').catch(() => {});
            fact('pubweb', o);
        } finally {
            fact('dialogs', dialogs);
            await close();
        }
    }

    // ------------------------------------------------------------------ pubcli2: after the title was saved
    if (on('pubcli2') && isOJS) {
        fact('pubcli2', pubCliRound('after'));
        // then the box saved empty (through the screen), and the CLI article form once more
        const {page, close} = await launch(app);
        try {
            await signIn(page, `${t}pm`, {contextPath: S.P});
            await page.goto(app.url(`/index.php/${S.P}/management/importexport/plugin/PubMedExportPlugin`));
            await idle(page).catch(() => {});
            const box = page.locator('#settings-tab').getByRole('textbox', {name: 'NLM Title Abbreviation', exact: true});
            await box.waitFor({timeout: 20_000});
            await box.fill('');
            const saved = page.waitForResponse((r) => r.request().method() === 'POST' && /PubMedExportPlugin/.test(r.url()), {timeout: 30_000}).catch(() => null);
            await page.locator('#settings-tab').getByRole('button', {name: 'Save', exact: true}).click();
            const sr = await saved;
            const s = await screen(page);
            record('i1-pub-saved-empty', s);
            const f = outFile('i1-pub-empty-articles.xml');
            if (fs.existsSync(f)) fs.unlinkSync(f);
            const r = cli(app, 'PubMedExportPlugin', [f, S.P, 'articles', String(S.p.axolotl.id)]);
            r.file = pubmedFile(f);
            // the same article from "Export Articles" on the screen
            await page.locator('#exportTabs > ul').getByRole('tab', {name: 'Export Articles', exact: true}).getByRole('link', {name: 'Export Articles', exact: true}).click();
            await idle(page).catch(() => {});
            const b = page.locator('#exportSubmissions-tab .listPanel__item label').filter({hasText: 'Axolotl limb memory'}).first().locator('input[type=checkbox]');
            await b.waitFor({timeout: 20_000});
            await b.check();
            const dl = page.waitForEvent('download', {timeout: 60_000}).catch(() => null);
            await page.locator('#exportSubmissions-tab').getByRole('button', {name: 'Export Articles', exact: true}).click();
            const d = await dl;
            const wf = outFile('i1-web-articles-axolotl-saved-empty.xml');
            if (d) await d.saveAs(wf);
            const web = d ? {name: d.suggestedFilename(), ...pubmedFile(wf)} : {download: null, url: rel(page.url())};
            fact('pubcli-empty', {saveStatus: sr ? sr.status() : null, notices: s.notices, stored: sql(app, `select coalesce(setting_value, '<null>') from plugin_settings where plugin_name = 'pubmedexportplugin' and context_id = ${ctxId(S.P)} and setting_name = 'nlmTitle'`), articles: r, web});
        } finally {
            await close();
        }
    }
});
