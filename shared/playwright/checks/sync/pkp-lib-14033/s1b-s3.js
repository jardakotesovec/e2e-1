// PR review check — pkp/pkp-lib#14033 (pkp/pkp-lib#12711, main): S1 continued (the label after a valid value and Tab,
// item 1) on OJS, and S3 (OPS Create Section: the hint shown as the field's name, item 3) on OPS:
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js ojs|ops shared/playwright/checks/sync/pkp-lib-14033/s1b-s3.js
// rr12711a S1 follow-up (OJS: after a server error, type a valid value and leave the box) and S3 (OPS: Create Section, Word Count).
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

async function ax(page, selector) {
    const cdp = await page.context().newCDPSession(page);
    try {
        const {root} = await cdp.send('DOM.getDocument', {depth: 0});
        const {nodeId} = await cdp.send('DOM.querySelector', {nodeId: root.nodeId, selector});
        if (!nodeId) return {found: false};
        const {node} = await cdp.send('DOM.describeNode', {nodeId});
        const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {backendNodeId: node.backendNodeId, fetchRelatives: false});
        const n = nodes[0] || {};
        return {role: n.role && n.role.value, name: n.name && n.name.value, description: n.description && n.description.value};
    } finally { await cdp.detach().catch(() => {}); }
}

forEachApp(async (app) => {
    const s = tag('rr7b');
    const ctx = await app.api.createContext({tag: s, users: [{username: `${s}mgr`, roles: ['manager']}]});
    const out = {ctx: ctx.path};
    const {page, close} = await launch(app);
    try {
        await signIn(page, `${s}mgr`);
        if (app.name === 'ojs') {
            const form = '#changePasswordForm';
            await page.goto(app.url(`/index.php/${ctx.path}/user/profile/changePassword`));
            await idle(page);
            await page.locator(form).waitFor({timeout: 30000});
            await page.locator(`${form} input[name="oldPassword"]`).evaluate((e) => e.removeAttribute('maxlength'));
            await page.locator(`${form} input[name="oldPassword"]`).fill(`${s}mgr${s}mgr`);
            await page.locator(`${form} input[name="password"]`).fill('abc');
            await page.locator(`${form} input[name="password2"]`).fill('abc');
            await page.locator(form).getByRole('button', {name: 'Save', exact: true}).click();
            await idle(page);
            await page.waitForTimeout(800);
            const st = () => page.evaluate((form) => {
                const f = document.querySelector(form);
                const out = {};
                for (const n of ['oldPassword', 'password']) {
                    const i = f.querySelector(`input[name="${n}"]`);
                    out[n] = [...f.querySelectorAll(`label[for="${i.id}"]`)].map((l) => ({cls: l.className, text: l.innerText.trim(), shown: !!(l.offsetWidth || l.offsetHeight)}));
                }
                out.formText = f.innerText.replace(/\s+/g, ' ').trim();
                return out;
            }, form);
            out.afterSave = {labels: await st(), ax: await ax(page, `${form} input[name="password"]`)};
            await page.locator(`${form} input[name="password"]`).fill('abcdefgh123');
            await page.keyboard.press('Tab');
            await page.waitForTimeout(800);
            out.afterValidBlur = {labels: await st(), ax: await ax(page, `${form} input[name="password"]`)};
            await shot(page, 's1b-after-valid-blur', {viewport: true});
        } else {
            await page.goto(app.url(`/index.php/${ctx.path}/management/settings/context`));
            await idle(page);
            const sectionsTab = page.getByRole('tab', {name: /^Sections$/}).first();
            await sectionsTab.click();
            await idle(page);
            const add = page.locator('a').filter({hasText: /^\s*Create Section\s*$/}).first();
            await add.click();
            const f = page.locator('form#sectionForm').last();
            await f.locator('input[name="wordCount"]').waitFor({timeout: 30000});
            await idle(page);
            out.s3 = await page.evaluate(() => {
                const f = [...document.querySelectorAll('form#sectionForm')].pop();
                const i = f.querySelector('input[name="wordCount"]');
                const sec = i.closest('.section');
                const kids = [...sec.querySelectorAll('label, input[name="wordCount"]')].map((e) => {
                    const cs = getComputedStyle(e);
                    return {tag: e.tagName, cls: e.className, text: (e.innerText || '').trim(), fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, color: cs.color, top: Math.round(e.getBoundingClientRect().top)};
                });
                return {kids};
            });
            out.s3ax = await ax(page, 'form#sectionForm input[name="wordCount"]');
            await f.locator('input[name="wordCount"]').scrollIntoViewIfNeeded();
            await shot(page, 's3-section-form', {viewport: true});
        }
    } catch (e) { out.error = String(e).slice(0, 600); } finally { await close(); }
    record('s1b-s3', out);
});
