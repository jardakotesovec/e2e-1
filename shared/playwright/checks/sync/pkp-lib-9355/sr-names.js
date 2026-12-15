// PR review check, round 4 — pkp/pkp-lib#9355 (ui-library#991 `fa41b29343`, pkp-lib#13374 `870a625d05`): the
// rich-text editors named for screen readers. The PR gives the editing area (the iframe's <body>) and the toolbar
// the field's label, sets the iframe `role="presentation"`, puts the field's descriptions (description, tooltip,
// error, multilingual progress) on the editor's container, makes a click on the label focus the editor, and
// FieldBase now adds the error's id to `aria-describedby` when the field has errors (it read an `error` prop no
// form passes).
//
//   PROBE_FEATURE=sync PROBE_AGENT=<id> node bin/probe.js all shared/playwright/checks/sync/pkp-lib-9355/sr-names.js
//
// What a screen reader is given is read from Chromium's accessibility tree (CDP), not from a screen reader:
// for each editor, the focused node's role, name and description when the focus is in the text, its non-ignored
// ancestors (what a reader may announce on entering), the toolbar's role and name, the iframe's own node, and the
// ids in the container's `aria-describedby` with whether each resolves.
// Legs, on a scratch context with en + fr_CA forms (manager):
//   vue       the Title & Abstract page: Title (FieldRichText, en and fr_CA) and Abstract (FieldRichTextarea, en)
//   error     the same page, the en Title emptied and saved: the error's id on the container, and on the field
//   click     a click on each label (Title en, Abstract en, Abstract fr_CA): where the focus goes
//   fixtitle  the fix tried for the iframe still named "Rich Text Area": its title set to the field's label
//   legacy    Navigation "Add item", "Custom Page", "Content" (legacy editor; OJS only, whose js/pkp.min.js is
//             rebuilt by ojs#5852): the same facts, and a click on its label
const {forEachApp, launch, signIn, record, shot, idle, tag} = require('../../../probe');

const pause = (page, ms = 250) => page.waitForTimeout(ms);

// The AX facts of one editor, found by the id of its iframe.
async function editorAx(page, ifrId) {
    await page.evaluate((i) => {
        document.querySelectorAll('[data-sr9355]').forEach((e) => e.removeAttribute('data-sr9355'));
        const ifr = document.getElementById(i);
        const c = ifr && ifr.closest('.tox-tinymce');
        if (!c) return;
        c.setAttribute('data-sr9355', 'container');
        const tb = c.querySelector('.tox-toolbar__primary');
        if (tb) tb.setAttribute('data-sr9355', 'toolbar');
        const b = tb && tb.querySelector('button');
        if (b) b.setAttribute('data-sr9355', 'button');
    }, ifrId);
    const cdp = await page.context().newCDPSession(page);
    try {
        const {root} = await cdp.send('DOM.getDocument', {depth: -1, pierce: true});
        const attr = (n, k) => {
            const a = n.attributes || [];
            for (let i = 0; i < a.length; i += 2) if (a[i] === k) return a[i + 1];
            return null;
        };
        let ifr = null;
        const marked = {};
        const find = (n) => {
            const m = attr(n, 'data-sr9355');
            if (m) marked[m] = n;
            if (n.nodeName === 'IFRAME' && attr(n, 'id') === ifrId) ifr = n;
            for (const c of n.children || []) find(c);
            if (n.contentDocument) find(n.contentDocument);
            for (const s of n.shadowRoots || []) find(s);
        };
        find(root);
        if (!ifr) return {found: false};
        const own = async (m) => {
            if (!marked[m]) return 'not marked';
            const r = await ax(marked[m].backendNodeId);
            delete r.ancestors;
            return r;
        };
        let body = null;
        const findBody = (n) => {
            if (body) return;
            if (n.nodeName === 'BODY') body = n;
            for (const c of n.children || []) findBody(c);
        };
        if (ifr.contentDocument) findBody(ifr.contentDocument);
        const ax = async (backendNodeId) => {
            const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {backendNodeId, fetchRelatives: true});
            const byId = new Map(nodes.map((n) => [n.nodeId, n]));
            const me = nodes.find((n) => n.backendDOMNodeId === backendNodeId) || nodes[0];
            const brief = (n) => ({
                role: n.role && n.role.value,
                name: (n.name && n.name.value) || '',
                desc: (n.description && n.description.value) || '',
                ...(n.ignored ? {ignored: (n.ignoredReasons || []).map((r) => r.name).join(',')} : {}),
            });
            const chain = [];
            let p = me && me.parentId && byId.get(me.parentId);
            while (p) {
                if (!p.ignored && !/^(generic|none)$/.test(p.role && p.role.value)) chain.push(brief(p));
                p = p.parentId && byId.get(p.parentId);
            }
            return {...brief(me), ancestors: chain};
        };
        const out = {iframe: await ax(ifr.backendNodeId)};
        delete out.iframe.ancestors;
        out.body = body ? await ax(body.backendNodeId) : 'no body';
        out.container = await own('container');
        out.toolbar = await own('toolbar');
        out.button = await own('button');
        return out;
    } finally {
        await cdp.detach().catch(() => {});
    }
}

