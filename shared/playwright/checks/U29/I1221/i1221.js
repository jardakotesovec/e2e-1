// U29 claim check, chunk I1221 (housekeeping 2026-12-21): the incidentals row of 2026-12-18 on the item
// window's "Response Options" (Fields row, spec line 108: a row's red "×" removes it at once, "Save" stores
// the rows left), Rule 14b and A22: does "Save" pressed while a just-removed row is still fading out save
// that row? The listbuilder's "×" (lib/pkp `ListbuilderHandler.deleteItemHandler_` → `GridHandler.deleteElement`)
// marks the row `gridRowDeleted` and removes it after a jQuery `fadeOut(500)` (jQuery animation: the kit's
// motion stylesheet does not shorten it), while `ListbuilderHandler.save` collects every
// `.gridRow input.isModified[value="1"]`, the fading row included.
//
// OJS and OMP `main`, the slot's campaign fleet. OPS has no review forms (U29 {OJS OMP} for the tab): the
// script returns at once there. Each run seeds its own scratch context through the test API: mg (manager)
// and the inactive form "I1221 Fade <tag>" of radio items, each with the rows "Yes" and "No":
//   n0 n250 ngone   a NEW row "Maybe" added in the window (Add Item, Enter), then its "×"
//   e0 e250 egone   the SAVED row "No", its "×"
//   x0 x250 xgone   the SAVED row "No" retyped "Nope" in the window (click, type, Enter), then its "×"
//   …0     "Save" pressed right after the "×" press returns (no wait of the script's own)
//   …250   "Save" pressed 250 ms after the "×" press returns (mid-fade)
//   …gone  "Save" pressed once the row has left the DOM
//   cancel the SAVED row "No", its "×", the row gone, then the window's "Cancel" (the way out unsaved)
//   close  the same, then the window's own "Close" (top right); a browser question is accepted and recorded
// Each case's timing is measured in the page (capture-phase click listener, MutationObserver): the "×"
// click, the "Save" click, whether the removed row was still in the DOM and its opacity at the "Save"
// click, and when the row left the DOM. Read after each save: the POST's `possibleResponses`, the answer,
// the item reopened on the same page; after all cases: a reload and every item reopened again; the
// database's `possibleResponses` before and after.
//
// Run from the repo root, per app, twice (each run seeds afresh), under the slot's lock, in the background:
//   PROBE_RUN=r1 PROBE_FEATURE=U29 PROBE_AGENT=ccI1221 PROBE_NOTES_FEATURE=U29 bin/app-lock.sh shared ojs -- \
//     node bin/probe.js ojs shared/playwright/checks/U29/I1221/i1221.js
//   … the same with omp, and again with PROBE_RUN=r2. No PART, no other script or file is read.
// Outputs: .reports/U29/ccI1221/u29i1221-<nnn>-<label>-<run>-<app>.json/.png, facts-<run>-<app>.json and the
// kit's run record. No assertions: the script records, the reader judges.
const {forEachApp, launch, signIn, signOut, screen, shot, record, loc, note, idle, tag, sql, serverLog} = require('../../../probe');

const RUN = process.env.PROBE_RUN || 'r0';
const T = 30000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 1500) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const CASES = [
    {id: 'n0', kind: 'new', wait: 0}, {id: 'n250', kind: 'new', wait: 250}, {id: 'ngone', kind: 'new', wait: 'gone'},
    {id: 'e0', kind: 'saved', wait: 0}, {id: 'e250', kind: 'saved', wait: 250}, {id: 'egone', kind: 'saved', wait: 'gone'},
    {id: 'x0', kind: 'edited', wait: 0}, {id: 'x250', kind: 'edited', wait: 250}, {id: 'xgone', kind: 'edited', wait: 'gone'},
];
const question = (id) => `I1221 item ${id} radio`;
const ITEMS = [...CASES.map((c) => c.id), 'cancel', 'close'];

