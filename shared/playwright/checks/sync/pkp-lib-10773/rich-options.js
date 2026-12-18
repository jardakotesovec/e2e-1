// pkp-lib#10773 (TinyMCE 6/7 upgrade for pkp-lib#9366): the legacy rich-text fields' per-field options
// (read-only, text direction, height, word count) are written into the shared TinyMCE settings in the
// setup callback, so they miss the field being set up and land on the fields created after it.
// Report: docs/issues/2026-12-18-pkp-lib-10773.md.
//
// Modes (MODES, comma list, default "review,rtl"):
//   review  phudson reopens his submitted review of submission 7 ("Developing efficacy beliefs in the
//           classroom"), tab "3. Download & Review": per editor the textarea's readonly/dir/rows and the
//           editor's mode, direction and height; a click into each box and a few typed characters; the
//           "Save for Later" / "Submit Review" buttons' state. Nothing is saved.
//   rtl     admin installs Arabic (Administration › Site Settings › Languages › "Install Locale"); dbarnes
//           offers it for forms (Settings › Website › Setup › Languages, "Forms"); Settings › Journal ›
//           Sections: "Articles" › "Edit", the "Section Policy" boxes (en, fr_CA, ar) read; window closed;
//           "Reviews" › "Edit" on the same page, the same boxes read again.
//   nb      the neighbour (no Arabic: on a freshly reset install): dbarnes, Sections "Articles" › "Edit"
//           then "Reviews" › "Edit" on the same page: every "Section Policy" editor stays editable,
//           left-to-right, with its toolbar, and takes typing; nothing saved.
// The facts of every mode go to facts[-<run>]-ojs.json (merged, one key per mode), each screen to its own
// record and PNG; no assertions, the reader judges.
//
// Run (dataset fleet, OJS; reset first, the walk changes the site's languages):
//   npm run fleet-prep -- --feature issues-ir1218b --dataset 1 --apps ojs --reset
//   bin/app-lock.sh shared ojs -- env PROBE_FEATURE=issues-ir1218b PROBE_AGENT=ir1218b \
//     node bin/probe.js ojs shared/playwright/checks/sync/pkp-lib-10773/rich-options.js
//   3.5: PKP_E2E_LINE=stable-3_5_0 in front of both, feature issues-ir1218b-3_5, PROBE_RUN=r35.
// Fix trial (main, under bin/app-lock.sh exclusive ojs): try-fix apply fix.diff ojs; reset; PROBE_RUN=fix
//   (review,rtl); reset; PROBE_RUN=nb-in MODES=nb; try-fix revert; reset; PROBE_RUN=nb-out MODES=nb.
const {forEachApp, launch, signIn, screen, shot, record, loc, note, idle} = require('../../../probe');

const T = 30_000;
const RUN = process.env.PROBE_RUN || '';
const MODES = (process.env.MODES || 'review,rtl').split(',');
const sfx = RUN ? `-${RUN}` : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every TinyMCE editor on the page whose id matches, as data.
function editorFacts(page, re) {
    return page.evaluate((src) => {
        if (!window.tinymce) return {tinymce: false};
        const rx = new RegExp(src);
        return tinymce.get().filter((e) => rx.test(e.id)).map((e) => {
            const ta = document.getElementById(e.id), c = e.getContainer(), b = e.getBody();
            const reg = (n) => (e.options.isRegistered(n) ? e.options.get(n) : '(unregistered)');
            return {
                id: e.id,
                textarea: ta ? {readonly: ta.getAttribute('readonly'), dir: ta.getAttribute('dir'), rows: ta.getAttribute('rows'),
                    wordCount: ta.getAttribute('wordCount'), cls: ta.className.replace(/\s+/g, ' ').trim()} : null,
                readOnlyMode: e.mode.isReadOnly(), mode: e.mode.get(),
                bodyContentEditable: b ? b.getAttribute('contenteditable') : null,
                bodyDir: b ? b.getAttribute('dir') : null,
                bodyDirection: b ? getComputedStyle(b).direction : null,
                optReadonly: reg('readonly'), optDirectionality: reg('directionality'), optHeight: reg('height'),
                containerHeight: c ? c.offsetHeight : null, containerVisible: c ? c.offsetParent !== null : null,
                statusbar: !!(c && c.querySelector('.tox-statusbar')),
                toolbar: c ? [...c.querySelectorAll('.tox-editor-header button')].map((x) => x.getAttribute('aria-label') || x.getAttribute('title') || x.innerText.trim()) : null,
            };
        });
    }, re.source);
}

