// U13 claim check, chunk I1215 (incidentals row 2026-12-09: an OPS preprint page requested with an
// `Authorization: Bearer <API key>` header; OJS as the control). Spec:
// docs/specs/U13-article-landing-page-and-reading.md: Actors row "Open an unpublished version's page" (line 59),
// Rule 4 "The preview" (lines 235-257), with Rule 3 read alongside; register A5, OPS1; footnotes b, f, q3, f-a5.
// Kept claim-check script: run on demand, never in CI. One entry script, no other script; the only file it reads
// back is its own state, outFile('i1215-state') per run and app.
//
//   PROBE_FEATURE=U13 PROBE_AGENT=ccI1215 PROBE_RUN=r1 PROBE_NOTES_FEATURE=U13 \
//       bin/app-lock.sh shared ops -- node bin/probe.js ops shared/playwright/checks/U13/I1215/i1215.js
//   (the same with `ojs`, and again with PROBE_RUN=r2; PHASES=seed,keys,bearer,levels,version,sweep, default all;
//   a phase can be re-run alone on the same PROBE_RUN, since every phase reads the state file.)
// The fleet's config.test.inc.php sets `api_key_secret` (an empty secret is read on Profile › "API Key" as it is).
//
// Scratch context K per app and run: users mg manager, se sectionEditor (Moderator) assigned to U, E and V,
// su sectionEditor not assigned, as assistant (OJS copyeditor, OPS Editorial Board Member), rd reader, au author
// (the submitter), OJS also rv externalReviewer and sm subscriptionManager; `admin` beside them.
//   P  published, a "PDF" galley.
//   U  never published, a "PDF" galley; OJS: in Production (skipExternalReview, sendToProduction).
//   E  (OJS) never published, at the Submission stage (the stage end of Actors row 2's "once ... copyediting or
//      production").
//   V  published with a "PDF" galley; the manager presses "Create New Version" in its workflow (phase version),
//      leaving an unpublished second version whose own address is …/version/{id}.
// Phases:
//   seed     the context and the four items (state written).
//   keys     mg, au, rd each open Profile › "API Key", press "Create API Key", read the key; the tab reloaded.
//            mg also leaves the Identity tab with a changed, unsaved name by pressing "API Key".
//   version  mg opens V's workflow, presses "Create New Version", confirms; the version's "Preview" pressed.
//   bearer   for each key holder: a signed-out browser with the header `Authorization: Bearer <own key>` types
//            P's page, P's PDF galley, U's page, U's PDF galley and V's new version's address; the same addresses
//            as a cookie-less request with the header; controls: a visitor with no header, the holder signed in.
//   levels   each account types U's address (and on OJS E's): the page, the notice, "View submission" pressed and
//            where it lands; the workflow's "Preview" offered or not (admin, se, mg, au); the never-posted label line.
//   sweep    on mg's preview of V's new version: the notices, the label line, "PDF" pressed (the reader's banner).
//   created  (OPS) U's publication `created_at` moved ten days back in the fleet's database (scratch data), then mg
//            types U's address: the label line's inner date against the preview day (Rule 4's never-posted line).
// No assertions: the script records, the reader judges. API keys stay in the state file (.reports, gitignored).
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, serverLog, sql} = require('../../../probe');
const L = require('../../U03/SW3/lib.js');

const T = 30_000;
const PHASES = (process.env.PHASES || 'seed,keys,version,bearer,levels,sweep,created').split(',');
const on = (p) => PHASES.includes(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));

const PAGE = () => {
    const f = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const root = document.querySelector('.obj_article_details, .obj_preprint_details');
    return {
        title: document.title,
        h1: [...document.querySelectorAll('h1')].map((h) => f(h.innerText)),
        notices: [...document.querySelectorAll('.cmp_notification')].map((n) => ({t: f(n.innerText), links: [...n.querySelectorAll('a')].map((a) => ({t: f(a.innerText), h: a.getAttribute('href')}))})),
        dateLine: f(document.querySelector('.item.published > .sub_item:not(.versions)')?.innerText) || null,
        versions: [...document.querySelectorAll('.item.published .versions li')].map((li) => f(li.innerText)),
        label: root ? f([...root.querySelectorAll('.preprint_label, .preprint_label ~ span')].map((s) => s.textContent).join(' ')) || null : null,
        galleys: [...(root?.querySelectorAll('ul.galleys_links a') || [])].map((a) => ({t: f(a.innerText), h: a.getAttribute('href')})),
        root: !!root,
        login: !!document.querySelector('form#login, input[name="username"]'),
        bodyStart: f(document.body ? document.body.innerText : '').slice(0, 400),
    };
};

