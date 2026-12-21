// TinyMCE 8 on stable-3_3_0, the real pages: the same walk before (the tip, TinyMCE 4.9.11) and after
// (the 8.12.0 port on top). Screenshots per feature, stored HTML per save, console errors per step.
// Both editor kinds: the Vue FieldRichTextarea (inline on 3.3) and the legacy jQuery editors.
//
//   STATE=before|after [ENGINE=chromium|firefox] [STEPS=01,02] PKP_E2E_LINE=stable-3_3_0 \
//     PROBE_FEATURE=tmce8-33 PROBE_AGENT=w node bin/probe.js <ojs|omp|ops> shared/playwright/checks/sync/tinymce8-real/walk33.js
//
// Starts from a freshly loaded 3.3 dataset fleet (fleet-prep --dataset 1 --reset) each time.
// OMP and OPS run the steps marked for them (WALK_APPS below); their screens differ only where noted.
const {execSync} = require('child_process');
const path = require('path');
const probe = require('../../../probe');
const L = require('./lib');

const ONLY = process.env.STEPS ? process.env.STEPS.split(',') : null;
const J = '/index.php/publicknowledge';
const LOC = 'en_US';

// The steps each app walks: OJS all, OMP and OPS a short subset (their own features where they differ).
const WALK_APPS = {
    ojs: null,
    omp: ['01', '02', '03', '04', '09', '11'],
    ops: ['01', '02', '03', '04', '09'],
};

// --- helpers that work on TinyMCE 4.9 (3.3 today) and 8 (the port) alike ---

// lib.js's mark/waitEditor/focusEnd assume the editor's container exists; an inline 4.9 editor has
// none until it is first focused. These mark the container when there is one.
async function mark(page, id) {
    await page.evaluate((id) => { const c = window.tinymce.get(id).getContainer(); if (c) c.setAttribute('data-probe-ed', id); }, id);
}

async function waitEditor(page, match, timeout = 30_000) {
    const id = await page.waitForFunction((m) => {
        const re = new RegExp(m);
        const e = (window.tinymce ? window.tinymce.get() : []).find((x) => re.test(x.id) && x.initialized);
        return e ? e.id : null;
    }, match, {timeout}).then((h) => h.jsonValue());
    await mark(page, id);
    return id;
}

async function focusEnd(page, id) {
    await page.evaluate((id) => {
        const e = window.tinymce.get(id);
        e.focus();
        e.selection.select(e.getBody(), true);
        e.selection.collapse(false);
    }, id);
    await mark(page, id);
}

const DIALOG = '.tox-dialog, .mce-window';

// A toolbar button of an editor, by its label (4.x: div.mce-btn[aria-label]; 8: button.tox-tbtn[aria-label]).
function btn(page, id, label) {
    return page.locator(`[data-probe-ed="${id}"] [aria-label="${label}"]`).first();
}

// The link dialog through the toolbar button (4.x: "Ok", 8: "Save"); screenshot the open dialog.
async function linkViaDialog(page, id, text, url, shotName) {
    await mark(page, id);
    await L.selectText(page, id, text);
    await btn(page, id, 'Insert/edit link').click();
    const dlg = page.locator(DIALOG).last();
    await dlg.waitFor();
    const input = dlg.locator('input[type="url"], input.tox-textfield, input.mce-textbox').first();
    await input.fill(url);
    if (shotName) await L.shotEl(page, dlg, shotName);
    await dlg.getByRole('button', {name: /^(Save|Ok)$/}).first().click();
    await dlg.waitFor({state: 'detached'});
    // 4.x asks whether a URL without a protocol is an e-mail address or an external link; neither applies here
    const confirm = page.locator('.mce-window').filter({hasText: /external link|email address/i});
    if (await confirm.count()) await confirm.getByRole('button', {name: /Cancel|No/}).click().catch(() => {});
}

async function openAndCancel(page, id, label, shotName) {
    await mark(page, id);
    const b = btn(page, id, label);
    if (!(await b.count())) return false;
    await b.click();
    const dlg = page.locator(DIALOG).last();
    await dlg.waitFor();
    await page.waitForTimeout(400);
    await L.shotEl(page, dlg, shotName);
    await dlg.getByRole('button', {name: 'Cancel', exact: true}).first().click();
    await dlg.waitFor({state: 'detached'});
    return true;
}

// The Vue field's toolbar lives in the field's toolbar container (inline editor); mark that too.
async function markVue(page, id) {
    await page.evaluate((id) => {
        const ed = window.tinymce.get(id);
        const tb = ed.getElement().closest('.pkpFormField').querySelector('.pkpFormField--richTextarea__toolbar');
        if (tb) tb.setAttribute('data-probe-ed', id);
        ed.getElement().setAttribute('data-probe-body', id);
    }, id);
}

