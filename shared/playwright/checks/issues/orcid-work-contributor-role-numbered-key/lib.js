// Helpers of walk.js (issue report docs/issues/pkp-lib-12152b-orcid-work-contributor-role-numbered-key.md:
// the ORCID work deposit puts each contributor's role under a numbered key). Requiring this file
// runs nothing. Every helper presses what a person presses, or types an address. `setOrcidMember`
// and `seedVerifiedOrcid` are copied from ../publish-without-issue-orcid-contributor-error/lib.js,
// `words`, `openWorkflow`, `openEntryPage` and `publishItem` from
// ../category-order-of-articles-ignored/lib.js and ../author-tags-given-name-alone-other-language/lib.js,
// so this folder stays self-contained.
const fs = require('fs');
const path = require('path');
const {expect} = require('@playwright/test');
const {idle, screen, shot, sql, serverLog} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 400) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const v35 = (app) => (app.line || 'main') === 'stable-3_5_0';

/** Per-app words of the steps: the dataset submission, its contributor and the issue. */
const WORDS = {
    ojs: {id: 5, title: 'Genetic transformation of forest trees', name: 'Diaga Diouf', email: 'ddiouf@mailinator.com', issue: 'Vol. 1 No. 2 (2014)'},
    ops: {id: 1, title: 'The influence of lactation on the quantity and quality of cashmere production', name: 'Carlo Corino', email: 'ccorino@mailinator.com', issue: null},
};

function words(app) {
    const n = app.name;
    const old = v35(app);
    return {
        v35: old,
        entry: n === 'ojs' ? (old ? 'Issue' : 'Publication Settings') : n === 'omp' ? 'Catalog Entry' : 'Preprint entry',
        headingWord: n === 'ops' ? 'Preprint' : 'Publication',
    };
}

/**
 * Settings › Users & Roles › "ORCID": tick "Enable ORCID functionality", "ORCID API" "Member
 * Sandbox", a Client ID and Secret, "ORCID request log" "All", "Save". Returns what the tab
 * showed, the save's answer and the stored settings.
 */
async function setOrcidMember(page, app) {
    await page.goto(app.url(`/index.php/${app.contextPath}/management/settings/access`));
    await idle(page);
    await page.getByRole('tab', {name: 'ORCID', exact: true}).click();
    const box = page.getByRole('checkbox', {name: 'Enable ORCID functionality'});
    await box.waitFor({state: 'visible', timeout: T});
    if (!(await box.isChecked())) await box.check();
    const api = page.locator('select[name="orcidApiType"]');
    await api.waitFor({state: 'visible', timeout: T});
    await api.selectOption('memberSandbox');
    await page.locator('input[name="orcidClientId"]').fill('APP-0000000000000000');
    await page.locator('input[name="orcidClientSecret"]').fill('00000000-0000-0000-0000-000000000000');
    const level = page.locator('select[name="orcidLogLevel"]');
    await level.selectOption({label: 'All'});
    const out = {
        apiChoice: flat(await api.locator('option:checked').innerText().catch(() => null), 60),
        logChoice: flat(await level.locator('option:checked').innerText().catch(() => null), 60),
    };
    const saved = page.waitForResponse((r) => /\/api\/v1\/contexts\/\d+/.test(r.url()) && r.request().method() !== 'GET', {timeout: T}).catch(() => null);
    await page.locator('[id="orcidSettings"]').getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    out.save = r ? r.status() : null;
    await sleep(800);
    out.screen = await screen(page);
    await shot(page, 'orcid-settings').catch(() => {});
    out.stored = sql(app, `select setting_name, setting_value from ${app.contextTables.settings} where setting_name in ('orcidEnabled','orcidApiType','orcidClientId','orcidLogLevel') order by 1`);
    return out;
}

/**
 * The precondition only ORCID's authorization creates: the contributor's verified iD and access
 * token with the member scope, written as PKP\orcid\actions\VerifyIdentityWithOrcid stores them
 * (author_settings, locale '', the expiry as Carbon::toDateTimeString(), a fixed date about 20
 * years ahead as ORCID grants). Returns the SQL and the rows it left.
 */
