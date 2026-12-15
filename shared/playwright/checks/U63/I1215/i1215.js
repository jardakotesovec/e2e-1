// U63 claim check, chunk I1215 (incidentals row 2026-12-14: OMP and OPS `main` now carry pkp/pkp-lib#11972, lib/pkp
// 97af0bead4). Spec docs/specs/U63-import-export.md: Rule 10a (210–225), 11, 12, 12a (227–257), Rule 12b (259–270),
// Rule 13 (272–279), Rule 20c (393–402), the Coverage Planned item that "waits for OMP and OPS `main` to take
// pkp-lib#11972", notes z and sc.
//
// Two scripts, one run each per app and PROBE_RUN (r1, r2), the same env for both, in this order:
//   1. the kept S11972 script (seeds the scratch contexts A B N C D [O], exports, imports, the contributor-type
//      variants, Rules 11/12/12a, the CLI); its state file outFile('s11972-state.json') and facts outFile('s11972.json')
//      are what this one reads:
//      PROBE_FEATURE=U63 PROBE_AGENT=ccI1215 PROBE_RUN=r1 S11972_TAG=u63i15 \
//        bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U63/S11972/s11972.js
//   2. this one, on the same app with the same PROBE_RUN:
//      PROBE_FEATURE=U63 PROBE_AGENT=ccI1215 PROBE_RUN=r1 \
//        bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U63/I1215/i1215.js
//
// Phases (PHASES=copyexport,edits,person,rule13,ownctx; default all in order), each as the scratch context's manager:
//   copyexport  N's and B's screen export ("Export Articles"/"Export"/"Export Preprints", every line ticked), the
//               downloaded file's <author> elements per item: type, email, ORCID iD (Rule 20c: "the copy's own
//               export shows it kept or dropped")
//   edits       N: the Organization copy's (org-orcid) and the Anonymous copy's (anon-email-orcid) and the Puffin
//               round-trip copy's contributors list and each row's "Edit" window: its field labels (no "ORCID iD"),
//               left with a change typed and unsaved ("Close")
//   person      N: the person-noemail copy's "Edit": "Save" with nothing typed, with an email typed only, then with
//               Country "Canada" picked; the list and the window read again after a reload (Rule 12b)
//   rule13      N: "Import" pressed with no file up; a plain-text file uploaded and imported (Rule 13)
//   ownctx      A: Puffin's own CLI export imported back into A, its own journal/press/server (Rule 10a's "only when
//               imported into a journal, press or server other than its own")
// Facts: i1215-<run>-<app>.json (merged per phase); snapshots i1215-<phase>-*-<run>-<app>.json/.png; the exported
// files i1215-export-{n,b}-<run>-<app>.xml. No assertions: the script records, the reader judges.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, record, screen, shot, idle, outFile, sql, loc, note} = require('../../../probe');

