// U59 claim check, chunk I1 (docs/tracking/incidentals.md, the row of 2026-12-10): POST
// index/api/v1/contexts (the contexts API's add) as the Site Administrator with no `urlPath` (a body
// naming `path` instead), seen on OJS stable-3_5_0, against the screen's own "Create Journal"
// ("Create Press", "Create Server") window with an empty "Path".
// Spec: docs/specs/U59-hosted-journals.md — Rule 4 (a refused save), register A12, footnotes d, td3,
// s (scenario 2's add through the programming interface) and f-a12.
//
// Run (one entry script; no other script, no PART, no state file read across runs), each run under its
// own PROBE_RUN, per app under the slot's lock:
//   main:          PROBE_FEATURE=U59 PROBE_AGENT=ccI1 PROBE_RUN=r1 bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U59/I1/i1.js
//                  (and PROBE_RUN=r2)
//   stable-3_5_0:  PKP_E2E_LINE=stable-3_5_0 PROBE_FEATURE=U59-3_5 PROBE_NOTES_FEATURE=U59 PROBE_AGENT=ccI1 PROBE_RUN=s1 bin/app-lock.sh shared <app> -- node bin/probe.js <app> shared/playwright/checks/U59/I1/i1.js
//                  (and PROBE_RUN=s2)
// Facts land in i1-facts-<run>-<app>.json, the list of journals it made in outFile('i1-created.json');
// snapshots under the names below.
//
// What it does, per app, as `admin` (the roster's Site Administrator), tag prefix u59i1d14:
//   1. Hosted Journals; "Create Journal": a title typed and the window closed (what asks, the reopen
//      empty); every field but "Path" filled in the reopened window and "Save" (the empty-Path
//      refusal: before sending or not); closed, reopened, "Save" on the empty form; every field but
//      "Path" filled again; "a b" as the path (the server's refusal and the page notice); a scratch
//      path (the message goes, "Save" comes back) and "Save" (the accepted save; the body the screen
//      sends, urlencoded, is rebuilt as an object and is the base of step 2).
//   2. That body sent from the same session (fetch in the page, header X-Csrf-Token the page's
//      pkp.currentUser.csrfToken, so the answer is page traffic and a 5xx is in the run record's
//      crashes) with: no `urlPath`; `path` in its place; `urlPath` ""; name, initials, contact and
//      path all "" (footnote s's body); a fresh `urlPath` (the positive control); no `name`; no
//      contact; no `urlPath` again. Each answer: status, error keys and messages of a 400 (a 5xx
//      answer's text only as its kind), the server log lines since (database lines masked), the
//      context table's row count before and after.
//   3. The list after the requests and after a reload; every journal this run made is removed with
//      its row's "Remove" (the screen), DELETE contexts/{id} only where that fails.
// publicknowledge and the seeded users are only read.
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle, tag, sql, serverLog, outFile} = require('../../../probe');
const fs = require('fs');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const LIST = '/index.php/index/en/admin/contexts';