function seedVerifiedOrcid(app, submissionId, email) {
    const statement = `INSERT INTO author_settings (author_id, locale, setting_name, setting_value)
SELECT a.author_id, '', v.setting_name, v.setting_value
FROM authors a
JOIN submissions s ON s.current_publication_id = a.publication_id
CROSS JOIN (
  SELECT 'orcid' AS setting_name, 'https://sandbox.orcid.org/0000-0002-1825-0097' AS setting_value
  UNION ALL SELECT 'orcidIsVerified', '1'
  UNION ALL SELECT 'orcidAccessToken', '00000000-1111-2222-3333-444444444444'
  UNION ALL SELECT 'orcidAccessScope', '/activities/update'
  UNION ALL SELECT 'orcidRefreshToken', '55555555-6666-7777-8888-999999999999'
  UNION ALL SELECT 'orcidAccessExpiresOn', '2046-10-01 00:00:00'
) v
WHERE s.submission_id = ${submissionId}
  AND a.email = '${email}';`;
    const result = sql(app, statement);
    const rows = sql(app, `select a.author_id, s.setting_name, s.setting_value from authors a join author_settings s on s.author_id=a.author_id where a.email='${email}' and a.publication_id=(select current_publication_id from submissions where submission_id=${submissionId}) and s.setting_name like 'orcid%' order by 2`);
    return {statement, result, rows: rows.split('\n')};
}

/** The editorial workflow of submission `id`, opened by its address. */
async function openWorkflow(page, app, id) {
    await page.goto(app.url(`/index.php/${app.contextPath}/en/dashboard/editorial?workflowSubmissionId=${id}`));
    await idle(page).catch(() => {});
    await page.getByRole('dialog').getByRole('navigation').getByRole('link', {name: /^(Publication|Preprint)$/}).first().waitFor({timeout: T});
    await sleep(1200);
}

/** A page of the version's group by its side-menu name ("Contributors", "Issue", …). */
async function openVersionPage(page, app, name) {
    const nav = page.getByRole('dialog').getByRole('navigation');
    const link = nav.getByRole('link', {name, exact: true}).last();
    if (!(await link.isVisible().catch(() => false))) {
        await nav.getByRole('link', {name: /^(Publication|Preprint)$/}).first().click();
        await sleep(500);
    }
    await link.click();
    await expect(page.getByRole('heading', {name: `${words(app).headingWord}: ${name}`})).toBeVisible({timeout: T}).catch(() => {});
    await idle(page).catch(() => {});
    await sleep(800);
}

/** Step 2: the version's "Contributors" page, as the screen shows it. */
async function readContributors(page, app) {
    await openVersionPage(page, app, 'Contributors');
    const s = await screen(page);
    await shot(page, 'contributors').catch(() => {});
    const rows = (await page.locator('.listPanel--contributor li.listPanel__item').allInnerTexts().catch(() => [])).map((t) => flat(t, 200));
    return {rows, main: flat(s.text && s.text.dialog, 1200) || flat(s.text && s.text.main, 1200)};
}

/**
 * The neighbour's precondition: Contributors › the contributor's row "Edit", tick `role` in the
 * "Edit" window, "Save" (the same presses on a journal and a preprint server).
 */
async function addRole(page, app, name, role) {
    await openVersionPage(page, app, 'Contributors');
    const row = page.locator('.listPanel--contributor li.listPanel__item').filter({hasText: name}).first();
    await row.getByRole('button', {name: 'Edit', exact: true}).click();
    const dialog = page.getByRole('dialog', {name: 'Edit', exact: true});
    await expect(dialog).toBeVisible({timeout: T});
    await dialog.getByRole('checkbox', {name: role, exact: true}).check();
    const ticked = await dialog.getByRole('checkbox').evaluateAll((els) => els.filter((e) => e.checked).map((e) => (e.closest('label') || e.parentElement).innerText.trim()));
    const saved = page.waitForResponse((r) => r.url().includes('/contributors') && r.request().method() === 'POST', {timeout: T});
    await dialog.getByRole('button', {name: 'Save', exact: true}).click();
    const r = await saved;
    await expect(dialog).toHaveCount(0, {timeout: T}).catch(() => {});
    await sleep(800);
    return {ticked, save: r.status(), rows: (await page.locator('.listPanel--contributor li.listPanel__item').allInnerTexts().catch(() => [])).map((t) => flat(t, 200))};
}

/**
 * Step 3: the header's "Publish" ("Post"), then each window until the publish call answers: on a
 * journal "Assign To Current/Back Issue" and `issue`, "Confirm", then the question's own button.
 * On 3.5 a journal first assigns the issue on the "Issue" page's "Assign to Issue" window.
 */