function vueField(page, id) {
    return page.locator(`[data-probe-body="${id}"]`).locator('xpath=ancestor::*[contains(@class,"pkpFormField")][1]');
}

// The legacy editor's own box: the container TinyMCE makes (4.x .mce-tinymce, 8 .tox-tinymce).
// A legacy editor's menu row: whether it shows, and its menus (3.3 shows it only in fullscreen).
function menuRow(page, id) {
    return page.evaluate((id) => {
        const ed = window.tinymce.get(id);
        const c = ed && ed.editorContainer;
        const bar = c && c.querySelector('.tox-menubar, .mce-menubar');
        if (!bar) return {present: false, promotion: !!(c && c.querySelector('.tox-promotion'))};
        const items = [...bar.querySelectorAll('.tox-mbtn, .mce-menubtn')].map((e) => e.textContent.trim()).filter(Boolean);
        const promo = c.querySelector('.tox-promotion');
        // The rows above the edit area (8: .tox-editor-header's children) and their heights
        const header = c.querySelector('.tox-editor-header');
        const rows = header ? [...header.children].map((e) => `${e.className.split(' ')[0]}:${e.offsetHeight}`) : null;
        return {present: true, visible: !!(bar.offsetWidth || bar.offsetHeight), items, promotion: !!(promo && (promo.offsetWidth || promo.offsetHeight)), rows};
    }, id);
}

function legacyBox(page, id) {
    return page.locator(`[data-probe-ed="${id}"]`);
}

// Type "ab ", Ctrl+B, "c", then more letters: the caret must stay at the end (the caret-jump check).
async function caretCheck(page, id) {
    await focusEnd(page, id);
    await page.keyboard.type(' caret ');
    await page.keyboard.press('Control+b');
    await page.keyboard.type('b');
    await page.waitForTimeout(400);
    await page.keyboard.type('old');
    await page.keyboard.press('Control+b');
    await page.keyboard.type(' end');
    await page.waitForTimeout(300);
    return page.evaluate((id) => window.tinymce.get(id).getContent(), id);
}

function want(n, app) {
    if (ONLY && !ONLY.includes(n)) return false;
    const list = WALK_APPS[app.name];
    return !list || list.includes(n);
}

