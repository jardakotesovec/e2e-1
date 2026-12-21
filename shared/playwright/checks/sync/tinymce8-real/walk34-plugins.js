// TinyMCE 8 on stable-3_4_0, the gallery plugins that use a rich-text editor: the same walk before
// (5.10.9, pkp-lib#14066 applied) and after (the 8.12.0 port on top), on the 3.4 OJS dataset fleet.
//
//   STATE=before|after [ENGINE=chromium|firefox] [STEPS=P1,P2] PKP_E2E_LINE=stable-3_4_0 \
//     PROBE_FEATURE=tmce8-34 PROBE_AGENT=wp node bin/probe.js ojs shared/playwright/checks/sync/tinymce8-real/walk34-plugins.js
//
// Preconditions: a freshly loaded 3.4 dataset fleet (fleet-prep --dataset 1 --reset), and the plugins'
// gallery releases for 3.4 copied into the checkout:
// - P1-P8, pkp's: plugins/generic/{textEditorExtras,browseBySection,sword,authorRequirements,openid},
//   plugins/importexport/quickSubmit (staticPages is bundled);
// - P9-P13, third-party gallery releases (harness.md "The plugin sandbox": a listed release needs no
//   sandbox): plugins/generic/{dataverse,customQuestions,plumAnalytics}, plugins/themes/{material,
//   ammoniteTheme}, and ammonite's parent plugins/themes/healthSciences (pkp).
// The walk installs the version rows of those present (lib/pkp/tools/installPluginVersion.php, which also
// runs their migrations), enables them for publicknowledge, configures dataverse against a closed local
// port and sets [security] api_key_secret in the fleet's config. The browser refuses every request to a
// host other than 127.0.0.1 and records it (facts.blockedHosts). P6 (openid) runs last: it takes the
// login page over.
const {execSync, execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const probe = require('../../../probe');
const L = require('./lib');

const ONLY = process.env.STEPS ? process.env.STEPS.split(',') : null;
const J = '/index.php/publicknowledge';
const PHP = process.env.PKP_E2E_PLUGIN_PHP || '/usr/bin/php8.2';

const PLUGINS = ['generic/textEditorExtras', 'importexport/quickSubmit', 'generic/browseBySection', 'generic/sword',
    'generic/authorRequirements', 'generic/openid',
    // third-party gallery releases for 3.4 (P9-P13), and ammonite's parent theme (pkp/healthSciences)
    'generic/dataverse', 'generic/customQuestions', 'generic/plumAnalytics', 'themes/material', 'themes/ammoniteTheme', 'themes/healthSciences'];
const ENABLE = ['texteditorextrasplugin', 'browsebysectionplugin', 'swordplugin', 'authorrequirementsplugin', 'openidplugin', 'staticpagesplugin',
    'dataverseplugin', 'customquestionsplugin', 'plumanalyticsplugin', 'materialthemeplugin', 'ammonitethemeplugin', 'healthsciencesthemeplugin'];
// customQuestions' version.xml names no <class>, which installPluginVersion.php needs to run its migration: a copy that does
const DESCRIPTOR_CLASS = {'generic/customQuestions': 'CustomQuestionsPlugin'};
// dataverse is configured against a closed local port, so every call it makes to a Dataverse server fails on this machine
// (the plugin wants an https URL: getDataverseServerUrl() matches /https:\/\/…/ and fails the workflow page otherwise)
const DATAVERSE_URL = 'https://127.0.0.1:9/dataverse/walk';
const ADDITIONS = {masthead: {description: ['code', 'image', 'table'], about: ['code', 'image', 'table']}, titleAbstract: {abstract: ['code', 'table']}};

function want(n) { return !ONLY || ONLY.includes(n); }
function q(s) { return `'${String(s).replace(/'/g, "''")}'`; }
function clearCaches(app) {
    execSync(`rm -rf ${path.join(app.root, 'cache', 'opcache-ds1')}/* ${path.join(app.root, 'cache')}/fc-*.php`, {shell: '/bin/bash'});
}

// The table: the toolbar's Table menu and its grid picker (2 columns, 2 rows), or execCommand when the
// picker is not there. Returns which way it went.
async function insertTable(page, id, pickerShot) {
    await L.mark(page, id);
    const how = {};
    const b = L.button(page, id, 'Table');
    if (await b.count()) {
        await b.click();
        const menu = page.locator('.tox-menu, .tox-collection--list').last();
        await menu.waitFor({timeout: 5000}).catch(() => {});
        const picker = page.locator('.tox-insert-table-picker').last();
        if (!(await picker.count())) {
            const item = page.locator('.tox-collection__item').filter({hasText: /^Table$/}).first();
            if (await item.count()) { await item.hover(); await page.waitForTimeout(300); }
        }
        if (await picker.count()) {
            // the picker is a 10x10 grid; the 12th cell is row 2, column 2
            const cell = picker.locator('> div').nth(11);
            await cell.hover();
            await page.waitForTimeout(300);
            how.pickerLabel = await picker.locator('.tox-insert-table-picker__label').textContent().catch(() => null);
            how.cellLabel = await cell.getAttribute('aria-label').catch(() => null);
            if (pickerShot) await L.shotEl(page, page.locator('.tox-menu').last(), pickerShot);
            await cell.click();
            how.method = 'toolbar Table menu, grid picker 2x2';
        }
        await page.keyboard.press('Escape').catch(() => {});
    }
    const n = await page.evaluate((id) => window.tinymce.get(id).getBody().querySelectorAll('table').length, id);
    if (!n) {
        await page.evaluate((id) => window.tinymce.get(id).execCommand('mceInsertTable', false, {rows: 2, columns: 2}), id);
        how.method = 'execCommand mceInsertTable {rows: 2, columns: 2}';
    }
    // the caret into the first cell, then two cells typed
    await page.evaluate((id) => {
        const e = window.tinymce.get(id);
        const tables = e.getBody().querySelectorAll('table');
        const td = tables[tables.length - 1].querySelector('td');
        e.focus();
        e.selection.setCursorLocation(td, 0);
    }, id);
    await page.keyboard.type('cell A1');
    await page.keyboard.press('Tab');
    await page.keyboard.type('cell B1');
    how.tables = await page.evaluate((id) => [...window.tinymce.get(id).getBody().querySelectorAll('table')].map((t) => `${t.rows.length}x${t.rows[0] ? t.rows[0].cells.length : 0}`), id);
    return how;
}

// The toolbar's button labels (aria-label) of an editor.
async function toolbarLabels(page, id) {
    await L.mark(page, id);
    return page.locator(`[data-probe-ed="${id}"] .tox-tbtn[aria-label], [data-probe-ed="${id}"] .tox-split-button[aria-label]`)
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
}

// The Vue field's toolbar may live outside the editor's container (FieldRichTextarea's own toolbar div).
async function vueToolbarLabels(page, id) {
    return page.evaluate((id) => {
        const c = window.tinymce.get(id).getContainer();
        const f = c.closest('.pkpFormField') || c.parentElement;
        return [...f.querySelectorAll('.tox-toolbar button[aria-label], .tox-toolbar [role="button"][aria-label], .tox-tbtn[aria-label]')]
            .map((e) => e.getAttribute('aria-label')).filter((v, i, a) => a.indexOf(v) === i);
    }, id);
}

async function editorFacts(page, id) {
    return page.evaluate((id) => {
        const e = window.tinymce.get(id);
        const opt = (n) => (e.options ? e.options.get(n) : e.settings[n]);
        const plugins = Object.keys(e.plugins || {}).sort();
        return {id: e.id.replace(/-[0-9a-f]{12,}$/, ''), plugins, toolbar: opt('toolbar'), version: `${window.tinymce.majorVersion}.${window.tinymce.minorVersion}`};
    }, id);
}

// A plugin's Settings link in Settings › Website › Plugins.
async function openPluginSettings(page, app, cls) {
    await page.goto(app.url(`${J}/management/settings/website`));
    await probe.idle(page);
    await page.getByRole('tab', {name: 'Plugins'}).click();
    await probe.idle(page);
    await page.locator(`tr[id$="-row-${cls}"] a.show_extras`).first().click();
    await page.locator(`tr[id$="-row-${cls}-control-row"]`).getByRole('link', {name: 'Settings', exact: true}).first().click();
    await probe.idle(page);
}

// The Publication tab of a submission, then one of its own tabs.
async function publicationTab(page, app, id, tab) {
    await page.goto(app.url(`${J}/workflow/access/${id}`));
    await probe.idle(page);
    await page.getByRole('tab', {name: 'Publication'}).first().click().catch(() => page.locator('a,button').filter({hasText: /^Publication$/}).first().click());
    await probe.idle(page);
    // dataverse's "repository is temporarily unavailable" dialog (its server is a closed port here)
    await page.waitForTimeout(1000);
    const ok = page.locator('.v--modal-box').getByRole('button', {name: 'OK', exact: true});
    if (await ok.count()) { await ok.first().click(); await page.waitForTimeout(300); }
    if (tab) { await page.getByRole('tab', {name: tab}).first().click(); await probe.idle(page); }
}

// A Vue modal by name: the page's own button when it is enabled, else the root component's $modal (the button is
// disabled while the plugin cannot reach its server, which on this machine it never can).
async function showModal(page, buttonName, modalName) {
    const b = page.getByRole('button', {name: buttonName}).first();
    if ((await b.count()) && (await b.isEnabled())) { await b.click(); return 'the page button'; }
    await page.evaluate((n) => window.pkp.registry._instances.app.$modal.show(n), modalName);
    return `$modal.show('${modalName}') (the button is disabled: ${await b.count() ? 'dataverseIsUnavailable' : 'absent'})`;
}

// The first initialized editor inside a container.
async function editorIn(page, selector, timeout = 30_000) {
    const id = await page.waitForFunction((sel) => {
        const e = (window.tinymce ? window.tinymce.get() : []).find((x) => x.initialized && x.getContainer() && x.getContainer().closest(sel) && x.getContainer().offsetParent !== null);
        return e ? e.id : null;
    }, selector, {timeout}).then((h) => h.jsonValue());
    await L.mark(page, id);
    return id;
}

function setTheme(app, dir) {
    probe.sql(app, `UPDATE journal_settings SET setting_value=${q(dir)} WHERE journal_id=1 AND setting_name='themePluginPath'`);
    clearCaches(app);
}

async function typeBold(page, id, before, word, after) {
    await L.focusEnd(page, id);
    await page.keyboard.type(before);
    await page.keyboard.press('Control+b'); await page.keyboard.type(word); await page.keyboard.press('Control+b');
    await page.keyboard.type(after);
}

probe.forEachApp(async (app) => {
    // Preconditions, the same for both states: the plugins' version rows, each enabled for publicknowledge.
    const pre = {};
    for (const p of PLUGINS) {
        if (!fs.existsSync(path.join(app.root, 'plugins', p, 'version.xml'))) { pre[p] = 'not copied in'; continue; }
        let descriptor = `plugins/${p}/version.xml`;
        if (DESCRIPTOR_CLASS[p]) {
            const xml = fs.readFileSync(path.join(app.root, descriptor), 'utf8');
            descriptor = `plugins/${p}/.walk-version.xml`;
            fs.writeFileSync(path.join(app.root, descriptor), xml.replace('</version>', `    <class>${DESCRIPTOR_CLASS[p]}</class>\n</version>`));
        }
        try {
            execFileSync(PHP, ['lib/pkp/tools/installPluginVersion.php', descriptor],
                {cwd: app.root, env: {...process.env, PKP_CONFIG_FILE: path.resolve(app.root, 'config.test.ds1.inc.php')}, stdio: 'pipe'});
            pre[p] = 'ok';
        } catch (e) {
            // quickSubmit's version.xml has no <class>: the tool inserts the version row, then fails to build the class name
            pre[p] = `exit ${e.status}: ${String(e.stderr || '').split('\n')[0].slice(0, 160)}`;
        }
    }
    pre.versions = probe.sql(app, `SELECT product_type, product, major||'.'||minor||'.'||revision||'.'||build FROM versions WHERE current=1 AND product IN ('textEditorExtras','quickSubmit','browseBySection','sword','authorRequirements','openid','staticPages','dataverse','customQuestions','plumAnalytics','material','ammoniteTheme','healthSciences') ORDER BY 2`);
    for (const p of ENABLE) {
        probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES (${q(p)},1,'enabled','1','bool') ON CONFLICT DO NOTHING`);
    }
    probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('texteditorextrasplugin',1,'additions',${q(JSON.stringify(ADDITIONS))},'object') ON CONFLICT DO NOTHING`);
    probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('authorrequirementsplugin',1,'emailOptional','1','bool') ON CONFLICT DO NOTHING`);
    probe.sql(app, `INSERT INTO journal_settings (journal_id, locale, setting_name, setting_value) VALUES (1,'','requireAuthorCompetingInterests','1') ON CONFLICT DO NOTHING`);
    // dataverse: a configuration (three settings make hasConfiguration() true), pointing at a closed local port
    const dv = {dataverseUrl: [DATAVERSE_URL, 'string'], apiToken: ['walk-token', 'string'], termsOfUse: [JSON.stringify({en: 'https://example.org/terms'}), 'object']};
    for (const [k, [v, t]] of Object.entries(dv)) {
        probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('dataverseplugin',1,${q(k)},${q(v)},${q(t)}) ON CONFLICT DO NOTHING`);
    }
    // customQuestions' migration stops at its third table on PostgreSQL: it names a unique index
    // custom_question_responses_pkey, the name PostgreSQL already gave the table's primary key. The walk creates that
    // table itself (the same columns, the unique index under another name) so the answers can be saved.
    if (fs.existsSync(path.join(app.root, 'plugins/generic/customQuestions')) && !probe.sql(app, `SELECT to_regclass('custom_question_responses')`)) {
        probe.sql(app, `CREATE TABLE custom_question_responses (custom_question_response_id bigserial PRIMARY KEY, custom_question_id bigint NOT NULL REFERENCES custom_questions (custom_question_id) ON DELETE CASCADE, submission_id bigint NOT NULL REFERENCES submissions (submission_id) ON DELETE CASCADE, response_type varchar(6), response_value text, CONSTRAINT custom_question_responses_walk_unique UNIQUE (custom_question_id, submission_id))`);
        pre.customQuestionResponses = 'created by the walk (the plugin migration fails on PostgreSQL)';
    }
    // dataverse stores its API token encrypted and refuses its settings form without [security] api_key_secret,
    // empty in the dataset's config (harness.md "Dataset fleets": a walk sets such a value after each reset)
    const cfg = path.resolve(app.root, 'config.test.ds1.inc.php');
    fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/^api_key_secret = ""$/m, 'api_key_secret = "walk-34-plugins-secret-0123456789abcdef"'));
    pre.apiKeySecret = /^api_key_secret = "walk/m.test(fs.readFileSync(cfg, 'utf8'));
    clearCaches(app);
    L.facts.preconditions = pre;

    const {page, close} = await L.launchAny(app);
    const blocked = new Set();
    L.facts.blockedHosts = blocked;
    await page.context().route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (['127.0.0.1', 'localhost'].includes(u.hostname) || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
        blocked.add(u.host);
        return route.abort();
    });
    try {
        await probe.signIn(page, 'admin', {contextPath: 'publicknowledge'});

        // P1 textEditorExtras: code, image, table added from PHP to the masthead's summary and About, and the abstract.
        if (want('P1')) await L.step('P1-textEditorExtras', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            const desc = await L.waitEditor(page, '^masthead-description-control-en$');
            const about = await L.waitEditor(page, '^masthead-about-control-en$');
            r.editors = await L.editors(page);
            r.facts = [await editorFacts(page, desc), await editorFacts(page, about)];
            r.toolbarDesc = await vueToolbarLabels(page, desc);
            r.toolbarAbout = await vueToolbarLabels(page, about);
            await L.focusEnd(page, desc);
            await L.shotEl(page, L.fieldOf(page, desc), 'P1a-summary-toolbar');
            await L.focusEnd(page, about);
            await L.shotEl(page, L.fieldOf(page, about), 'P1b-about-toolbar');
            // a 2x2 table in the summary, two cells typed
            await L.focusEnd(page, desc);
            await page.keyboard.type('Summary with a table:');
            await page.keyboard.press('Enter');
            r.tableDesc = await insertTable(page, desc, 'P1c0-table-picker');
            await L.shotEl(page, L.fieldOf(page, desc), 'P1c-summary-table');
            // the table's own contextual toolbar / the table properties dialog
            const props = L.button(page, desc, 'Table properties');
            if (await props.count()) {
                await props.click();
                const dlg = page.locator('.tox-dialog').last();
                await dlg.waitFor({timeout: 5000}).then(async () => {
                    await L.shotEl(page, dlg, 'P1d-table-properties');
                    await dlg.getByRole('button', {name: 'Cancel', exact: true}).click();
                    await dlg.waitFor({state: 'detached'});
                    r.tableProps = 'opened';
                }).catch((e) => { r.tableProps = `no dialog: ${String(e.message).slice(0, 120)}`; });
            } else r.tableProps = 'no Table properties button';
            r.descTyped = await L.content(page, desc);
            // the source dialog the plugin adds to the summary
            r.sourceDesc = await L.openAndCancel(page, desc, 'Source code', 'P1e-summary-source-dialog');
            // a table in About (code and image were already there; the plugin adds only the table)
            await L.focusEnd(page, about);
            r.tableAbout = await insertTable(page, about);
            r.aboutTyped = await L.content(page, about);
            await L.shotEl(page, L.fieldOf(page, about), 'P1f-about-table');
            const saved = probe.waitForSave(page, '/contexts/1');
            await page.locator('#masthead').getByRole('button', {name: 'Save', exact: true}).click();
            r.saveStatus = (await saved).status();
            await probe.idle(page);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM journal_settings WHERE journal_id=1 AND locale='en' AND setting_name IN ('about','description') ORDER BY 1`);
            await page.reload(); await probe.idle(page);
            const desc2 = await L.waitEditor(page, '^masthead-description-control-en$');
            r.descReloaded = await L.content(page, desc2);
            await L.shotEl(page, L.fieldOf(page, desc2), 'P1g-summary-reloaded');

            // the abstract on submission 12's Publication tab
            await page.goto(app.url(`${J}/workflow/access/12`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Publication'}).first().click().catch(() => page.locator('a,button').filter({hasText: /^Publication$/}).first().click());
            await probe.idle(page);
            const abs = await L.waitEditor(page, 'titleAbstract-abstract-control-en$');
            r.factsAbs = await editorFacts(page, abs);
            r.toolbarAbs = await vueToolbarLabels(page, abs);
            await L.focusEnd(page, abs);
            await L.shotEl(page, L.fieldOf(page, abs), 'P1h-abstract-toolbar');
            await page.keyboard.press('Enter');
            r.tableAbs = await insertTable(page, abs);
            await L.shotEl(page, L.fieldOf(page, abs), 'P1i-abstract-table');
            r.sourceAbs = await L.openAndCancel(page, abs, 'Source code', 'P1j-abstract-source-dialog');
            r.absEdited = await L.content(page, abs);
            const form = page.locator('form').filter({has: page.locator(`[data-probe-ed="${abs}"]`)}).last();
            const saved2 = probe.waitForSave(page, '/publications/').catch(() => null);
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            const s2 = await saved2; r.saveStatusAbs = s2 && s2.status();
            await probe.idle(page);
            r.storedAbs = probe.sql(app, `SELECT setting_value FROM publication_settings WHERE locale='en' AND setting_name='abstract' AND publication_id=(SELECT current_publication_id FROM submissions WHERE submission_id=12)`);
        });

        // P2 quickSubmit: its submission form's abstract (rich="extended", legacy).
        if (want('P2')) await L.step('P2-quickSubmit', page, async (r) => {
            await page.goto(app.url(`${J}/management/importexport/plugin/QuickSubmitPlugin`));
            await probe.idle(page);
            const abs = await L.waitEditor(page, '^abstract-en', 60_000);
            r.editors = await L.editors(page);
            r.facts = await editorFacts(page, abs);
            await L.focusEnd(page, abs);
            r.toolbar = await toolbarLabels(page, abs);
            await L.shotEl(page, page.locator(`[data-probe-ed="${abs}"]`), 'P2a-quicksubmit-abstract');
            await L.focusEnd(page, abs);
            await page.keyboard.type('Quick abstract with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' text.');
            r.edited = await L.content(page, abs);
            await L.shotEl(page, page.locator(`[data-probe-ed="${abs}"]`), 'P2b-quicksubmit-abstract-typed');
            await L.shotPage(page, 'P2c-quicksubmit-page', {full: true});
            // authorRequirements' authorForm.tpl override renders here: Add Contributor, competing interests
            const add = page.locator('#authorsGridContainer').getByRole('link', {name: /Add Contributor|Add Author/}).first();
            await add.waitFor({timeout: 30_000});
            await add.click();
            await probe.idle(page);
            const ci = await L.waitEditor(page, '^competingInterests-en', 30_000);
            r.authorFormOverride = await page.locator('form#editAuthor input[name="email"]').evaluate((e) => ({required: e.required || e.classList.contains('required')})).catch(() => null);
            r.ciFacts = await editorFacts(page, ci);
            await L.focusEnd(page, ci);
            await page.keyboard.type('No competing ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('interests'); await page.keyboard.press('Control+i');
            await page.keyboard.type('.');
            r.ciEdited = await L.content(page, ci);
            await page.waitForTimeout(1500);   // the iframe's italic web font
            r.ciItalicFont = await page.evaluate((id) => { const d = window.tinymce.get(id).getDoc(); return [...d.fonts].filter((f) => f.style === 'italic').map((f) => `${f.family} ${f.weight} ${f.status}`); }, ci);
            await L.shotPage(page, 'P2d-quicksubmit-author-form');
            await page.keyboard.press('Escape');
        });

        // P3 browseBySection: the section form's extra rich field.
        if (want('P3')) await L.step('P3-browseBySection', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/context`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Sections'}).click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Section'}).click();
            await probe.idle(page);
            const d = await L.waitEditor(page, '^browseByDescription-en');
            r.editors = await L.editors(page);
            r.facts = await editorFacts(page, d);
            await page.locator('input[name="title[en]"]').fill('Browse walk section');
            await page.locator('input[name="abbrev[en]"]').fill('BWS');
            await page.locator('input[name="browseByEnabled"]').check().catch(() => {});
            await page.locator('input[name="browseByPath"]').fill('browse-walk').catch(() => {});
            await L.focusEnd(page, d);
            await page.keyboard.type('Browse description with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a link.');
            await L.linkViaDialog(page, d, 'a link', 'about/submissions');
            r.edited = await L.content(page, d);
            await L.shotEl(page, L.fieldOf(page, d), 'P3a-browse-description');
            await L.shotPage(page, 'P3b-section-modal');
            await page.locator('form[id="sectionForm"] button[id^="submitFormButton"]').click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_value FROM section_settings WHERE setting_name='browseByDescription' AND locale='en' AND section_id=(SELECT max(section_id) FROM sections)`);
            await page.goto(app.url(`${J}/section/view/browse-walk`)); await probe.idle(page);
            await L.shotPage(page, 'P3c-reader-section', {full: true});
        });

        // P4 sword: the deposit point form (Settings › Website › SWORD tab).
        if (want('P4')) await L.step('P4-sword', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/website`));
            await probe.idle(page);
            await page.locator('button#swordSettings-button, [role="tab"]#swordSettings-button').or(page.getByRole('tab', {name: /sword/i})).first().click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Create Deposit Point'}).click();
            await probe.idle(page);
            const d = await L.waitEditor(page, '^description-en');
            r.editors = await L.editors(page);
            r.facts = await editorFacts(page, d);
            await page.locator('form#depositPointForm input[name="name[en]"]').fill('Walk repository');
            await page.locator('form#depositPointForm input[name="swordUrl"]').fill('https://repository.example.org/sword/collection');
            await page.locator('form#depositPointForm select[name="depositPointType"]').selectOption({label: 'Manager Only'}).catch(() => {});
            await L.focusEnd(page, d);
            await page.keyboard.type('Deposit point with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' text.');
            r.edited = await L.content(page, d);
            await L.shotPage(page, 'P4a-deposit-point-modal');
            await page.locator('form#depositPointForm button[id^="depositPointSubmit"], form#depositPointForm button.submitFormButton').first().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM deposit_point_settings WHERE locale='en' AND deposit_point_id=(SELECT max(deposit_point_id) FROM deposit_points) ORDER BY 1`);
            await L.shotPage(page, 'P4b-after-save');
        });

        // P5 authorRequirements: its common/userDetails.tpl in Users & Roles › Add User (biography,
        // mailing address, signature; the authorForm.tpl override is walked in P2).
        if (want('P5')) await L.step('P5-authorRequirements', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/access`));
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add User'}).first().click();
            await probe.idle(page);
            await page.locator('form#userDetailsForm').waitFor();
            r.override = await page.locator('form#userDetailsForm select[name="authId"]').count();
            const more = page.getByRole('link', {name: 'More User Details'}).first();
            if (await more.count()) { await more.click(); await page.waitForTimeout(500); }
            const bio = await L.waitEditor(page, '^biography-en');
            const sig = await L.waitEditor(page, '^signature-en');
            const mail = await L.waitEditor(page, '^mailingAddress');
            r.editors = await L.editors(page);
            r.facts = [await editorFacts(page, bio), await editorFacts(page, sig), await editorFacts(page, mail)];
            await L.focusEnd(page, bio);
            await page.keyboard.type('New user bio with ');
            await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
            await page.keyboard.type('.');
            await L.focusEnd(page, mail);
            await page.keyboard.type('1 Walk Street');
            await page.keyboard.press('Enter');
            await page.keyboard.type('Vancouver');
            r.edited = {bio: await L.content(page, bio), mail: await L.content(page, mail)};
            await L.shotPage(page, 'P5a-add-user-details', {full: true});
            await L.shotEl(page, page.locator(`[data-probe-ed="${bio}"]`), 'P5b-add-user-bio');
            await page.keyboard.press('Escape');
        });

        // P7 staticPages (bundled): Settings › Website › Static Pages, a new page's content.
        if (want('P7')) await L.step('P7-staticPages', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/website`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Static Pages'}).first().click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add Static Page'}).click();
            await probe.idle(page);
            const c = await L.waitEditor(page, '^content-en');
            r.editors = await L.editors(page);
            r.facts = await editorFacts(page, c);
            r.toolbar = await toolbarLabels(page, c);
            await page.locator('input[name="path"]').fill('walkpage');
            await page.locator('input[name="title[en]"]').fill('Walk page');
            await L.focusEnd(page, c);
            await page.keyboard.type('Static page with ');
            await page.keyboard.press('Control+b'); await page.keyboard.type('bold'); await page.keyboard.press('Control+b');
            await page.keyboard.type(' and a link.');
            await L.linkViaDialog(page, c, 'a link', `${J}/about`, 'P7a-static-link-dialog');
            r.edited = await L.content(page, c);
            await L.shotEl(page, page.locator(`[data-probe-ed="${c}"]`), 'P7b-static-content');
            await L.shotPage(page, 'P7c-static-modal');
            await page.locator('form#staticPageForm button[id^="submitFormButton"], form#staticPageForm button.submitFormButton').first().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_value FROM static_page_settings WHERE setting_name='content' AND locale='en' AND static_page_id=(SELECT max(static_page_id) FROM static_pages)`);
            await page.goto(app.url(`${J}/walkpage`)); await probe.idle(page);
            await L.shotPage(page, 'P7d-reader-static-page', {full: true});
        });

        // P8 staticPages' Insert Tag (the legacy pkpTags menu, fed by the form's variables=$allowedVariables, as
        // partnerLogos' navigation-menu variable is): a tag inserted, kept non-editable, not saved.
        if (want('P8')) await L.step('P8-staticPages-tags', page, async (r) => {
            await page.goto(app.url(`${J}/management/settings/website`));
            await probe.idle(page);
            await page.getByRole('tab', {name: 'Static Pages'}).first().click();
            await probe.idle(page);
            await page.getByRole('link', {name: 'Add Static Page'}).click();
            await probe.idle(page);
            const c = await L.waitEditor(page, '^content-en');
            await L.focusEnd(page, c);
            await page.keyboard.type('Write to ');
            await L.button(page, c, 'Insert Tag').click();
            const menu = page.locator('.tox-menu').last();
            await menu.waitFor();
            r.menuItems = await menu.locator('.tox-collection__item').evaluateAll((els) => els.map((e) => e.textContent.trim()));
            await L.shotEl(page, menu, 'P8a-insert-tag-menu');
            await menu.locator('.tox-collection__item').first().click();
            await page.waitForTimeout(300);
            await page.keyboard.type(' today.');
            r.edited = await L.content(page, c);
            r.tagEditable = await page.evaluate((id) => { const t = window.tinymce.get(id).getBody().querySelector('.pkpTag'); return t ? {contenteditable: t.getAttribute('contenteditable'), isContentEditable: t.isContentEditable} : null; }, c);
            await L.shotEl(page, page.locator(`[data-probe-ed="${c}"]`), 'P8b-tag-inserted');
            await page.keyboard.press('Escape');
        });

        // P9 dataverse (lepidus): the configuration form's rich field (legacy), the Research data tab's dataset
        // metadata form (Vue, plugins and toolbar set as strings) and the delete-dataset form (Vue, defaults).
        if (want('P9')) await L.step('P9-dataverse', page, async (r) => {
            const log = probe.serverLog(app), from = log.mark();
            await openPluginSettings(page, app, 'dataverseplugin');
            const ai = await L.waitEditor(page, '^additionalInstructions-en');
            r.facts = await editorFacts(page, ai);
            await typeBold(page, ai, 'Deposit your data with ', 'care', '.');
            r.edited = await L.content(page, ai);
            await L.shotEl(page, page.locator(`[data-probe-ed="${ai}"]`), 'P9a-dataverse-instructions');
            await L.shotPage(page, 'P9b-dataverse-settings-modal');
            await page.keyboard.press('Escape');
            // the deposit form (no dataset yet for submission 12)
            await publicationTab(page, app, 12, 'Research data');
            await L.shotPage(page, 'P9c-research-data-tab');
            r.uploadOpened = await showModal(page, 'Upload research data', 'uploadResearchData');
            const dd = await L.waitEditor(page, 'datasetDescription-control');
            r.factsDesc = await editorFacts(page, dd);
            r.toolbarDesc = await vueToolbarLabels(page, dd);
            await typeBold(page, dd, 'Dataset with ', 'bold', ' and a list:');
            await page.keyboard.press('Enter');
            await L.button(page, dd, 'Bullet list').click().catch(() => {});
            await page.keyboard.type('item one');
            r.editedDesc = await L.content(page, dd);
            await L.shotEl(page, L.fieldOf(page, dd), 'P9d-dataset-description');
            r.sourceDesc = await L.openAndCancel(page, dd, 'Source code', 'P9e-dataset-description-source');
            await page.keyboard.press('Escape');
            // the delete form: a dataset row for submission 12 (its URIs on the same closed port)
            probe.sql(app, `INSERT INTO dataverse_studies (submission_id, edit_uri, edit_media_uri, statement_uri, persistent_uri, persistent_id) VALUES (12, ${q(DATAVERSE_URL + '/edit')}, ${q(DATAVERSE_URL + '/media')}, ${q(DATAVERSE_URL + '/statement')}, ${q(DATAVERSE_URL + '/p')}, 'doi:10.5072/FK2/WALK')`);
            try {
                await publicationTab(page, app, 12, 'Research data');
                await page.waitForTimeout(1500);
                r.deleteOpened = await showModal(page, 'Delete research data', 'deleteDataset');
                const dm = await L.waitEditor(page, 'deleteMessage-control');
                r.factsDelete = await editorFacts(page, dm);
                r.loadedDelete = await L.content(page, dm);
                await typeBold(page, dm, ' Typed: ', 'removed', '.');
                r.editedDelete = await L.content(page, dm);
                await L.shotPage(page, 'P9f-delete-dataset-modal');
                await L.shotEl(page, L.fieldOf(page, dm), 'P9g-delete-message');
            } finally {
                probe.sql(app, `DELETE FROM dataverse_studies WHERE submission_id=12`);
            }
            r.server = log.since(from).slice(0, 12);
        });

        // P10 customQuestions (lepidus): a question's description (legacy, in the plugin's grid) and the answer to an
        // "Extended text box" question in the Publication tab (Vue FieldRichTextarea, defaults).
        if (want('P10')) await L.step('P10-customQuestions', page, async (r) => {
            await openPluginSettings(page, app, 'customquestionsplugin');
            await page.getByRole('link', {name: 'Create New Question'}).first().click();
            await probe.idle(page);
            const d = await L.waitEditor(page, '^description-en');
            r.facts = await editorFacts(page, d);
            await page.locator('form#customQuestionForm input[name="title[en]"]').fill('Walk question');
            await page.locator('form#customQuestionForm select[name="questionType"]').selectOption({label: 'Extended text box'});
            await typeBold(page, d, 'Describe your ', 'method', '.');
            r.edited = await L.content(page, d);
            await L.shotPage(page, 'P10a-question-form');
            await page.locator('form#customQuestionForm button[id^="submitFormButton"], form#customQuestionForm button.submitFormButton').first().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_name, setting_value FROM custom_question_settings WHERE locale='en' AND custom_question_id=(SELECT max(custom_question_id) FROM custom_questions) ORDER BY 1`);
            await page.keyboard.press('Escape');
            await publicationTab(page, app, 12, 'Custom Questions');
            const a = await editorIn(page, '#customQuestions');
            r.factsAnswer = await editorFacts(page, a);
            await typeBold(page, a, 'Answer with ', 'bold', ' text.');
            r.editedAnswer = await L.content(page, a);
            await L.shotEl(page, L.fieldOf(page, a), 'P10b-answer-field');
            const form = page.locator('form').filter({has: page.locator(`[data-probe-ed="${a}"]`)}).last();
            await form.getByRole('button', {name: 'Save', exact: true}).click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.storedAnswer = probe.sql(app, `SELECT response_value FROM custom_question_responses WHERE submission_id=12 ORDER BY custom_question_response_id DESC LIMIT 1`);
            await L.shotPage(page, 'P10c-custom-questions-tab');
        });

        // P11 plumAnalytics (ulsdevteam): the settings form's HTML prefix (legacy, not multilingual).
        if (want('P11')) await L.step('P11-plumAnalytics', page, async (r) => {
            await openPluginSettings(page, app, 'plumanalyticsplugin');
            const pre = await L.waitEditor(page, '^plumHtmlPrefix');
            r.facts = await editorFacts(page, pre);
            for (const sel of ['plumWidgetType', 'plumHook']) {
                const el = page.locator(`form#plumSettingsForm select[name="${sel}"]`);
                if (!(await el.inputValue())) {
                    const v = await el.locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean)[0]);
                    await el.selectOption(v);
                }
            }
            await typeBold(page, pre, 'Metrics by ', 'PlumX', ' and a link.');
            await L.linkViaDialog(page, pre, 'a link', `${J}/about`);
            r.edited = await L.content(page, pre);
            await L.shotEl(page, page.locator(`[data-probe-ed="${pre}"]`), 'P11a-plum-prefix');
            await L.shotPage(page, 'P11b-plum-settings-modal');
            await page.locator('form#plumSettingsForm button[id^="submitFormButton"], form#plumSettingsForm button.submitFormButton').first().click();
            await probe.idle(page);
            await page.waitForTimeout(800);
            r.stored = probe.sql(app, `SELECT setting_value FROM plugin_settings WHERE plugin_name='plumanalyticsplugin' AND context_id=1 AND setting_name='htmlPrefix'`);
        });

        // P12 ammoniteTheme (Godoy0722): its theme option FieldRichTextarea in Website › Appearance › Setup.
        if (want('P12')) await L.step('P12-ammoniteTheme', page, async (r) => {
            setTheme(app, 'ammoniteTheme');
            try {
                await page.goto(app.url(`${J}/management/settings/website`));
                await probe.idle(page);
                const o = await L.waitEditor(page, 'homepageInformationBlockContent');
                r.facts = await editorFacts(page, o);
                await typeBold(page, o, 'Information block with ', 'bold', ' text.');
                await L.linkViaDialog(page, o, 'text', 'https://example.org/info');
                r.edited = await L.content(page, o);
                await L.shotEl(page, L.fieldOf(page, o), 'P12a-ammonite-option');
                const form = page.locator('form').filter({has: page.locator(`[data-probe-ed="${o}"]`)}).last();
                await form.getByRole('button', {name: 'Save', exact: true}).click();
                await probe.idle(page);
                await page.waitForTimeout(800);
                r.stored = probe.sql(app, `SELECT setting_value FROM plugin_settings WHERE plugin_name='ammonitethemeplugin' AND context_id=1 AND setting_name='homepageInformationBlockContent'`);
                await L.shotPage(page, 'P12b-appearance-setup');
            } finally {
                setTheme(app, 'default');
            }
        });

        // P13 material theme (madi-nuralin): its copy of staticPages' editStaticPageForm.tpl, used while it is the theme.
        if (want('P13')) await L.step('P13-material', page, async (r) => {
            setTheme(app, 'material');
            const compiled = path.join(app.root, 'cache', 't_compile');
            execSync(`rm -f ${compiled}/*editStaticPageForm*`, {shell: '/bin/bash'});
            try {
                await page.goto(app.url(`${J}/management/settings/website`));
                await probe.idle(page);
                await page.getByRole('tab', {name: 'Static Pages'}).first().click();
                await probe.idle(page);
                await page.getByRole('link', {name: 'Add Static Page'}).click();
                await probe.idle(page);
                const c = await L.waitEditor(page, '^content-en');
                // which template Smarty compiled for the form: the theme's copy or the plugin's own
                // (both compile under the plugin's resource name; the theme's copy writes $smarty.const.ROUTE_PAGE,
                // compiled as defined('ROUTE_PAGE'), the plugin's own \PKP\core\PKPApplication::ROUTE_PAGE)
                const src = execSync(`cat ${compiled}/*editStaticPageForm* 2>/dev/null || true`, {shell: '/bin/bash', encoding: 'utf8'});
                r.templateUsed = /defined\('ROUTE_PAGE'\)/.test(src) ? 'material\'s copy' : (/PKPApplication::ROUTE_PAGE/.test(src) ? 'staticPages\' own' : 'not found');
                r.facts = await editorFacts(page, c);
                await page.locator('input[name="path"]').fill('materialpage');
                await page.locator('input[name="title[en]"]').fill('Material page');
                await typeBold(page, c, 'Material page with ', 'bold', ' and a link.');
                await L.linkViaDialog(page, c, 'a link', `${J}/about`);
                r.edited = await L.content(page, c);
                await L.shotEl(page, page.locator(`[data-probe-ed="${c}"]`), 'P13a-material-static-content');
                await page.locator('form#staticPageForm button[id^="submitFormButton"], form#staticPageForm button.submitFormButton').first().click();
                await probe.idle(page);
                await page.waitForTimeout(800);
                r.stored = probe.sql(app, `SELECT setting_value FROM static_page_settings WHERE setting_name='content' AND locale='en' AND static_page_id=(SELECT max(static_page_id) FROM static_pages)`);
            } finally {
                setTheme(app, 'default');
            }
        });

        // P6 openid (last: once its providers are set, it takes over the login page). Its user/contactForm.tpl
        // and user/publicProfileForm.tpl render on the profile only for a user whose last provider is set,
        // with disableFields and providerSync on.
        if (want('P6')) await L.step('P6-openid', page, async (r) => {
            const settings = {provider: {custom: {active: 1, configUrl: 'http://127.0.0.1:9/.well-known/openid-configuration', clientId: 'walk', clientSecret: 'walk', btnTxt: {en: 'Walk'}}},
                legacyLogin: 1, disableFields: {email: 1, givenName: 1}, providerSync: 1, generateAPIKey: 0};
            const uid = probe.sql(app, `SELECT user_id FROM users WHERE username='admin'`);
            probe.sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('openidplugin',1,'openIDSettings',${q(JSON.stringify(settings))},'string') ON CONFLICT DO NOTHING`);
            probe.sql(app, `INSERT INTO user_settings (user_id, locale, setting_name, setting_value) VALUES (${uid},'','openid::lastProvider','custom') ON CONFLICT DO NOTHING`);
            clearCaches(app);
            try {
                await page.goto(app.url(`${J}/user/profile`));
                await probe.idle(page);
                await page.getByRole('tab', {name: 'Contact'}).click().catch(() => page.locator('a').filter({hasText: /^Contact$/}).click());
                await probe.idle(page);
                const sig = await L.waitEditor(page, '^signature-en');
                const mail = await L.waitEditor(page, '^mailingAddress');
                // the plugin's template names the working languages userLocales[] (core: locales[])
                r.overrideContact = await page.locator('form#contactForm input[name="userLocales[]"]').count();
                await page.locator('form#contactForm select[name="country"]').selectOption('CA');
                r.editors = await L.editors(page);
                r.facts = [await editorFacts(page, sig), await editorFacts(page, mail)];
                await L.focusEnd(page, sig);
                await page.keyboard.type('Signed, ');
                await page.keyboard.press('Control+b'); await page.keyboard.type('Admin'); await page.keyboard.press('Control+b');
                r.sigEdited = await L.content(page, sig);
                await L.shotPage(page, 'P6a-profile-contact', {full: true});
                await page.locator('form#contactForm button[id^="submitFormButton"]').click();
                await probe.idle(page);
                await page.waitForTimeout(800);
                r.storedSig = probe.sql(app, `SELECT setting_value FROM user_settings WHERE setting_name='signature' AND locale='en' AND user_id=${uid}`);
                await page.getByRole('tab', {name: 'Public'}).click().catch(() => page.locator('a').filter({hasText: /^Public$/}).click());
                await probe.idle(page);
                const bio = await L.waitEditor(page, '^biography-en');
                r.overridePublic = (await page.locator('#deleteProfileImageForm').count()) === 0;
                await L.focusEnd(page, bio);
                await page.keyboard.type('OpenID bio with ');
                await page.keyboard.press('Control+i'); await page.keyboard.type('italic'); await page.keyboard.press('Control+i');
                await page.keyboard.type('.');
                r.bioEdited = await L.content(page, bio);
                await L.shotPage(page, 'P6b-profile-public');
                await page.locator('form#publicProfileForm button[id^="submitFormButton"]').click();
                await probe.idle(page);
                await page.waitForTimeout(800);
                r.storedBio = probe.sql(app, `SELECT setting_value FROM user_settings WHERE setting_name='biography' AND locale='en' AND user_id=${uid}`);
            } finally {
                probe.sql(app, `DELETE FROM plugin_settings WHERE plugin_name='openidplugin' AND setting_name='openIDSettings'`);
                probe.sql(app, `DELETE FROM user_settings WHERE setting_name='openid::lastProvider'`);
                clearCaches(app);
            }
        });
    } finally {
        L.facts.blockedHosts = [...blocked];
        L.done(app);
        await close();
    }
});
