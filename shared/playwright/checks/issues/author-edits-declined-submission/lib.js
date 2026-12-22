// Helpers of walk.js here (pkp/pkp-lib#10486). Requiring this file runs nothing. Every helper drives
// the workflow's pages, the "Roles" tab or a decision page as a person does.
const {expect} = require('@playwright/test');
const {idle, sql, waitForSave} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 600) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const groupOf = (app) => (app.name === 'ops' ? 'Preprint' : 'Publication');

function frameOf(page, app) {
    const {WorkflowPage} = require('../../../pages/WorkflowPage.js');
    return new WorkflowPage(page, app.contextPath, {labels: {publicationGroup: groupOf(app)}});
}

/** Open the submission as its list's "View" does: the author's view ("My Submissions") or the editors'. */
async function openSubmission(page, app, id, {author = false} = {}) {
    const frame = frameOf(page, app);
    await page.goto('about:blank');
    if (author) await frame.gotoAuthor(id);
    else await frame.gotoEditorial(id);
    await idle(page);
    return frame;
}

/** Side menu › "Preprint" ("Publication") › the version › `label`; false when the menu has no such page. */
async function openPage(page, app, frame, label) {
    const entry = frame.menuLink(label);
    if (!(await entry.last().isVisible().catch(() => false))) {
        const version = frame.latestVersionNode();
        if (app.line !== 'stable-3_5_0' && (await version.isVisible().catch(() => false))) await version.click();
        else if (await frame.publicationGroup().isVisible().catch(() => false)) await frame.publicationGroup().click();
        await sleep(500);
    }
    if (!(await entry.last().isVisible().catch(() => false))) return false;
    await entry.last().click();
    await expect(page.getByRole('heading', {name: `${groupOf(app)}: ${label}`}).first()).toBeVisible({timeout: T});
    await idle(page);
    return true;
}