// The DOM facts of one editor: attributes the PR sets, and the describedby ids resolved.
const editorDom = (page, id) =>
    page.evaluate((i) => {
        const ed = window.tinymce.get(i);
        const c = ed.getContainer();
        const tb = c.querySelector('.tox-toolbar__primary');
        const ids = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        const lby = (tb && tb.getAttribute('aria-labelledby')) || '';
        return {
            bodyLabel: ed.getBody().getAttribute('aria-label'),
            iframeRole: ed.iframeElement && ed.iframeElement.getAttribute('role'),
            iframeTitle: ed.iframeElement && ed.iframeElement.getAttribute('title'),
            containerRole: c.getAttribute('role'),
            describedby: ids.map((x) => {
                const el = document.getElementById(x);
                return `${x} → ${el ? JSON.stringify((el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)) : 'MISSING'}`;
            }),
            toolbarRole: tb && tb.getAttribute('role'),
            toolbarLabelledby: lby.split(/\s+/).filter(Boolean).map((x) => `${x} → ${document.getElementById(x) ? 'ok' : 'MISSING'}`),
        };
    }, id);

const focusAt = (page) =>
    page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return 'none';
        if (el.tagName === 'IFRAME') return `content:${el.id.replace(/_ifr$/, '')}`;
        if (el === document.body) return 'body';
        return `${el.tagName.toLowerCase()}:${el.getAttribute('aria-label') || el.id || el.name || (el.innerText || '').trim().slice(0, 30)}`;
    });