async function landList(page, app) {
    const r = await page.goto(app.url(LIST));
    await idle(page).catch(() => {});
    await page.locator('#contextGridContainer tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    return r && r.status();
}
async function readRows(page) {
    return page.locator('#contextGridContainer tbody tr.gridRow').evaluateAll((rs) => rs.map((r) => ({
        id: r.id.replace(/^.*-row-/, ''),
        cells: [...r.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim()),
    }))).catch(() => []);
}
const formOf = (page) => page.locator('form').filter({has: page.locator('[id^="context-name-control"]')}).last();
async function readForm(cf) {
    return cf.evaluate((f) => {
        const txt = (e) => (e ? e.innerText.replace(/\s+/g, ' ').trim() : null);
        return {
            errors: [...f.querySelectorAll('.pkpFormField')].filter((g) => !g.parentElement.closest('.pkpFormField')).map((g) => ({
                label: txt(g.querySelector('.pkpFormFieldLabel, legend')),
                errors: [...g.querySelectorAll('.pkpFormField__error, .pkpFieldError')].filter((e) => e.getClientRects().length).map(txt).filter(Boolean),
            })).filter((x) => x.errors.length).map((x) => `${x.label}: ${[...new Set(x.errors)].join(' / ')}`),
            footer: txt(f.querySelector('.pkpFormPage__footer, .pkpFormPage__buttons')),
            goTo: [...f.querySelectorAll('a, button')].filter((a) => /^Go to/.test((a.innerText || '').trim())).map(txt),
            jump: [...f.querySelectorAll('a, button')].filter((a) => /^Jump to next error$/.test((a.innerText || '').trim())).length,
            saveDisabled: [...f.querySelectorAll('button')].filter((b) => /^Save$/.test(b.innerText.trim())).map((b) => b.disabled),
            pathValue: (f.querySelector('[id^="context-urlPath-control"]') || {}).value,
        };
    }).catch((e) => ({error: flat(e.message, 200)}));
}
async function setText(cf, id, v) { const i = cf.locator(`[id="${id}"]`).first(); await i.fill(v); await i.blur().catch(() => {}); }

forEachApp(async (app) => {
    const {table, id: idCol, settings} = app.contextTables;
    const noun = {ojs: 'Journal', omp: 'Press', ops: 'Server'}[app.name];
    const t = tag('u59i1d14');
    const facts = {tag: t, line: app.line || 'main'};
    const fact = (k, v) => { facts[k] = v; record('i1-facts', {[k]: v}, {merge: true}); };
    fact('tag', t); fact('line', facts.line);
    const count = () => Number(sql(app, `select count(*) from ${table}`));
    const rowsByTag = () => sql(app, `select ${idCol}, coalesce(path,'<null>'), seq, enabled from ${table} where path like '${t}%' order by ${idCol}`).split('\n').filter(Boolean);
    const created = []; // {id, path, via}
    const log = serverLog(app);

    const {page, close} = await launch(app);
    const posts = [];
    page.on('request', (r) => { if (/\/api\/v1\/contexts/.test(r.url()) && r.method() !== 'GET') posts.push({m: r.method(), u: r.url().replace(/^https?:\/\/[^/]+/, ''), body: r.postData(), ct: r.headers()['content-type'] || null}); });
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push({type: d.type(), message: d.message()}); });
    const snap = async (name, extra) => { const s = await screen(page); record(name, extra ? {...s, extra} : s); await shot(page, name).catch(() => {}); return s; };
    try {
        await signIn(page, 'admin');
        await idle(page).catch(() => {});

        // ---------------------------------------------------------------- 1. the screen's own control
        fact('listStatus', await landList(page, app));
        await snap('l-01-list-before');
        const createBtn = page.locator('#contextGridContainer .header a[id*="createContext"]').first();
        await loc(page, `Hosted ${noun}s: "Create ${noun}"`, createBtn);
        const openCreate = async () => {
            await createBtn.click();
            await page.locator('[id^="context-name-control"]').first().waitFor({state: 'visible', timeout: T});
            await idle(page); await sleep(800);
        };
        await openCreate();
        let cf = formOf(page);
        await snap('c-01-create-window');
        await loc(page, `Create ${noun}: the window`, page.getByRole('dialog', {name: new RegExp(`^Create ${noun}$`)}));
        await loc(page, `Create ${noun}: "Path"`, cf.locator('[id^="context-urlPath-control"]'));

        // sweep: leave the window with a value typed and unsaved
        await setText(cf, 'context-name-control-en', `U59 I1 unsaved ${t}`);
        const d0 = dialogs.length;
        const closeBtn = page.getByRole('dialog', {name: new RegExp(`^Create ${noun}$`)}).getByRole('button', {name: 'Close', exact: true}).last();
        await loc(page, `Create ${noun}: "Close"`, closeBtn);
        await closeBtn.click().catch((e) => fact('closeErr', flat(e.message, 200)));
        await sleep(1000); await idle(page).catch(() => {});
        const sClose = await snap('c-01b-closed-unsaved');
        fact('closeUnsaved', {asked: dialogs.slice(d0), visibleDialogs: await page.locator('[role="dialog"]:visible').count(), notices: sClose.notices});
        await openCreate();
        cf = formOf(page);
        fact('reopenTitle', await cf.locator('[id="context-name-control-en"]').inputValue().catch(() => null));
        await snap('c-01c-reopened');

        let saveBtn = cf.getByRole('button', {name: 'Save', exact: true});
        await loc(page, `Create ${noun}: "Save"`, saveBtn);
        const fillAllButPath = async () => {
            await setText(cf, 'context-name-control-en', `U59 I1 ${t}`);
            await setText(cf, 'context-acronym-control-en', 'I1D14');
            await setText(cf, 'context-contactName-control', 'I1 Contact');
            await setText(cf, 'context-contactEmail-control', `${t}c@mail.test`);
            await cf.locator('select[name="country"]').first().selectOption({label: 'Iceland'}).catch((e) => fact('countryErr', flat(e.message, 200)));
            await cf.locator('input[name="supportedLocales"][value="en"]').first().check().catch((e) => fact('localesErr', flat(e.message, 200)));
            await cf.locator('input[name="primaryLocale"][value="en"]').first().check().catch((e) => fact('primaryErr', flat(e.message, 200)));
            await sleep(400);
        };

        // 1a. in a window just opened, every field but "Path" filled, then "Save": the empty-Path refusal
        await fillAllButPath();
        fact('beforeEmptyPathSave', await readForm(cf));
        let n0 = posts.length;
        let w = page.waitForResponse((r) => /\/api\/v1\/contexts/.test(r.url()) && r.request().method() === 'POST', {timeout: 8000}).catch(() => null);
        fact('saveEnabledBeforeEmptyPath', !(await saveBtn.isDisabled().catch(() => true)));
        await saveBtn.click().catch((e) => fact('emptyPathClickErr', flat(e.message, 200)));
        let resp = await w; await idle(page).catch(() => {}); await sleep(900);
        const s1a = await snap('c-02-empty-path-save');
        fact('emptyPath', {status: resp && resp.status(), body: resp ? flat(await resp.text().catch(() => null), 400) : null, sent: posts.length - n0, form: await readForm(cf), notices: s1a.notices});

        // 1b. closed and opened again: "Save" on the empty form
        await page.getByRole('dialog', {name: new RegExp(`^Create ${noun}$`)}).getByRole('button', {name: 'Close', exact: true}).last().click().catch(() => {});
        await sleep(1000); await idle(page).catch(() => {});
        await openCreate();
        cf = formOf(page);
        saveBtn = cf.getByRole('button', {name: 'Save', exact: true});
        fact('reopenPath', await cf.locator('[id="context-urlPath-control"]').inputValue().catch(() => null));
        n0 = posts.length;
        await saveBtn.click(); await sleep(1200); await idle(page).catch(() => {});
        const s1b = await snap('c-03-empty-save');
        fact('emptySave', {sent: posts.length - n0, form: await readForm(cf), notices: s1b.notices});
        await fillAllButPath();
        fact('afterFillAllButPath', await readForm(cf));

        // 1c. "a b" as the path: the server's refusal
        await setText(cf, 'context-urlPath-control', 'a b');
        await sleep(300);
        fact('afterPathTyped', await readForm(cf));
        n0 = posts.length;
        w = page.waitForResponse((r) => /\/api\/v1\/contexts/.test(r.url()) && r.request().method() === 'POST', {timeout: 15000}).catch(() => null);
        if (!(await saveBtn.isDisabled().catch(() => true))) await saveBtn.click();
        resp = await w; await idle(page).catch(() => {}); await sleep(900);
        const s1c = await snap('c-04-bad-path-save');
        fact('badPath', {status: resp && resp.status(), body: resp ? flat(await resp.text().catch(() => null), 400) : null, sent: posts.length - n0, form: await readForm(cf), notices: s1c.notices});

        // 1d. a scratch path: the message goes, then the accepted save
        const pScreen = `${t}scr`;
        await setText(cf, 'context-urlPath-control', pScreen);
        await sleep(300);
        fact('afterPathChange', await readForm(cf));
        await snap('c-05-path-changed');
        const urlBefore = page.url();
        n0 = posts.length;
        w = page.waitForResponse((r) => /\/api\/v1\/contexts/.test(r.url()) && r.request().method() === 'POST', {timeout: 30000}).catch(() => null);
        await saveBtn.click();
        resp = await w;
        await page.waitForURL((u) => String(u) !== urlBefore, {timeout: 30000}).catch(() => {});
        await idle(page).catch(() => {}); await sleep(900);
        const screenPost = posts.slice(n0).find((p) => p.m === 'POST');
        let screenBody = null;
        const rawBody = screenPost ? screenPost.body : null;
        try { screenBody = JSON.parse(rawBody); } catch (e) { screenBody = null; }
        if (!screenBody && rawBody) {
            // the screen posts urlencoded (name[en]=…, supportedLocales[]=…): rebuild the object
            screenBody = {};
            for (const [k, v] of new URLSearchParams(rawBody)) {
                const m = k.match(/^([^[]+)(?:\[([^\]]*)\])?$/);
                if (!m) continue;
                if (m[2] === undefined) screenBody[m[1]] = v;
                else if (m[2] === '') (screenBody[m[1]] = screenBody[m[1]] || []).push(v);
                else (screenBody[m[1]] = screenBody[m[1]] || {})[m[2]] = v;
            }
        }
        const s1d = await snap('c-06-accepted-save-landing');
        const r1d = rowsByTag();
        fact('screenSave', {sentBody: screenBody ? Object.fromEntries(Object.entries(screenBody).map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 40) : v])) : null, status: resp && resp.status(), url: page.url().replace(/^https?:\/\/[^/]+/, ''), left: page.url() !== urlBefore,
            postUrl: screenPost && screenPost.u, contentType: screenPost && screenPost.ct, bodyKeys: screenBody ? Object.keys(screenBody) : null,
            head: flat(s1d.text && s1d.text.main, 200), db: r1d});
        for (const r of r1d) { const [id, p] = r.split('|'); if (p === pScreen) created.push({id, path: p, via: 'screen'}); }

        // ---------------------------------------------------------------- 2. the incidental's request and its axis
        await landList(page, app);
        await snap('l-02-list-before-requests');
        const endpoint = app.url('/index.php/index/api/v1/contexts');
        const base = screenBody || {name: {en: ''}, acronym: {en: 'I1D14'}, contactName: 'I1 Contact', contactEmail: `${t}c@mail.test`, country: 'IS', supportedLocales: ['en'], primaryLocale: 'en', enabled: false};
        fact('baseFrom', screenBody ? 'the screen' : 'fallback');
        const variants = [
            ['noUrlPath', (b) => { delete b.urlPath; }],
            ['pathInstead', (b) => { delete b.urlPath; b.path = `${t}p`; }],
            ['emptyUrlPath', (b) => { b.urlPath = ''; }],
            ['allEmpty', (b) => { b.name = {en: ''}; b.acronym = {en: ''}; b.contactName = ''; b.contactEmail = ''; b.urlPath = ''; }],
            ['control', (b) => { b.urlPath = `${t}ctl`; }],
            ['noName', (b) => { delete b.name; b.urlPath = `${t}nn`; }],
            ['noContact', (b) => { delete b.contactName; delete b.contactEmail; b.urlPath = `${t}nc`; }],
            ['noUrlPathAgain', (b) => { delete b.urlPath; }],
        ];
        for (const [k, mut] of variants) {
            const b = JSON.parse(JSON.stringify(base));
            if (b.name) b.name = {...b.name, en: `U59 I1 ${k} ${t}`};
            mut(b);
            const before = count();
            const from = log.mark();
            const at = new Date().toISOString();
            // fetch from the page: page traffic, so the run record keeps it (and a 5xx in crashes)
            const r = await page.evaluate(async ({url, body}) => {
                const res = await fetch(url, {method: 'POST', credentials: 'same-origin',
                    headers: {'Content-Type': 'application/json', 'X-Csrf-Token': pkp.currentUser.csrfToken}, body: JSON.stringify(body)});
                return {status: res.status, text: await res.text()};
            }, {url: endpoint, body: b});
            await sleep(400);
            const after = count();
            let json = null; try { json = JSON.parse(r.text); } catch (e) { json = null; }
            // a 5xx answer's text is never kept: only its kind
            const kind = r.status >= 500 ? (/SQLSTATE|Connection:|insert into/i.test(r.text) ? 'database error text' : (json && json.error ? 'error text' : 'other')) : undefined;
            const out = {at, status: r.status, keys: Object.keys(b), kind,
                notNullPath: r.status >= 500 ? /23502/.test(r.text) && /column \\?"path\\?"/.test(r.text) : undefined,
                errors: json && r.status === 400 ? json : undefined,
                created: json && json.id ? {id: json.id, urlPath: json.urlPath, name: json.name, acronym: json.acronym, contactName: json.contactName, contactEmail: json.contactEmail} : undefined,
                rowsBefore: before, rowsAfter: after,
                log: log.since(from).map((l) => (/SQLSTATE|Connection:|insert into/i.test(l) ? '[a database exception line]' : flat(l, 200))).slice(0, 6)};
            if (k === 'pathInstead') out.pathRow = sql(app, `select count(*) from ${table} where path = '${t}p'`);
            if (json && json.id) created.push({id: String(json.id), path: json.urlPath, via: k});
            fact(`api.${k}`, out);
        }
        fact('nullPathRows', sql(app, `select count(*) from ${table} where path is null or path = ''`));

        // ---------------------------------------------------------------- 3. the list after, a reload, cleanup
        await landList(page, app);
        const rowsA = await readRows(page);
        fact('rowsAfterRequests', rowsA.filter((r) => created.some((c) => c.id === r.id)).map((r) => `${r.id}: ${r.cells.join(' | ')}`));
        await snap('l-03-list-after-requests');
        await page.reload(); await idle(page).catch(() => {});
        await page.locator('#contextGridContainer tr.gridRow').first().waitFor({timeout: T}).catch(() => {});
        fact('rowsAfterReload', (await readRows(page)).filter((r) => created.some((c) => c.id === r.id)).map((r) => `${r.id}: ${r.cells.join(' | ')}`));
        await snap('l-04-list-after-reload');

        const removed = [];
        for (const c of created) {
            await landList(page, app);
            const row = page.locator(`#contextGridContainer tr.gridRow[id$="-row-${c.id}"]`).first();
            const out = {id: c.id, path: c.path, via: c.via};
            if (await row.count()) {
                await row.locator('a.show_extras').first().click().catch(() => {});
                await sleep(400);
                const ctl = page.locator(`[id="${await row.getAttribute('id')}-control-row"]`);
                await ctl.getByRole('link', {name: 'Remove', exact: true}).click().catch((e) => { out.removeClick = flat(e.message, 120); });
                const d = page.locator('[role=dialog]:visible').last();
                await d.waitFor({timeout: 8000}).catch(() => {});
                out.question = flat(await d.innerText().catch(() => null), 300);
                const ww = page.waitForResponse((r) => r.request().method() !== 'GET' && /delete-context|deleteContext|api\/v1\/contexts/.test(r.url()), {timeout: 60000}).catch(() => null);
                await d.getByRole('button', {name: /^(OK|Yes|Remove|Delete)$/}).first().click().catch(() => {});
                const rr = await ww; out.status = rr && rr.status();
                await idle(page).catch(() => {}); await sleep(1200);
            }
            out.gone = !sql(app, `select 1 from ${table} where ${idCol} = ${Number(c.id)}`);
            if (!out.gone) {
                out.apiDelete = await page.evaluate(async (url) => (await fetch(url, {method: 'DELETE', credentials: 'same-origin', headers: {'X-Csrf-Token': pkp.currentUser.csrfToken}})).status,
                    app.url(`/index.php/index/api/v1/contexts/${c.id}`)).catch((e) => flat(e.message, 120));
                out.gone = !sql(app, `select 1 from ${table} where ${idCol} = ${Number(c.id)}`);
            }
            removed.push(out);
        }
        fact('removed', removed);
        fact('leftWithTag', rowsByTag());
        fact('settingsLeft', sql(app, `select count(*) from ${settings} where setting_value like '%${t}%'`));
        await landList(page, app);
        await snap('l-05-list-after-cleanup');
        fact('dialogs', dialogs);
    } finally {
        fs.writeFileSync(outFile('i1-created.json'), JSON.stringify(created, null, 1));
        await close();
    }
});