/** The open page's own buttons (the side menu, the header and the editors' toolbars left out): "Save", "Save (disabled)", … */
async function buttons(page) {
    return page.locator('[role="dialog"]').last().evaluate((root) => {
        const out = [];
        for (const b of root.querySelectorAll('button')) {
            if (b.closest('nav, .tox, [data-cy="sidemodal-header"], header')) continue;
            const r = b.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            const label = (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
            out.push(label + (b.disabled ? ' (disabled)' : ''));
        }
        return out;
    });
}

/** Every page of the version, with the buttons it offers. */
async function tour(page, app, frame) {
    const out = {};
    for (const label of ['Title & Abstract', 'Contributors', 'Metadata', 'References', 'Funding', 'Galleys', 'Publication Formats', 'Media', 'JATS', 'Data']) {
        out[label] = (await openPage(page, app, frame, label)) ? await buttons(page) : 'no such page';
    }
    return out;
}

/** "Title & Abstract": type `suffix` at the end of the title and press "Save", when the form lets one. */
async function changeTitle(page, app, frame, suffix) {
    const {waitForEditorReady} = require('../../../support/richtext.js');
    await openPage(page, app, frame, 'Title & Abstract');
    const id = 'titleAbstract-title-control-en';
    await waitForEditorReady(page, id);
    const body = page.frameLocator(`iframe#${id}_ifr`).locator('body');
    const out = {before: flat(await body.innerText())};
    const save = page.getByRole('button', {name: 'Save', exact: true});
    if (!(await save.count()) || !(await save.first().isVisible()) || (await save.first().isDisabled())) {
        out.save = (await save.count()) ? 'disabled' : 'absent';
        return out;
    }
    await body.click();
    await body.press('Control+End');
    await body.pressSequentially(suffix);
    await page.evaluate((f) => window.tinymce.get(f).fire('change'), id);
    const saved = waitForSave(page, /\/publications\/\d+/).catch(() => null);
    await save.first().click();
    const r = await saved;
    out.save = r ? r.status() : 'nothing sent';
    out.status = flat(await page.locator('[role="status"]', {hasText: 'Saved'}).first().innerText({timeout: 5000}).catch(() => null));
    await idle(page);
    out.after = flat(await body.innerText());
    return out;
}

/** "Contributors": the first row's "Delete", then "Delete Contributor" in the window that asks. */
async function deleteContributor(page, app, frame) {
    await openPage(page, app, frame, 'Contributors');
    const panel = page.locator('[data-cy="contributor-manager"]');
    await panel.waitFor({state: 'visible', timeout: T});
    const rows = panel.locator('.listPanel__item');
    const out = {rows: (await rows.allInnerTexts()).map((t) => flat(t))};
    const del = rows.first().getByRole('button', {name: 'Delete', exact: true});
    if (!(await del.count())) return {...out, delete: 'not offered'};
    await del.click();
    const dialog = page.getByRole('dialog').filter({hasText: 'as a contributor?'}).last();
    await dialog.waitFor({state: 'visible', timeout: T});
    out.asked = flat(await dialog.innerText());
    const answered = page.waitForResponse((r) => r.url().includes('/contributors/') && r.request().method() === 'POST', {timeout: T}).catch(() => null);
    await dialog.getByRole('button', {name: 'Delete Contributor', exact: true}).click();
    const r = await answered;
    out.delete = r ? r.status() : 'nothing sent';
    await idle(page);
    await sleep(700);
    out.after = flat(await panel.innerText());
    return out;
}

/** "Galleys": the list, and "More Actions" › "Delete" › "OK" on its first row when the menu has it. */
async function deleteGalley(page, app, frame) {
    const {GalleyManager} = require('../../../pages/GalleysPages.js');
    if (!(await openPage(page, app, frame, 'Galleys'))) return 'no such page';
    const galleys = new GalleyManager(page, frame);
    await galleys.expectLoaded();
    const labels = await galleys.labels();
    const out = {labels, addGalley: await galleys.addButton().isVisible().catch(() => false)};
    if (!labels.length) return out;
    if (!(await galleys.menuButton(labels[0]).count())) return {...out, menu: 'none'};
    out.menu = await galleys.menuOffers(labels[0]);
    if (!out.menu.includes('Delete')) return out;
    const dialog = await galleys.openDelete(labels[0]);
    out.asked = flat(await dialog.innerText());
    out.delete = (await galleys.confirmDelete()).status();
    await idle(page);
    out.after = flat(await galleys.table().innerText());
    return out;
}

/** What an editor finds: the header's title, the three pages, the "Activity Log". */
async function editorReads(page, app, id) {
    const frame = await openSubmission(page, app, id);
    const out = {header: flat(await page.locator('[data-cy="sidemodal-header"]').first().innerText().catch(() => null))};
    await openPage(page, app, frame, 'Contributors');
    out.contributors = flat(await page.locator('[data-cy="contributor-manager"]').innerText().catch(() => null));
    if (app.name === 'ops') {
        await openPage(page, app, frame, 'Galleys');
        await page.locator('[data-cy="galley-manager"] tbody tr').first().waitFor({state: 'visible', timeout: T}).catch(() => {});
        out.galleys = flat(await page.locator('[data-cy="galley-manager"]').innerText().catch(() => null));
    }
    try {
        const log = await frame.openActivityLog();
        await idle(page);
        out.log = (await log.getByRole('row').allInnerTexts()).map((t) => flat(t, 200));
    } catch (e) {
        out.log = {error: flat(e.message, 200)};
    }
    return out;
}

/** Settings › Users & Roles › "Roles" › the Author row's "Edit": tick "Permit submission metadata edit.", "OK". */
async function permitAuthors(page, app) {
    const {RolesTab} = require('../../../pages/RolesConfigurationPages.js');
    const tab = new RolesTab(page, app.contextPath, {stages: []});
    await tab.goto();
    const win = await tab.openEdit('Author');
    const box = win.form.locator('input[type="checkbox"][name="permitMetadataEdit"]');
    const before = await box.isChecked();
    await box.check();
    const r = await win.save();
    return {before, save: r.status()};
}

/** Press a stage's decision button and go through its page to "Record Decision". */
async function decide(page, app, id, button, {menuKey} = {}) {
    const frame = frameOf(page, app);
    await page.goto('about:blank');
    await frame.gotoEditorial(id, menuKey ? {menuKey} : {});
    await idle(page);
    await frame.dialog().getByRole('button', {name: button, exact: true}).first().click();
    const recordButton = page.getByRole('button', {name: 'Record Decision', exact: true});
    const continueButton = page.getByRole('button', {name: 'Continue', exact: true});
    const letterLoaded = () => expect(page.locator('.composer__loadingTemplateMask')).toHaveCount(0, {timeout: T});
    await recordButton.or(continueButton).first().waitFor({state: 'visible', timeout: T});
    await idle(page);
    for (let i = 0; i < 4 && !(await recordButton.isVisible()); i++) {
        await letterLoaded();
        await continueButton.click();
        await sleep(500);
    }
    await letterLoaded();
    await sleep(500);
    const posted = page.waitForResponse((r) => r.url().includes('/decisions') && r.request().method() === 'POST', {timeout: 60_000}).catch(() => null);
    await recordButton.click();
    const r = await posted;
    await idle(page);
    return {decision: r ? r.status() : null, completion: flat(await page.getByRole('dialog').last().innerText().catch(() => null), 200)};
}

/** Production › Participants › the person › "Edit": the "Permissions" box off, "OK". */
async function revokePermission(page, app, id, name, role) {
    const {ParticipantsPanel} = require('../../../pages/StageParticipantsPages.js');
    const panel = new ParticipantsPanel(page, app.contextPath, {labels: {publicationGroup: groupOf(app)}});
    await page.goto('about:blank');
    await panel.goto(id, {menuKey: 'workflow_5'});
    await idle(page);
    const win = await panel.openEdit(name, role);
    const box = win.metadataBox();
    await expect(box).toBeVisible({timeout: T});
    const before = await box.isChecked();
    await box.setChecked(false);
    await win.ok();
    return {before, after: false};
}

/** The stored state behind the screens: status, title, contributors, galleys, files, the author's permission. */
function stored(app, id) {
    const one = (q) => sql(app, q);
    const pub = `(select current_publication_id from submissions where submission_id = ${id})`;
    return {
        status: one(`select status from submissions where submission_id = ${id}`),
        title: one(`select setting_value from publication_settings where publication_id = ${pub} and setting_name = 'title' and locale = 'en'`),
        contributors: one(`select count(*) from authors where publication_id = ${pub}`),
        galleys: app.name === 'omp' ? null : one(`select count(*) from publication_galleys where publication_id = ${pub}`),
        files: one(`select count(*) from submission_files where submission_id = ${id}`),
        assignments: one(`select u.username, ug.role_id, sa.can_change_metadata from stage_assignments sa join users u on u.user_id = sa.user_id join user_groups ug on ug.user_group_id = sa.user_group_id where sa.submission_id = ${id} order by 1`).split('\n'),
    };
}

module.exports = {T, sleep, flat, openSubmission, openPage, buttons, tour, changeTitle, deleteContributor, deleteGalley, editorReads, permitAuthors, decide, revokePermission, stored};
