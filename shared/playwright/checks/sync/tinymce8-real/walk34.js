// TinyMCE 8 on stable-3_4_0, the real pages: the same walk before (5.10.9, pkp-lib#14066 applied) and
// after (the 8.12.0 port on top). Screenshots per feature, stored HTML per save, console errors per step.
//
//   STATE=before|after [ENGINE=chromium|firefox|webkit] [STEPS=01,02] PKP_E2E_LINE=stable-3_4_0 \
//     PROBE_FEATURE=tmce8-34 PROBE_AGENT=w node bin/probe.js ojs shared/playwright/checks/sync/tinymce8-real/walk34.js
//
// Starts from a freshly loaded 3.4 dataset fleet (fleet-prep --dataset 1 --reset) each time.
const {execSync} = require('child_process');
const path = require('path');
const probe = require('../../../probe');
const L = require('./lib');

const ONLY = process.env.STEPS ? process.env.STEPS.split(',') : null;
const J = '/index.php/publicknowledge';

function want(n) { return !ONLY || ONLY.includes(n); }

probe.forEachApp(async (app) => {
    // The context's settings table: OJS journal_settings, OMP press_settings, OPS server_settings.
    const [CS, CID] = {omp: ['press_settings', 'press_id'], ops: ['server_settings', 'server_id']}[app.name] || ['journal_settings', 'journal_id'];
    // Preconditions, the same for both states: announcements on, the custom block manager on.
    probe.sql(app, `INSERT INTO ${CS} (${CID}, locale, setting_name, setting_value) VALUES (1,'','enableAnnouncements','1') ON CONFLICT DO NOTHING`);
    probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('customblockmanagerplugin',1,'enabled','1','bool') ON CONFLICT DO NOTHING`);
    execSync(`rm -rf ${path.join(app.root, 'cache', 'opcache-ds1')}/* ${path.join(app.root, 'cache')}/fc-*.php`, {shell: '/bin/bash'});

    const {page, close} = await L.launchAny(app);
    try {
        await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});

        // 01 Masthead: the Vue FieldRichTextarea (iframe), full toolbar, dialogs, typing, links, paste, save.
        if (want('01')) await L.step('01-masthead', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            const about = await L.waitEditor(page, '^masthead-about-control-en$');
            const team = await L.waitEditor(page, '^masthead-editorialTeam-control-en$');
            const desc = await L.waitEditor(page, '^masthead-description-control-en$');
            r.editors = await L.editors(page);
            await L.shotEl(page, L.fieldOf(page, desc), '01a-summary-field');
            await L.shotEl(page, L.fieldOf(page, about), '01b-about-field-empty');
            // typing: paragraphs, bold, italic, superscript, a list
            await L.focusEnd(page, about);
            await page.keyboard.type('First paragraph with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
            await page.keyboard.type(' text.');
            await page.keyboard.press('Enter');
            await page.keyboard.type('Links: relative here, root here, absolute here.');
            await page.keyboard.press('Enter');
            await L.button(page, about, 'Bullet list').click().catch(() => {});
            await page.keyboard.type('item one'); await page.keyboard.press('Enter'); await page.keyboard.type('item two');
            await L.linkViaDialog(page, about, 'relative here', 'about/submissions', '01c-link-dialog');
            await L.linkViaDialog(page, about, 'root here', `${J}/about/contact`);
            await L.linkViaDialog(page, about, 'absolute here', 'https://example.org/x');
            await L.shotEl(page, L.fieldOf(page, about), '01d-about-field-typed');
            r.aboutTyped = await L.content(page, about);
            await L.openAndCancel(page, about, 'Insert/edit image', '01e-image-dialog');
            await L.openAndCancel(page, about, 'Source code', '01f-source-dialog');
            // paste: Word into Editorial Team, Google Docs into the summary
            await L.focusEnd(page, team);
            await L.paste(page, team, L.WORD, 'Word text');
            await L.shotEl(page, L.fieldOf(page, team), '01g-team-word-paste');
            r.teamPasted = await L.content(page, team);
            await L.focusEnd(page, desc);
            await L.paste(page, desc, L.GDOCS, 'Bold heading');
            await L.shotEl(page, L.fieldOf(page, desc), '01h-summary-gdocs-paste');
            r.descPasted = await L.content(page, desc);
            // save
            const saved = probe.waitForSave(page, '/contexts/1');
            await page.locator('#masthead').getByRole('button', {name: 'Save', exact: true}).click();
            r.saveStatus = (await saved).status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM ${CS} WHERE ${CID}=1 AND locale='en' AND setting_name IN ('about','editorialTeam','description') ORDER BY 1`);
            // reload: the stored HTML back in the editor
            await page.reload(); await probe.idle(page);
            const about2 = await L.waitEditor(page, '^masthead-about-control-en$');
            await L.shotEl(page, L.fieldOf(page, about2), '01i-about-field-reloaded');
            r.aboutReloaded = await L.content(page, about2);
            // French tab of the same field
            await page.locator('#masthead').getByRole('button', {name: 'French'}).first().click().catch(() => {});
            await page.waitForTimeout(500);
            await L.shotPage(page, '01j-masthead-french');
            // reader side
            await page.goto(app.url(`${J}/about`)); await probe.idle(page);
            await L.shotPage(page, '01k-reader-about', {full: true});
            await page.goto(app.url(`${J}/about/editorialTeam`)); await probe.idle(page);
            await L.shotPage(page, '01l-reader-editorial-team', {full: true});
            r.readerLinks = await page.goto(app.url(`${J}/about`)).then(() => page.evaluate(() => [...document.querySelectorAll('.page_about a')].map((a) => a.getAttribute('href'))));
        });

        // 02 Emails: a template's body is FieldPreparedContent (Insert Content, {$variable} chips).
        if (want('02')) await L.step('02-email-template', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/manageEmails`));
            await probe.idle(page);
            await L.shotPage(page, '02a-manage-emails');
            const row = page.locator('.listPanel__item').filter({hasText: 'Submission Confirmation'}).first();
            await row.getByRole('button', {name: /Edit/}).first().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            await L.shotPage(page, '02b-mailable-modal');
            const body = await L.waitEditor(page, 'body-control-en$');
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, body);
            await L.shotEl(page, L.fieldOf(page, body), '02c-template-body');
            await L.focusEnd(page, body);
            await page.keyboard.press('Enter');
            await page.keyboard.type('Added line, see ');
            const ins = page.locator(`[data-probe-ed="${body}"]`).getByRole('button', {name: 'Insert Content'});
            if (await ins.count()) {
                await ins.click();
                await page.waitForTimeout(800);
                await L.shotPage(page, '02d-insert-content');
                await page.getByRole('button', {name: 'Insert', exact: true}).nth(1).click();
                await page.waitForTimeout(500);
            }
            await L.focusEnd(page, body);
            await page.keyboard.type(' and a link.');
            await L.linkViaDialog(page, body, 'a link', '{$authorSubmissionUrl}');
            await L.shotEl(page, L.fieldOf(page, body), '02e-template-body-edited');
            r.edited = await L.content(page, body);
            const form = page.locator('form').filter({has: page.locator(`[data-probe-ed="${body}"]`)}).last();
            const saved = probe.waitForSave(page, '/emailTemplates', {method: 'POST'}).catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved;
            r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT t.email_key, s.setting_value FROM email_templates t JOIN email_templates_settings s ON s.email_id=t.email_id WHERE s.setting_name='body' AND s.locale='en' ORDER BY t.email_id DESC LIMIT 1`);
            await L.shotPage(page, '02f-after-save');
        });

        // 03 Announcements: FieldRichTextarea in a modal.
        if (want('03')) await L.step('03-announcement', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/announcements`));
            await probe.idle(page);
            await page.getByRole('button', {name: 'Add Announcement'}).first().click();
            await probe.idle(page);
            const d = await L.waitEditor(page, 'description-control-en$');
            const ds = await L.waitEditor(page, 'descriptionShort-control-en$');
            await page.locator('input[id*="title-control-en"]').first().fill('TinyMCE walk announcement');
            await L.focusEnd(page, ds);
            await page.keyboard.type('Short text for the list.');
            await L.focusEnd(page, d);
            await page.keyboard.type('Full text with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a root link.');
            await L.linkViaDialog(page, d, 'a root link', '/index.php/publicknowledge/issue/archive');
            await L.shotPage(page, '03a-announcement-modal');
            r.edited = await L.content(page, d);
            const saved = probe.waitForSave(page, '/announcements', {method: 'POST'}).catch(() => null);
            await page.locator('.modal, [role="dialog"]').last().getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved; r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM announcement_settings WHERE locale='en' AND setting_name IN ('description','descriptionShort') AND announcement_id=(SELECT max(announcement_id) FROM announcements)`);
            await page.goto(app.url(`${J}/announcement`)); await probe.idle(page);
            await L.shotPage(page, '03b-reader-announcements', {full: true});
        });

        // 04 Publication: the one-line title (FieldRichText) and the abstract.
        if (want('04')) await L.step('04-publication-title-abstract', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/access/12`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Publication'}).first().click().catch(() => page.locator('a,button').filter({hasText: /^Publication$/}).first().click());
            await probe.idle(page);
            const title = await L.waitEditor(page, 'titleAbstract-title-control-en$');
            const abs = await L.waitEditor(page, 'titleAbstract-abstract-control-en$');
            r.editors = await L.editors(page);
            await L.shotEl(page, L.fieldOf(page, title), '04a-title-field');
            await L.shotEl(page, L.fieldOf(page, abs), '04b-abstract-field');
            // title: italic word, then a paste of two paragraphs
            await L.focusEnd(page, title);
            await page.keyboard.type(' in ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('Bos taurus'); await page.keyboard.press('Control+i');
            await L.paste(page, title, '<p>Pasted <strong>one</strong></p><p>pasted two</p>', 'Pasted one\npasted two');
            await L.shotEl(page, L.fieldOf(page, title), '04c-title-edited');
            r.titleEdited = await L.content(page, title);
            await L.focusEnd(page, abs);
            await L.paste(page, abs, L.WORD, 'Word text');
            await L.shotEl(page, L.fieldOf(page, abs), '04d-abstract-word-paste');
            r.absEdited = await L.content(page, abs);
            const form = page.locator('form').filter({has: page.locator(`[data-probe-ed="${title}"]`)}).last();
            const saved = probe.waitForSave(page, '/publications/').catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const s = await saved; r.saveStatus = s && s.status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM publication_settings WHERE locale='en' AND setting_name IN ('title','abstract') AND publication_id=(SELECT current_publication_id FROM submissions WHERE submission_id=12)`);
            await L.shotPage(page, '04e-after-save');
        });

        // 05 A decision's email: the Composer (toolbar with Attach Files, Insert Content), on Accept Submission.
        if (want('05')) await L.step('05-decision-composer', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/access/12`));
            await probe.idle(page);
            await page.getByRole('button', {name: 'Accept Submission'}).or(page.getByRole('link', {name: 'Accept Submission'})).first().click();
            await page.waitForURL(/\/decision\//, {timeout: 60_000});
            await probe.idle(page);
            const ed = await L.waitEditor(page, 'emailComposer|composer|body', 60_000);
            r.editors = await L.editors(page);
            r.loaded = await L.content(page, ed);
            await L.shotPage(page, '05a-decision-page');
            const box = page.locator(`[data-probe-ed="${ed}"]`).locator('xpath=ancestor::*[contains(@class,"composer")][1]');
            await L.shotEl(page, (await box.count()) ? box : page.locator(`[data-probe-ed="${ed}"]`), '05b-composer');
            await L.focusEnd(page, ed);
            await page.keyboard.press('Enter');
            await page.keyboard.type('Typed in the composer with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' text.');
            await L.linkViaDialog(page, ed, 'text', 'about/submissions');
            await L.shotEl(page, (await box.count()) ? box : page.locator(`[data-probe-ed="${ed}"]`), '05c-composer-typed');
            const attach = L.button(page, ed, 'Attach Files');
            if (await attach.count()) { await attach.click(); await page.waitForTimeout(1000); await L.shotPage(page, '05d-attach-files'); await page.keyboard.press('Escape'); }
            r.edited = await L.content(page, ed);
        });

        // 06 Legacy: a new section (Section Policy, multilingual, in a modal).
        if (want('06')) await L.step('06-section-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Sections'}).click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Section'}).click();
            await probe.idle(page);
            const pol = await L.waitEditor(page, '^policy-en');
            r.editors = await L.editors(page);
            await L.shotPage(page, '06a-section-modal');
            await page.locator('input[name="title[en]"]').fill('TinyMCE walk section');
            await page.locator('input[name="abbrev[en]"]').fill('TWS');
            await L.focusEnd(page, pol);
            await page.keyboard.type('Policy with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a relative link.');
            await L.linkViaDialog(page, pol, 'a relative link', 'about/submissions', '06b-legacy-link-dialog');
            await L.shotEl(page, page.locator(`[data-probe-ed="${pol}"]`), '06c-policy-typed');
            r.edited = await L.content(page, pol);
            // the French box (a pop-over in the legacy multilingual field)
            const fr = await page.evaluate(() => window.tinymce.get().map((e) => e.id).find((i) => /^policy-fr_CA/.test(i)));
            r.frEditor = fr || null;
            await L.openAndCancel(page, pol, 'Source code', '06d-legacy-source-dialog');
            await page.locator('form[id="sectionForm"] button[id^="submitFormButton"]').click();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_value FROM section_settings WHERE setting_name='policy' AND locale='en' AND section_id=(SELECT max(section_id) FROM sections)`);
            await L.shotPage(page, '06e-after-save');
        });

        // 07 Legacy: a new issue's description.
        if (want('07')) await L.step('07-issue-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/manageIssues`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Issue'}).first().click();
            await probe.idle(page);
            const d = await L.waitEditor(page, '^description-en');
            r.editors = await L.editors(page);
            await L.shotPage(page, '07a-issue-modal');
            await page.locator('input[name="volume"]').fill('9');
            await page.locator('input[name="number"]').fill('1');
            await page.locator('input[name="year"]').fill('2027');
            await page.locator('input[name="title[en]"]').fill('Walk issue');
            await L.focusEnd(page, d);
            await L.paste(page, d, L.WORD, 'Word text');
            await L.shotEl(page, page.locator(`[data-probe-ed="${d}"]`), '07b-issue-word-paste');
            r.edited = await L.content(page, d);
            for (const c of ['showVolume', 'showNumber', 'showYear']) await page.locator(`form#issueForm input[name="${c}"]`).check().catch(() => {});
            await page.locator('form#issueForm button[id^="submitFormButton"]').click();
            await probe.idle(page);
            await page.waitForTimeout(1000);
            await L.shotPage(page, '07c-after-save');
            r.stored = probe.sql(app, `SELECT setting_value FROM issue_settings WHERE setting_name='description' AND locale='en' AND issue_id=(SELECT max(issue_id) FROM issues)`);
        });

        // 08 Legacy: the custom block manager's block window (image, source, fullscreen).
        if (want('08')) await L.step('08-custom-block-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/website`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Plugins'}).click();
            await probe.idle(page);
            await page.locator('tr[id$="-row-customblockmanagerplugin"] a.show_extras').click();
            await page.getByRole('link', {name: 'Manage Custom Blocks', exact: true}).click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add Block', exact: true}).click();
            await probe.idle(page);
            const b = await L.waitEditor(page, '^blockContent-en');
            r.editors = await L.editors(page);
            await L.shotEl(page, page.locator(`[data-probe-ed="${b}"]`), '08a-block-editor');
            await L.focusEnd(page, b);
            await page.keyboard.type('Block text with a link.');
            await L.linkViaDialog(page, b, 'a link', '/index.php/publicknowledge/about');
            await L.openAndCancel(page, b, 'Insert/edit image', '08b-block-image-dialog');
            const fsb = L.button(page, b, 'Fullscreen');
            if (await fsb.count()) {
                await fsb.click(); await page.waitForTimeout(500);
                await L.shotPage(page, '08c-block-fullscreen');
                await page.keyboard.press('Control+Shift+F').catch(() => {});
                await page.locator('.tox-fullscreen button[aria-label="Fullscreen"], .mce-fullscreen [aria-label="Fullscreen"]').first().click().catch(() => {});
                await page.waitForTimeout(500);
            }
            r.edited = await L.content(page, b);
            await page.locator('input[name="blockTitle[en]"], input[id^="blockTitle-en"]').first().fill('Walk block').catch(() => {});
            await page.locator('input[name="blockName"]').fill('walkblock').catch(() => {});
            await page.locator('form#customBlockForm button[id^="submitFormButton"], [role="dialog"] button:has-text("Save")').last().click();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM plugin_settings WHERE plugin_name LIKE 'walk%' OR (plugin_name='customblockmanagerplugin' AND setting_name='blocks')`);
        });

        // 09 Legacy: the user profile's bio (Public tab).
        if (want('09')) await L.step('09-profile-bio-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/user/profile`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Public'}).click().catch(() => page.locator('a').filter({hasText: /^Public$/}).click());
            await probe.idle(page);
            const bio = await L.waitEditor(page, '^biography-en');
            r.editors = await L.editors(page);
            await L.focusEnd(page, bio);
            await page.keyboard.type('Site admin bio with ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
            await page.keyboard.type('.');
            await L.shotPage(page, '09a-profile-public');
            r.edited = await L.content(page, bio);
            await page.locator('form#publicProfileForm button[id^="submitFormButton"]').click();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_value FROM user_settings WHERE setting_name='biography' AND locale='en' AND user_id=(SELECT user_id FROM users WHERE username='admin')`);
        });

        // 11 Legacy: a new discussion's message (in a modal).
        if (want('11')) await L.step('11-discussion-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/index/12/3`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add discussion'}).first().click();
            await probe.idle(page);
            const m = await L.waitEditor(page, '^comment');
            r.editors = await L.editors(page);
            await L.focusEnd(page, m);
            await page.keyboard.type('Discussion message, ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await L.shotPage(page, '11a-discussion-modal');
            r.edited = await L.content(page, m);
            await page.keyboard.press('Escape');
        });

        // 12 Legacy: Notify participants, the template's text set into the editor.
        if (want('12')) await L.step('12-notify-legacy', page, async (r) => {
            await page.goto(app.url(`${J}/workflow/index/12/3`));
            await probe.idle(page);
            const row = page.locator('[id*="stageparticipantgrid"] tr.gridRow.has_extras').first();
            await row.locator('a.show_extras').click();
            await page.locator('[id*="stageparticipantgrid"]').getByRole('link', {name: 'Notify'}).first().click();
            await probe.idle(page);
            const m = await L.waitEditor(page, '^message');
            const sel = page.locator('select[name="template"]');
            if (await sel.count()) {
                const opts = await sel.locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean));
                if (opts.length) { await sel.selectOption(opts[0]); await probe.idle(page); await page.waitForTimeout(800); }
            }
            await L.shotPage(page, '12a-notify-modal');
            r.loaded = await L.content(page, m);
            await page.keyboard.press('Escape');
        });

        // 10 Legacy: the reviewer's step 3 comments, open (submission 12) and completed (submission 7).
        if (want('10')) await L.step('10-review-legacy', page, async (r) => {
            await probe.signIn(page, 'phudson', {contextPath: 'publicknowledge'});
            await page.goto(app.url(`${J}/reviewer/submission/12`));
            await probe.idle(page);
            const agree = page.locator('input[name="privacyConsent"]');
            if (await agree.count()) await agree.check();
            await page.getByRole('button', {name: /Accept Review/}).click().catch(() => {});
            await probe.idle(page);
            await page.getByRole('button', {name: /Continue to Step #3/}).click().catch(() => {});
            await probe.idle(page);
            const c = await L.waitEditor(page, '^comments');
            r.editorsOpen = await L.editors(page);
            await L.focusEnd(page, c);
            await page.keyboard.type('Review comment with a ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' word.');
            await L.shotPage(page, '10a-review-step3-open', {full: true});
            r.edited = await L.content(page, c);
            await page.goto(app.url(`${J}/reviewer/submission/7?step=3`));
            await probe.idle(page);
            await L.waitEditor(page, '^comments').catch(() => null);
            await page.waitForTimeout(1000);
            r.editorsClosed = await L.editors(page);
            await L.shotPage(page, '10b-review-step3-completed', {full: true});
            await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});
        });
    } finally {
        L.done(app);
        await close();
    }
});