forEachApp(async (app) => {
    const isOJS = app.name === 'ojs';
    if (!['ojs', 'ops'].includes(app.name)) { console.log('I1215 drives OJS and OPS only'); return; }
    const view = isOJS ? 'article' : 'preprint';
    const PDF = isOJS ? 'article.pdf' : 'preprint.pdf';
    const statePath = outFile('i1215-state.json');
    const S = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
    const save = () => fs.writeFileSync(statePath, JSON.stringify(S, null, 1));
    const fact = (k, v) => { record('i1215-facts', {[k]: v}, {merge: true}); console.log(`[fact] ${app.name} ${k}: ${JSON.stringify(v).slice(0, 3000)}`); };
    const slog = serverLog(app);

    // ------------------------------------------------------------------ seed
    if (on('seed') && !S.seeded) {
        const t = tag('u13i');
        const u = (k, roles, g, fam) => ({username: `${t}${k}`, roles, givenName: g, familyName: fam});
        const users = [u('mg', ['manager'], 'Mia', 'Manager'), u('se', ['sectionEditor'], 'Sam', 'Assigned'), u('su', ['sectionEditor'], 'Sue', 'Unassigned'),
            u('as', [isOJS ? 'copyeditor' : 'editorialBoardMember'], 'Asa', 'Assistant'), u('rd', ['reader'], 'Rae', 'Reader'), u('au', ['author'], 'Ari', 'Author')];
        if (isOJS) users.push(u('sm', ['subscriptionManager'], 'Sid', 'Subscriptions'), u('rv', ['externalReviewer'], 'Rui', 'Reviewer'));
        const r = await app.api.createContext({tag: t, context: {name: `U13 I1215 ${t}`, acronym: 'I15', contactName: 'I15 Contact', contactEmail: `${t}c@mail.test`}, users});
        S.t = t;
        S.ctx = r.path || t;
        S.u = Object.fromEntries(users.map((x) => [x.username.slice(t.length), x.username]));
        const se = [{username: S.u.se, role: 'sectionEditor'}];
        const prod = isOJS ? {files: [{file: 'article.pdf'}], decisions: ['skipExternalReview', 'sendToProduction']} : {};
        const mk = async (k, extra) => {
            const s = await app.api.createSubmission({tag: `${t}${k.toLowerCase()}`, context: S.ctx, submitter: S.u.au, abstract: `I1215 ${k}.`, ...extra});
            S[k] = {id: s.submissionId, pub: s.publicationId};
        };
        await mk('P', {title: `I1215 Published ${t}`, published: true, galleys: [{label: 'PDF', file: PDF}]});
        await mk('U', {title: `I1215 Unpublished ${t}`, participants: se, galleys: [{label: 'PDF', file: PDF}], ...prod});
        if (isOJS) await mk('E', {title: `I1215 Submission stage ${t}`, participants: se});
        await mk('V', {title: `I1215 Versioned ${t}`, published: true, participants: se, galleys: [{label: 'PDF', file: PDF}]});
        S.seeded = true;
        save();
        fact('seed', {ctx: S.ctx, u: S.u, P: S.P, U: S.U, E: S.E, V: S.V});
    }
    if (!S.seeded) { console.log('no state; run seed first'); return; }
    const addr = (k, rest = '') => `/index.php/${S.ctx}/en/${view}/view/${S[k].id}${rest}`;
    const wfUrl = (sid, key, list = 'editorial') => `/index.php/${S.ctx}/en/dashboard/${list}?workflowSubmissionId=${sid}${key ? `&workflowMenuKey=${key}` : ''}`;

    // The main browser (signed in as each role in turn).
    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', (dl) => { dialogs.push({type: dl.type(), message: flat(dl.message(), 200), at: Date.now()}); dl.accept().catch(() => {}); });
    // Every 5xx and page error of this page, so each step's entry carries its own crashes.
    const crashes = [];
    page.on('response', (r) => { if (r.status() >= 500) crashes.push({at: Date.now(), status: r.status(), url: r.url().replace(app.baseURL, '')}); });
    page.on('pageerror', (e) => crashes.push({at: Date.now(), pageerror: flat(e.message, 200)}));
    const crashSince = (t0) => crashes.filter((c) => c.at >= t0);
    const snap = async (pg, name, extra = {}) => {
        let s;
        try { s = await screen(pg); } catch (e) { s = {url: pg.url(), error: flat(e.message, 200)}; }
        record(name, {...s, ...extra});
        await shot(pg, name).catch(() => {});
        return s;
    };
    // A typed address on `pg`: the navigation chain, the page as data, the server log lines, the crashes.
    const typed = async (pg, url, name, {crashList = crashes} = {}) => {
        const t0 = Date.now();
        const from = slog.mark();
        const chain = [];
        let authHeader = null;
        const onResp = async (r) => {
            try {
                if (r.request().isNavigationRequest() && r.frame() === pg.mainFrame()) {
                    chain.push(`${r.status()} ${r.url().replace(app.baseURL, '')}`);
                    if (authHeader === null) {
                        const h = await r.request().headersArray();
                        const a = h.find((x) => /^authorization$/i.test(x.name));
                        authHeader = a ? {name: a.name, scheme: a.value.split(' ')[0], tokenLength: (a.value.split(' ')[1] || '').length} : false;
                    }
                }
            } catch (e) { /* none */ }
        };
        pg.on('response', onResp);
        const resp = await pg.goto(app.url(url)).catch((e) => ({err: flat(e.message, 200)}));
        await idle(pg).catch(() => {});
        await sleep(400);
        pg.off('response', onResp);
        const d = await pg.evaluate(PAGE).catch((e) => ({err: flat(e.message, 200)}));
        d.status = resp && typeof resp.status === 'function' ? resp.status() : (resp && resp.err) || null;
        d.finalUrl = pg.url().replace(app.baseURL, '');
        d.chain = chain;
        d.authHeaderSent = authHeader;
        d.serverLog = slog.since(from, {only: `/${S.ctx}/`}).map((l) => flat(l, 400));
        d.crashes = crashList.filter((c) => c.at >= t0);
        await snap(pg, name, {landing: d});
        return d;
    };
    const as = async (user) => { await signIn(page, user, {contextPath: S.ctx}); await idle(page).catch(() => {}); };
    const brief = (d) => ({status: d.status, finalUrl: d.finalUrl, chain: d.chain, h1: d.h1, title: d.title, notices: (d.notices || []).map((n) => n.t),
        dateLine: d.dateLine, versions: d.versions, label: d.label, galleys: (d.galleys || []).map((g) => g.t), page: d.root, login: d.login,
        bodyStart: d.root ? undefined : d.bodyStart, authHeaderSent: d.authHeaderSent, serverLog: d.serverLog, crashes: d.crashes});

    try {
        // ------------------------------------------------------------------ keys
        if (on('keys')) {
            const out = {};
            S.keys = S.keys || {};
            for (const who of ['mg', 'au', 'rd']) {
                const o = {};
                await as(S.u[who]);
                let p = await L.openProfile(page, S.ctx, 'apiKey');
                o.open = await L.apiKeyState(p);
                const leftover = o.open.value; o.open = {...o.open, value: leftover && leftover !== "None" ? "(a key)" : leftover};
                o.openSnap = (await L.snap(page, `i1215-keys-${who}-01-open`)).file;
                if (who === 'mg') {
                    await loc(page, 'Profile › API Key: "Create API Key"', p.createApiKeyButton());
                    await loc(page, 'Profile › API Key: the key box', p.apiKeyBox());
                }
                if (o.open.buttons && o.open.buttons.includes('Delete')) {
                    // A key left by an earlier pass of this run: "Delete", its confirm() accepted by the page's listener.
                    const saved = p.waitForSave();
                    await p.deleteApiKeyButton().click();
                    await saved;
                    await idle(page).catch(() => {});
                    o.clearedLeftover = {...(await L.apiKeyState(p)), value: undefined};
                }
                const t0 = Date.now();
                await p.createApiKey();
                await idle(page).catch(() => {});
                const after = await L.apiKeyState(p);
                o.created = {...after, value: undefined};
                o.createdSnap = (await L.snap(page, `i1215-keys-${who}-02-created`)).file;
                if (who === 'mg') await loc(page, 'Profile › API Key: "Delete"', p.deleteApiKeyButton());
                p = await L.openProfile(page, S.ctx, 'apiKey');
                const reloaded = await L.apiKeyState(p);
                o.reloaded = {...reloaded, value: undefined, sameKeyAsCreated: reloaded.value === after.value};
                o.reloadedSnap = (await L.snap(page, `i1215-keys-${who}-03-reloaded`)).file;
                o.crashes = crashSince(t0);
                S.keys[who] = after.value;
                save();
                out[who] = o;
            }
            // The Profile page left with something changed and unsaved: the Identity tab's given name, then "API Key".
            {
                await as(S.u.mg);
                const p = await L.openProfile(page, S.ctx, 'identity');
                const rec = L.dialogRecorder(page);
                const box = p.givenName('en');
                const before = await box.inputValue().catch(() => null);
                await box.fill(`${before || 'Mia'} Changed`);
                await box.blur().catch(() => {});
                const pressed = await L.pressTab(page, p, rec, 'apiKey', {answer: 'accept'});
                const s = await L.snap(page, 'i1215-keys-mg-04-left-identity-unsaved');
                const apiKeyTab = await L.apiKeyState(p).catch(() => null);
                const back = await L.openProfile(page, S.ctx, 'identity');
                out.leaveUnsaved = {before, pressed, notices: s.notices, apiKeyTab: apiKeyTab && {...apiKeyTab, value: undefined},
                    givenNameAfterReload: await back.givenName('en').inputValue().catch(() => null)};
                await L.snap(page, 'i1215-keys-mg-05-identity-reloaded');
            }
            fact('keys', out);
        }

        // ------------------------------------------------------------------ version
        if (on('version') && !S.V2) {
            const out = {};
            await as(S.u.mg);
            await page.goto(app.url(wfUrl(S.V.id, `publication_${S.V.pub}_titleAbstract`)));
            await idle(page); await sleep(1500);
            const link = page.getByRole('link', {name: 'Create New Version', exact: true});
            if (!(await link.isVisible().catch(() => false))) await page.getByRole('link', {name: 'Publication', exact: true}).click().catch(() => {});
            await link.waitFor({state: 'visible', timeout: T});
            await loc(page, 'workflow side menu: "Create New Version"', link);
            await link.click();
            const w = page.getByRole('dialog').filter({hasText: 'Which version should metadata be copied from?'});
            await w.locator('select[name="versionStage"]').waitFor({state: 'visible', timeout: T});
            await idle(page); await sleep(800);
            for (const sel of ['select[name="versionStage"]', 'select[name="versionIsMinor"]']) {
                const el = w.locator(sel);
                if (await el.isVisible().catch(() => false) && !(await el.inputValue().catch(() => ''))) {
                    const opts = await el.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
                    if (opts.length) await el.selectOption(opts[0]);
                }
            }
            out.window = flat(await w.innerText().catch(() => ''), 900);
            await snap(page, 'i1215-version-01-window');
            const r = page.waitForResponse((x) => /\/publications\/\d+\/version/.test(x.url()) && x.request().method() === 'POST', {timeout: T}).catch(() => null);
            await w.getByRole('button', {name: 'Confirm', exact: true}).click();
            const resp = await r;
            out.status = resp && resp.status();
            try { S.V2 = (await resp.json()).id; } catch (e) { S.V2 = null; }
            await w.waitFor({state: 'detached', timeout: T}).catch(() => {});
            await idle(page); await sleep(1200);
            await snap(page, 'i1215-version-02-created');
            save();
            out.V2 = S.V2;
            // The new version's "Preview", pressed.
            await page.goto(app.url(wfUrl(S.V.id, `publication_${S.V2}_titleAbstract`)));
            await idle(page); await sleep(1500);
            const prev = page.getByRole('button', {name: 'Preview', exact: true});
            out.previewOffered = await prev.count();
            await loc(page, 'workflow header: "Preview" (new version)', prev);
            if (out.previewOffered) {
                const popup = page.context().waitForEvent('page', {timeout: 10_000}).catch(() => null);
                await prev.first().click();
                const pg = await popup;
                const target = pg || page;
                await target.waitForLoadState('load').catch(() => {});
                await idle(target).catch(() => {});
                out.previewOpened = {newTab: !!pg, url: target.url().replace(app.baseURL, '')};
                const d = await target.evaluate(PAGE).catch(() => ({}));
                await snap(target, 'i1215-version-03-preview-pressed', {landing: d});
                out.previewPage = {notices: (d.notices || []).map((n) => n.t), label: d.label, dateLine: d.dateLine, versions: d.versions};
                if (pg) await pg.close().catch(() => {});
            }
            fact('version', out);
        }

        // ------------------------------------------------------------------ bearer
        if (on('bearer')) {
            if (!S.keys) { console.log('no keys; run keys first'); } else {
                const out = {};
                const targets = [['P-page', addr('P')], ['U-page', addr('U')]];
                if (S.V2) targets.push(['V2-version', addr('V', `/version/${S.V2}`)]);
                // The galley addresses as the pages link them (read signed in as the manager, who sees both).
                await as(S.u.mg);
                for (const k of ['P', 'U']) {
                    const d = await page.goto(app.url(addr(k))).then(() => page.evaluate(PAGE)).catch(() => ({}));
                    const g = (d.galleys || []).find((x) => /PDF/.test(x.t));
                    if (g) targets.push([`${k}-galley`, g.h.replace(app.baseURL, '').replace(/^https?:\/\/[^/]+/, '')]);
                }
                out.targets = Object.fromEntries(targets);
                // Control: a visitor with no header.
                await signOut(page).catch(() => {});
                out.visitor = {};
                for (const [n, url] of targets) out.visitor[n] = brief(await typed(page, url, `i1215-bearer-visitor-${n}`));
                for (const who of ['mg', 'au', 'rd']) {
                    const key = S.keys[who];
                    const o = {header: {}, raw: {}, cookie: {}};
                    // A signed-out browser sending the header on every request.
                    const b = await launch(app);
                    const bCrashes = [];
                    b.page.on('response', (r) => { if (r.status() >= 500) bCrashes.push({at: Date.now(), status: r.status(), url: r.url().replace(app.baseURL, '')}); });
                    b.page.on('pageerror', (e) => bCrashes.push({at: Date.now(), pageerror: flat(e.message, 200)}));
                    await b.page.setExtraHTTPHeaders({Authorization: `Bearer ${key}`});
                    try {
                        for (const [n, url] of targets) o.header[n] = brief(await typed(b.page, url, `i1215-bearer-${who}-header-${n}`, {crashList: bCrashes}));
                    } finally { await b.close(); }
                    // The same addresses as one cookie-less request each, the header name spelt "Authorization".
                    const {request} = require('@playwright/test');
                    for (const [n, url] of targets) {
                        const from = slog.mark();
                        const ctx = await request.newContext({baseURL: app.baseURL, storageState: {cookies: [], origins: []}});
                        try {
                            // The address the locale redirect lands on (…/en/… answers 302 to it before any handler runs).
                            const res = await ctx.get(url.replace('/en/', '/'), {headers: {Authorization: `Bearer ${key}`}, maxRedirects: 0});
                            const text = await res.text().catch(() => '');
                            await sleep(300);
                            o.raw[n] = {status: res.status(), type: res.headers()['content-type'] || null, location: res.headers().location || null,
                                title: flat((text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1], 200),
                                h1: flat((text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1], 200),
                                previewNotice: /This is a preview and has not been published/.test(text),
                                bodyStart: res.status() >= 400 ? flat(text.replace(/<[^>]+>/g, ' '), 400) : undefined,
                                secretInBody: text.includes('Api_Key_Secret_For_Testing_Purposes_Only'),
                                serverLog: slog.since(from, {only: `/${S.ctx}/`}).map((l) => flat(l, 400))};
                        } finally { await ctx.dispose(); }
                    }
                    // Control: the holder signed in, no header.
                    await as(S.u[who]);
                    for (const [n, url] of targets) o.cookie[n] = brief(await typed(page, url, `i1215-bearer-${who}-cookie-${n}`));
                    await signOut(page).catch(() => {});
                    out[who] = o;
                }
                fact('bearer', out);
            }
        }

        // ------------------------------------------------------------------ levels
        if (on('levels')) {
            const out = {U: {}, E: {}, workflowPreview: {}};
            const levels = [['visitor', null], ['reader', S.u.rd], ['author', S.u.au], ['assigned-se', S.u.se], ['unassigned-se', S.u.su], ['assistant', S.u.as], ['manager', S.u.mg], ['admin', 'admin']];
            if (isOJS) levels.splice(2, 0, ['reviewer', S.u.rv]), levels.push(['subscription-manager', S.u.sm]);
            for (const [lvl, user] of levels) {
                if (user) await as(user); else await signOut(page).catch(() => {});
                for (const k of isOJS ? ['U', 'E'] : ['U']) {
                    const d = await typed(page, addr(k), `i1215-levels-${k}-${lvl}-01-typed`);
                    const o = brief(d);
                    const vs = page.locator('.cmp_notification a').filter({hasText: 'View submission'});
                    if (await vs.count()) {
                        if (lvl === 'manager' && k === 'U') await loc(page, 'preview notice: "View submission"', vs);
                        o.viewSubmissionHref = (await vs.first().getAttribute('href') || '').replace(app.baseURL, '');
                        const t0 = Date.now(); const d0 = dialogs.length;
                        await vs.first().click();
                        await page.waitForLoadState('load').catch(() => {});
                        await idle(page).catch(() => {});
                        await sleep(1500);
                        const sc = await snap(page, `i1215-levels-${k}-${lvl}-02-view-submission`);
                        o.viewSubmissionLanded = page.url().replace(app.baseURL, '');
                        o.viewSubmissionDialog = flat(sc.text && sc.text.dialog, 300);
                        o.viewSubmissionMain = flat(sc.text && sc.text.main, 200);
                        o.viewSubmissionNotices = sc.notices;
                        o.viewSubmissionBrowserDialogs = dialogs.slice(d0);
                        o.viewSubmissionCrashes = crashSince(t0);
                    }
                    out[k][lvl] = o;
                }
            }
            // Which workflows offer "Preview": the Site Administrator, the assigned Section Editor, the manager, the author.
            for (const [lvl, user] of [['admin', 'admin'], ['assigned-se', S.u.se], ['manager', S.u.mg], ['author', S.u.au]]) {
                await as(user);
                // The author's workflow is the one My Submissions opens; the others' the editorial dashboard's.
                await page.goto(app.url(wfUrl(S.U.id, null, lvl === 'author' ? 'mySubmissions' : 'editorial'))); await idle(page); await sleep(1500);
                const prev = page.getByRole('button', {name: 'Preview', exact: true});
                out.workflowPreview[lvl] = {preview: await prev.count(), url: page.url().replace(app.baseURL, '')};
                await snap(page, `i1215-levels-workflow-${lvl}`, {workflowPreview: out.workflowPreview[lvl]});
            }
            fact('levels', out);
        }

        // ------------------------------------------------------------------ sweep (the new version's preview)
        if (on('sweep') && S.V2) {
            const out = {};
            await as(S.u.mg);
            const d = await typed(page, addr('V', `/version/${S.V2}`), 'i1215-sweep-01-v2-preview-manager');
            out.preview = brief(d);
            out.links = await page.locator('.obj_article_details a, .obj_preprint_details a').evaluateAll((as) => as.map((a) => ({t: (a.innerText || '').replace(/\s+/g, ' ').trim(), h: a.getAttribute('href')}))).catch(() => null);
            const pdf = page.locator('ul.galleys_links a').filter({hasText: /PDF/});
            out.pdfLinks = await pdf.count();
            if (out.pdfLinks) {
                await loc(page, 'preview: the "PDF" galley link', pdf);
                const t0 = Date.now();
                await pdf.first().click();
                await page.waitForLoadState('load').catch(() => {});
                await idle(page).catch(() => {});
                await sleep(1500);
                await snap(page, 'i1215-sweep-02-v2-preview-pdf');
                out.reader = {url: page.url().replace(app.baseURL, ''), title: await page.title(),
                    header: flat(await page.locator('header.header_view').innerText().catch(() => ''), 300),
                    banner: flat(await page.locator('.galley_view_notice').innerText().catch(() => ''), 300),
                    crashes: crashSince(t0)};
            }
            // The posted version's own page as a visitor, beside it.
            await signOut(page).catch(() => {});
            out.currentVisitor = brief(await typed(page, addr('V'), 'i1215-sweep-03-v-current-visitor'));
            fact('sweep', out);
        }
        // ------------------------------------------------------------------ created (the label line's second date)
        if (on('created') && !isOJS) {
            const out = {};
            out.before = sql(app, `SELECT created_at FROM publications WHERE publication_id = ${S.U.pub}`);
            if (!S.backdated) {
                sql(app, `UPDATE publications SET created_at = created_at - interval '10 days' WHERE publication_id = ${S.U.pub}`);
                S.backdated = true; save();
            }
            out.after = sql(app, `SELECT created_at FROM publications WHERE publication_id = ${S.U.pub}`);
            await as(S.u.mg);
            const d = await typed(page, addr('U'), 'i1215-created-01-u-preview-manager');
            out.preview = brief(d);
            out.today = new Date().toISOString().slice(0, 10);
            fact('created', out);
        }
        fact('dialogs', dialogs);
        fact('crashes', crashes);
    } finally {
        await close();
    }
});