probe.forEachApp(async (app) => {
    // The context's settings table: OJS journal_settings, OMP press_settings, OPS server_settings (3.3 names).
    const [CS, CID] = {omp: ['press_settings', 'press_id'], ops: ['journal_settings', 'journal_id']}[app.name] || ['journal_settings', 'journal_id'];
    // Preconditions, the same for both states: announcements on, the custom block manager on, the
    // abstract word limit of the first section kept at the dataset's 500.
    probe.sql(app, `INSERT INTO ${CS} (${CID}, locale, setting_name, setting_value) VALUES (1,'','enableAnnouncements','1') ON CONFLICT DO NOTHING`);
    probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('customblockmanagerplugin',1,'enabled','1','bool') ON CONFLICT DO NOTHING`);
    execSync(`rm -rf ${path.join(app.root, 'cache', 'opcache-ds1')}/* ${path.join(app.root, 'cache')}/fc-*.php ${path.join(app.root, 'cache', 't_compile')}/*`, {shell: '/bin/bash'});

    const {page, close} = await L.launchAny(app);
    try {
        await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});

        // 01 Masthead: the Vue FieldRichTextarea (inline), toolbar, dialogs, typing, links, paste, save.
        if (want('01', app)) await L.step('01-masthead', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            const about = await waitEditor(page, `^masthead-about-control-${LOC}$`);
            const team = await waitEditor(page, `^masthead-editorialTeam-control-${LOC}$`);
            const desc = await waitEditor(page, `^masthead-description-control-${LOC}$`);
            for (const id of [about, team, desc]) await markVue(page, id);
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, about);
            await L.shotEl(page, vueField(page, desc), '01a-summary-field');
            await L.shotEl(page, vueField(page, about), '01b-about-field');
            // typing: paragraphs, bold, italic, a list
            await focusEnd(page, about);
            await page.keyboard.press('Enter');
            await page.keyboard.type('First paragraph with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
            await page.keyboard.type(' text.');
            await page.keyboard.press('Enter');
            await page.keyboard.type('Links: relative here, root here, absolute here.');
            await page.keyboard.press('Enter');
            const bl = btn(page, about, 'Bullet list');
            r.hasBulletList = (await bl.count()) > 0;
            if (r.hasBulletList) await bl.click();
            await page.keyboard.type('item one'); await page.keyboard.press('Enter'); await page.keyboard.type('item two');
            await linkViaDialog(page, about, 'relative here', 'about/submissions', '01c-link-dialog');
            await linkViaDialog(page, about, 'root here', `${J}/about/contact`);
            await linkViaDialog(page, about, 'absolute here', 'https://example.org/x');
            await L.shotEl(page, vueField(page, about), '01d-about-field-typed');
            r.aboutTyped = await L.content(page, about);
            r.imageDialog = await openAndCancel(page, about, 'Insert/edit image', '01e-image-dialog');
            r.sourceDialog = await openAndCancel(page, about, 'Source code', '01f-source-dialog');
            // the caret check (Ctrl+B then typing) in the summary
            r.caret = await caretCheck(page, desc);
            // paste: Word into Editorial Team, Google Docs into the summary
            await focusEnd(page, team);
            await L.paste(page, team, L.WORD, 'Word text');
            await L.shotEl(page, vueField(page, team), '01g-team-word-paste');
            r.teamPasted = await L.content(page, team);
            await focusEnd(page, desc);
            await L.paste(page, desc, L.GDOCS, 'Bold heading');
            await L.shotEl(page, vueField(page, desc), '01h-summary-gdocs-paste');
            r.descPasted = await L.content(page, desc);
            // save (3.3 commits a field's value on blur)
            await page.locator('#masthead input[name^="acronym"]').first().click().catch(() => {});
            const saved = probe.waitForSave(page, '/contexts/1');
            await page.locator('#masthead').getByRole('button', {name: 'Save', exact: true}).click();
            r.saveStatus = (await saved).status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM ${CS} WHERE ${CID}=1 AND locale='${LOC}' AND setting_name IN ('about','editorialTeam','description') ORDER BY 1`);
            // reload: the stored HTML back in the editor
            await page.reload(); await probe.idle(page);
            const about2 = await waitEditor(page, `^masthead-about-control-${LOC}$`);
            await markVue(page, about2);
            await L.shotEl(page, vueField(page, about2), '01i-about-field-reloaded');
            r.aboutReloaded = await L.content(page, about2);
            // French box of the same field
            await page.locator('#masthead').getByRole('button', {name: /French/}).first().click().catch(() => {});
            await page.waitForTimeout(500);
            await L.shotPage(page, '01j-masthead-french');
            // reader side
            await page.goto(app.url(`${J}/about`)); await probe.idle(page);
            await L.shotPage(page, '01k-reader-about', {full: true});
            r.readerLinks = await page.evaluate(() => [...document.querySelectorAll('.page_about a, .page a')].map((a) => a.getAttribute('href')).filter((h) => /submissions|contact|example/.test(h || '')));
        });

        // 02 Emails: the signature (FieldRichTextarea with prepared content: the "Insert Content" button)
        // and a template's body (FieldRichTextarea in a modal).
        if (want('02', app)) await L.step('02-email', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/workflow`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Emails'}).first().click().catch(() => page.locator('a').filter({hasText: /^Emails$/}).first().click());
            await probe.idle(page);
            const sig = await waitEditor(page, `emailSignature-control`);
            await markVue(page, sig);
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, sig);
            await L.shotEl(page, vueField(page, sig), '02a-signature-field');
            await focusEnd(page, sig);
            await page.keyboard.press('Enter');
            await page.keyboard.type('Sent by ');
            // Insert Content: 4.x a panel button with the nonbreaking icon; 8 a menu button
            const ins = page.locator(`[data-probe-ed="${sig}"]`).locator('.mce-btn:has(.mce-i-nonbreaking), .tox-tbtn--select').last();
            r.hasInsertContent = (await ins.count()) > 0;
            if (r.hasInsertContent) {
                await ins.click();
                await page.waitForTimeout(500);
                await L.shotPage(page, '02b-insert-content');
                r.insertItems = await page.locator('.mce-floatpanel .pkpFormField--richTextarea__tinymcePanel button, .tox-menu .tox-collection__item').allInnerTexts();
                await page.locator('.mce-floatpanel .pkpFormField--richTextarea__tinymcePanel button, .tox-menu .tox-collection__item').first().click();
                await page.waitForTimeout(400);
            }
            await page.keyboard.type(' and a link.');
            await linkViaDialog(page, sig, 'a link', '{$contextUrl}');
            await L.shotEl(page, vueField(page, sig), '02c-signature-edited');
            r.edited = await L.content(page, sig);
            const form = page.locator('form').filter({has: page.locator(`[data-probe-body="${sig}"]`)}).last();
            await form.locator('input').first().click().catch(() => {});
            const saved = probe.waitForSave(page, '/contexts/1').catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved; r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_value FROM ${CS} WHERE ${CID}=1 AND setting_name='emailSignature'`);
            // a template's body
            await page.getByRole('tab', {name: 'Email Templates'}).first().click().catch(() => page.locator('a,button').filter({hasText: /^Email Templates$/}).first().click());
            await probe.idle(page);
            await L.shotPage(page, '02d-email-templates');
            await page.locator('.listPanel input[type="search"], .pkpSearch input').first().fill('SUBMISSION_ACK');
            await page.waitForTimeout(1500);
            const row = page.locator('.listPanel__item').filter({hasText: 'SUBMISSION_ACK'}).first();
            await row.locator('button.expander').click();
            await row.getByRole('button', {name: 'Edit', exact: true}).click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            const body = await waitEditor(page, `body-control-${LOC}$`);
            await markVue(page, body);
            r.bodyLoaded = await L.content(page, body);
            await L.shotPage(page, '02e-template-modal');
            await focusEnd(page, body);
            await page.keyboard.press('Enter');
            await page.keyboard.type('Added line with a variable link.');
            await linkViaDialog(page, body, 'variable link', '{$submissionUrl}');
            r.bodyEdited = await L.content(page, body);
            await L.shotEl(page, vueField(page, body), '02f-template-body-edited');
            const tform = page.locator('form').filter({has: page.locator(`[data-probe-body="${body}"]`)}).last();
            await tform.locator('input[type="text"]').first().click().catch(() => {});
            const tsaved = probe.waitForSave(page, '/emailTemplates', {method: 'PUT'}).catch(() => null);
            await tform.getByRole('button', {name: 'Save', exact: true}).click();
            const ts = await tsaved; r.bodySaveStatus = ts && ts.status();
            await probe.idle(page);
            r.bodyStored = probe.sql(app, `SELECT s.setting_value FROM email_templates t JOIN email_templates_settings s ON s.email_id=t.email_id WHERE s.setting_name='body' AND s.locale='${LOC}' AND t.email_key='SUBMISSION_ACK'`);
            await L.shotPage(page, '02g-after-save');
        });

        // 03 Announcements: FieldRichTextarea in a modal.
        if (want('03', app)) await L.step('03-announcement', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/announcements`));
            await probe.idle(page);
            await page.getByRole('button', {name: 'Add Announcement'}).first().click();
            await probe.idle(page);
            const d = await waitEditor(page, `description-control-${LOC}$`);
            const ds = await waitEditor(page, `descriptionShort-control-${LOC}$`);
            await markVue(page, d); await markVue(page, ds);
            r.editors = await L.editors(page);
            await page.locator(`input[id*="title-control-${LOC}"]`).first().fill('TinyMCE walk announcement');
            await focusEnd(page, ds);
            await page.keyboard.type('Short text for the list.');
            await focusEnd(page, d);
            await page.keyboard.type('Full text with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a root link.');
            await linkViaDialog(page, d, 'a root link', '/index.php/publicknowledge/issue/archive');
            await L.shotPage(page, '03a-announcement-modal');
            r.edited = await L.content(page, d);
            await page.locator(`input[id*="title-control-${LOC}"]`).first().click();
            const saved = probe.waitForSave(page, '/announcements', {method: 'POST'}).catch(() => null);
            await page.locator('.modal, [role="dialog"], .v--modal').last().getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved; r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM announcement_settings WHERE locale='${LOC}' AND setting_name IN ('description','descriptionShort') AND announcement_id=(SELECT max(announcement_id) FROM announcements) ORDER BY 1`);
            await page.goto(app.url(`${J}/announcement`)); await probe.idle(page);
            await L.shotPage(page, '03b-reader-announcements', {full: true});
        });

        // 04 Publication: the Vue abstract with its word limit (the section's abstract word count).
        if (want('04', app)) await L.step('04-publication-abstract', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/access/${app.name === 'ojs' ? 12 : 1}`));
            await probe.idle(page);
            const pubTab = app.name === 'ops' ? 'Preprint' : 'Publication'; // OPS 3.3 names the tab "Preprint"
            await page.getByRole('tab', {name: pubTab}).or(page.getByText(pubTab, {exact: true})).first().click();
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Title & Abstract'}).or(page.getByText('Title & Abstract', {exact: true})).first().click().catch(() => {});
            const abs = await waitEditor(page, `titleAbstract-abstract-control-${LOC}$`);
            await markVue(page, abs);
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, abs);
            await L.shotEl(page, vueField(page, abs), '04a-abstract-field');
            await focusEnd(page, abs);
            await page.keyboard.press('Enter');
            await page.keyboard.type('A new paragraph with ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('Bos taurus'); await page.keyboard.press('Control+i');
            await page.keyboard.type(' and H');
            const sub = btn(page, abs, 'Subscript');
            if (await sub.count()) { await sub.click(); await page.keyboard.type('2'); await sub.click(); }
            await page.keyboard.type('O.');
            await L.paste(page, abs, L.WORD, 'Word text');
            await page.waitForTimeout(600);
            await L.shotEl(page, vueField(page, abs), '04b-abstract-edited');
            r.absEdited = await L.content(page, abs);
            r.wordLimit = await vueField(page, abs).locator('.pkpFormField--richTextarea__wordLimit').innerText().catch(() => null);
            const form = page.locator('form').filter({has: page.locator(`[data-probe-body="${abs}"]`)}).last();
            await form.locator('input[type="text"]').first().click().catch(() => {});
            const saved = probe.waitForSave(page, '/publications/').catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved; r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_value FROM publication_settings WHERE locale='${LOC}' AND setting_name='abstract' AND publication_id=(SELECT current_publication_id FROM submissions WHERE submission_id=${app.name === 'ojs' ? 12 : 1})`);
            await L.shotPage(page, '04c-after-save');
        });

        // 05 Legacy: a new submission through the wizard as an author: step 1's comments to the editor,
        // step 3's abstract with its word counter (rich="extended", wordCount from the section), then the
        // contributor modal opened after it (plain rich bio: the toolbar carry-over).
        if (want('05', app)) await L.step('05-wizard-abstract-legacy', page, async (r) => {
            await probe.signIn(page, 'cmontgomerie', {contextPath: 'publicknowledge'});
            let sid = null;
            try {
                await page.goto(app.url(`${J}/submission/wizard`));
                await probe.idle(page);
                const sec = page.locator('select[name="sectionId"]');
                if (await sec.count()) await sec.selectOption('1');
                const f1 = page.locator('form#submitStep1Form');
                for (const cb of await f1.locator('input[type="checkbox"]').all()) await cb.check().catch(() => {});
                const rg = f1.locator('input[type="radio"][name="userGroupId"]');
                if (await rg.count()) await rg.first().check();
                const cte = await waitEditor(page, '^commentsToEditor');
                await focusEnd(page, cte);
                await page.keyboard.type('Comments to the editor with ');
                await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
                await page.keyboard.type('.');
                r.comments = await L.content(page, cte);
                await L.shotEl(page, legacyBox(page, cte), '05a-wizard-comments');
                await f1.locator('button[id^="submitFormButton"]').click();
                // the wizard loads each step into its tab
                await page.locator('form#submitStep2Form button[id^="submitFormButton"]').click({timeout: 60_000});
                await page.locator('form#submitStep3Form').waitFor({timeout: 60_000});
                await probe.idle(page);
                sid = Number(await page.locator('form#submitStep3Form input[name="submissionId"]').first().inputValue());
                r.submissionId = sid;
                await page.locator(`input[name="title[${LOC}]"]`).fill('TinyMCE walk submission');
                const abs = await waitEditor(page, `^abstract-${LOC}`);
                r.editors = await L.editors(page);
                r.counterStart = await legacyBox(page, abs).locator('.mce-pkpwordcount, .pkpwordcount').innerText().catch(() => null);
                await L.shotEl(page, legacyBox(page, abs).locator('xpath=ancestor::*[contains(@class,"section")][1]'), '05b-wizard-abstract');
                await focusEnd(page, abs);
                await page.keyboard.type('Typed in the wizard with ');
                await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
                await page.keyboard.type(' text and H');
                await btn(page, abs, 'Subscript').click().catch(() => {});
                await page.keyboard.type('2');
                await btn(page, abs, 'Subscript').click().catch(() => {});
                await page.keyboard.type('O.');
                await page.keyboard.press('Enter');
                const bl = btn(page, abs, 'Bullet list');
                if (await bl.count()) { await bl.click(); await page.keyboard.type('one'); await page.keyboard.press('Enter'); await page.keyboard.type('two'); }
                await page.waitForTimeout(400);
                r.counterTyped = await legacyBox(page, abs).locator('.mce-pkpwordcount, .pkpwordcount').innerText().catch(() => null);
                await L.shotEl(page, legacyBox(page, abs), '05c-wizard-abstract-typed');
                r.edited = await L.content(page, abs);
                // the contributor modal: the biography after an extended editor (the toolbar carry-over)
                await page.locator(`input[name="subtitle[${LOC}]"]`).first().click().catch(() => {});
                await page.waitForTimeout(600);
                const add = page.locator('a[id*="authorgrid-addAuthor-button"]').first();
                await add.scrollIntoViewIfNeeded();
                await add.click();
                const bio = await waitEditor(page, `^biography-${LOC}`);
                const ci = await waitEditor(page, `^competingInterests-${LOC}`).catch(() => null);
                r.bioButtons = await page.evaluate((id) => [...window.tinymce.get(id).getContainer().querySelectorAll('[aria-label]')].map((b) => b.getAttribute('aria-label')), bio);
                r.ciButtons = ci && await page.evaluate((id) => [...window.tinymce.get(id).getContainer().querySelectorAll('[aria-label]')].map((b) => b.getAttribute('aria-label')), ci);
                await L.shotPage(page, '05d-contributor-modal');
                await page.locator('.pkp_modal_panel > a.close, .pkp_modal_panel .pkpModalCloseButton').first().click().catch(() => page.keyboard.press('Escape'));
                await page.waitForTimeout(800);
                // save the step
                await page.locator('form#submitStep3Form button[id^="submitFormButton"]').click();
                await probe.idle(page);
                await page.waitForTimeout(1500);
                r.urlAfterSave = page.url().replace(/^https?:\/\/[^/]+/, '');
                r.stored = probe.sql(app, `SELECT setting_value FROM publication_settings WHERE locale='${LOC}' AND setting_name='abstract' AND publication_id=(SELECT current_publication_id FROM submissions WHERE submission_id=${sid})`);
                await L.shotPage(page, '05e-after-save');
                // the limit passed: a word count of 10 for the section, the step opened again
                probe.sql(app, `UPDATE sections SET abstract_word_count=10 WHERE section_id=1`);
                await page.goto(app.url(`${J}/submission/wizard/3?submissionId=${sid}`));
                await probe.idle(page);
                await page.getByRole('tab', {name: /Enter Metadata/}).or(page.locator('a').filter({hasText: 'Enter Metadata'})).first().click().catch(() => {});
                await probe.idle(page);
                const abs2 = await waitEditor(page, `^abstract-${LOC}`);
                await page.waitForTimeout(800);
                const counter = () => legacyBox(page, abs2).locator('.mce-pkpwordcount, .pkpwordcount').evaluate((e) => ({text: e.innerText, color: getComputedStyle(e).color})).catch(() => null);
                r.counterOverAtLoad = await counter();
                await focusEnd(page, abs2);
                await page.keyboard.type(' more');
                await page.waitForTimeout(400);
                r.counterOver = await counter();
                await L.shotEl(page, legacyBox(page, abs2), '05f-wizard-abstract-over-limit');
            } finally {
                probe.sql(app, `UPDATE sections SET abstract_word_count=500 WHERE section_id=1`);
                await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});
            }
        });

        // 06 Legacy: a new section (Section Policy, multilingual, in a modal).
        if (want('06', app)) await L.step('06-section-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Sections'}).click().catch(() => page.locator('a').filter({hasText: /^Sections$/}).first().click());
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Section'}).click();
            await probe.idle(page);
            const pol = await waitEditor(page, `^policy-${LOC}`);
            r.editors = await L.editors(page);
            r.menuNormal = await menuRow(page, pol);
            await L.shotPage(page, '06a-section-modal');
            await page.locator(`input[name="title[${LOC}]"]`).fill('TinyMCE walk section');
            await page.locator(`input[name="abbrev[${LOC}]"]`).fill('TWS');
            await focusEnd(page, pol);
            await page.keyboard.type('Policy with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a relative link.');
            await linkViaDialog(page, pol, 'a relative link', 'about/submissions', '06b-legacy-link-dialog');
            await L.shotEl(page, legacyBox(page, pol), '06c-policy-typed');
            r.edited = await L.content(page, pol);
            r.caret = await caretCheck(page, pol);
            await openAndCancel(page, pol, 'Source code', '06d-legacy-source-dialog');
            await page.locator('form[id="sectionForm"] button[id^="submitFormButton"]').click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_value FROM section_settings WHERE setting_name='policy' AND locale='${LOC}' AND section_id=(SELECT max(section_id) FROM sections)`);
            await L.shotPage(page, '06e-after-save');
        });

        // 07 Legacy: a new issue's description.
        if (want('07', app)) await L.step('07-issue-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/manageIssues`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Issue'}).first().click();
            await probe.idle(page);
            const d = await waitEditor(page, `^description-${LOC}`);
            r.editors = await L.editors(page);
            await L.shotPage(page, '07a-issue-modal');
            await page.locator('input[name="volume"]').fill('9');
            await page.locator('input[name="number"]').fill('1');
            await page.locator('input[name="year"]').fill('2027');
            await page.locator(`input[name="title[${LOC}]"]`).fill('Walk issue');
            await focusEnd(page, d);
            await L.paste(page, d, L.WORD, 'Word text');
            await L.shotEl(page, legacyBox(page, d), '07b-issue-word-paste');
            r.edited = await L.content(page, d);
            for (const c of ['showVolume', 'showNumber', 'showYear']) await page.locator(`form#issueForm input[name="${c}"]`).check().catch(() => {});
            await page.locator('form#issueForm button[id^="submitFormButton"]').click();
            await probe.idle(page);
            await page.waitForTimeout(1000);
            await L.shotPage(page, '07c-after-save');
            r.stored = probe.sql(app, `SELECT setting_value FROM issue_settings WHERE setting_name='description' AND locale='${LOC}' AND issue_id=(SELECT max(issue_id) FROM issues)`);
        });

        // 08 Legacy: the custom block manager's block window (image, source, fullscreen).
        if (want('08', app)) await L.step('08-custom-block-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/website`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Plugins'}).click().catch(() => page.locator('a').filter({hasText: /^Plugins$/}).first().click());
            await probe.idle(page);
            await page.locator('tr[id$="-row-customblockmanagerplugin"] a.show_extras').click();
            await page.getByRole('link', {name: 'Manage Custom Blocks', exact: true}).click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add Block', exact: true}).click();
            await probe.idle(page);
            const b = await waitEditor(page, `^blockContent-${LOC}`);
            r.editors = await L.editors(page);
            r.menuNormal = await menuRow(page, b);
            await L.shotEl(page, legacyBox(page, b), '08a-block-editor');
            await focusEnd(page, b);
            await page.keyboard.type('Block text with a link.');
            await linkViaDialog(page, b, 'a link', '/index.php/publicknowledge/about');
            await openAndCancel(page, b, 'Insert/edit image', '08b-block-image-dialog');
            const fsb = btn(page, b, 'Fullscreen');
            if (await fsb.count()) {
                await fsb.click(); await page.waitForTimeout(500);
                r.menuFullscreen = await menuRow(page, b);
                await L.shotPage(page, '08c-block-fullscreen');
                await page.locator('.tox-fullscreen [aria-label="Fullscreen"], .mce-fullscreen [aria-label="Fullscreen"]').first().click().catch(() => {});
                await page.waitForTimeout(500);
                r.menuAfterFullscreen = await menuRow(page, b);
            }
            r.edited = await L.content(page, b);
            await page.locator(`input[name="blockTitle[${LOC}]"], input[id^="blockTitle-${LOC}"]`).first().fill('Walk block').catch(() => {});
            await page.locator('input[name="blockName"]').fill('walkblock').catch(() => {});
            await page.locator('form#customBlockForm button[id^="submitFormButton"]').last().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM plugin_settings WHERE plugin_name LIKE 'walk%' AND setting_name='blockContent'`);
        });

        // 09 Legacy: the user profile's bio (Public tab).
        if (want('09', app)) await L.step('09-profile-bio-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/user/profile`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Public'}).click().catch(() => page.locator('a').filter({hasText: /^Public$/}).click());
            await probe.idle(page);
            const bio = await waitEditor(page, `^biography-${LOC}`);
            r.editors = await L.editors(page);
            await focusEnd(page, bio);
            await page.keyboard.type('Site admin bio with ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
            await page.keyboard.type('.');
            await L.shotPage(page, '09a-profile-public');
            r.edited = await L.content(page, bio);
            await page.locator('form#publicProfileForm button[id^="submitFormButton"]').click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_value FROM user_settings WHERE setting_name='biography' AND locale='${LOC}' AND user_id=(SELECT user_id FROM users WHERE username='admin')`);
        });

        // 11 Legacy: a new discussion's message (in a modal), with a bold word and a list.
        if (want('11', app)) await L.step('11-discussion-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/index/${app.name === 'ojs' ? 12 : 1}/${app.name === 'ojs' ? 3 : 1}`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add discussion'}).first().click();
            await probe.idle(page);
            const m = await waitEditor(page, '^comment');
            r.editors = await L.editors(page);
            await focusEnd(page, m);
            await page.keyboard.type('Discussion message, ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await L.shotPage(page, '11a-discussion-modal');
            r.edited = await L.content(page, m);
            await page.keyboard.press('Escape');
        });

        // 12 Legacy: Notify participants, the template's text set into the editor, then Insert Tag.
        if (want('12', app)) await L.step('12-notify-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/index/12/3`));
            await probe.idle(page);
            const row = page.locator('[id*="stageparticipantgrid"] tr.gridRow.has_extras').first();
            await row.locator('a.show_extras').click();
            await page.locator('[id*="stageparticipantgrid"]').getByRole('link', {name: 'Notify'}).first().click();
            await probe.idle(page);
            const m = await waitEditor(page, '^message');
            const sel = page.locator('select[name="template"]');
            if (await sel.count()) {
                const opts = await sel.locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
                if (opts.length) { await sel.selectOption(opts[0]); await probe.idle(page); await page.waitForTimeout(800); }
            }
            r.loaded = await L.content(page, m);
            await L.shotPage(page, '12a-notify-modal');
            await mark(page, m);
            const tag = btn(page, m, 'Insert Tag');
            if (await tag.count()) {
                await focusEnd(page, m);
                await tag.click();
                await page.waitForTimeout(500);
                await L.shotPage(page, '12b-insert-tag');
                const items = page.locator('.mce-floatpanel li a, .tox-menu .tox-collection__item');
                r.tagItems = (await items.allInnerTexts()).slice(0, 5);
                if (await items.count()) await items.first().click();
                await page.waitForTimeout(400);
                r.withTag = await L.content(page, m);
            }
            await page.keyboard.press('Escape');
        });

        // 13 Legacy: the decision modal (Accept Submission) on submission 7, the reviewer's comments
        // imported into the message (getContent then setContent of the whole message).
        if (want('13', app)) await L.step('13-decision-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/index/7/3`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Accept Submission'}).or(page.getByRole('button', {name: 'Accept Submission'})).first().click();
            await probe.idle(page);
            const m = await waitEditor(page, '^personalMessage');
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, m);
            await L.shotPage(page, '13a-decision-modal');
            const imp = page.getByRole('link', {name: /Add Reviews|Import Peer Reviews|reviews/i}).first();
            if (await imp.count()) { await imp.click(); await probe.idle(page); await page.waitForTimeout(1000); }
            r.withReviews = await L.content(page, m);
            await focusEnd(page, m);
            await page.keyboard.type(' Typed after the reviews with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            r.edited = await L.content(page, m);
            await L.shotPage(page, '13b-decision-reviews-imported');
            // Insert Tag (the pkpTags plugin): this field has variables
            await mark(page, m);
            const tag = btn(page, m, 'Insert Tag');
            if (await tag.count()) {
                await focusEnd(page, m);
                await tag.click();
                await page.waitForTimeout(500);
                await L.shotPage(page, '13c-insert-tag');
                const items = page.locator('.mce-floatpanel li a, .tox-menu .tox-collection__item');
                r.tagItems = (await items.allInnerTexts()).map((t) => t.trim()).slice(0, 8);
                if (await items.count()) await items.first().click();
                await page.waitForTimeout(400);
                r.withTag = await L.content(page, m);
                r.withTagRaw = await page.evaluate((id) => window.tinymce.get(id).getBody().innerHTML.slice(-400), m);
                await L.shotEl(page, legacyBox(page, m), '13d-tag-inserted');
            }
            await page.keyboard.press('Escape');
        });

        // 10 Legacy: the reviewer's step 3 comments, open (submission 12) and completed (submission 7).
        if (want('10', app)) await L.step('10-review-legacy', page, async (r) => {
            await probe.signIn(page, 'phudson', {contextPath: 'publicknowledge'});
            try {
            await page.goto(app.url(`${J}/reviewer/submission/12`));
            await probe.idle(page);
            const agree = page.locator('input[name="privacyConsent"]');
            if (await agree.count()) await agree.check();
            await page.getByRole('button', {name: /Accept Review/}).click().catch(() => {});
            await probe.idle(page);
            await page.getByRole('button', {name: /Continue to Step #3/}).click().catch(() => {});
            await probe.idle(page);
            const c = await waitEditor(page, '^comments');
            r.editorsOpen = await L.editors(page);
            await focusEnd(page, c);
            await page.keyboard.type('Review comment with a ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' word.');
            await L.shotPage(page, '10a-review-step3-open', {full: true});
            r.edited = await L.content(page, c);
            await page.goto(app.url(`${J}/reviewer/submission/7?step=3`));
            await probe.idle(page);
            await waitEditor(page, '^comments').catch(() => null);
            await page.waitForTimeout(1000);
            r.editorsClosed = await L.editors(page);
            // TinyMCE 7+ keeps a read-only body contenteditable and blocks the input instead: try typing
            const closed = await page.evaluate(() => window.tinymce.get().find((e) => /^comments$|^comments-/.test(e.id)).id);
            r.closedLoaded = await L.content(page, closed);
            await page.evaluate((id) => { const e = window.tinymce.get(id); e.getBody().focus(); }, closed);
            await page.frameLocator(`#${closed}_ifr`).locator('body').click().catch(() => {});
            await page.keyboard.type('TYPED');
            await page.keyboard.press('Enter');
            await page.waitForTimeout(400);
            r.closedAfterTyping = await L.content(page, closed);
            r.closedChanged = r.closedAfterTyping !== r.closedLoaded;
            r.closedTextarea = await page.locator(`#${closed}`).inputValue().catch(() => null);
            await L.shotPage(page, '10b-review-step3-completed', {full: true});
            } finally {
                await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});
            }
        });
    } finally {
        L.done(app);
        await close();
    }
});