const ALL = ['copyexport', 'edits', 'person', 'rule13', 'ownctx'];
const PHASES = (process.env.PHASES || ALL.join(',')).split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t, n = 400) => (t == null ? t : String(t).replace(/\s+/g, ' ').trim().slice(0, n));
const rel = (u) => (u ? String(u).replace(/^https?:\/\/[^/]+/, '') : u);
const log = (...a) => console.log('[i1215]', new Date().toISOString().slice(11, 19), ...a);

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    const isOMP = app.name === 'omp';
    const stPath = outFile('s11972-state.json');
    const fxPath = outFile('s11972.json');
    if (!fs.existsSync(stPath) || !fs.existsSync(fxPath)) {
        record('i1215', {error: `run s11972.js first with this PROBE_RUN (${stPath})`});
        return;
    }
    const S = JSON.parse(fs.readFileSync(stPath, 'utf8'));
    const F = JSON.parse(fs.readFileSync(fxPath, 'utf8'));
    const t = S.t;
    const fact = (k, v) => { record('i1215', {[k]: v}, {merge: true}); log(`[${app.name} ${k}]`, JSON.stringify(v).slice(0, 1500)); };
    const variantId = (name) => (((F.types || {}).variants || {})[name] || {press: {ids: []}}).press.ids.map((x) => x.id)[0];
    const ids = {
        personNoEmail: variantId('person-noemail'),
        orgOrcid: variantId('org-orcid'),
        anon: variantId('anon-email-orcid'),
        puffinN: variantId('puffinRoundTrip'),
    };
    fact('ids', {t, N: S.N, B: S.B, ids, puffinB: ((F.import || {}).ids || {}).puffin || null});

    const {page, close} = await launch(app);
    page.setDefaultTimeout(15_000);
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({type: d.type(), message: flat(d.message(), 300)}); (d.type() === 'beforeunload' ? d.accept() : d.dismiss()).catch(() => {}); });
    const snap = async (name, extra = {}) => {
        const s = await screen(page).catch((e) => ({url: page.url(), screenError: flat(e.message, 300)}));
        record(`i1215-${name}`, {...s, ...extra});
        await shot(page, `i1215-${name}`).catch(() => {});
        return s;
    };
    const go = async (u) => { let r = null; try { r = await page.goto(app.url(u)); } catch (e) { r = null; } await idle(page).catch(() => {}); return r ? r.status() : 'no response'; };
    const cu = (ctx, p) => `/index.php/${ctx}${p}`;
    const as = async (user, ctx) => { await signIn(page, user, {contextPath: ctx}); await idle(page).catch(() => {}); };
    const NATIVE = '/management/importexport/plugin/NativeImportExportPlugin';
    const exportTabName = isOJS ? 'Export Articles' : isOMP ? 'Export' : 'Export Preprints';
    const exportBtnName = isOJS ? 'Export Articles' : isOMP ? 'Export Submissions' : 'Export Preprints';
    const entity = isOJS ? 'article' : isOMP ? 'monograph' : 'preprint';
    const ctxId = (p) => Number(sql(app, `select ${app.contextTables.id} from ${app.contextTables.table} where path = '${p}'`));
    const subCount = (p) => Number(sql(app, `select count(*) from submissions where context_id = ${ctxId(p)}`));
    const tabsNow = async () => page.locator('#importExportTabs [role="tab"]').evaluateAll((ts) => ts.map((x) => ({text: x.innerText.trim(), selected: x.getAttribute('aria-selected') === 'true'}))).catch(() => []);
    const panelText = async () => flat(await page.locator('#importExportTabs [role="tabpanel"]:visible').first().innerText().catch(() => null), 4000);
    const openNative = async (ctx) => {
        const st = await go(cu(ctx, NATIVE));
        await page.locator('#importExportTabs').waitFor({timeout: 15_000}).catch(() => {});
        return {status: st, tabs: (await tabsNow()).map((x) => `${x.text}${x.selected ? '*' : ''}`)};
    };
    const openWorkflow = async (ctx, id) => { await go(cu(ctx, `/dashboard/editorial?workflowSubmissionId=${id}`)); await sleep(2000); await idle(page).catch(() => {}); };
    const openContributors = async (ctx, id) => {
        await openWorkflow(ctx, id);
        await page.getByRole('link', {name: 'Contributors', exact: true}).first().click().catch(() => {});
        await sleep(1500); await idle(page).catch(() => {});
    };
    const rows = () => page.locator('.listPanel--contributor li.listPanel__item');
    const editDialog = () => page.getByRole('dialog', {name: 'Edit', exact: true});
    const fieldOf = (d, re) => d.locator('.pkpFormField').filter({has: page.locator('.pkpFormFieldLabel, legend').filter({hasText: re})});
    const readEdit = async (d) => ({
        labels: (await d.locator('.pkpFormFieldLabel, legend').allInnerTexts().catch(() => [])).map((x) => flat(x, 80)),
        type: await d.locator('input[type=radio]:checked').first().getAttribute('value').catch(() => null),
        email: await d.locator('input[name="email"]').inputValue().catch(() => null),
        orcidInputs: await d.locator('input[name="orcid"], [name*="orcid" i]').count().catch(() => null),
        orcidText: /orcid/i.test((await d.innerText().catch(() => '')) || ''),
        errors: await d.locator('.pkpFieldError').allInnerTexts().catch(() => []),
    });
    const authorsOf = (xml) => [...xml.matchAll(new RegExp(`<${entity}\\s[\\s\\S]*?</${entity}>`, 'g'))].map((m) => {
        const b = m[0];
        const title = flat(((b.match(/<title locale="[^"]*">([^<]*)<\/title>/) || [])[1]), 120);
        const authors = (b.match(/<author [\s\S]*?<\/author>/g) || []).map((a) => ({
            type: (a.match(/contributor_type="([^"]*)"/) || [])[1] || null,
            id: (a.match(/\sid="(\d+)"/) || [])[1] || null,
            givenname: (a.match(/<givenname[^>]*>([^<]*)</) || [])[1] || null,
            email: (a.match(/<email>([^<]*)<\/email>/) || [null, '<none>'])[1],
            orcid: (a.match(/<orcid>([^<]*)<\/orcid>/) || [null, '<none>'])[1],
            country: (a.match(/<country>([^<]*)<\/country>/) || [null, '<none>'])[1],
        }));
        return {title, authors};
    });

    try {
        // ------------------------------------------------------------------ copyexport: Rule 20c, the copies' own export
        if (on('copyexport')) {
            const o = {};
            for (const [k, ctx, user] of [['n', S.N, `${t}nm`], ['b', S.B, `${t}bm`]]) {
                const r = {};
                await as(user, ctx);
                r.open = await openNative(ctx);
                await page.getByRole('tab', {name: exportTabName, exact: true}).first().click();
                const tab = page.locator('#exportSubmissions-tab');
                await tab.locator('.listPanel__item').first().waitFor({timeout: 20_000}).catch(() => {});
                await idle(page).catch(() => {}); await sleep(800);
                const items = tab.locator('.listPanel__item');
                r.listCount = await items.count();
                for (let i = 0; i < r.listCount; i++) await items.nth(i).locator('input[type=checkbox]').check().catch(() => {});
                await snap(`copyexport-${k}-list`, {facts: {count: r.listCount}});
                const before = (await tabsNow()).length;
                await tab.getByRole('button', {name: exportBtnName, exact: true}).click();
                for (let i = 0; i < 60; i++) { await sleep(500); if ((await tabsNow()).length > before && /Download|completed|failed/.test((await panelText()) || '')) break; }
                await idle(page).catch(() => {});
                r.panel = await panelText();
                await snap(`copyexport-${k}-results`, {facts: {panel: r.panel}});
                const btn = page.locator('#importExportTabs [role="tabpanel"]:visible').first().getByRole('button', {name: 'Download Exported File'});
                if (await btn.count()) {
                    const dl = page.waitForEvent('download', {timeout: 30_000}).catch(() => null);
                    await btn.first().click();
                    const d = await dl;
                    if (d) {
                        const f = outFile(`i1215-export-${k}.xml`);
                        await d.saveAs(f);
                        r.download = {name: d.suggestedFilename(), bytes: fs.statSync(f).size};
                        r.items = authorsOf(fs.readFileSync(f, 'utf8'));
                    }
                }
                // the database beside it: the copies' contributors in this context
                r.db = sql(app, `select s.submission_id, a.author_id, a.contributor_type, coalesce(a.email,'<null>'),
                    coalesce((select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='orcid'),'<no orcid>'),
                    coalesce((select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name in ('givenName','organizationName') and setting_value <> '' limit 1),'')
                    from authors a join publications p on p.publication_id = a.publication_id join submissions s on s.submission_id = p.submission_id
                    where s.context_id = ${ctxId(ctx)} order by 1, 2`).split('\n').filter(Boolean);
                await signOut(page).catch(() => {});
                o[k] = r;
            }
            fact('copyexport', o);
        }

        // ------------------------------------------------------------------ edits: the copies' Edit windows by type, no ORCID iD field
        if (on('edits')) {
            const o = {};
            await as(`${t}nm`, S.N);
            for (const [k, id] of [['org', ids.orgOrcid], ['anon', ids.anon], ['puffin', ids.puffinN]]) {
                if (!id) { o[k] = 'no copy'; continue; }
                const r = {id};
                await openContributors(S.N, id);
                const s = await snap(`edits-${k}-list`);
                r.list = await rows().allInnerTexts().then((a) => a.map((x) => flat(x, 200))).catch(() => []);
                r.listText = flat(s.text && (s.text.dialog || s.text.main), 800);
                r.rows = [];
                const n = await rows().count();
                for (let i = 0; i < n; i++) {
                    const row = rows().nth(i);
                    const name = flat(await row.innerText().catch(() => ''), 80);
                    await row.getByRole('button', {name: 'Edit', exact: true}).click().catch(() => {});
                    const d = editDialog();
                    await d.waitFor({timeout: 15_000}).catch(() => {});
                    await sleep(800); await idle(page).catch(() => {});
                    await snap(`edits-${k}-row${i}-edit`);
                    const e = {row: name, ...(await readEdit(d))};
                    if (i === 0) await loc(page, 'Workflow › Contributors › Edit: the checked Contributor Type radio', d.locator('input[type=radio]:checked'));
                    // leave with a change typed and unsaved
                    const box = d.locator('input[name="email"]');
                    const d0 = dialogs.length;
                    if (await box.count()) await box.fill(`${t}x${i}@mail.test`).catch(() => {});
                    await d.getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => {});
                    await sleep(1200);
                    const s3 = await snap(`edits-${k}-row${i}-leave`);
                    e.leave = {dialogs: dialogs.slice(d0), editStillOpen: await d.isVisible().catch(() => false), text: flat(s3.text && s3.text.dialog, 200)};
                    if (e.leave.editStillOpen) await page.keyboard.press('Escape').catch(() => {});
                    r.rows.push(e);
                }
                r.db = sql(app, `select a.author_id, a.contributor_type, coalesce(a.email,'<null>') from authors a where a.publication_id = (select current_publication_id from submissions where submission_id = ${id}) order by 1`).split('\n');
                o[k] = r;
            }
            await signOut(page).catch(() => {});
            fact('edits', o);
        }

        // ------------------------------------------------------------------ person: Rule 12b's "Edit" refuses "Save" until an email is typed
        if (on('person') && ids.personNoEmail) {
            const o = {id: ids.personNoEmail};
            await as(`${t}nm`, S.N);
            await openContributors(S.N, ids.personNoEmail);
            await snap('person-list');
            const save = async (label) => {
                const d = editDialog();
                const ans = page.waitForResponse((x) => /\/contributors\/\d+/.test(x.url()) && ['PUT', 'POST'].includes(x.request().method()), {timeout: 8000}).catch(() => null);
                await d.getByRole('button', {name: 'Save', exact: true}).click().catch(() => {});
                const x = await ans;
                await sleep(1200); await idle(page).catch(() => {});
                const s = await snap(`person-${label}`);
                return {request: x ? x.status() : 'no request sent', dialogOpen: await d.isVisible().catch(() => false), errors: await d.locator('.pkpFieldError').allInnerTexts().catch(() => null), notices: s.notices || null};
            };
            await rows().first().getByRole('button', {name: 'Edit', exact: true}).click().catch(() => {});
            await editDialog().waitFor({timeout: 15_000}).catch(() => {});
            await sleep(800);
            o.before = await readEdit(editDialog());
            await snap('person-edit');
            o.saveEmpty = await save('save-empty');
            await editDialog().locator('input[name="email"]').fill(`${t}typed@mail.test`).catch(() => {});
            o.saveEmailOnly = await save('save-emailonly');
            if (o.saveEmailOnly.dialogOpen) {
                o.countryPicked = await fieldOf(editDialog(), /^Country/).locator('select').first().selectOption({label: 'Canada'}).then(() => true).catch((e) => flat(e.message, 200));
                o.saveWithCountry = await save('save-withcountry');
            }
            o.listAfter = await rows().allInnerTexts().then((a) => a.map((x) => flat(x, 200))).catch(() => []);
            o.dbAfter = sql(app, `select a.author_id, coalesce(a.email,'<null>'), coalesce((select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='country'),'<no country>') from authors a where a.publication_id = (select current_publication_id from submissions where submission_id = ${ids.personNoEmail}) order by 1`).split('\n');
            // after a reload
            await page.reload().catch(() => {}); await sleep(2000); await idle(page).catch(() => {});
            await page.getByRole('link', {name: 'Contributors', exact: true}).first().click().catch(() => {});
            await sleep(1500); await idle(page).catch(() => {});
            await snap('person-reload-list');
            o.listReload = await rows().allInnerTexts().then((a) => a.map((x) => flat(x, 200))).catch(() => []);
            await rows().first().getByRole('button', {name: 'Edit', exact: true}).click().catch(() => {});
            await editDialog().waitFor({timeout: 15_000}).catch(() => {});
            await sleep(800);
            o.reloadEdit = await readEdit(editDialog());
            await snap('person-reload-edit');
            await signOut(page).catch(() => {});
            fact('person', o);
        }

        // ------------------------------------------------------------------ rule13: no file; a file that is not XML
        if (on('rule13')) {
            const o = {};
            await as(`${t}nm`, S.N);
            const n0 = subCount(S.N);
            o.open = await openNative(S.N);
            await snap('rule13-open');
            const before = await tabsNow();
            const reqs = [];
            const onReq = (r) => { if (/NativeImportExportPlugin/.test(r.url())) reqs.push(`${r.method()} ${rel(r.url()).replace(/csrfToken=[^&]+/, 'csrf').slice(0, 160)}`); };
            page.on('request', onReq);
            const d0 = dialogs.length;
            await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click().catch((e) => { o.noFileClickError = flat(e.message, 200); });
            await sleep(3000); await idle(page).catch(() => {});
            const s = await snap('rule13-nofile');
            o.noFile = {requests: reqs.slice(), dialogs: dialogs.slice(d0), tabsBefore: before.length, tabsAfter: (await tabsNow()).map((x) => `${x.text}${x.selected ? '*' : ''}`), formText: flat(await page.locator('#importXmlForm').innerText().catch(() => null), 400), notices: s.notices || null, added: subCount(S.N) - n0};
            page.off('request', onReq);
            // a plain-text file
            const f = outFile('i1215-notxml.txt');
            fs.writeFileSync(f, 'This is a plain text file, not XML.\n');
            const r0 = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000}).catch(() => null);
            await page.locator('#importXmlForm input[type=file]').first().setInputFiles(f);
            const up = await r0;
            await idle(page).catch(() => {}); await sleep(600);
            o.notXml = {uploadStatus: up ? up.status() : 'no request', box: flat(await page.locator('#importXmlForm').innerText().catch(() => null), 300)};
            await snap('rule13-notxml-up');
            const b2 = (await tabsNow()).length;
            await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click().catch(() => {});
            for (let i = 0; i < 60; i++) { await sleep(500); if ((await tabsNow()).length > b2 && /completed|failed/i.test((await panelText()) || '')) break; }
            await idle(page).catch(() => {}); await sleep(600);
            o.notXml.tabsAfter = (await tabsNow()).map((x) => `${x.text}${x.selected ? '*' : ''}`);
            o.notXml.panel = await panelText();
            await snap('rule13-notxml-results', {facts: o.notXml});
            o.notXml.added = subCount(S.N) - n0;
            await signOut(page).catch(() => {});
            fact('rule13', o);
        }
        if (on('ownctx') && S.files && S.files.puffin) {
            const o = {file: S.files.puffin.split('/').pop()};
            await as(`${t}am`, S.A);
            const n0 = subCount(S.A);
            o.open = await openNative(S.A);
            const r0 = page.waitForResponse((r) => r.url().includes('uploadImportXML'), {timeout: 30_000}).catch(() => null);
            await page.locator('#importXmlForm input[type=file]').first().setInputFiles(S.files.puffin);
            const up = await r0;
            o.uploadStatus = up ? up.status() : 'no request';
            await idle(page).catch(() => {}); await sleep(600);
            const b0 = (await tabsNow()).length;
            await page.locator('#importXmlForm').getByRole('button', {name: 'Import', exact: true}).click().catch(() => {});
            for (let i = 0; i < 60; i++) { await sleep(500); if ((await tabsNow()).length > b0 && /completed|failed/i.test((await panelText()) || '')) break; }
            await idle(page).catch(() => {}); await sleep(600);
            o.panel = await panelText();
            await snap('ownctx-results', {facts: {panel: o.panel}});
            o.added = subCount(S.A) - n0;
            o.authors = sql(app, `select a.author_id, a.contributor_type, coalesce(a.email,'<null>') from authors a where a.publication_id = (select current_publication_id from submissions where context_id = ${ctxId(S.A)} order by submission_id desc limit 1) order by 1`).split('\n');
            await signOut(page).catch(() => {});
            fact('ownctx', o);
        }
        note(`ccI1215 I1215 [${app.name}]: i1215.js reads the s11972 run of the same PROBE_RUN (tag ${t}); copies exported from N ${S.N} and B ${S.B}`);
    } catch (e) {
        fact('error', flat(e.stack, 1500));
        await snap('error').catch(() => {});
    } finally {
        fact('dialogs', dialogs);
        await close();
    }
});
