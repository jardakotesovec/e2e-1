// Helpers for walk.js (issue report U49-A5), copied from the U45-OPS4 walk's lib so
// this folder stands alone. Requiring this file runs nothing.
const {expect} = require('@playwright/test');

const T = 30_000;

/** The app's words: the work, its galley kind box, the row type of its galley / format DOI. */
const APP = {
    ojs: {sid: 17, work: 'Article', kind: 'Article galleys, such as a published PDF', fileRow: 'PDF', group: 'Publication', post: 'Publish'},
    omp: {sid: 14, work: 'Monograph', kind: 'Publication Formats', fileRow: 'Format / PDF', group: 'Publication', post: 'Publish'},
    ops: {sid: 2, work: 'Preprint', kind: 'Preprint galleys, such as a published PDF', fileRow: 'PDF', group: 'Preprint', post: 'Post'},
};

/**
 * "Create New Version" on the open workflow, "Revision Significance" chosen
 * by label; returns {status, id, version, selects} from the window and the
 * version request's answer.
 */
async function createVersion(page, frame, significance) {
    const item = await frame.revealPublicationEntry('Create New Version');
    await frame.expectVersionLoaded().catch(() => {});
    await item.click();
    const dialog = page.getByRole('dialog').filter({has: page.locator('select[name="versionIsMinor"]')}).last();
    await expect(dialog.locator('select[name="versionIsMinor"]')).toBeVisible({timeout: T});
    const out = {};
    out.selects = await dialog
        .locator('select')
        .evaluateAll((ss) => ss.map((s) => ({name: s.name, value: s.value, options: [...s.options].map((o) => `${o.text.trim()}${o.disabled ? ' [disabled]' : ''}`)})));
    await dialog.getByLabel('Revision Significance').selectOption({label: significance});
    const created = page.waitForResponse((r) => /\/publications\/\d+\/version/.test(r.url()) && r.request().method() === 'POST', {timeout: T});
    await dialog.getByRole('button', {name: 'Confirm', exact: true}).click();
    const r = await created;
    out.status = r.status();
    if (r.ok()) {
        const j = await r.json();
        out.id = j.id;
        out.version = `${j.versionStage} ${j.versionMajor}.${j.versionMinor}`;
    }
    await expect(dialog).toHaveCount(0, {timeout: T});
    return out;
}

/**
 * Open the newest version's "Title & Abstract" page, press the header's
 * "Post" / "Publish" and confirm it (through the "Review Publishing
 * Details" step when one comes first). Returns the publish answer's status.
 */
async function publishLatest(page, frame, label, ojsScreen = null) {
    const pages = frame.menuLink('Title & Abstract');
    await expect(frame.latestVersionNode()).toBeVisible({timeout: T});
    if (!(await pages.last().isVisible().catch(() => false))) await frame.latestVersionNode().click();
    await expect(pages.last()).toBeVisible({timeout: T});
    await pages.last().click();
    await frame.expectVersionLoaded().catch(() => {});
    const confirm = page.getByRole('dialog').filter({hasText: /Are you sure you want to (post this|publish this|schedule this|make this catalog entry public)/}).last();
    if (ojsScreen) {
        // A journal's "Publish" opens "Review Publishing Details" first (its
        // issue preselected once its status answers), then the confirmation.
        const panel = await ojsScreen.pressPublish({or: confirm});
        if (panel) await panel.getByRole('button', {name: 'Confirm', exact: true}).click();
    } else {
        const button = page.getByRole('button', {name: label, exact: true}).first();
        await expect(button).toBeVisible({timeout: T});
        await button.click();
    }
    await expect(confirm).toBeVisible({timeout: T});
    const published = page.waitForResponse((r) => /\/publications\/\d+\/publish/.test(r.url()) && r.request().method() !== 'GET', {timeout: T});
    await confirm.getByRole('button', {name: label, exact: true}).last().click();
    const r = await published;
    await expect(page.getByRole('button', {name: label === 'Post' ? 'Unpost' : 'Unpublish', exact: true}).first()).toBeVisible({timeout: T});
    return r.status();
}


module.exports = {APP, createVersion, publishLatest};
