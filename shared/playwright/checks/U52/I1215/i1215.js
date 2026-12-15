// U52 claim check, chunk I1215 (incidentals row): the workflow's "Payments" menu, "Paid" and "Waived"
// for the publication fee, and where the payment method name stored with each record can show.
// Spec: docs/specs/U52-payments-and-apcs.md Rule 13 (lines 308–316), Rule 14 (317–328), Rule 17 (344–364),
// notes g, f, n, td10, td15. The incidental: OJS api/v1/_submissions/BackendSubmissionsController.php::payment()
// stores "waived" with the method name `ManualPayment` and "paid" with `Waiver`.
//
// OJS: a scratch journal (manual method, USD, instructions; APC 50 set on screen after a published article is
//   seeded), one account per level: manager, editor, production editor, section editor assigned and not,
//   guest editor, copyeditor, two authors, subscription manager, reader, a third author for the merge.
//   stages  the menu on a submission at each stage and on the published article, never requested (Rule 13)
//   roles   the header on one submission as each level, the Author's view (Actors row 4, exclusivity)
//   unsaved an option chosen without "Save", the menu closed and reopened, the workflow left, reopened
//   record "Paid", then "Paid" again, then "Waived", then "Unpaid", then "Paid" and "Waived" by the manager;
//           after each: "Saved", the menu at once and after a reload, the list, and the stored row
//           (`completed_payments`, read with the kit's sql(): no screen, export or API shows the method name)
//   payer   "Paid" saved five times each by the manager and the section editor on A (two Authors): the payer named
//   api     the menu's own GET (`_components/submissionPayment`) read from the browser's traffic: no method name
//   ctl     the mail and Activity Log silence, with controls: "Accept and Skip Review" requesting the fee
//           on Q (the Author's "Payment Request Notification"), the menu after the request, the Author's
//           "Send notification of payment" (the principal contact's mail; the list unchanged, Rule 17 last para)
//   list    the list as manager, editor, production editor and subscription manager; a row pressed
//   fee     APC changed to 75 and the currency to EUR on screen, then "Paid" on P (Rule 14 "at that moment")
//   merge   "Paid" on M, its Author merged into the reader by the Site Administrator, the list read (A11)
// OMP: a scratch press with payments saved on (the `payments` key): the workflow header as manager and as
//   section editor at two stages, the `{press}/payments` address (the {OJS} control).
// OPS: a scratch server: the workflow header as manager (the absence control).
//
//   PROBE_FEATURE=U52 PROBE_AGENT=ccI1215 PROBE_RUN=r1 PROBE_NOTES_FEATURE=U52 \
//     bin/app-lock.sh shared ojs -- node bin/probe.js ojs shared/playwright/checks/U52/I1215/i1215.js
//   (omp, ops the same; a second run with PROBE_RUN=r2 seeds its own context.)
//   PHASES=seed,stages,roles,unsaved,record,ctl,payer,api,list,fee,merge,omp,ops (default all). The state file is
//   outFile('i1215-state.json') (per run and app): delete it to drive a later build afresh.
const fs = require('fs');
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, outFile, sql} =
    require('../../../probe');

const ALL = ['seed', 'stages', 'roles', 'unsaved', 'record', 'ctl', 'payer', 'api', 'list', 'fee', 'merge', 'omp', 'ops'];
const PHASES = process.env.PHASES ? process.env.PHASES.split(',') : ALL;
const on = (p) => PHASES.includes(p);
const log = (...a) => console.log('[i1215]', ...a);
const flat = (s, n) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n || 400));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const INSTR = 'Pay by bank transfer to account 1215.\nQuote your submission number.';
const P = 'i1215-';

