// U41 claim check I1220: two rows of docs/tracking/incidentals.md, driven through the screens.
// Spec: docs/specs/U41-contributors-and-affiliations.md, Fields row "Preferred Public Name" (line 82), Rule 3 "The row"
// (118-131), Rule 4 (132-139), Rule 6's "Save Order" and the Edit window's "Save" (183-198), Side effects (376-384).
// Records; asserts nothing: the reader judges.
//
// PART=ppn (the default; OJS, OMP, OPS on `main` and on stable-3_5_0): the Contributors list's row for a contributor
// with a "Preferred Public Name". Per app, a scratch context (tag u41i1220p…: manager {t}m, author {t}a "Quilla
// Brandt", the submitter) and one submitted item with a second contributor "Tomas Varga" (seeded on main; added on
// screen on stable-3_5_0, whose seed has no `contributors`). As the manager on the workflow's Contributors: the list;
// Quilla's "Edit" (fields read), "Preferred Public Name" "Dr. Ilse Moravec" typed and "Save" (Country picked when
// empty); the list on the same page; the Delete confirmation ("Cancel"); "Order" mode's arrow names ("Cancel");
// "Preview"'s three formats; a reload; the list; Quilla's "Edit" read again. Tomas's "Edit" left with a name typed and
// not saved ("Close"); Tomas given "Prof. Tomas Xavier", saved, read, then the box emptied, saved, read, reloaded
// (the axis: no Preferred Public Name / one / one emptied). The submitter's own view of the list (mySubmissions).
//
// PART=deadlock (the `mariadb` line, OJS and OMP `main`): a contributor "Save" (round "save") and "Save Order" (round
// "order") by an editor ({t}e, the "editor" key) while the context's manager ({t}m) runs a Native XML import of other
// submissions on Tools › Import/Export › Native XML Plugin, in two browsers at once. The import file is built from
// two source submissions of the same scratch context (tag u41i1220d…), exported with the app's own CLI export
// (tools/importExport.php … export; the file is input data), their files and galleys/formats stripped and the items
// repeated (COPIES, default 100: an import longer than MariaDB's 50 s lock wait), written to outFile('i1220-import.xml'). The editor's item has three contributors,
// each given a CRediT role on screen first; it is seeded after the sources, so its last contributor, Gina Lund, holds the
// highest contributor id before the import. During each import the editor presses "Save" in Gina's "Edit" window
// every other time (the others in between) (the family name changed each time, so a rolled-back save shows) or, in round "order",
// "Order" › an arrow › "Save Order", until the import's answer arrives (the editor's browser on the reauth variant
// server, +91, the manager's on the probe server: each `php -S` answers one request at a time); each answer's status and time are kept,
// with the server log's lines since (Deadlock, Lock wait), the list and every contributor's CRediT rows after a reload.
// The runs of 2026-12-20: r1/r2 rounds save and order (COPIES 100), a1/a2 round add alone (OJS COPIES=600); c1 (OMP) is
// the same drive with the editor's item seeded before the sources (its contributors not next to the import's).
//
// Runs (one app per process, under the slot's lock, in the background; two runs each, r1/r2 on main and mariadb,
// s1/s2 on stable-3_5_0):
//   PROBE_FEATURE=U41 PROBE_AGENT=ccI1220 PROBE_RUN=r1 bin/app-lock.sh shared ojs -- node bin/probe.js ojs \
//     shared/playwright/checks/U41/I1220/i1220.js                                          (omp, ops; r2)
//   PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=U41-3_5 PROBE_NOTES_FEATURE=U41 PROBE_AGENT=ccI1220 PROBE_RUN=s1 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U41/I1220/i1220.js
//     (fleet: PKP_E2E_LINE=stable-3_5_0 npm run fleet-prep -- --feature U41-3_5)
//   npm run db -- start mariadb; PKP_E2E_LINE=mariadb npm run fleet-prep -- --feature U41-ma --apps ojs,omp --reset
//   PKP_E2E_LINE=mariadb PART=deadlock PROBE_FEATURE=U41-ma PROBE_NOTES_FEATURE=U41 PROBE_AGENT=ccI1220 PROBE_RUN=r1 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U41/I1220/i1220.js   (omp; r2)
//   then npm run db -- stop (after PKP_E2E_LINE=mariadb npm run probe-servers -- --stop).
// Env parts: PART (ppn | deadlock), COPIES (deadlock: items per import file, default 100), ROUNDS (deadlock: save,order,add;
// round "add" presses "Add Contributor" › "Save" during the import, a new contributor each time). OJS imports faster
// than OMP: COPIES=600 on OJS gives an import longer than 50 s (100 on OMP).
// No other script or input file. Outputs in .reports/<PROBE_FEATURE>/ccI1220/: i1220-<part>-<step>-<run>-<app>.{json,png}
// (screen() snapshots), i1220-facts-<part>-<run>-<app>.json (one key per step), i1220-import-<run>-<app>.xml, the
// kit's run record. Never in CI.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, idle, sql, cli, tag, serverLog, outFile} =
    require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const PART = process.env.PART || 'ppn';
