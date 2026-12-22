// Helpers of walk.js (issue report docs/issues/U57-A18-translated-texts-print-placeholder-codes.md).
// Requiring this file runs nothing. installLocale and tickUi are copied from the U51 A31 walk's lib
// (uzbek-subscription-texts-placeholders-raw); the reading of the letter from checks/U57/I1222/i1222.js.
const fs = require('fs');
const path = require('path');
const {idle} = require('../../../probe');
const {readPo} = require('./list');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
/** The codes left in a text: "{$ count}", "{$submissionTitle". */
const codesIn = (s) => String(s || '').match(/\{+\s*\$[^\n<}]{0,40}\}*|\$[A-Za-z]+\}/g) || [];
const url = (app, locale, tail = '') => app.url(`/index.php/${app.contextPath}/${locale}${tail ? `/${tail}` : ''}`);
async function go(page, address) {
    const r = await page.goto(address);
    await idle(page);
    return r && r.status();
}

/** The app's own text for a key in a language, for a button's name. */
const po = {};
function label(app, locale, key) {
    if (!po[locale]) {
        po[locale] = {};
        for (const d of [`lib/pkp/locale/${locale}`, `locale/${locale}`]) {
            const dir = path.join(app.root, d);
            for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.po'))) for (const [k, v] of Object.entries(readPo(path.join(dir, f)))) if (v.strs[0]) po[locale][k] = v.strs[0];
        }
    }
    return po[locale][key];
}

/** Administration › Site Settings › Site Setup › Languages › "Install Locale": the box, "Save". */
async function installLocale(page, code) {
    const {SiteLanguagesList} = require('../../../pages/LanguagesPages.js');
    const list = new SiteLanguagesList(page);
    await list.goto();
    if (await list.row(code).count()) return {already: true};
    const win = await list.openInstall();
    await win.box(code).check();
    const answer = await win.save();
    await list.reload();
    return {status: answer.status(), row: await list.cellTexts(code)};
}

/** The same list: the language's "Remove", "OK". */
async function removeLocale(page, code) {
    const {SiteLanguagesList} = require('../../../pages/LanguagesPages.js');
    return new SiteLanguagesList(page).removeIfInstalled(code);
}

/** Settings › Website › Setup › Languages: "UI" ticked in the row. */
async function tickUi(page, app, code) {
    const {JournalLanguagesTab} = require('../../../pages/LanguagesPages.js');
    const tab = new JournalLanguagesTab(page, app.contextPath, {locale: 'en'});
    await tab.goto();
    if (await tab.website.cell(code, 'uiLocale').isChecked()) return {already: true};
    const r = await tab.pressWebsite(code, 'uiLocale');
    return {status: r.response && r.response.status(), alerts: r.alerts};
}

/** Settings › Journal › "Contact" in a language: both email boxes wrong, the form's save button; the notice. */
async function saveWrongContact(page, app, locale) {
    await go(page, url(app, locale, 'management/settings/context'));
    await page.locator('#contact-button').first().click();
    for (const f of ['contactEmail', 'supportEmail']) {
        const box = page.locator(`[id="contact-${f}-control"]`).first();
        await box.waitFor();
        await box.fill('nowhere');
    }
    const answer = page.waitForResponse((r) => /\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: T});
    await page.locator('#contact form').getByRole('button', {name: label(app, locale, 'common.save'), exact: true}).click();
    const status = (await answer).status();
    await idle(page);
    await sleep(600);
    return {status};
}

async function openWorkflow(page, app, locale, id) {
    await go(page, url(app, locale, `dashboard/editorial?workflowSubmissionId=${id}`));
    await page.locator('[role="dialog"]:visible').first().waitFor({timeout: T});
    await idle(page);
    await sleep(500);
}

/** The workflow's "Add Reviewer", a reviewer chosen; the letter as the form shows it. The form stays open. */
async function openReviewerLetter(page, app, locale, id, reviewer) {
    await openWorkflow(page, app, locale, id);
    await page.locator('[data-cy="reviewer-manager"]').getByRole('button', {name: label(app, locale, 'editor.submission.addReviewer'), exact: true}).click();
    const win = page.getByRole('dialog').filter({has: page.locator('.listPanel--selectReviewer')});
    const item = win.locator('.listPanel--selectReviewer .listPanel__item').filter({hasText: reviewer});
    await item.waitFor({timeout: T});
    await page.waitForFunction(() => { const t = document.querySelector('#reviewerFormFooter textarea[name="personalMessage"]'); const e = t && window.tinymce && window.tinymce.get(t.id); return !!(e && e.initialized); }, null, {timeout: T});
    await item.getByRole('button').filter({hasText: reviewer}).first().click();
    const form = page.locator('#regularReviewerForm');
    await form.waitFor({timeout: T});
    const inForm = `(window.tinymce ? window.tinymce.get() || [] : []).filter((e) => e.initialized && document.querySelector('#regularReviewerForm')?.contains(e.getElement())).map((e) => e.getContent({format: 'text'})).join('\\n')`;
    await page.waitForFunction(`${inForm}.trim().length > 40`, null, {timeout: T});
    await idle(page);
    await sleep(600);
    return {form, letter: await page.evaluate(inForm)};
}

/** The reviewer form's own "Add Reviewer"; the email the reviewer gets, as text. */
async function sendLetter(page, app, locale, form, to) {
    const since = new Date();
    await form.getByRole('button', {name: label(app, locale, 'editor.submission.addReviewer'), exact: true}).click();
    await form.waitFor({state: 'hidden', timeout: T});
    await idle(page);
    const found = await app.mail.find({to, since, timeoutMs: T});
    const m = await app.mail.fullMessage(found.ID);
    return {subject: m.Subject, text: String(m.HTML || m.Text || '').replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')};
}

/** The workflow's "Activity Log" in a language: its lines. */
async function readActivityLog(page, app, locale, id) {
    await openWorkflow(page, app, locale, id);
    await page.getByRole('button', {name: label(app, locale, 'editor.activityLog'), exact: true}).click();
    await page.locator('.pkp_controllers_grid tr.gridRow').first().waitFor({timeout: T});
    await idle(page);
    await sleep(500);
    return (await page.locator('tr.gridRow').allInnerTexts()).map((x) => flat(x));
}

module.exports = {T, sleep, flat, codesIn, url, go, label, installLocale, removeLocale, tickUi, saveWrongContact, openReviewerLetter, sendLetter, readActivityLog};
