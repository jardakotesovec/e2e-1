// Helpers of walk.js here (U41 A34). Requiring this file runs nothing.
const {idle} = require('../../../probe');

const T = 30_000;
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TAG = 'u41h';
/** The dataset submission the steps open, per app. */
const SUBMISSION = {ojs: 7, omp: 1, ops: 1};

/** The workflow of `sub` on its latest version's "Contributors" page. */
async function openContributors(wf, page, sub) {
    await wf.gotoEditorial(sub);
    await idle(page);
    await wf.expandLatestVersionNode().catch(() => {}); // 3.5 has no version nodes
    const links = wf.menuLink('Contributors');
    for (let i = (await links.count()) - 1; i >= 0; i--) {
        if (!(await links.nth(i).isVisible().catch(() => false))) continue;
        await links.nth(i).click();
        await idle(page);
        await sleep(500);
        return true;
    }
    return false;
}

async function listRows(wf) {
    return (await wf.dialog().locator('li.listPanel__item').allInnerTexts().catch(() => [])).map((t) => flat(t, 160));
}

async function openAdd(page, wf) {
    await wf.dialog().getByRole('button', {name: 'Add Contributor', exact: true}).click();
    const dlg = page.getByRole('dialog', {name: 'Add Contributor'});
    await dlg.locator('input[name="email"]').waitFor({timeout: T});
    await idle(page);
    await sleep(400);
    return dlg;
}

async function chooseType(dlg, label) {
    await dlg.getByRole('radio', {name: label, exact: true}).check();
    await sleep(500);
}

/** The visible fields that show a message or "* Required", the foot, its screen-reader list and "Save". */
async function readForm(dlg) {
    return dlg.evaluate((d) => {
        const vis = (n) => !!(n.offsetWidth || n.offsetHeight || n.getClientRects().length);
        const t = (n) => n.innerText.replace(/\s+/g, ' ').trim();
        const fields = {};
        for (const f of d.querySelectorAll('.pkpFormField')) {
            if (!vis(f) || f.parentElement.closest('.pkpFormField')) continue;
            const label = f.querySelector('legend, label, .pkpFormFieldLabel');
            const errors = [...f.querySelectorAll('.pkpFieldError')].filter(vis).map(t);
            const starred = f.querySelectorAll('.pkpFormFieldLabel__required').length > 0;
            if (errors.length || starred) fields[label ? t(label) : '?'] = {starred, errors};
        }
        const save = [...d.querySelectorAll('button')].filter(vis).find((b) => t(b) === 'Save');
        return {
            type: d.querySelector('input[name="contributorType"]:checked')?.value ?? null,
            fields,
            foot: [...d.querySelectorAll('.pkpFormErrors')].filter(vis).map((x) => x.childNodes[1]?.textContent?.trim() || t(x)),
            list: [...d.querySelectorAll('.pkpFormErrors li')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
            saveDisabled: save ? save.disabled : null,
        };
    });
}

/** "Save" as a person meets it: not pressed when greyed out. The contributor request's answer, and whether the window stays. */
async function save(page, dlg, url = /\/contributors(\/\d+)?(\?|$)/) {
    const button = dlg.getByRole('button', {name: 'Save', exact: true});
    if (await button.isDisabled()) return {pressed: false, disabled: true};
    const answer = page
        .waitForResponse((r) => url.test(r.url()) && ['POST', 'PUT'].includes(r.request().method()), {timeout: 6000})
        .catch(() => null);
    await button.click();
    const r = await answer;
    await idle(page);
    await sleep(700);
    return {
        pressed: true,
        request: r ? {status: r.status(), body: r.status() >= 400 ? flat(await r.text().catch(() => ''), 300) : undefined} : null,
        windowOpen: await dlg.isVisible().catch(() => false),
    };
}

/** Type a letter into Email and delete it. */
async function touchEmail(dlg) {
    const box = dlg.locator('input[name="email"]');
    await box.click();
    await box.pressSequentially('x');
    await box.press('Backspace');
    await sleep(300);
}

/** Pick "Canada" and then the empty entry again. */
async function touchCountry(dlg) {
    const box = dlg.locator('select[name="country"]');
    await box.selectOption({label: 'Canada'});
    await box.selectOption({index: 0});
    await sleep(300);
}

async function closeForm(page, dlg) {
    if (!(await dlg.isVisible().catch(() => false))) return;
    await dlg.getByRole('button', {name: 'Close', exact: true}).first().click();
    await dlg.waitFor({state: 'hidden', timeout: 8000}).catch(() => {});
    await sleep(700);
}

module.exports = {T, TAG, SUBMISSION, flat, sleep, openContributors, listRows, openAdd, chooseType, readForm, save, touchEmail, touchCountry, closeForm};