async function publishItem(page, app, id, issue) {
    await openWorkflow(page, app, id);
    await openVersionPage(page, app, words(app).entry);
    const out0 = {};
    if (v35(app) && app.name === 'ojs') {
        const assignButton = page.getByRole('button', {name: /^(Assign to Issue|Change Issue)$/}).first();
        await assignButton.waitFor({state: 'visible', timeout: T});
        await assignButton.click();
        const dialog = page.getByRole('dialog').filter({has: page.locator('select[name="issueId"]')}).last();
        const select = dialog.locator('select[name="issueId"]');
        await expect(select).toBeVisible({timeout: T});
        const value = await select.locator('option').filter({hasText: issue}).first().getAttribute('value');
        await select.selectOption(value || '');
        const saved = page.waitForResponse((r) => /\/publications\/\d+$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: T});
        await dialog.getByRole('button', {name: /^(Save|Assign|OK)$/}).last().click();
        out0.issueSave = (await saved).status();
        // The header's button opens nothing while the "Assign to Issue" window is still closing.
        await expect(dialog).toHaveCount(0, {timeout: T}).catch(() => {});
        await idle(page).catch(() => {});
        await sleep(2000);
    }
    const controls = page.locator('[data-cy="workflow-controls-right"]');
    const published = page.waitForResponse((r) => /\/publish$/.test(new URL(r.url()).pathname) && r.request().method() !== 'GET', {timeout: 90_000});
    let done = false;
    published.then(() => { done = true; }, () => { done = true; });
    const header = controls.getByRole('button', {name: /^(Publish|Post|Schedule For Publication)$/}).first();
    await header.waitFor({state: 'visible', timeout: T});
    const out = {...out0, button: flat(await header.innerText(), 60), windows: []};
    await header.click();
    for (let i = 0; i < 6 && !done; i++) {
        // The window that asks, not the workflow's own dialog (on 3.5 the asking window comes
        // first in the page, so `.last()` alone finds the workflow's header button).
        const dlg = page.getByRole('dialog').filter({hasNot: page.locator('[data-cy="workflow-controls-right"]')}).last();
        const btn = dlg.getByRole('button', {name: /^(Confirm|Publish|Post|Schedule For Publication)$/}).last();
        const shown = await btn.waitFor({state: 'visible', timeout: 15_000}).then(() => true).catch(() => false);
        if (done) break;
        if (!shown) continue;
        await sleep(1200);
        const stage = dlg.locator('select[name="versionStage"]');
        if (await stage.isVisible().catch(() => false)) {
            await stage.selectOption('VoR').catch(() => {});
            const minor = dlg.locator('select[name="versionIsMinor"]');
            if (await minor.isVisible().catch(() => false)) await minor.selectOption('false').catch(() => {});
        }
        const assign = dlg.getByRole('radio', {name: 'Assign To Current/Back Issue', exact: true});
        if (await assign.isVisible().catch(() => false)) {
            if (!(await assign.isChecked().catch(() => false))) await assign.check();
            const select = dlg.locator('select[name="issueId"]');
            await expect(select).toBeVisible({timeout: T});
            const value = await select.locator('option').filter({hasText: issue}).first().getAttribute('value');
            await select.selectOption(value || '');
            out.issue = issue;
            await sleep(400);
        }
        out.windows.push(flat(await dlg.innerText().catch(() => null), 400));
        await shot(page, `publish-${i}`).catch(() => {});
        await btn.click();
        await sleep(1500);
    }
    const r = await published;
    out.publish = r.status();
    await idle(page).catch(() => {});
    await sleep(800);
    out.header = flat(await controls.innerText().catch(() => null), 200);
    return out;
}

/**
 * The ORCID log, from a mark: on `main` the install's log (Laravel's channel; a dataset fleet's
 * config logs to `errorlog`, its server log), on 3.5 `<files_dir>/orcid.log`.
 */
function orcidLog(app) {
    if (!v35(app)) {
        const log = serverLog(app, {match: /Request body \(without put-code\)|orcid/i});
        return {where: log.file, mark: log.mark, since: (from) => log.since(from)};
    }
    const cfg = fs.readFileSync(app.configFile, 'utf8');
    const dir = (cfg.match(/^files_dir\s*=\s*"?([^"\n]+?)"?\s*$/m) || [])[1];
    const file = path.join(dir, 'orcid.log');
    const mark = () => (fs.existsSync(file) ? fs.statSync(file).size : 0);
    const since = (from = 0) => (fs.existsSync(file) ? fs.readFileSync(file).subarray(from).toString('utf8').split('\n').filter(Boolean) : []);
    return {where: file, mark, since};
}

/** The work JSON of the last "Request body (without put-code):" line, parsed, with the raw text. */
function workBody(lines) {
    const marker = 'Request body (without put-code): ';
    const line = [...lines].reverse().find((l) => l.includes(marker));
    if (!line) return null;
    let text = line.slice(line.indexOf(marker) + marker.length);
    text = text.slice(text.indexOf('{'));
    for (let end = text.lastIndexOf('}'); end > 0; end = text.lastIndexOf('}', end - 1)) {
        try {
            return {raw: text.slice(0, end + 1), json: JSON.parse(text.slice(0, end + 1))};
        } catch (e) { /* a trailing context ("[] []") or a cut: try the previous brace */ }
    }
    return {raw: text, json: null};
}

module.exports = {T, sleep, flat, v35, WORDS, setOrcidMember, seedVerifiedOrcid, openWorkflow, readContributors, addRole, publishItem, orcidLog, workBody};