forEachApp(async (app) => {
    const T = tag('sr9355');
    const U = {mgr: `${T}mgr`, au: `${T}au`};
    await app.api.createContext({
        tag: T,
        context: {primaryLocale: 'en', supportedLocales: ['en', 'fr_CA'], supportedFormLocales: ['en', 'fr_CA'], supportedSubmissionLocales: ['en', 'fr_CA']},
        users: [
            {username: U.mgr, roles: ['manager'], givenName: 'Mia', familyName: 'Manager'},
            {username: U.au, roles: ['author'], givenName: 'Ann', familyName: 'Author'},
        ],
    });
    const sub = await app.api.createSubmission({tag: T, context: T, submitter: U.au, title: 'Named editors', abstract: 'Seeded abstract words.'});
    const facts = {legs: {}};
    const {page, close} = await launch(app);
    try {
        await signIn(page, U.mgr, {contextPath: T});
        const openTA = async () => {
            await page.goto(
                app.url(`/index.php/${T}/dashboard/editorial?workflowSubmissionId=${sub.submissionId}&workflowMenuKey=publication_${sub.publicationId}_titleAbstract`),
            );
            await page.waitForFunction(() => window.tinymce && window.tinymce.get().length >= 3 && window.tinymce.get().every((e) => e.initialized), null, {timeout: 60_000});
            await idle(page);
            await pause(page, 800);
            return page.evaluate(() => window.tinymce.get().map((e) => e.id));
        };
        const legs = (process.env.LEGS || 'vue,error,click,legacy').split(',');
        let ids = await openTA();
        facts.editors = ids;
        const pick = (re) => ids.filter((i) => re.test(i));
        const targets = [...pick(/title-control-(en|fr_CA)$/), ...pick(/abstract-control-(en|fr_CA)$/)];
        if (legs.includes('vue')) {
            const L = (facts.legs.vue = {});
            for (const id of targets) {
                await page.evaluate((i) => window.tinymce.get(i).focus(), id);
                await pause(page, 300);
                L[id] = {dom: await editorDom(page, id), ax: await editorAx(page, `${id}_ifr`), focus: await focusAt(page)};
            }
            await shot(page, `sr-vue-${app.name}`);
            // the PR's attributes taken off again (an approximation of the base, ui-library 964319d1ba)
            const ab = pick(/abstract-control-en$/)[0];
            await page.evaluate((i) => {
                const ed = window.tinymce.get(i);
                ed.getBody().removeAttribute('aria-label');
                ed.iframeElement.removeAttribute('role');
                const c = ed.getContainer();
                c.removeAttribute('aria-describedby');
                c.querySelector('.tox-toolbar__primary').removeAttribute('aria-labelledby');
            }, ab);
            L.baseLike = {[ab]: {ax: await editorAx(page, `${ab}_ifr`)}};
            ids = await openTA();
        }
        if (legs.includes('fixtitle')) {
            // the fix tried: the iframe's title (TinyMCE's iframe_aria_text) set to the field's label too
            const L = (facts.legs.fixtitle = {});
            for (const id of [...pick(/title-control-en$/), ...pick(/abstract-control-en$/)]) {
                await page.evaluate((i) => {
                    const ed = window.tinymce.get(i);
                    ed.iframeElement.setAttribute('title', ed.getBody().getAttribute('aria-label'));
                }, id);
                await page.evaluate((i) => window.tinymce.get(i).focus(), id);
                await pause(page, 300);
                L[id] = {ax: await editorAx(page, `${id}_ifr`)};
            }
            ids = await openTA();
        }
        if (legs.includes('error')) {
            const L = (facts.legs.error = {});
            const id = pick(/title-control-en$/)[0];
            await page.evaluate((i) => window.tinymce.get(i).setContent(''), id);
            await page.evaluate((i) => window.tinymce.get(i).fire('change'), id);
            await pause(page, 400);
            const form = page.locator('form').filter({has: page.locator(`#${id}_ifr`)});
            await form.getByRole('button', {name: 'Save'}).click();
            await pause(page, 2000);
            L.errorShown = await form.locator('.pkpFormFieldError, [id$="-error"]').allInnerTexts().catch(() => []);
            await page.evaluate((i) => window.tinymce.get(i).focus(), id);
            await pause(page, 300);
            L[id] = {dom: await editorDom(page, id), ax: await editorAx(page, `${id}_ifr`)};
            // a plain field of the same form with an error, for the FieldBase change (none on this form is
            // required but the Title; recorded for the shape only)
            await shot(page, `sr-error-${app.name}`);
            ids = await openTA();
        }
        if (legs.includes('click')) {
            const L = (facts.legs.click = {});
            for (const id of [...pick(/title-control-en$/), ...pick(/abstract-control-(en|fr_CA)$/)]) {
                await page.locator('input:visible').first().focus().catch(() => {});
                const before = await focusAt(page);
                const label = page.locator(`label[for="${id}"]:visible`);
                const n = await label.count();
                if (!n) {
                    L[id] = {label: 'none'};
                    continue;
                }
                await label.first().click();
                await pause(page, 400);
                L[id] = {labelId: await label.first().getAttribute('id'), labelText: (await label.first().innerText()).replace(/\s+/g, ' '), before, after: await focusAt(page)};
            }
        }
        if (legs.includes('legacy') && app.name === 'ojs') {
            const L = (facts.legs.legacy = {});
            const {NavigationTab} = require('../../../pages/NavigationChromePages');
            await page.goto('about:blank');
            const nav = new NavigationTab(page, T);
            await nav.goto();
            const win = await nav.addItem();
            await win.typeSelect.selectOption({label: 'Custom Page'});
            await pause(page, 800);
            const lid = await page.locator('textarea[name="content[en]"]').getAttribute('id');
            await page.waitForFunction((i) => !!(window.tinymce && window.tinymce.get(i) && window.tinymce.get(i).initialized), lid, {timeout: 30_000});
            await pause(page, 500);
            L.labels = await page.evaluate((i) => {
                const ed = window.tinymce.get(i);
                const tb = ed.getContainer().querySelector('.tox-toolbar__primary');
                return ((tb && tb.getAttribute('aria-labelledby')) || '').split(/\s+/).filter(Boolean).map((x) => {
                    const el = document.getElementById(x);
                    return el ? {id: x, for: el.htmlFor, text: el.textContent.replace(/\s+/g, ' ').trim()} : {id: x, missing: true};
                });
            }, lid);
            await page.evaluate((i) => window.tinymce.get(i).focus(), lid);
            await pause(page, 300);
            L.content = {dom: await editorDom(page, lid), ax: await editorAx(page, `${lid}_ifr`)};
            await page.locator('input[name="path"]').focus().catch(() => {});
            L.clickBefore = await focusAt(page);
            for (const lab of L.labels.filter((x) => !x.missing)) {
                await page.locator('input[name="path"]').focus().catch(() => {});
                await page.locator(`[id="${lab.id}"]`).click();
                await pause(page, 400);
                lab.clickFocus = await focusAt(page);
            }
            await shot(page, `sr-legacy-${app.name}`);
        }
    } catch (e) {
        facts.error = String(e.stack || e).slice(0, 1200);
    } finally {
        record(`result-${app.name}`, facts);
        await close();
    }
});