const COPIES = Number(process.env.COPIES || 100);
const ROUNDS = (process.env.ROUNDS || 'save,order,add').split(',');

forEachApp(async (app) => {
    const run = process.env.PROBE_RUN || 'r0';
    const main = !app.line || app.line === 'main' || app.line === 'mariadb' || app.line === 'mysql';
    const isOJS = app.name === 'ojs', isOMP = app.name === 'omp';
    const facts = {run, line: app.line || 'main', app: app.name, part: PART};
    const save = () => record(`i1220-facts-${PART}-${run}`, facts);
    const fact = (k, v) => { facts[k] = v; save(); console.log(`[i1220 ${PART} ${run} ${app.name}] ${k}: ${JSON.stringify(v).slice(0, 1800)}`); };
    let stepNo = 0;
    const snap = async (page, name) => {
        const n = `i1220-${PART}-${String(++stepNo).padStart(2, '0')}-${name}-${run}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 300)}; }
        record(n, s);
        await shot(page, n).catch(() => {});
        return s;
    };

    // ------------------------------------------------------------------ shared screen helpers (one page each)
    const helpers = (page, ctxPath, sid, pid, origin = '') => {
        const E = (rest = '') => (origin ? `${origin}/index.php/${ctxPath}${rest}` : app.url(`/index.php/${ctxPath}${rest}`));
        const panel = () => page.locator('.listPanel--contributor, .contributorsListPanel, [data-cy="contributor-manager"]').first();
        const openList = async ({author = false} = {}) => {
            const key = main ? `publication_${pid}_contributors` : 'publication_contributors';
            await page.goto(E(`/dashboard/${author ? 'mySubmissions' : 'editorial'}?workflowSubmissionId=${sid}&workflowMenuKey=${key}`));
            await idle(page);
            await panel().waitFor({timeout: T}).catch(() => {});
            await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
            await idle(page); await sleep(600);
        };
        const readList = async () => panel().evaluate((el) => {
            const vis = (n) => !!(n.offsetWidth || n.offsetHeight || n.getClientRects().length);
            const name = (b) => (b.getAttribute('aria-label') || b.innerText || '').replace(/\s+/g, ' ').trim();
            const items = [...el.querySelectorAll('.listPanel__item')];
            const inItem = (b) => items.some((i) => i.contains(b));
            return {
                header: [...el.querySelectorAll('button')].filter((b) => vis(b) && !inItem(b)).map(name),
                rows: items.filter(vis).map((i) => ({
                    text: i.innerText.replace(/\s+/g, ' ').trim(),
                    title: [...i.querySelectorAll('.listPanel__itemTitle')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()),
                    subtitle: [...i.querySelectorAll('.listPanel__itemSubtitle')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()),
                    badges: [...i.querySelectorAll('.pkpBadge')].filter(vis).map((b) => b.innerText.trim()),
                    buttons: [...i.querySelectorAll('button')].filter(vis).map(name),
                })),
            };
        }).catch((e) => ({error: flat(e.message, 200)}));
        const row = (text) => panel().locator('.listPanel__item').filter({hasText: text}).first();
        const formDialog = () => page.getByRole('dialog').filter({has: page.locator('input[name="preferredPublicName-en"]')}).last();
        const openEdit = async (text) => {
            await row(text).getByRole('button', {name: 'Edit', exact: true}).click({timeout: T});
            const d = formDialog();
            await d.waitFor({timeout: T});
            await idle(page); await sleep(500);
            return d;
        };
        const readNames = async (d) => d.evaluate((el) => {
            const v = (n) => { const x = el.querySelector(`[name="${n}"]`); return x ? x.value : null; };
            return {givenName: v('givenName-en'), familyName: v('familyName-en'), preferredPublicName: v('preferredPublicName-en'), title: (el.querySelector('h1, h2, .pkpSideModal__header, [class*="header"]') || {}).innerText || null};
        }).catch((e) => ({error: flat(e.message, 200)}));
        const pressSave = async (d, {timeout = T} = {}) => {
            const country = d.locator('select[name="country"]');
            const countryBefore = await country.inputValue().catch(() => null);
            if (countryBefore === '') await country.selectOption('CA');
            const t0 = Date.now();
            const resp = page.waitForResponse((r) => /\/contributors/.test(r.url()) && r.request().method() !== 'GET', {timeout}).catch(() => null);
            await d.getByRole('button', {name: 'Save', exact: true}).click();
            const r = await resp;
            const out = {status: r ? r.status() : null, ms: Date.now() - t0, countryBefore};
            if (r && r.status() >= 400) out.answer = flat(await r.text().catch(() => ''), 500);
            await d.waitFor({state: 'detached', timeout: 10_000}).catch(() => {});
            await idle(page); await sleep(400);
            out.windowStillOpen = await d.isVisible().catch(() => false);
            if (out.windowStillOpen) {
                out.errors = flat(await d.locator('.pkpFieldError, .pkpFormErrors, [role="alert"]').allInnerTexts().catch(() => []), 400);
                out.foot = flat(await d.locator('.pkpFormPage__footer').innerText().catch(() => ''), 300);
                await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                await sleep(700);
            }
            return out;
        };
        const closeForm = async (d) => {
            if (await d.isVisible().catch(() => false)) await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
            await sleep(700);
        };
        return {E, panel, openList, readList, row, formDialog, openEdit, readNames, pressSave, closeForm};
    };

    // ================================================================== PART ppn
    if (PART === 'ppn') {
        const t = tag('u41i1220p');
        await app.api.createContext({
            tag: t,
            context: {name: `U41 I1220 ${t}`, acronym: 'I1220'},
            users: [
                {username: `${t}m`, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'},
                {username: `${t}a`, roles: ['author'], givenName: 'Quilla', familyName: 'Brandt'},
            ],
        });
        const sub = await app.api.createSubmission({
            tag: `${t}x`, context: t, submitter: `${t}a`, title: `I1220 names ${t}`,
            ...(main ? {contributors: [{givenName: 'Tomas', familyName: 'Varga', email: `${t}tv@mail.test`, country: 'CA'}]} : {}),
        });
        const sid = sub.submissionId;
        const pid = sub.publicationId || Number(sql(app, `select max(publication_id) from publications where submission_id=${sid}`));
        fact('seed', {ctx: t, sid, pid});
        const {page, close} = await launch(app);
        const dialogs = [];
        page.on('dialog', async (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300)}); await (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
        const H = helpers(page, t, sid, pid);
        try {
            await signIn(page, `${t}m`, {contextPath: t});
            await H.openList();
            if (!main) {
                await H.panel().getByRole('button', {name: 'Add Contributor', exact: true}).click({timeout: T});
                const a = H.formDialog();
                await a.waitFor({timeout: T});
                await idle(page); await sleep(500);
                await a.locator('input[name="givenName-en"]').fill('Tomas');
                await a.locator('input[name="familyName-en"]').fill('Varga');
                await a.locator('input[name="email"]').fill(`${t}tv@mail.test`);
                const role = a.getByRole('radio', {name: 'Author', exact: true});
                if (await role.count()) await role.first().check().catch(() => {});
                const roleBox = a.getByRole('checkbox', {name: 'Author', exact: true});
                if (await roleBox.count()) await roleBox.first().check().catch(() => {});
                fact('3.5: Tomas added on screen', await H.pressSave(a));
            }
            await snap(page, 'list-open');
            fact('list on open', await H.readList());
            await loc(page, 'workflow Contributors: a row title', H.panel().locator('.listPanel__item .listPanel__itemTitle').first());

            // Quilla: given a Preferred Public Name
            let d = await H.openEdit('Brandt');
            await snap(page, 'quilla-edit-open');
            fact('quilla edit window on open', await H.readNames(d));
            await loc(page, 'contributor Edit window: Preferred Public Name box (en)', d.locator('input[name="preferredPublicName-en"]'));
            fact('ppn field description', flat(await d.locator('.pkpFormField').filter({has: page.locator('input[name="preferredPublicName-en"]')}).first().innerText().catch(() => null), 400));
            await d.locator('input[name="preferredPublicName-en"]').fill('Dr. Ilse Moravec');
            fact('quilla saved with a preferred public name', await H.pressSave(d));
            await snap(page, 'list-after-quilla-save');
            fact('list after Quilla saved (same page)', await H.readList());

            // the places the list feeds, same page: Delete confirmation, Order mode, Preview
            const qRow = H.row('Moravec');
            const quillaRowExists = await qRow.count();
            const rowRef = quillaRowExists ? qRow : H.row('Brandt');
            await rowRef.getByRole('button', {name: 'Delete', exact: true}).click({timeout: T});
            const del = page.getByRole('dialog').filter({hasText: 'Are you sure you want to remove'}).last();
            await del.waitFor({timeout: T}).catch(() => {});
            await idle(page);
            await snap(page, 'delete-confirmation');
            fact('delete confirmation text', flat(await del.innerText().catch(() => null), 400));
            await del.getByRole('button', {name: 'Cancel', exact: true}).click().catch(() => {});
            await sleep(700);

            await H.panel().getByRole('button', {name: 'Order', exact: true}).click({timeout: T});
            await sleep(700);
            await snap(page, 'order-mode');
            fact('order mode: buttons', await H.panel().locator('button').evaluateAll((bs) => bs.filter((b) => b.offsetWidth || b.getClientRects().length).map((b) => (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim())));
            fact('order mode: list', await H.readList());
            await H.panel().getByRole('button', {name: 'Cancel', exact: true}).click().catch(() => {});
            await sleep(700);

            await H.panel().getByRole('button', {name: 'Preview', exact: true}).click({timeout: T});
            const pv = page.getByRole('dialog', {name: 'List of Contributors'});
            await pv.waitFor({timeout: T}).catch(() => {});
            await idle(page);
            await snap(page, 'preview');
            fact('preview rows', await pv.locator('tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('th, td')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()))).catch(() => null));
            await H.closeForm(pv);

            // after a reload
            await H.openList();
            await snap(page, 'list-reloaded');
            fact('list after reload', await H.readList());
            d = await H.openEdit(quillaRowExists ? 'Moravec' : 'Brandt');
            await snap(page, 'quilla-edit-after-reload');
            fact('quilla edit window after reload', await H.readNames(d));
            await H.closeForm(d);

            // Tomas: the Edit window left once with a change unsaved
            const dl0 = dialogs.length;
            d = await H.openEdit('Varga');
            await d.locator('input[name="preferredPublicName-en"]').fill('Unsaved Typed Name');
            await d.locator('input[name="preferredPublicName-en"]').blur();
            await d.getByRole('button', {name: 'Close', exact: true}).first().click({timeout: T});
            await sleep(1200);
            const left = await snap(page, 'tomas-left-unsaved');
            fact('tomas edit window left unsaved', {browserDialogs: dialogs.slice(dl0), notices: left.notices, formStillOpen: await H.formDialog().isVisible().catch(() => false), list: await H.readList()});
            if (await H.formDialog().isVisible().catch(() => false)) { await page.keyboard.press('Escape'); await sleep(700); }

            // the axis' other end: given, then emptied
            d = await H.openEdit('Varga');
            fact('tomas reopened: Preferred Public Name box', await d.locator('input[name="preferredPublicName-en"]').inputValue().catch(() => null));
            await d.locator('input[name="preferredPublicName-en"]').fill('Prof. Tomas Xavier');
            fact('tomas saved with a preferred public name', await H.pressSave(d));
            await snap(page, 'list-after-tomas-save');
            fact('list after Tomas saved (same page)', await H.readList());
            d = await H.openEdit('Xavier');
            await d.locator('input[name="preferredPublicName-en"]').fill('');
            fact('tomas saved with the box emptied', await H.pressSave(d));
            await snap(page, 'list-after-tomas-emptied');
            fact('list after Tomas emptied (same page)', await H.readList());
            await H.openList();
            await snap(page, 'list-reloaded-2');
            fact('list after second reload', await H.readList());
            fact('author_settings', sql(app, `select a.author_id, s.locale, s.setting_name, s.setting_value from authors a join author_settings s on s.author_id = a.author_id where a.publication_id=${pid} and s.setting_name in ('givenName','familyName','preferredPublicName') order by a.author_id, s.setting_name, s.locale`).split('\n').filter(Boolean));

            // the submitter's own view
            await signIn(page, `${t}a`, {contextPath: t});
            await H.openList({author: true});
            await snap(page, 'author-list');
            fact('the submitter\'s list', await H.readList());
            await signOut(page).catch(() => {});
        } catch (e) {
            fact('ERROR', flat(e.stack || e.message, 1200));
            await snap(page, 'error');
        } finally {
            await close();
        }
        return;
    }

    // ================================================================== PART deadlock
    if (PART !== 'deadlock') throw new Error(`unknown PART ${PART}`);
    const t = tag('u41i1220d');
    await app.api.createContext({
        tag: t,
        context: {name: `U41 I1220 deadlock ${t}`, acronym: 'I1220D'},
        users: [
            {username: `${t}m`, roles: ['manager'], givenName: 'Mona', familyName: 'Manager'},
            {username: `${t}e`, roles: ['editor'], givenName: 'Eddie', familyName: 'Editor'},
            {username: `${t}a`, roles: ['author'], givenName: 'Ada', familyName: 'Lindqvist'},
        ],
    });
    const mk = async (key, people) => app.api.createSubmission({
        tag: `${t}${key}`, context: t, submitter: `${t}a`, title: `I1220 ${key} ${t}`,
        contributors: people.map(([g, f]) => ({givenName: g, familyName: f, email: `${t}${g.toLowerCase()}${key}@mail.test`, country: 'CA'})),
    });
    // The sources first, the editor's item last: its last contributor (Gina Lund) then holds the install's highest
    // contributor id in the CRediT-role table, next to the rows the import adds (the newest item while an import runs).
    const src1 = await mk('s1', [['Sven', 'Holm'], ['Pia', 'Kerr'], ['Lea', 'Moss']]);
    const src2 = await mk('s2', [['Ivo', 'Dahl'], ['Uma', 'Rios'], ['Noa', 'Berg']]);
    const target = await mk('x', [['Robin', 'Okafor'], ['Gina', 'Lund']]);
    const sid = target.submissionId;
    const pid = target.publicationId || Number(sql(app, `select max(publication_id) from publications where submission_id=${sid}`));
    fact('seed', {ctx: t, sid, pid, sources: [src1.submissionId, src2.submissionId]});

    // the import file: the app's own export of the two sources, files stripped, items repeated
    const raw = outFile('i1220-export.xml');
    const exp = cli(app, 'tools/importExport.php', ['NativeImportExportPlugin', 'export', raw, t, isOMP ? 'monographs' : 'articles', String(src1.submissionId), String(src2.submissionId)]);
    fact('cli export', {code: exp.code, stdout: flat(exp.stdout, 300), stderr: flat(exp.stderr, 300), bytes: fs.existsSync(raw) ? fs.statSync(raw).size : 0});
    let xml = fs.readFileSync(raw, 'utf8');
    for (const el of ['submission_file', 'article_galley', 'publication_format', 'chapters']) xml = xml.replace(new RegExp(`<${el}\\b[\\s\\S]*?</${el}>`, 'g'), '');
    const item = isOMP ? 'monograph' : 'article';
    const items = xml.match(new RegExp(`<${item}\\b[\\s\\S]*?</${item}>`, 'g')) || [];
    const open = xml.slice(0, xml.indexOf(items[0]));
    const closeTag = `</${item}s>`;
    const file = outFile('i1220-import.xml');
    fs.writeFileSync(file, open + Array.from({length: Math.ceil(COPIES / items.length)}, () => items.join('\n')).join('\n') + '\n' + closeTag + '\n');
    fact('import file', {items: items.length, copies: COPIES, bytes: fs.statSync(file).size, authorsPerFile: (fs.readFileSync(file, 'utf8').match(/<author\b/g) || []).length});

    const A = await launch(app);
    const B = await launch(app);
    const pageA = A.page, pageB = B.page;
    for (const p of [pageA, pageB]) p.on('dialog', async (d) => { await (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
    // The probe server is one `php -S` process, which answers one request at a time: an editor on it waits for the
    // import's whole request. The editor works on the reauth variant (+91: another `php -S` on the same database,
    // whose only difference is the Site Administrator's Confirm Access gate), so the two requests really overlap.
    const ORIGIN_B = app.variant('reauth');
    const HB = helpers(pageB, t, sid, pid, ORIGIN_B);
    const log = serverLog(app);
    // the reauth variant's own log (the editor's requests), read the way serverLog() reads the probe server's
    const logB = require('path').join(app.suiteDir, '.server-logs', `server-${ORIGIN_B.split(':').pop()}-reauth.log`);
    const markB = () => (fs.existsSync(logB) ? fs.statSync(logB).size : 0);
    const sinceB = (from) => {
        if (!fs.existsSync(logB)) return [`no log ${logB}`];
        const fd = fs.openSync(logB, 'r');
        const len = fs.statSync(logB).size - from;
        const buf = Buffer.alloc(Math.max(0, len));
        fs.readSync(fd, buf, 0, buf.length, from);
        fs.closeSync(fd);
        return buf.toString('utf8').split('\n').filter((l) => /deadlock|1213|1205|lock wait|SQLSTATE|exception|fatal|\[5\d\d\]/i.test(l));
    };
    const ctxDb = Number(sql(app, `select ${app.contextTables.id} from ${app.contextTables.table} where path = '${t}'`));
    const subCount = () => Number(sql(app, `select count(*) from submissions where context_id = ${ctxDb}`));
    const NATIVE = app.url(`/index.php/${t}/management/importexport/plugin/NativeImportExportPlugin`);
    const tabsNow = async () => pageA.locator('#importExportTabs [role="tab"]').evaluateAll((ts) => ts.map((x) => x.innerText.replace(/\s+/g, ' ').trim())).catch(() => []);
    const creditRows = async (d) => d.locator('#contributor-creditRoles tbody tr').filter({has: pageB.locator('select')}).evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('select')].map((s) => (s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : null)))).catch(() => null);
    const readAllCredit = async (names) => {
        const out = {};
        for (const n of names) {
            const d = await HB.openEdit(n);
            out[n] = {names: await HB.readNames(d), credit: await creditRows(d)};
            await HB.closeForm(d);
        }
        return out;
    };
    try {
        await signIn(pageA, `${t}m`, {contextPath: t});
        await signIn(pageB, `${t}e`, {contextPath: t, origin: ORIGIN_B});

        // setup on screen: each contributor of the editor's item gets one CRediT role
        await HB.openList();
        await snap(pageB, 'editor-list-open');
        const list0 = await HB.readList();
        fact('editor list on open', list0);
        const people = ['Lindqvist', 'Okafor', 'Lund'];
        const degrees = ['Lead', 'Equal', 'Supporting'];
        for (let i = 0; i < people.length; i++) {
            const d = await HB.openEdit(people[i]);
            const field = d.locator('#contributor-creditRoles');
            await field.getByRole('button', {name: 'Add Another Role', exact: true}).click();
            await sleep(1000);
            const r = field.locator('tbody tr').filter({has: pageB.locator('select')}).last();
            const sels = r.locator('select');
            await sels.nth(0).selectOption({index: 1 + i}).catch(() => {});
            await sels.nth(1).selectOption({label: degrees[i]}).catch(() => {});
            if (i === 0) await snap(pageB, 'editor-credit-set');
            fact(`setup credit ${people[i]}`, await HB.pressSave(d));
        }
        await HB.openList();
        fact('credit before the rounds', await readAllCredit(people));
        await snap(pageB, 'editor-list-ready');

        for (const kind of ROUNDS) {
            const k = kind.trim();
            const from = log.mark();
            const fromB = markB();
            const before = subCount();
            await pageA.goto(NATIVE);
            await idle(pageA);
            await pageA.locator('#importExportTabs').waitFor({timeout: 20_000}).catch(() => {});
            const up = pageA.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 60_000}).catch(() => null);
            await pageA.locator('#importXmlForm input[type=file]').first().setInputFiles(file);
            const upr = await up;
            await idle(pageA); await sleep(500);
            await snap(pageA, `${k}-import-chosen`);
            if (k === 'save') await loc(pageA, 'Native XML Plugin: the Import button', pageA.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}));
            let importStart = null, importEnd = null, importStatus = null;
            const onReq = (r) => { if (/NativeImportExportPlugin\/import(\?|$)/.test(r.url()) && !importStart) importStart = Date.now(); };
            pageA.on('request', onReq);
            const importResp = pageA.waitForResponse((r) => /NativeImportExportPlugin\/import(\?|$)/.test(r.url()), {timeout: 600_000})
                .then((r) => { importEnd = Date.now(); importStatus = r.status(); return r; }).catch(() => null);
            const tabs0 = (await tabsNow()).length;
            await HB.openList();
            const t0 = Date.now();
            await pageA.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click();
            for (let i = 0; i < 100 && !importStart; i++) await sleep(100);
            const attempts = [];
            let n = 0;
            while (importEnd === null && n < 60) {
                n++;
                const at = Date.now() - (importStart || t0);
                try {
                    if (k === 'save') {
                        const who = n % 2 ? 'Lund' : people[(n / 2) % 2];
                        const d = await HB.openEdit(new RegExp(who));
                        const fam = d.locator('input[name="familyName-en"]');
                        const base = (await fam.inputValue()).replace(/-\d+$/, '');
                        await fam.fill(`${base}-${n}`);
                        const r = await HB.pressSave(d, {timeout: 180_000});
                        attempts.push({n, who, family: `${base}-${n}`, at, ...r});
                    } else if (k === 'add') {
                        await HB.panel().getByRole('button', {name: 'Add Contributor', exact: true}).click({timeout: T});
                        const d = HB.formDialog();
                        await d.waitFor({timeout: T});
                        await idle(pageB); await sleep(300);
                        await d.locator('input[name="givenName-en"]').fill(`Added${n}`);
                        await d.locator('input[name="familyName-en"]').fill('Probe');
                        await d.locator('input[name="email"]').fill(`${t}add${n}@mail.test`);
                        await d.getByRole('checkbox', {name: 'Author', exact: true}).check().catch(() => {});
                        const r = await HB.pressSave(d, {timeout: 180_000});
                        attempts.push({n, who: `Added${n} Probe`, at, ...r});
                    } else {
                        await HB.panel().getByRole('button', {name: 'Order', exact: true}).click({timeout: T});
                        await sleep(400);
                        const arrows = HB.panel().getByRole('button', {name: /^(Increase|Decrease) position of /});
                        await arrows.nth(n % 2 ? 1 : 2).click().catch(() => {});
                        const t1 = Date.now();
                        const resp = pageB.waitForResponse((r) => /\/contributors/.test(r.url()) && r.request().method() !== 'GET', {timeout: 180_000}).catch(() => null);
                        await HB.panel().getByRole('button', {name: 'Save Order', exact: true}).click({timeout: T});
                        const r = await resp;
                        const o = {n, at, status: r ? r.status() : null, ms: Date.now() - t1, url: r ? r.url().replace(/^.*\/api\/v1\//, '') : null};
                        if (r && r.status() >= 400) o.answer = flat(await r.text().catch(() => ''), 500);
                        await idle(pageB); await sleep(400);
                        o.listAfter = (await HB.readList()).rows?.map((x) => x.title.join(' ') || x.text.slice(0, 40));
                        o.stillOrdering = await HB.panel().getByRole('button', {name: 'Save Order', exact: true}).isVisible().catch(() => false);
                        if (o.stillOrdering) await HB.panel().getByRole('button', {name: 'Cancel', exact: true}).click().catch(() => {});
                        attempts.push(o);
                    }
                } catch (e) {
                    attempts.push({n, at, error: flat(e.message, 300)});
                    await pageB.keyboard.press('Escape').catch(() => {});
                    await HB.openList();
                }
                if (attempts.some((x) => x.status >= 500)) await snap(pageB, `${k}-editor-after-5xx-${n}`);
            }
            await importResp;
            pageA.off('request', onReq);
            for (let i = 0; i < 60 && (await tabsNow()).length <= tabs0; i++) await sleep(500);
            await idle(pageA); await sleep(800);
            await snap(pageA, `${k}-import-results`);
            const resultsText = flat(await pageA.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 1500);
            await snap(pageB, `${k}-editor-same-page`);
            const sameList = await HB.readList();
            await HB.openList();
            await snap(pageB, `${k}-editor-reloaded`);
            fact(`round ${k}`, {
                upload: upr ? upr.status() : null,
                importMs: importStart && importEnd ? importEnd - importStart : null, importStatus,
                submissionsAdded: subCount() - before,
                resultsText,
                attempts,
                statuses: attempts.reduce((m, a) => { const s = a.status ?? (a.error ? 'error' : 'none'); m[s] = (m[s] || 0) + 1; return m; }, {}),
                duringImport: attempts.filter((a) => a.at >= 0 && importEnd && (a.at + (importStart || t0)) < importEnd).length,
                listSamePage: sameList.rows?.map((x) => x.title.join(' ') || x.text.slice(0, 60)),
                listReloaded: (await HB.readList()).rows?.map((x) => x.title.join(' ') || x.text.slice(0, 60)),
                credit: await readAllCredit(people),
                rolelessContributors: sql(app, `select a.author_id from authors a where a.publication_id = ${pid} and not exists (select 1 from credit_contributor_roles c where c.contributor_id = a.author_id and c.contributor_role_id is not null)`).split('\n').filter(Boolean),
                serverLogB: sinceB(fromB).slice(0, 12).map((l) => flat(l, 400)),
                serverLog: log.since(from).filter((l) => /deadlock|1213|1205|lock wait|SQLSTATE|\[5\d\d\]/i.test(l)).slice(0, 12).map((l) => flat(l, 400)),
            });
        }
        await snap(pageB, 'editor-final');
    } catch (e) {
        fact('ERROR', flat(e.stack || e.message, 1500));
        await snap(pageB, 'error-editor');
        await snap(pageA, 'error-manager');
    } finally {
        await A.close();
        await B.close();
    }
});