forEachApp(async (app) => {
    const N = app.name;
    if (N === 'ops') { console.log('[ops] no review forms: nothing to drive'); return; }
    const ojs = N === 'ojs';
    const log = (...a) => console.log(`[${RUN} ${N}]`, new Date().toISOString().slice(11, 19), ...a);
    const facts = {run: RUN, app: N, failed: {}};
    const fact = (k, v) => { facts[k] = v; record('facts', {[k]: v}, {merge: true}); log(`[${k}]`, JSON.stringify(v).slice(0, 2500)); };
    const sect = async (name, fn) => {
        try { await fn(); } catch (e) { facts.failed[name] = flat(e.message, 600); record('facts', {failed: facts.failed}, {merge: true}); log(`[${name} FAILED]`, String(e.stack || e).split('\n').slice(0, 6).join(' | ')); }
    };

    // ------------------------------------------------------------ seed
    const t = tag('u29i1221');
    const mg = `${t}mg`;
    const formTitle = `I1221 Fade ${t}`;
    const C = await app.api.createContext({
        tag: t, context: {name: `I1221 ${t}`, contactName: 'I1221 Contact', contactEmail: `${t}contact@mail.test`},
        users: [{username: mg, roles: ['manager'], givenName: 'Fay', familyName: 'Manager'}],
        reviewForms: [{title: {en: formTitle}, active: false,
            elements: ITEMS.map((id) => ({question: {en: question(id)}, type: 'radiobuttons', options: ['Yes', 'No']}))}],
    });
    const cp = C.path || t;
    const ctxTable = ojs ? 'journal_id from journals' : 'press_id from presses';
    const stored = () => sql(app, `select coalesce((select setting_value from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='question' limit 1),'')||'|'||coalesce((select string_agg(locale||'='||setting_value, ';') from review_form_element_settings x where x.review_form_element_id=e.review_form_element_id and x.setting_name='possibleResponses'),'(none)') from review_forms f join review_form_elements e on e.review_form_id=f.review_form_id where f.assoc_id=(select ${ctxTable} where path='${cp}') order by e.seq`).split('\n');
    fact('seed', {context: cp, manager: mg, form: formTitle, stored: stored()});

    const {page} = await launch(app);
    const dialogs = [];
    page.on('dialog', async (d) => {
        dialogs.push({type: d.type(), message: flat(d.message(), 300)});
        await d.accept().catch(() => {});
    });
    const net = [];
    page.on('response', async (r) => {
        const u = r.url();
        if (r.request().method() === 'GET' || !/update-review-form-element/.test(u)) return;
        let resp = null;
        try { resp = flat(await r.text(), 600); } catch (e) { resp = '(unread)'; }
        let pr = null;
        try { pr = new URLSearchParams(r.request().postData() || '').get('possibleResponses'); } catch (e) { pr = '(unparsed)'; }
        net.push({at: new Date().toISOString(), s: r.status(), possibleResponses: pr, resp});
    });

    let n = 0;
    const snap = async (name) => {
        const label = `u29i1221-${String(++n).padStart(3, '0')}-${name}`;
        let s;
        try { s = await screen(page); } catch (e) { s = {url: page.url(), error: flat(e.message, 200)}; }
        record(label, s); await shot(page, label).catch(() => {});
        return {label: `${label}-${RUN}-${N}`, notices: s.notices};
    };
    const srv = serverLog(app);

    const {ReviewSettingsPage} = require('../../../pages/ReviewSettingsPages.js');
    const {pastLegacyModalCleanup} = require('../../../support/legacy.js');
    const {expect} = require('@playwright/test');
    const settings = new ReviewSettingsPage(page, cp);
    const forms = settings.forms;
    const LB = '#elementOptionsListbuilderContainer';

    const optionRows = () => forms.itemForm.locator(`${LB} tbody tr.gridRow`).evaluateAll((trs) => trs.map((tr) => ({
        text: [...tr.querySelectorAll('input[type="text"]')].map((i) => i.value).filter(Boolean).join(' | ') || tr.innerText.trim().replace(/\s+/g, ' '),
        deleted: tr.classList.contains('gridRowDeleted'),
        modified: (tr.querySelector('input.isModified') || {}).value || null,
        rowId: (tr.querySelector('input[name="rowId"]') || {}).value ?? null,
        opacity: getComputedStyle(tr).opacity,
    })));
    const gotoForm = async () => {
        await settings.goto('Review Forms'); await idle(page);
        await forms.grid.waitFor({timeout: T}); await idle(page);
        await pastLegacyModalCleanup(page).catch(() => {});
        const controls = await forms.rowControls(forms.row(formTitle).first());
        await forms.control(controls, 'Edit').click();
        await forms.windowHeading().waitFor({timeout: T});
        await idle(page);
        await forms.openWindowTab('Form Items');
        await forms.itemRow(question('n0')).first().waitFor({timeout: T});
        await idle(page);
    };
    const openItemEdit = async (id) => {
        await pastLegacyModalCleanup(page).catch(() => {});
        const ctrls = await forms.rowControls(forms.itemRow(question(id)).first());
        await forms.control(ctrls, 'Edit').click();
        await forms.itemForm.waitFor({timeout: T});
        await forms.awaitItemWindowReady();
        await forms.itemForm.locator(`${LB} tbody tr.gridRow`).first().waitFor({timeout: T});
        await idle(page); await sleep(400);
    };
    const cancelItem = async () => {
        await forms.itemForm.getByRole('link', {name: 'Cancel', exact: true}).click().catch(() => {});
        await forms.itemForm.waitFor({state: 'hidden', timeout: 15000}).catch(() => {});
        await idle(page); await sleep(500);
    };
    // the in-page clock: capture-phase clicks on a row's "×" and on "Save", and the removal of a deleted row
    const instrument = () => page.evaluate((lb) => {
        window.__i1221 = [];
        if (!window.__i1221Listener) {
            window.__i1221Listener = true;
            document.addEventListener('click', (e) => {
                const x = e.target.closest && e.target.closest(`${lb} .pkp_linkaction_delete`);
                const s = e.target.closest && e.target.closest('form#reviewFormElementForm button');
                if (!x && !(s && s.textContent.trim() === 'Save')) return;
                const del = document.querySelector(`${lb} tr.gridRowDeleted`);
                (window.__i1221 || []).push({kind: x ? 'x' : 'save', t: Math.round(performance.now()), removedRowInDom: !!del,
                    opacity: del ? getComputedStyle(del).opacity : null, display: del ? getComputedStyle(del).display : null,
                    text: del ? [...del.querySelectorAll('input[type="text"]')].map((i) => i.value).join('|') : null});
            }, true);
            new MutationObserver((muts) => {
                for (const m of muts) for (const nd of m.removedNodes) {
                    if (nd.nodeName === 'TR' && nd.classList.contains('gridRowDeleted')) {
                        (window.__i1221 || []).push({kind: 'removed', t: Math.round(performance.now()),
                            text: [...nd.querySelectorAll('input[type="text"]')].map((i) => i.value).join('|')});
                    }
                }
            }).observe(document.body, {childList: true, subtree: true});
        }
    }, LB);
    const clock = async () => {
        const ev = await page.evaluate(() => window.__i1221 || []).catch(() => []);
        const x = ev.find((e) => e.kind === 'x'), s = ev.find((e) => e.kind === 'save'), r = ev.find((e) => e.kind === 'removed');
        return {events: ev, saveAfterXms: x && s ? s.t - x.t : null, removedAfterXms: x && r ? r.t - x.t : null,
            rowInDomAtSave: s ? s.removedRowInDom : null, opacityAtSave: s ? s.opacity : null};
    };
    const pressSave = async (o) => {
        const from = srv.mark();
        net.splice(0); dialogs.splice(0);
        const saved = page.waitForResponse((r) => r.url().includes('/update-review-form-element') && r.request().method() === 'POST', {timeout: 15000}).catch(() => null);
        await forms.itemSaveButton.click();
        const resp = await saved;
        const body = resp ? await resp.json().catch(() => null) : null;
        await forms.itemForm.waitFor({state: 'hidden', timeout: T}).catch(() => {});
        await idle(page); await sleep(300);
        o.save = {status: resp && resp.status(), jsonStatus: body ? body.status : null, windowOpen: await forms.itemForm.isVisible().catch(() => false),
            post: net.map((x) => x.possibleResponses), dialogs: dialogs.splice(0), serverLog: srv.since(from, {only: `/${cp}/`}).slice(0, 10)};
    };

    // ------------------------------------------------------------ the cases
    await signIn(page, mg, {contextPath: cp}); await idle(page);
    await sect('open', async () => {
        await gotoForm();
        fact('formItems', {snap: (await snap('form-items')).label});
        await loc(page, 'Item window: a "Response Options" row\'s red "×"', page.locator(`${LB} .pkp_linkaction_delete`));
    });
    for (const c of CASES) {
        await sect(c.id, async () => {
            const o = {case: c};
            await openItemEdit(c.id);
            o.opened = {rows: await optionRows(), snap: (await snap(`${c.id}-opened`)).label};
            let target = 'No';
            if (c.kind === 'new') {
                await forms.addResponseOption('Maybe');
                target = 'Maybe';
            } else if (c.kind === 'edited') {
                const row = forms.responseOptionRow('No').first();
                await row.locator('.gridCellDisplay').first().click();
                const box = row.locator('input[name^="newRowId[possibleResponse]"][name$="[en]"]').first();
                await box.waitFor({state: 'visible', timeout: T});
                await box.fill('Nope'); await box.press('Enter'); await idle(page);
                await forms.responseOptionRow('Nope').first().waitFor({timeout: T});
                target = 'Nope';
            }
            o.beforeX = await optionRows();
            await instrument();
            const x = forms.responseOptionRemove(target);
            await x.click();
            if (c.wait === 'gone') {
                await expect.poll(() => forms.itemForm.locator(`${LB} tr.gridRowDeleted`).count(), {timeout: 10000}).toBe(0);
                await sleep(200);
            } else if (c.wait) {
                await sleep(c.wait);
            }
            await pressSave(o);
            o.clock = await clock();
            if (o.save.windowOpen) { o.leftOpen = {rows: await optionRows(), snap: (await snap(`${c.id}-left-open`)).label}; await cancelItem(); }
            await openItemEdit(c.id);
            o.reopened = {rows: (await optionRows()).map((r) => r.text), snap: (await snap(`${c.id}-reopened`)).label};
            await cancelItem();
            fact(`case ${c.id}`, o);
        });
    }
    // the way out unsaved: the "×" and the window's "Cancel"
    await sect('cancel', async () => {
        const o = {};
        await openItemEdit('cancel');
        o.opened = {rows: await optionRows(), snap: (await snap('cancel-opened')).label};
        dialogs.splice(0);
        await forms.responseOptionRemove('No').click();
        await expect.poll(() => forms.itemForm.locator(`${LB} tr.gridRowDeleted`).count(), {timeout: 10000}).toBe(0);
        o.afterX = {rows: await optionRows(), dialogs: dialogs.splice(0), snap: (await snap('cancel-after-x')).label};
        await forms.itemForm.getByRole('link', {name: 'Cancel', exact: true}).click();
        await sleep(2000);
        o.afterCancel = {dialogs: dialogs.splice(0), windowOpen: await forms.itemForm.isVisible().catch(() => false)};
        if (o.afterCancel.windowOpen) await cancelItem();
        await idle(page);
        o.afterCancel.snap = (await snap('cancel-after-cancel')).label;
        await openItemEdit('cancel');
        o.reopened = (await optionRows()).map((r) => r.text);
        await cancelItem();
        fact('case cancel', o);
    });
    await sect('close', async () => {
        const o = {};
        await openItemEdit('close');
        o.opened = {rows: await optionRows(), snap: (await snap('close-opened')).label};
        dialogs.splice(0);
        await forms.responseOptionRemove('No').click();
        await expect.poll(() => forms.itemForm.locator(`${LB} tr.gridRowDeleted`).count(), {timeout: 10000}).toBe(0);
        o.afterX = {rows: await optionRows(), dialogs: dialogs.splice(0)};
        await forms.itemWindow().getByRole('button', {name: /^Close/}).first().click();
        await sleep(2000);
        o.afterClose = {dialogs: dialogs.splice(0), windowOpen: await forms.itemForm.isVisible().catch(() => false)};
        if (o.afterClose.windowOpen) await cancelItem();
        await idle(page);
        o.afterClose.snap = (await snap('close-after-close')).label;
        await openItemEdit('close');
        o.reopened = (await optionRows()).map((r) => r.text);
        await cancelItem();
        fact('case close', o);
    });
    // ------------------------------------------------------------ after a reload, and the database
    await sect('reload', async () => {
        await page.reload(); await idle(page);
        await gotoForm();
        const o = {};
        for (const id of ITEMS) {
            await openItemEdit(id);
            o[id] = (await optionRows()).map((r) => r.text);
            if (id === 'n0' || id === 'x0') await snap(`reload-${id}`);
            await cancelItem();
        }
        fact('after reload', o);
    });
    fact('stored after', stored());
    await signOut(page).catch(() => {});
    if (RUN === "r1") note(`ccI1221 [${N}]: item window "Response Options": a row's "×" (\`.pkp_linkaction_delete\` in \`#elementOptionsListbuilderContainer\`) marks the row \`tr.gridRowDeleted\` and a jQuery fadeOut(500) removes it (not shortened by the kit's motion CSS); wait for \`tr.gridRowDeleted\` count 0 before "Save" when a test means the settled row. Editing a saved row: click its \`.gridCellDisplay\`, fill the row's \`input[name^="newRowId[possibleResponse]"]\`, Enter. Kept script shared/playwright/checks/U29/I1221/i1221.js.`);
});
