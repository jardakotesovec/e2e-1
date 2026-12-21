// Helpers of walk.js (issue report docs/issues/pkp-lib-14074-create-journal-script-locale-primary-refused.md).
// Requiring this file runs nothing. Each helper presses what a person presses. installLocale is
// copied from ../french-version-name-raw-key/lib.js and setEnabled from
// ../create-journal-one-language-script-error/lib.js, so this folder stands alone.
const {expect} = require('@playwright/test');
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/[\s\u00a0]+/g, ' ').trim().slice(0, n));

/** Per-app screen words. */
const WORDS = {
    ojs: {noun: 'Journal', hosted: 'Hosted Journals', table: 'Journals', create: 'Create Journal'},
    omp: {noun: 'Press', hosted: 'Hosted Presses', table: 'Presses', create: 'Create Press'},
    ops: {noun: 'Server', hosted: 'Hosted Servers', table: 'Servers', create: 'Create Server'},
};

/** Administration › Site Settings › Languages › "Install Locale": the boxes, "Save"; the list's rows after. */
async function installLocale(page, codes) {
    const {SiteLanguagesList} = require('../../../pages/LanguagesPages.js');
    const list = new SiteLanguagesList(page);
    await list.goto();
    const win = await list.openInstall();
    const labels = {};
    for (const c of codes) {
        labels[c] = flat(await win.box(c).evaluate((b) => (b.closest('label') || b.parentElement).innerText));
        await win.box(c).check();
    }
    const answer = await win.save();
    await list.reload();
    const rows = {};
    for (const c of codes) {
        rows[c] = await list.cellTexts(c).catch((e) => String(e.message));
        rows[c + ':enabled'] = await list.enableBox(c).isChecked().catch(() => null);
    }
    return {labels, status: answer.status(), rows};
}

/**
 * Site Settings › "Site Setup" › "Languages" (open): set a row's "Enable" box,
 * answering "OK" when the site asks; returns what the list then shows.
 */
async function setEnabled(site, code, on, {reload = true} = {}) {
    const box = site.enableBox(code);
    let asked = null;
    let status = null;
    if ((await box.isChecked()) !== on) {
        const answered = site.page.waitForResponse((r) => r.request().method() === 'POST' && /admin-language-grid\//.test(r.url()), {timeout: 120_000}).catch(() => null);
        await box.click();
        const q = site.page.getByRole('dialog').last();
        await sleep(500);
        if (await q.isVisible().catch(() => false)) {
            asked = flat(await q.innerText());
            const r = await site.answer((await q.getByRole('heading').first().innerText().catch(() => 'Disable')).trim(), 'OK');
            status = r && r.status();
        } else {
            const r = await answered;
            status = r && r.status();
        }
        await idle(site.page).catch(() => {});
    }
    if (!reload) return {asked, status};
    await site.reload();
    return {asked, status, enabled: await site.enableBox(code).isChecked()};
}

/** Site Settings › "Site Setup" › "Languages" (open): the "Primary locale" radio on a row, "OK". */
async function makeSitePrimary(site, code) {
    const before = await site.primaryRadio(code).isChecked();
    let status = null;
    if (!before) {
        await site.primaryRadio(code).click();
        await expect(site.question('Primary locale')).toBeVisible({timeout: T});
        const r = await site.answer('Primary locale', 'OK');
        status = r && r.status();
    }
    await site.reload();
    return {status, primary: await site.primaryRadio(code).isChecked()};
}

/**
 * The "Create Journal" window, found whatever the interface language: the
 * header link "Create Journal" of Hosted Journals (by its id), then the
 * window holding the journal form. The save button is the form footer's
 * last button ("Save", "Sačuvaj").
 */
async function openCreate(page) {
    await page.locator('#contextGridContainer .header a[id*="createContext"]').click();
    const root = page.getByRole('dialog').filter({has: page.locator('form [id^="context-name-control"]')}).last();
    const form = root.locator('form').filter({has: page.locator('[id^="context-name-control"]')}).first();
    await expect(form.locator('[id^="context-name-control"]').first()).toBeVisible({timeout: T});
    await idle(page).catch(() => {});
    const win = {
        root,
        form,
        heading: async () => flat(await root.getByRole('heading').first().innerText().catch(() => null)),
        title: (l) => form.locator(`[id="context-name-control-${l}"]`),
        initials: (l) => form.locator(`[id="context-acronym-control-${l}"]`),
        contactName: form.locator('#context-contactName-control'),
        contactEmail: form.locator('#context-contactEmail-control'),
        country: form.locator('#context-country-control'),
        path: form.locator('#context-urlPath-control'),
        languageBox: (c) => form.locator(`input[name="supportedLocales"][value="${c}"]`),
        primaryChoice: (c) => form.locator(`input[name="primaryLocale"][value="${c}"]`),
        languageBoxes: form.locator('input[name="supportedLocales"]'),
        primaryChoices: form.locator('input[name="primaryLocale"]'),
        saveButton: form.locator('.pkpFormPage__footer button').last(),
        errorLine: form.locator('.pkpFormErrors'),
    };
    win.optionLabels = async (loc) =>
        loc.evaluateAll((els) => els.map((e) => ({value: e.value, label: ((e.closest('label') || e.parentElement).innerText || '').replace(/\s+/g, ' ').trim()})));
    win.errorMap = async () =>
        form.locator('.pkpFieldError').evaluateAll((els) =>
            Object.fromEntries(els.map((e) => [e.id.replace(/^context-/, '').replace('-error', ''), (e.textContent || '').replace(/\s+/g, ' ').trim()]))
        );
    win.setBox = async (box, on) => {
        if ((await box.isChecked()) !== on) await box.click();
        await expect(box).toBeChecked({checked: on});
    };
    /** "Save": the contexts request's answer (status and body), what the window shows after. */
    win.save = async () => {
        const answered = page.waitForResponse((r) => r.request().method() === 'POST' && /\/api\/v1\/contexts(\?|$)/.test(r.url()), {timeout: 90_000});
        await win.saveButton.click();
        const r = await answered;
        let body = null;
        try {
            body = await r.json();
        } catch (e) {
            body = flat(await r.text().catch(() => ''), 300);
        }
        await sleep(1500);
        await idle(page).catch(() => {});
        const stillOpen = await root.isVisible().catch(() => false);
        return {
            status: r.status(),
            body: r.status() >= 400 ? body : {id: body && body.id, urlPath: body && body.urlPath, primaryLocale: body && body.primaryLocale, supportedLocales: body && body.supportedLocales},
            saveLabel: flat(await win.saveButton.innerText().catch(() => null)),
            windowOpen: stillOpen,
            fieldReasons: stillOpen ? await win.errorMap() : null,
            errorLine: stillOpen && (await win.errorLine.count()) ? flat(await win.errorLine.first().innerText()) : null,
            landed: page.url().replace(/^https?:\/\/[^/]+/, ''),
        };
    };
    return win;
}

/** Fill the window's boxes: title and initials in `locale`, contact, country (by code), path. */
async function fillBasics(win, locale, {name, initials, path}) {
    await win.title(locale).fill(name);
    await win.initials(locale).fill(initials);
    await win.contactName.fill('lt1221c Contact');
    await win.contactEmail.fill('lt1221c@mailinator.com');
    await win.country.selectOption('CA');
    await win.path.fill(path);
    await win.path.blur();
}

module.exports = {T, sleep, flat, WORDS, installLocale, setEnabled, makeSitePrimary, openCreate, fillBasics};