// Click into a box and type, as a person would; return the box's content before and after.
async function typeInto(page, id, text) {
    const before = await page.evaluate((i) => tinymce.get(i).getContent(), id);
    const body = page.frameLocator(`iframe[id="${id}_ifr"]`).locator('body');
    let err = null;
    try {
        await body.click({timeout: 10_000});
        await page.keyboard.press('Control+End');
        await page.keyboard.type(text, {delay: 20});
    } catch (e) { err = String(e.message).split('\n')[0].slice(0, 200); }
    await sleep(300);
    const after = await page.evaluate((i) => tinymce.get(i).getContent(), id);
    return {before: before.slice(0, 300), after: after.slice(0, 300), changed: before !== after, err};
}

forEachApp(async (app) => {
    const {page, close} = await launch(app);
    const facts = {};
    const snap = async (name, extra) => {
        const s = await screen(page);
        record(`${name}${sfx}`, {...s, ...(extra || {})});
        await shot(page, `${name}${sfx}`);
        return s;
    };
    try {
        // ===================================================== review: a submitted review, step 3
        if (MODES.includes('review')) {
            const f = facts.review = {};
            await signIn(page, 'phudson', {contextPath: app.contextPath});
            await page.goto(app.url(`/index.php/${app.contextPath}/reviewer/submission/7`)); await idle(page);
            f.landing = {url: page.url(), tabs: await page.locator('[role="tab"], .ui-tabs-nav a').allInnerTexts().catch(() => [])};
            await snap('a1-review-landing');
            const tab3 = page.locator('.ui-tabs-nav a, [role="tab"]').filter({hasText: /^\s*3\.?/}).first();
            f.tab3Label = await tab3.innerText().catch(() => null);
            await loc(page, 'review tab 3', tab3);
            await tab3.click(); await idle(page);
            await page.locator('form#reviewStep3Form').waitFor({timeout: T});
            await page.waitForFunction(() => window.tinymce && tinymce.get().filter((e) => /^comments/.test(e.id) && e.initialized).length >= 2, null, {timeout: T}).catch(() => {});
            await sleep(500);
            f.editorsBefore = await editorFacts(page, /^comments/);
            f.labels = await page.locator('form#reviewStep3Form label, form#reviewStep3Form .label').allInnerTexts().catch(() => []);
            const btn = (name) => page.locator('form#reviewStep3Form').getByRole('button', {name, exact: true}).first();
            f.buttons = {};
            for (const n of ['Save for Later', 'Submit Review']) {
                await loc(page, `step 3 button ${n}`, btn(n));
                f.buttons[n] = {count: await btn(n).count(), disabled: await btn(n).isDisabled().catch(() => null)};
            }
            await snap('a2-step3-before-typing', {editors: f.editorsBefore});
            f.typed = {};
            for (const e of f.editorsBefore) f.typed[e.id] = await typeInto(page, e.id, ' u00ir1218b typed');
            f.editorsAfter = await editorFacts(page, /^comments/);
            await snap('a3-step3-after-typing', {typed: f.typed});
            note(`review: ${JSON.stringify(f.editorsBefore.map((e) => [e.id.split('-')[0], e.readOnlyMode, e.containerHeight]))} typed changed ${JSON.stringify(Object.values(f.typed).map((t) => t.changed))}`);
        }

        // ===================================================== rtl: Arabic offered for forms, Sections
        if (MODES.includes('rtl')) {
            const f = facts.rtl = {};
            // B1-B2: the site installs Arabic
            await signIn(page, 'admin');
            await page.goto(app.url('/index.php/index/admin/settings')); await idle(page);
            await page.locator('#setup-button').first().click().catch(() => {});
            await page.locator('#languages-button').filter({visible: true}).first().click().catch(() => {});
            await page.locator('#languageGridContainer tr.gridRow').first().waitFor({timeout: T});
            await idle(page);
            const siteRows = () => page.locator('#languageGridContainer tbody tr.gridRow').evaluateAll((rs) => rs.map((r) => ({
                id: r.id.replace(/^.*-row-/, ''), cells: [...r.querySelectorAll('td')].map((td) => td.innerText.replace(/\s+/g, ' ').trim()),
                boxes: [...r.querySelectorAll('input[type=checkbox]')].map((b) => b.checked)})));
            f.siteBefore = await siteRows();
            await snap('b1-site-languages-before', {rows: f.siteBefore});
            if (!f.siteBefore.some((r) => r.id === 'ar')) {
                await page.locator('#languageGridContainer .header a').filter({hasText: 'Install Locale'}).first().click();
                const form = page.locator('form#installLanguageForm').first();
                await form.waitFor({timeout: T}); await idle(page);
                await loc(page, 'Install Locale box ar', form.locator('input[type=checkbox][value="ar"]'));
                f.arLabel = await form.locator('input[type=checkbox][value="ar"]').evaluate((b) => (b.closest('label') || b.parentElement).innerText.trim()).catch(() => null);
                await form.locator('input[type=checkbox][value="ar"]').check();
                await snap('b2-install-window');
                const w = page.waitForResponse((x) => /install-locale|installLocale/i.test(x.url()) && x.request().method() === 'POST', {timeout: 480_000}).catch(() => null);
                await form.getByRole('button', {name: 'Save', exact: true}).first().click();
                const r = await w;
                f.installStatus = r ? r.status() : null;
                await idle(page);
                await page.locator('#languageGridContainer tbody tr.gridRow[id$="-row-ar"]').waitFor({timeout: 120_000}).catch(() => {});
            }
            f.siteAfter = await siteRows();
            await snap('b3-site-languages-after', {rows: f.siteAfter});

            // B3: the journal offers Arabic for forms
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            await page.goto(app.url(`/index.php/${app.contextPath}/management/settings/website`)); await idle(page);
            await page.locator('#setup-button').first().click().catch(() => {});
            await page.locator('#languages-button').filter({visible: true}).first().click().catch(() => {});
            await page.locator('#languageGridContainer tr.gridRow').first().waitFor({timeout: T});
            await idle(page);
            const head = await page.locator('#languageGridContainer thead th').allInnerTexts();
            f.contextHead = head.map((h) => h.replace(/\s+/g, ' ').trim());
            f.contextBefore = await siteRows();
            await snap('b4-journal-languages-before', {head: f.contextHead, rows: f.contextBefore});
            const arRow = page.locator('#languageGridContainer tbody tr.gridRow[id$="-row-ar"]');
            f.arRowCount = await arRow.count();
            const formsCol = f.contextHead.findIndex((h) => /^Forms$/i.test(h));
            f.formsCol = formsCol;
            if (f.arRowCount && formsCol >= 0) {
                const box = arRow.locator('td').nth(formsCol).locator('input[type=checkbox]');
                await loc(page, 'journal languages Arabic Forms box', box);
                if (!(await box.isChecked())) {
                    // the grid saves the box by AJAX and redraws the row, so press it and wait for the save
                    const w = page.waitForResponse((x) => /save-language-setting|saveLanguageSetting/i.test(x.url()), {timeout: 120_000}).catch(() => null);
                    await box.click();
                    const r = await w;
                    f.formsSave = r ? {status: r.status(), body: (await r.text().catch(() => '')).slice(0, 300)} : null;
                    await idle(page); await sleep(800); await idle(page);
                }
            }
            f.contextAfter = await siteRows();
            await snap('b5-journal-languages-after', {rows: f.contextAfter});

            // B4-B7: Sections, "Articles" then "Reviews", same page
            const {SectionsTab, SectionWindow} = require('../../../pages/SectionsPages');
            const tab = new SectionsTab(page, app.contextPath);
            await tab.goto();
            const win = new SectionWindow(page);
            const readWindow = async (title, step) => {
                await tab.openEdit(title);
                await win.form().waitFor({timeout: T});
                await page.waitForFunction(() => window.tinymce && tinymce.get().filter((e) => /^policy-/.test(e.id) && e.initialized && document.getElementById(e.id) && document.body.contains(document.getElementById(e.id))).length >= 1, null, {timeout: T}).catch(() => {});
                await idle(page); await sleep(800);
                const eds = (await editorFacts(page, /^policy-/)).filter((e) => e.textarea);
                // focus the visible (English) box: the language popover opens
                const en = eds.find((e) => /^policy-en/.test(e.id));
                let typed = null;
                if (en) typed = await typeInto(page, en.id, ' u00ir1218b');
                const ar = eds.find((e) => /^policy-ar/.test(e.id));
                let typedAr = null;
                if (ar) typedAr = await typeInto(page, ar.id, ' عربي');
                await snap(`${step}-section-${title.toLowerCase()}`, {editors: eds, typed, typedAr});
                const out = {editors: eds, typed, typedAr, all: await editorFacts(page, /./)};
                await win.root().getByRole('button', {name: 'Close', exact: true}).first().click().catch(async () => {
                    await page.keyboard.press('Escape');
                });
                await win.form().waitFor({state: 'detached', timeout: 15_000}).catch(() => {});
                await idle(page);
                return out;
            };
            page.on('dialog', (d) => d.accept().catch(() => {}));
            f.articles = await readWindow('Articles', 'b6');
            f.reviews = await readWindow('Reviews', 'b7');
            note(`rtl: articles ${JSON.stringify(f.articles.editors.map((e) => [e.id.split('-').slice(0, 2).join('-'), e.textarea.dir, e.bodyDirection]))} reviews ${JSON.stringify(f.reviews.editors.map((e) => [e.id.split('-').slice(0, 2).join('-'), e.textarea.dir, e.bodyDirection]))}`);
        }

        // ===================================================== nb: editable LTR fields stay as they are
        if (MODES.includes('nb')) {
            const f = facts.nb = {};
            page.on('dialog', (d) => d.accept().catch(() => {}));
            await signIn(page, 'dbarnes', {contextPath: app.contextPath});
            const {SectionsTab, SectionWindow} = require('../../../pages/SectionsPages');
            const tab = new SectionsTab(page, app.contextPath);
            await tab.goto();
            const win = new SectionWindow(page);
            for (const title of ['Articles', 'Reviews']) {
                await tab.openEdit(title);
                await win.form().waitFor({timeout: T});
                await page.waitForFunction(() => window.tinymce && tinymce.get().filter((e) => /^policy-/.test(e.id) && e.initialized && document.body.contains(document.getElementById(e.id))).length >= 1, null, {timeout: T}).catch(() => {});
                await idle(page); await sleep(800);
                const eds = (await editorFacts(page, /^policy-/)).filter((e) => e.textarea);
                const en = eds.find((e) => /^policy-en/.test(e.id));
                const typed = en ? await typeInto(page, en.id, ' u00ir1218b') : null;
                f[title] = {editors: eds, typed};
                await snap(`nb-section-${title.toLowerCase()}`, f[title]);
                await win.root().getByRole('button', {name: 'Close', exact: true}).first().click().catch(() => page.keyboard.press('Escape'));
                await win.form().waitFor({state: 'detached', timeout: 15_000}).catch(() => {});
                await idle(page);
            }
        }
    } finally {
        record(`facts${sfx}`, facts, {merge: true});
        await close();
    }
});