forEachApp(async (app) => {
    const sf = outFile('i1215-state.json');
    const S = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
    const save = () => fs.writeFileSync(sf, JSON.stringify(S, null, 2));
    const isOJS = app.name === 'ojs';
    const cUrl = (ctx, p) => app.url(`/index.php/${ctx}${p}`);
    const mailOf = (u) => `${u}@mail.test`;
    const fact = (k, v) => { record(`${P}facts`, {[k]: v}, {merge: true}); log(app.name, k, JSON.stringify(v).slice(0, 1500)); };

    const {page, close} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({type: d.type(), message: d.message(), url: page.url(), at: new Date().toISOString()});
        if (d.type() === 'beforeunload') await d.accept().catch(() => {}); else await d.dismiss().catch(() => {});
    });
    let who = 'visitor';
    async function snap(name, extra = {}) {
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), screenError: flat(e.message, 300)}; }
        Object.assign(s, extra, {who});
        record(`${P}${name}`, s);
        await shot(page, `${P}${name}`).catch(() => {});
        return s;
    }
    async function sect(name, fn) {
        log(`--- ${app.name} ${name}`);
        try { return await fn(); } catch (e) {
            log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | '));
            fact(`${name}.FAILED`, flat(e.stack || e.message, 1500));
            await snap(`zz-failed-${name}`).catch(() => {});
            return null;
        }
    }
    const as = async (user, ctx) => {
        await signIn(page, user, {contextPath: ctx}).catch((e) => log('signIn slow', user, flat(e.message, 120)));
        await idle(page).catch(() => {});
        who = user;
    };

    // ------------------------------------------------------------------ workflow and menu
    const wfUrl = (ctx, id, {author = false, key} = {}) => cUrl(ctx, `/dashboard/${author ? 'mySubmissions' : 'editorial'}?workflowSubmissionId=${id}${key ? `&workflowMenuKey=${key}` : ''}`);
    const wfDlg = () => page.locator('[role="dialog"]:visible').first();
    async function wfHeader() {
        return page.evaluate(() => {
            const vis = (e) => e.getClientRects().length > 0;
            const d = [...document.querySelectorAll('[role=dialog]')].filter(vis)[0];
            if (!d) return {dialog: false, bodyText: document.body.innerText.slice(0, 600)};
            const header = d.querySelector('[data-cy="sidemodal-header"]') || d;
            const headerButtons = [...header.querySelectorAll('button, a')].filter(vis).map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).filter(Boolean);
            const pay = d.querySelector('.pkpWorkflow__submissionPayments');
            const sideMenu = [...d.querySelectorAll('nav a, nav button, [role=navigation] a')].filter(vis).map((b) => b.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean);
            return {dialog: true, headerButtons: headerButtons.slice(0, 30), paymentsPresent: !!pay, sideMenu: sideMenu.slice(0, 30), text: d.innerText.slice(0, 1500)};
        }).catch((e) => ({err: String(e.message).slice(0, 200)}));
    }
    async function openWf(ctx, id, label, opts = {}) {
        await page.goto(wfUrl(ctx, id, opts)); await idle(page);
        await wfDlg().waitFor({timeout: 30000}).catch(() => {});
        await page.waitForFunction(() => !document.body.innerText.includes('Loading'), null, {timeout: 15000}).catch(() => {});
        await idle(page); await sleep(500);
        const h = await wfHeader();
        await snap(label, {header: h});
        log(`[${label}]`, app.name, who, 'payments:', h.paymentsPresent, '| header:', JSON.stringify(h.headerButtons));
        return h;
    }
    const payBtn = () => page.locator('.pkpWorkflow__submissionPayments > button').first();
    const payContent = () => page.locator('.pkpWorkflow__submissionPayments .pkpDropdown__content');
    async function readMenu() {
        return payContent().evaluate((el) => ({
            text: el.innerText,
            radios: [...el.querySelectorAll('input[type=radio]')].map((r) => ({value: r.value, checked: r.checked, label: ((r.closest('label') || r.parentElement).innerText || '').trim()})),
            buttons: [...el.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean),
            links: [...el.querySelectorAll('a')].map((b) => b.innerText.trim()).filter(Boolean),
        })).catch((e) => ({err: String(e.message).slice(0, 200)}));
    }
    const chosenOf = (m) => ((m.radios || []).find((r) => r.checked) || {}).label || null;
    async function openMenu(label) {
        if (!(await payBtn().count())) { record(`${P}${label}`, {paymentsButton: false, who}); return {absent: true}; }
        if (!(await payContent().count())) {
            await loc(page, 'workflow header: "Payments"', page.locator('.pkpWorkflow__submissionPayments').getByRole('button', {name: 'Payments', exact: true}));
            await payBtn().click();
        }
        await payContent().waitFor({timeout: 10000}).catch(() => {});
        await page.locator('.pkpWorkflow__submissionPayments input[type=radio]').first().waitFor({timeout: 15000}).catch(() => {});
        await idle(page); await sleep(300);
        const m = await readMenu();
        await snap(label, {menu: m});
        log(`[${label}]`, who, 'chosen:', chosenOf(m), '| options', JSON.stringify((m.radios || []).map((r) => r.label)), '| buttons', JSON.stringify(m.buttons));
        return m;
    }
    async function closeMenu() {
        if (await payContent().count()) { await payBtn().click().catch(() => {}); await sleep(1200); }
    }
    async function saveMenu(option, label) {
        const m0 = await openMenu(`${label}-open`);
        if (m0.absent) return {absent: true};
        const radio = payContent().getByRole('radio', {name: option, exact: true});
        await loc(page, `Payments menu: "${option}"`, radio);
        await radio.check({force: true}).catch(() => radio.click({force: true}));
        await sleep(200);
        const reqs = [];
        const onReq = (r) => { if (/\/_submissions\/\d+\/payment(\?|$)/.test(r.url())) reqs.push({method: r.method(), override: r.headers()['x-http-method-override'] || null, body: (r.postData() || '').slice(0, 300)}); };
        page.on('request', onReq);
        const respP = page.waitForResponse((r) => /\/_submissions\/\d+\/payment(\?|$)/.test(r.url()) && r.request().method() !== 'GET', {timeout: 15000})
            .then(async (r) => ({status: r.status(), body: flat(await r.text().catch(() => ''), 300)})).catch(() => null);
        const saveBtn = payContent().getByRole('button', {name: 'Save', exact: true});
        await loc(page, 'Payments menu: "Save"', saveBtn);
        await saveBtn.click();
        const resp = await respP;
        page.off('request', onReq);
        const saved = await payContent().locator('[role="status"]:has-text("Saved")').first().waitFor({timeout: 5000}).then(() => true).catch(() => false);
        const after = await readMenu();
        const s = await snap(`${label}-saved`, {resp, reqs, saved, after});
        log(`[${label}] ${option} → resp`, JSON.stringify(resp), 'saved', saved, 'chosen after', chosenOf(after), 'notices', JSON.stringify(s.notices || []));
        return {resp, reqs, saved, chosenAfter: chosenOf(after), panelOpen: !!(await payContent().count()), notices: s.notices || []};
    }
    /** The menu read right after a reload of the workflow. */
    async function menuAfterReload(ctx, id, label) {
        await openWf(ctx, id, `${label}-wf`);
        const m = await openMenu(label);
        await closeMenu();
        return chosenOf(m);
    }

    // ------------------------------------------------------------------ the stored rows (no screen shows the method name)
    function rows(contextId) {
        const out = sql(app, `SELECT cp.completed_payment_id, cp.payment_type, u.username, cp.assoc_id, cp.amount, coalesce(cp.currency_code_alpha,'<null>'), coalesce(cp.payment_method_plugin_name,'<null>'), cp.timestamp
            FROM completed_payments cp LEFT JOIN users u ON u.user_id = cp.user_id WHERE cp.context_id = ${Number(contextId)} ORDER BY cp.completed_payment_id`);
        return out ? out.split('\n').map((l) => {
            const [id, type, user, assoc, amount, currency, method, ts] = l.split('|');
            return {id: Number(id), type: Number(type), user, submission: Number(assoc), amount, currency, method, timestamp: ts};
        }) : [];
    }
    function queued(contextId) {
        // queued_payments has no context column: the site-wide count (other walks on the fleet move it too)
        return sql(app, 'SELECT count(*) FROM queued_payments');
    }

    // ------------------------------------------------------------------ the list of payments
    async function paymentsList(ctx, label, {pressRow = false} = {}) {
        await page.goto(cUrl(ctx, '/payments')); await idle(page);
        const tab = page.locator('#subscriptionsTabs a[name="payments"]');
        if (!(await tab.count())) { const s = await snap(label, {tab: false}); return {tab: false, url: s.url, text: flat(s.text && s.text.main, 300)}; }
        await loc(page, 'Payments page: the "Payments" tab', tab);
        await tab.click(); await idle(page); await sleep(800); await idle(page);
        const grid = page.locator('#subscriptionsTabs .ui-tabs-panel:visible').last();
        await grid.locator('tr.gridRow, tbody.empty').first().waitFor({timeout: 15000}).catch(() => {});
        await idle(page);
        const read = () => grid.evaluate((g) => ({
            columns: [...g.querySelectorAll('thead th, tr.gridHeader th')].map((th) => th.innerText.trim()).filter(Boolean),
            rows: [...g.querySelectorAll('tbody tr.gridRow')].map((tr) => [...tr.children].map((td) => td.innerText.trim())),
            empty: [...g.querySelectorAll('tbody.empty')].filter((x) => x.getClientRects().length).map((x) => x.innerText.trim()),
            links: [...g.querySelectorAll('a')].filter((x) => x.getClientRects().length).map((a) => a.innerText.trim()).filter(Boolean),
            text: g.innerText.slice(0, 1500),
        })).catch((e) => ({err: String(e.message).slice(0, 200)}));
        const out = await read();
        await snap(label, {list: out});
        await loc(page, 'Payments tab: list rows', grid.locator('tbody tr.gridRow'));
        if (pressRow && out.rows && out.rows.length) {
            const reqs = [];
            const onReq = (r) => reqs.push(`${r.method()} ${r.url().replace(app.baseURL, '')}`);
            page.on('request', onReq);
            const url0 = page.url();
            await grid.locator('tbody tr.gridRow td').first().click().catch(() => {});
            await sleep(1500); await idle(page);
            page.off('request', onReq);
            out.rowPressed = {requests: reqs, urlChanged: page.url() !== url0, dialogs: await page.locator('[role=dialog]:visible, .ui-dialog:visible').count()};
            await snap(`${label}-row-pressed`, {rowPressed: out.rowPressed});
        }
        log(`[${label}]`, who, JSON.stringify(out.columns), JSON.stringify(out.rows), JSON.stringify(out.empty));
        return out;
    }

    // ------------------------------------------------------------------ Activity Log, Tasks, decisions, settings
    async function activityLog(ctx, id, label) {
        await openWf(ctx, id, `${label}-wf`);
        const b = wfDlg().getByRole('button', {name: 'Activity Log', exact: true});
        if (!(await b.count())) { record(`${P}${label}`, {absent: true}); return {absent: true}; }
        await b.click(); await idle(page);
        await sleep(1500); await idle(page);
        const win = page.locator('[role="dialog"]:visible').last();
        const rws = await win.locator('tr').allInnerTexts().then((r) => r.map((x) => flat(x, 300)).filter(Boolean)).catch(() => []);
        await snap(label, {rows: rws});
        await win.getByRole('button', {name: /^Close/}).first().click().catch(() => {});
        await sleep(700);
        return {count: rws.length, rows: rws};
    }
    async function acceptSkipReview(ctx, id, label) {
        await openWf(ctx, id, `${label}-wf`, {key: 'workflow_1'});
        const btn = wfDlg().getByRole('button', {name: 'Accept and Skip Review', exact: true}).first();
        if (!(await btn.count())) { record(`${P}${label}-absent`, {}); return {absent: true}; }
        await loc(page, 'workflow: "Accept and Skip Review"', btn);
        await btn.click(); await idle(page);
        await page.waitForURL(/\/decision\//, {timeout: 30000}).catch(() => {});
        await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden', timeout: 30000}).catch(() => {});
        await idle(page); await sleep(600);
        const radios = await page.locator('main input[type=radio]').evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => ({name: e.name, value: e.value, checked: e.checked, label: ((e.closest('label') || e.parentElement).innerText || '').trim()})));
        await snap(`${label}-page1`, {radios});
        const rec = page.getByRole('button', {name: 'Record Decision', exact: true});
        for (let i = 2; i < 8 && !(await rec.isVisible().catch(() => false)); i++) {
            await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden', timeout: 30000}).catch(() => {});
            await page.getByRole('button', {name: 'Continue', exact: true}).first().click(); await idle(page); await sleep(500);
        }
        await page.locator('.composer__loadingTemplateMask').waitFor({state: 'hidden', timeout: 30000}).catch(() => {});
        await rec.click(); await idle(page);
        await page.locator('[role="dialog"]:visible').first().waitFor({timeout: 30000}).catch(() => {});
        await sleep(800);
        await snap(`${label}-recorded`);
        return {radios};
    }
    async function setPaymentTypes(ctx, fee, label) {
        await page.goto(cUrl(ctx, '/payments')); await idle(page);
        await page.locator('#subscriptionsTabs a[name="paymentTypes"]').click(); await idle(page); await sleep(800);
        const box = page.locator('#paymentTypesForm input[name="publicationFee"]');
        await box.waitFor({timeout: 15000});
        await box.fill(String(fee));
        const respP = page.waitForResponse((r) => /savePaymentTypes/.test(r.url()), {timeout: 15000}).then(async (r) => ({status: r.status(), body: flat(await r.text().catch(() => ''), 200)})).catch(() => null);
        await page.locator('#paymentTypesForm').getByRole('button', {name: 'Save'}).click();
        const resp = await respP; await idle(page); await sleep(800);
        const value = await box.inputValue().catch(() => null);
        await snap(label, {resp, value});
        return {resp, value};
    }
    async function setCurrency(ctx, code, label) {
        await page.goto(cUrl(ctx, '/management/settings/distribution')); await idle(page);
        await page.locator('#payments-button').click(); await idle(page); await sleep(600);
        await page.locator('#payments select[name=currency]').selectOption(code);
        const respP = page.waitForResponse((r) => /\/_payments/.test(r.url()) && r.request().method() !== 'GET', {timeout: 15000}).then((r) => r.status()).catch(() => null);
        await page.locator('#payments').getByRole('button', {name: 'Save', exact: true}).click();
        const status = await respP;
        const saved = await page.locator('[role="status"]:has-text("Saved")').first().waitFor({timeout: 6000}).then(() => true).catch(() => false);
        await snap(label, {status, saved});
        return {status, saved};
    }
    const mcount = async (to) => (await app.mail._search({to}).catch(() => ({messages: []}))).messages.map((m) => m.Subject);

    try {
        // ================================================================== OMP: the press's control
        if (app.name === 'omp') {
            if (on('omp')) await sect('omp', async () => {
                if (!S.omp) {
                    const t = tag('u52ip');
                    const U = (k, role, g, f) => ({username: `${t}${k}`, roles: [role], givenName: g, familyName: f});
                    await app.api.createContext({tag: t, context: {name: `U52 I1215 press ${t}`, contactName: 'I1215 Principal', contactEmail: `${t}pc@mail.test`},
                        users: [U('mgr', 'manager', 'Maya', 'Imanager'), U('se', 'sectionEditor', 'Sena', 'Ieditor'), U('au', 'author', 'Alex', 'Iauthor')],
                        payments: {enabled: true, currency: 'USD', paymentPluginName: 'ManualPayment', manualInstructions: INSTR}});
                    const a = await app.api.createSubmission({tag: `${t}a`, context: t, submitter: `${t}au`, title: `I1215 press A ${t}`, participants: [{username: `${t}se`, role: 'sectionEditor'}]});
                    const b = await app.api.createSubmission({tag: `${t}b`, context: t, submitter: `${t}au`, title: `I1215 press B ${t}`, participants: [{username: `${t}se`, role: 'sectionEditor'}],
                        decisions: ['skipExternalReview', 'sendToProduction']});
                    S.omp = {t, a: a.submissionId, b: b.submissionId}; save();
                }
                const t = S.omp.t;
                const out = {};
                await as(`${t}mgr`, t);
                await page.goto(cUrl(t, '/management/settings/distribution')); await idle(page);
                await page.locator('#payments-button').click().catch(() => {}); await idle(page); await sleep(600);
                out.settings = await page.locator('#payments').evaluate((p) => ({enabled: (p.querySelector('input[name=paymentsEnabled]') || {}).checked, currency: (p.querySelector('select[name=currency]') || {}).value, method: (p.querySelector('select[name=paymentPluginName]') || {}).value})).catch((e) => ({err: e.message}));
                await snap('omp-01-mgr-settings-payments', {settings: out.settings});
                out.mgrA = await openWf(t, S.omp.a, 'omp-02-mgr-A-submission');
                out.mgrB = await openWf(t, S.omp.b, 'omp-03-mgr-B-production');
                await page.goto(cUrl(t, '/payments')); await idle(page);
                const pp = await snap('omp-04-mgr-payments-address');
                out.paymentsAddress = {url: pp.url, title: pp.title, text: flat(pp.text && (pp.text.main || pp.text.body), 200)};
                await as(`${t}se`, t);
                out.seA = await openWf(t, S.omp.a, 'omp-05-se-A-submission');
                out.seB = await openWf(t, S.omp.b, 'omp-06-se-B-production');
                fact('omp', {settings: out.settings, payments: {mgrA: out.mgrA.paymentsPresent, mgrB: out.mgrB.paymentsPresent, seA: out.seA.paymentsPresent, seB: out.seB.paymentsPresent},
                    headers: {mgrB: out.mgrB.headerButtons, seA: out.seA.headerButtons}, paymentsAddress: out.paymentsAddress});
            });
            return;
        }
        // ================================================================== OPS: the absence control
        if (app.name === 'ops') {
            if (on('ops')) await sect('ops', async () => {
                if (!S.ops) {
                    const t = tag('u52is');
                    await app.api.createContext({tag: t, context: {name: `U52 I1215 server ${t}`, contactName: 'I1215 Principal', contactEmail: `${t}pc@mail.test`},
                        users: [{username: `${t}mgr`, roles: ['manager'], givenName: 'Maya', familyName: 'Imanager'}, {username: `${t}se`, roles: ['sectionEditor'], givenName: 'Sena', familyName: 'Imoderator'}, {username: `${t}au`, roles: ['author'], givenName: 'Alex', familyName: 'Iauthor'}]});
                    const a = await app.api.createSubmission({tag: `${t}a`, context: t, submitter: `${t}au`, title: `I1215 preprint ${t}`, participants: [{username: `${t}se`, role: 'sectionEditor'}]});
                    S.ops = {t, a: a.submissionId}; save();
                }
                const t = S.ops.t;
                await as(`${t}mgr`, t);
                const h = await openWf(t, S.ops.a, 'ops-01-mgr-workflow');
                await as(`${t}se`, t);
                const hs = await openWf(t, S.ops.a, 'ops-02-se-workflow');
                await page.goto(cUrl(t, '/payments')); await idle(page);
                const pp = await snap('ops-03-se-payments-address');
                fact('ops', {mgrPayments: h.paymentsPresent, mgrHeader: h.headerButtons, sePayments: hs.paymentsPresent, seHeader: hs.headerButtons, paymentsAddress: {url: pp.url, title: pp.title}});
            });
            return;
        }

        // ================================================================== OJS
        if (!isOJS) return;
        if (on('seed') && !S.t) await sect('seed', async () => {
            const t = tag('u52ij');
            const U = (k, role, g, f) => ({username: `${t}${k}`, roles: [role], givenName: g, familyName: f});
            const roster = [
                U('mgr', 'manager', 'Maya', 'Manager'), U('ed', 'editor', 'Edda', 'Editor'), U('pe', 'productionEditor', 'Pete', 'Production'),
                U('se', 'sectionEditor', 'Sena', 'Section'), U('se2', 'sectionEditor', 'Otto', 'Unassigned'), U('ge', 'guestEditor', 'Gia', 'Guest'),
                U('ce', 'copyeditor', 'Cora', 'Copyeditor'), U('au', 'author', 'Alex', 'Author'), U('au2', 'author', 'Bea', 'Coauthor'),
                U('au3', 'author', 'Cid', 'Mergedauthor'), U('sm', 'subscriptionManager', 'Sami', 'Subscriptions'), U('rd', 'reader', 'Rosa', 'Reader'),
            ];
            // payments set up, no APC yet: a published article is seeded first (scenarios.md "payments")
            const r = await app.api.createContext({tag: t, context: {name: `U52 I1215 journal ${t}`, acronym: 'IAPC', contactName: 'I1215 Principal', contactEmail: `${t}pc@mail.test`},
                users: roster, payments: {currency: 'USD', paymentPluginName: 'ManualPayment', manualInstructions: INSTR},
                issues: [{volume: 1, number: 1, year: 2026, published: true}]});
            S.t = t; S.contextId = r.contextId; S.sub = {}; save();
            const Pp = (k, role) => ({username: `${t}${k}`, role});
            const sub = async (key, body, submitter = 'au') => {
                const s = await app.api.createSubmission({tag: `${t}${key.toLowerCase()}`, context: t, submitter: `${t}${submitter}`, title: `I1215 ${key} ${t}`, ...body});
                S.sub[key] = {id: s.submissionId, pub: s.publicationId, stageId: s.stageId, rounds: s.reviewRounds}; save();
                log('[seed]', key, s.submissionId, 'stage', s.stageId);
            };
            await sub('PUB', {participants: [Pp('se', 'sectionEditor')], published: true, issue: {volume: 1, number: 1, year: 2026}, galleys: [{label: 'PDF', file: 'article.pdf'}]});
            await sub('A', {participants: [Pp('se', 'sectionEditor'), Pp('ge', 'guestEditor'), Pp('ce', 'copyeditor'), Pp('au2', 'author')]});
            await sub('R', {participants: [Pp('se', 'sectionEditor')], decisions: ['sendExternalReview'], reviewRounds: [{reviewers: []}]});
            await sub('C', {participants: [Pp('se', 'sectionEditor')], decisions: ['skipExternalReview']});
            await sub('P', {participants: [Pp('se', 'sectionEditor')], decisions: ['skipExternalReview', 'sendToProduction']});
            await sub('Q', {participants: [Pp('se', 'sectionEditor')]});
            await sub('M', {participants: [Pp('se', 'sectionEditor')]}, 'au3');
            // the APC, on screen
            await as(`${t}mgr`, t);
            S.apc = await setPaymentTypes(t, 50, 'seed-01-mgr-apc-50'); save();
            fact('seed', {t, contextId: S.contextId, sub: S.sub, apc: S.apc});
        });
        if (!S.t) { log('not seeded'); return; }
        const t = S.t;
        const u = (k) => `${t}${k}`;

        // ------------------------------------------------------------------ stages: Rule 13 "every submission, every stage", never requested
        if (on('stages')) await sect('stages', async () => {
            const out = {};
            await as(u('se'), t);
            const r = (S.sub.R.rounds || [])[0];
            const legs = [['A', 'submission', {key: 'workflow_1'}], ['R', 'review', r ? {key: `workflow_${r.stageId}_${r.id}`} : {}], ['C', 'copyediting', {}], ['P', 'production', {}]];
            for (const [k, stage, opts] of legs) {
                const h = await openWf(t, S.sub[k].id, `stages-${k}-se-${stage}`, opts);
                const m = await openMenu(`stages-${k}-se-${stage}-menu`);
                await closeMenu();
                out[k] = {stage, payments: h.paymentsPresent, header: h.headerButtons, chosen: chosenOf(m), options: (m.radios || []).map((x) => x.label), buttons: m.buttons, text: flat(m.text, 200)};
            }
            await as(u('mgr'), t);
            const h = await openWf(t, S.sub.PUB.id, 'stages-PUB-mgr-published');
            const m = await openMenu('stages-PUB-mgr-published-menu');
            await closeMenu();
            out.PUB = {payments: h.paymentsPresent, header: h.headerButtons, chosen: chosenOf(m)};
            fact('stages', out);
        });

        // ------------------------------------------------------------------ roles: Actors row 4 and the Author
        if (on('roles')) await sect('roles', async () => {
            const out = {};
            for (const k of ['mgr', 'ed', 'pe', 'se', 'se2', 'ge', 'ce', 'sm']) {
                await as(u(k), t);
                const h = await openWf(t, S.sub.A.id, `roles-${k}-A`);
                let chosen = null;
                if (h.paymentsPresent) { const m = await openMenu(`roles-${k}-A-menu`); chosen = chosenOf(m); await closeMenu(); }
                out[k] = {dialog: h.dialog, payments: h.paymentsPresent, chosen, header: h.headerButtons, body: h.dialog ? null : flat(h.bodyText, 200)};
            }
            await as('admin', t);
            const ha = await openWf(t, S.sub.A.id, 'roles-admin-A');
            out.admin = {payments: ha.paymentsPresent, header: ha.headerButtons};
            for (const k of ['au', 'au2']) {
                await as(u(k), t);
                const h = await openWf(t, S.sub.A.id, `roles-${k}-A-author-view`, {author: true});
                out[k] = {dialog: h.dialog, payments: h.paymentsPresent, header: h.headerButtons};
            }
            fact('roles', out);
        });

        // ------------------------------------------------------------------ unsaved: Rule 13's last sentence
        if (on('unsaved')) await sect('unsaved', async () => {
            const out = {};
            await as(u('se'), t);
            await openWf(t, S.sub.C.id, 'unsaved-01-se-C');
            const m0 = await openMenu('unsaved-02-se-C-menu');
            out.before = chosenOf(m0);
            const radio = payContent().getByRole('radio', {name: 'Paid', exact: true});
            await radio.check({force: true});
            await sleep(300);
            await closeMenu();
            const m1 = await openMenu('unsaved-03-se-C-menu-reopened');
            out.reopened = chosenOf(m1);
            out.rowsWhileUnsaved = rows(S.contextId).filter((x) => x.submission === S.sub.C.id);
            await closeMenu();
            // leave the workflow: its own "Close" first, then the dashboard address
            const d0 = dialogs.length;
            const closeBtn = wfDlg().getByRole('button', {name: /^Close/}).first();
            await loc(page, 'workflow: "Close"', closeBtn);
            await closeBtn.click().catch(() => {}); await sleep(2500); await idle(page);
            const afterClose = await snap('unsaved-04-se-C-workflow-closed');
            out.afterClose = {dialogs: dialogs.slice(d0), openDialogs: await page.locator('[role=dialog]:visible').count(), url: afterClose.url};
            await page.goto(cUrl(t, '/dashboard/editorial')); await idle(page);
            out.afterLeave = {dialogs: dialogs.slice(d0)};
            await openWf(t, S.sub.C.id, 'unsaved-05-se-C-back');
            const m2 = await openMenu('unsaved-06-se-C-menu-after-leaving');
            out.afterLeaving = chosenOf(m2);
            await closeMenu();
            // and with a reload instead of the Close
            await page.locator('.pkpWorkflow__submissionPayments > button').first().click().catch(() => {});
            await payContent().waitFor({timeout: 10000}).catch(() => {});
            await payContent().getByRole('radio', {name: 'Waived', exact: true}).check({force: true}).catch(() => {});
            const d1 = dialogs.length;
            await page.reload(); await idle(page); await sleep(800);
            out.reloadDialogs = dialogs.slice(d1);
            await wfDlg().waitFor({timeout: 30000}).catch(() => {});
            const m3 = await openMenu('unsaved-07-se-C-menu-after-reload');
            out.afterReload = chosenOf(m3);
            await closeMenu();
            out.rowsAfter = rows(S.contextId).filter((x) => x.submission === S.sub.C.id);
            fact('unsaved', out);
        });

        // ------------------------------------------------------------------ record: Rule 14, the incidental (method name per record)
        if (on('record') && !S.recordDone) await sect('record', async () => {
            const out = {steps: []};
            const A = S.sub.A.id;
            S.mailStart = new Date().toISOString(); save();
            out.mailBefore = {};
            for (const k of ['au', 'au2', 'se', 'mgr', 'ge', 'ce']) out.mailBefore[k] = await mcount(mailOf(u(k)));
            out.mailBefore.contact = await mcount(`${t}pc@mail.test`);
            await as(u('se'), t);
            out.logBefore = await activityLog(t, A, 'record-00-se-A-activity-before');
            const step = async (n, who2, option) => {
                await as(u(who2), t);
                await openWf(t, A, `record-${n}-${who2}-A`);
                const s = await saveMenu(option, `record-${n}-${who2}-A-${option.toLowerCase()}`);
                const sameMenuReopened = await (async () => { await closeMenu(); const m = await openMenu(`record-${n}-${who2}-A-${option.toLowerCase()}-reopened`); await closeMenu(); return chosenOf(m); })();
                const reload = await menuAfterReload(t, A, `record-${n}-${who2}-A-${option.toLowerCase()}-reloaded`);
                const stored = rows(S.contextId).filter((x) => x.submission === A);
                await as(u('mgr'), t);
                const list = await paymentsList(t, `record-${n}-mgr-list-after-${option.toLowerCase()}`);
                const st = {n, saver: who2, option, resp: s.resp, reqs: s.reqs, saved: s.saved, panelOpen: s.panelOpen, notices: s.notices, chosenAfter: s.chosenAfter, sameMenuReopened, reload, stored, list: list.rows, queuedSiteWide: queued(S.contextId)};
                out.steps.push(st);
                fact(`record.${n}`, st);
            };
            if (rows(S.contextId).some((x) => x.submission === A)) await step('00', 'se', 'Unpaid'); // a rerun over an earlier record
            await step('01', 'se', 'Paid');
            await step('02', 'se', 'Paid');      // the option already recorded
            await step('03', 'se', 'Waived');
            await step('04', 'se', 'Waived');    // the option already recorded
            await step('05', 'se', 'Unpaid');
            await step('06', 'mgr', 'Paid');     // role-gated: saved by a manager, the payer still the submitting Author
            await step('07', 'mgr', 'Waived');   // the waiver's payer: the saver
            await as(u('se'), t);
            out.logAfter = await activityLog(t, A, 'record-99-se-A-activity-after');
            S.recordDone = true; save();
            fact('record.log', {before: out.logBefore.count, after: out.logAfter.count, newRows: (out.logAfter.rows || []).filter((r) => !(out.logBefore.rows || []).includes(r))});
            fact('record.mailBefore', out.mailBefore);
        });

        // ------------------------------------------------------------------ ctl: silence with positive controls; the request; the manual method records nothing
        if (on('ctl') && S.recordDone && !S.ctlDone) await sect('ctl', async () => {
            const out = {};
            const since = new Date(S.mailStart);
            await as(u('se'), t);
            out.menuBefore = chosenOf(await (async () => { await openWf(t, S.sub.Q.id, 'ctl-01-se-Q', {key: 'workflow_1'}); const m = await openMenu('ctl-02-se-Q-menu-before-request'); await closeMenu(); return m; })());
            out.accept = await acceptSkipReview(t, S.sub.Q.id, 'ctl-03-se-Q-accept-skip');
            await openWf(t, S.sub.Q.id, 'ctl-04-se-Q-after');
            const mq = await openMenu('ctl-05-se-Q-menu-after-request');
            out.menuAfterRequest = chosenOf(mq);
            await closeMenu();
            // control 1: the Author's Payment Request Notification
            const req = await app.mail.find({to: mailOf(u('au')), subject: 'Payment Request Notification', since, timeoutMs: 30000}).catch((e) => ({error: flat(e.message, 200)}));
            out.requestMail = {subject: req.Subject, error: req.error};
            const full = req.ID ? await app.mail.fullMessage(req.ID).catch(() => null) : null;
            const link = full ? ([...(full.HTML || '').matchAll(/href=(["'])([^"']*payment\/pay\/[^"']*)\1/gi)][0] || [])[2] : null;
            out.payLink = link ? link.replace(/&amp;/g, '&') : null;
            const listBefore = (await (async () => { await as(u('mgr'), t); return paymentsList(t, 'ctl-06-mgr-list-before-notification'); })()).rows;
            // control 2: the principal contact's Manual Payment Notification
            if (out.payLink) {
                await as(u('au'), t);
                await page.goto(out.payLink); await idle(page);
                await snap('ctl-07-au-manual-page');
                const notify = page.getByRole('link', {name: 'Send notification of payment'});
                await loc(page, 'Manual Fee Payment: "Send notification of payment"', notify);
                await notify.click().catch(() => {}); await idle(page);
                await snap('ctl-08-au-notification-sent');
                const nm = await app.mail.find({to: `${t}pc@mail.test`, subject: 'Manual Payment Notification', since, timeoutMs: 30000}).catch((e) => ({error: flat(e.message, 200)}));
                out.notificationMail = {subject: nm.Subject, error: nm.error};
            }
            await as(u('mgr'), t);
            const listAfter = (await paymentsList(t, 'ctl-09-mgr-list-after-notification')).rows;
            out.list = {before: listBefore, after: listAfter, storedQ: rows(S.contextId).filter((x) => x.submission === S.sub.Q.id)};
            await as(u('se'), t);
            await openWf(t, S.sub.Q.id, 'ctl-10-se-Q-after-notification');
            out.menuAfterNotification = chosenOf(await openMenu('ctl-11-se-Q-menu-after-notification'));
            await closeMenu();
            // "Paid" on a requested fee
            const pq = await saveMenu('Paid', 'ctl-12-se-Q-paid');
            out.paidQ = {resp: pq.resp, saved: pq.saved, stored: rows(S.contextId).filter((x) => x.submission === S.sub.Q.id)};
            // every message to each address since the record phase began
            await sleep(5000);
            out.mailSince = {};
            for (const k of ['au', 'au2', 'se', 'mgr', 'ge', 'ce']) {
                const msgs = (await app.mail._search({to: mailOf(u(k))}).catch(() => ({messages: []}))).messages;
                out.mailSince[k] = msgs.filter((m) => new Date(m.Created) >= since).map((m) => m.Subject);
            }
            out.mailSince.contact = ((await app.mail._search({to: `${t}pc@mail.test`}).catch(() => ({messages: []}))).messages).filter((m) => new Date(m.Created) >= since).map((m) => m.Subject);
            S.ctlDone = true; save();
            fact('ctl', out);
        });

        // ------------------------------------------------------------------ payer: which of A's two Authors a "Paid" names, five times over
        if (on('payer')) await sect('payer', async () => {
            const out = {cycles: []};
            const A = S.sub.A.id;
            out.authors = sql(app, `SELECT sa.stage_assignment_id, u.username FROM stage_assignments sa JOIN users u ON u.user_id = sa.user_id JOIN user_groups ug ON ug.user_group_id = sa.user_group_id WHERE sa.submission_id = ${A} AND ug.role_id = 65536 ORDER BY sa.stage_assignment_id`);
            for (const who2 of ['mgr', 'se']) {
                await as(u(who2), t);
                for (let i = 1; i <= 5; i++) {
                    await openWf(t, A, `payer-${who2}-${i}-A`);
                    const s = await saveMenu('Paid', `payer-${who2}-${i}-A-paid`);
                    const stored = rows(S.contextId).filter((x) => x.submission === A);
                    out.cycles.push({saver: who2, i, saved: s.saved, payer: (stored[0] || {}).user, method: (stored[0] || {}).method});
                    await closeMenu();
                    await saveMenu('Unpaid', `payer-${who2}-${i}-A-unpaid`);
                }
            }
            await as(u('mgr'), t);
            await openWf(t, A, 'payer-last-A');
            await saveMenu('Paid', 'payer-last-A-paid');
            out.list = (await paymentsList(t, 'payer-list')).rows;
            fact('payer', out);
        });

        // ------------------------------------------------------------------ api: the menu's own GET, read from the browser's traffic (does it carry the method name?)
        if (on('api')) await sect('api', async () => {
            const out = {};
            const A = S.sub.A.id;
            await as(u('mgr'), t);
            const bodies = [];
            const onResp = async (r) => {
                if (/_components\/submissionPayment|\/_submissions\/\d+\/payment/.test(r.url())) bodies.push({url: r.url().replace(app.baseURL, ''), method: r.request().method(), status: r.status(), body: (await r.text().catch(() => '')).slice(0, 4000)});
            };
            page.on('response', onResp);
            await openWf(t, A, 'api-01-mgr-A');
            await openMenu('api-02-mgr-A-menu');
            await sleep(1000);
            page.off('response', onResp);
            out.stored = rows(S.contextId).filter((x) => x.submission === A);
            out.responses = bodies;
            out.mentionsMethod = bodies.map((b) => /Waiver|ManualPayment|payMethod|payment_method/i.test(b.body));
            fact('api', out);
        });

        // ------------------------------------------------------------------ list: Rule 17 as each level allowed, a row pressed
        if (on('list')) await sect('list', async () => {
            const out = {};
            for (const k of ['mgr', 'ed', 'pe', 'sm']) {
                await as(u(k), t);
                const l = await paymentsList(t, `list-${k}`, {pressRow: k === 'mgr'});
                out[k] = {columns: l.columns, rows: l.rows, empty: l.empty, links: l.links, rowPressed: l.rowPressed, paging: flat(l.text, 2000) && (String(l.text).match(/\d+ - \d+ of \d+ items/) || [null])[0], tab: l.tab};
            }
            for (const k of ['se', 'ce']) {
                await as(u(k), t);
                const l = await paymentsList(t, `list-${k}-refused`);
                out[k] = {tab: l.tab, rows: l.rows, url: l.url, text: l.text && flat(l.text, 200)};
            }
            out.stored = rows(S.contextId);
            fact('list', out);
        });

        // ------------------------------------------------------------------ fee: "at that moment", amount and currency
        if (on('fee') && !S.feeDone) await sect('fee', async () => {
            const out = {};
            await as(u('mgr'), t);
            out.fee = await setPaymentTypes(t, 75, 'fee-01-mgr-apc-75');
            out.currency = await setCurrency(t, 'EUR', 'fee-02-mgr-currency-eur');
            await as(u('se'), t);
            await openWf(t, S.sub.P.id, 'fee-03-se-P');
            const s = await saveMenu('Paid', 'fee-04-se-P-paid');
            out.paid = {resp: s.resp, saved: s.saved};
            out.stored = rows(S.contextId).filter((x) => x.submission === S.sub.P.id);
            await as(u('mgr'), t);
            out.list = (await paymentsList(t, 'fee-05-mgr-list')).rows;
            S.feeDone = true; save();
            fact('fee', out);
        });

        // ------------------------------------------------------------------ merge: A11
        if (on('merge') && !S.mergeDone) await sect('merge', async () => {
            const out = {};
            await as(u('se'), t);
            await openWf(t, S.sub.M.id, 'merge-01-se-M');
            const s = await saveMenu('Paid', 'merge-02-se-M-paid');
            out.paid = {resp: s.resp, saved: s.saved, stored: rows(S.contextId).filter((x) => x.submission === S.sub.M.id)};
            await as(u('mgr'), t);
            out.before = (await paymentsList(t, 'merge-03-mgr-list-before')).rows;
            await as('admin', t);
            try {
                await page.goto(cUrl(t, '/en/management/settings/access'));
                const table = page.getByRole('table', {name: /Current Users/});
                await table.waitFor({timeout: 30000}); await idle(page);
                await table.getByRole('row').filter({hasText: `${u('au3')}@mail.test`}).first().getByRole('button', {name: /options/i}).click();
                await page.getByRole('menuitem', {name: 'Merge user', exact: true}).click();
                const dlg = page.getByRole('dialog').last();
                await dlg.locator('tr.gridRow').first().waitFor({timeout: 30000});
                await idle(page); await sleep(600);
                const target = dlg.locator('tr.gridRow').filter({hasText: `${u('rd')}@mail.test`}).first();
                await target.locator('a.show_extras').click();
                await target.locator('xpath=following-sibling::tr[1]').getByRole('link', {name: 'Merge into this User'}).click();
                const conf = page.locator('[data-cy="dialog"], .ui-dialog, [role="dialog"]').filter({hasText: 'will not exist afterwards'}).last();
                await conf.waitFor({timeout: 30000});
                const w = page.waitForResponse((r) => r.url().includes('merge-users') && r.request().method() === 'POST', {timeout: 30000}).catch(() => null);
                await conf.getByRole('button', {name: 'OK', exact: true}).click();
                const resp = await w;
                out.mergeStatus = resp ? resp.status() : null;
                await sleep(1500); await idle(page);
                await snap('merge-04-admin-after-merge');
            } catch (e) { out.mergeError = flat(e.message, 300); }
            out.storedAfter = rows(S.contextId).filter((x) => x.submission === S.sub.M.id);
            await as(u('mgr'), t);
            const l = await paymentsList(t, 'merge-05-mgr-list-after');
            out.after = {rows: l.rows, empty: l.empty, text: flat(l.text, 300)};
            S.mergeDone = true; save();
            fact('merge', out);
        });

        fact('dialogs', dialogs);
        fact('storedFinal', rows(S.contextId));
    } finally {
        await close();
    }
});
