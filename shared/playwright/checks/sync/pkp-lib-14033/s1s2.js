// PR review check — pkp/pkp-lib#14033 + ojs#6257 (pkp/pkp-lib#12711, main), the regression read's S1 and S2: Profile › Password
// after a refused save (the label replaced by the error; item 1) and Add User's Username + Suggest row after a
// client-side error (item 4). Run at the head, at the base and with fix-error-label.diff applied (bin/try-fix.js):
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-14033/s1s2.js
// rr12711a S1 (Profile › Password after a server error) and S2 (Add User: Username + Suggest row with a client error).
const {forEachApp, launch, signIn, record, shot, idle, tag, note} = require('../../../probe');

async function ax(page, selector) {
    const cdp = await page.context().newCDPSession(page);
    try {
        const {root} = await cdp.send('DOM.getDocument', {depth: 0});
        const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector});
        if (!nodeId) return {found: false};
        const {node} = await cdp.send('DOM.describeNode', {nodeId});
        const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {backendNodeId: node.backendNodeId, fetchRelatives: false});
        const n = nodes[0] || {};
        return {found: true, role: n.role && n.role.value, name: n.name && n.name.value, description: n.description && n.description.value, ignored: n.ignored};
    } finally { await cdp.detach().catch(() => {}); }
}

async function fieldState(page, form, inputSel) {
    return page.evaluate(({form, inputSel}) => {
        const f = document.querySelector(form);
        const input = f.querySelector(inputSel);
        const labels = [...f.querySelectorAll(`label[for="${input.id}"]`)].map((l) => ({
            cls: l.className, text: l.innerText.trim(), visible: !!(l.offsetWidth || l.offsetHeight), display: getComputedStyle(l).display}));
        const sec = input.closest('.section');
        return {id: input.id, describedby: input.getAttribute('aria-describedby'), labels, sectionText: sec ? sec.innerText.trim() : null};
    }, {form, inputSel});
}

forEachApp(async (app) => {
    const s = tag('rr7a');
    const ctx = await app.api.createContext({tag: s, users: [{username: `${s}mgr`, roles: ['manager']}]});
    const out = {ctx: ctx.path};
    // ---- S1
    {
        const {page, close} = await launch(app);
        try {
            await signIn(page, `${s}mgr`);
            await page.goto(app.url(`/index.php/${ctx.path}/user/profile/changePassword`));
            await idle(page);
            const form = '#changePasswordForm';
            await page.locator(form).waitFor({timeout: 30000});
            out.s1_initial = {state: await fieldState(page, form, 'input[name="password"]'), ax: await ax(page, `${form} input[name="password"]`)};
            await page.locator(`${form} input[name="oldPassword"]`).fill(`${s}mgr${s}mgr`);
            await page.locator(`${form} input[name="password"]`).fill('abc');
            await page.locator(`${form} input[name="password2"]`).fill('abc');
            await page.locator(form).getByRole('button', {name: 'Save', exact: true}).click();
            await idle(page);
            await page.waitForTimeout(800);
            out.s1_afterSave = {state: await fieldState(page, form, 'input[name="password"]'), ax: await ax(page, `${form} input[name="password"]`)};
            await shot(page, 's1-after-save', {viewport: true});
            await page.locator(`${form} input[name="password"]`).click();
            await page.keyboard.press('Tab');
            await page.waitForTimeout(800);
            out.s1_afterBlur = {state: await fieldState(page, form, 'input[name="password"]'), ax: await ax(page, `${form} input[name="password"]`)};
            await shot(page, 's1-after-blur', {viewport: true});
        } catch (e) { out.s1_error = String(e); } finally { await close(); }
    }
    // ---- S2 (admin, scratch context's settings wizard › Users › Add User)
    {
        const {page, close} = await launch(app);
        try {
            await signIn(page, 'admin');
            await page.goto(app.url(`/index.php/index/admin/wizard/${ctx.contextId}`));
            await idle(page);
            out.s2_url = page.url();
            await page.getByRole('tab', {name: 'Users', exact: true}).first().click();
            const panel = page.locator('[role="tabpanel"]:visible').filter({has: page.locator('.pkp_controllers_grid')}).first();
            await panel.locator('tr.gridRow').first().waitFor({timeout: 30000});
            await idle(page);
            await panel.locator('a').filter({hasText: /^\s*Add User\s*$/}).first().click();
            const uform = page.locator('form#userDetailsForm').last();
            await uform.locator('input[name="username"]').waitFor({timeout: 30000});
            await idle(page);
            const geo = () => page.evaluate(() => {
                const f = [...document.querySelectorAll('form#userDetailsForm')].pop();
                const u = f.querySelector('input[name="username"]');
                const b = f.querySelector('#suggestUsernameButton, [id^="suggestUsernameButton"]');
                const r = (e) => { const x = e.getBoundingClientRect(); return {top: Math.round(x.top), bottom: Math.round(x.bottom), left: Math.round(x.left), h: Math.round(x.height)}; };
                const sec = u.closest('.section');
                const err = u.parentElement.querySelector('label.error');
                return {input: r(u), button: r(b), sectionDisplay: getComputedStyle(sec).display, alignItems: getComputedStyle(sec).alignItems,
                    error: err ? {text: err.innerText.trim(), ...r(err), display: getComputedStyle(err).display} : null};
            });
            out.s2_before = await geo();
            await uform.locator('input[name="username"]').scrollIntoViewIfNeeded();
            await shot(page, 's2-before', {viewport: true});
            await uform.getByRole('button', {name: 'OK', exact: true}).click();
            await page.waitForTimeout(1200);
            await uform.locator('input[name="username"]').scrollIntoViewIfNeeded();
            out.s2_afterOk = await geo();
            await shot(page, 's2-after-ok', {viewport: true});
        } catch (e) { out.s2_error = String(e); } finally { await close(); }
    }
    record('s1s2', out);
});
